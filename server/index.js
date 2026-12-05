import { seedDemoListings } from "./demo-listings.js";
import { recommend, validateProfile } from "./matching.js";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { mkdirSync } from "node:fs";
mkdirSync(new URL("./data/", import.meta.url), { recursive: true });
const sessions = new Map();
const db = new DatabaseSync(
  process.env.FLATMATE_DB_PATH ||
    new URL("./data/flatmate.sqlite", import.meta.url).pathname,
);
db.exec(
  "CREATE TABLE IF NOT EXISTS records (kind TEXT NOT NULL, id TEXT NOT NULL, panel TEXT NOT NULL DEFAULT '', payload TEXT NOT NULL, PRIMARY KEY(kind,id,panel))",
);
seedDemoListings(db);
db.exec(
  "CREATE TABLE IF NOT EXISTS credentials (email TEXT PRIMARY KEY, salt TEXT NOT NULL, hash TEXT NOT NULL)",
);
function row(kind, id, panel = "") {
  const x = db
    .prepare("SELECT payload FROM records WHERE kind=? AND id=? AND panel=?")
    .get(kind, id, panel);
  return x ? JSON.parse(x.payload) : null;
}
function all(kind, panel = "") {
  return db
    .prepare("SELECT payload FROM records WHERE kind=? AND panel=?")
    .all(kind, panel)
    .map((x) => JSON.parse(x.payload))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
function put(kind, id, panel, payload) {
  db.prepare(
    "INSERT OR REPLACE INTO records(kind,id,panel,payload) VALUES(?,?,?,?)",
  ).run(kind, id, panel, JSON.stringify(payload));
}
function del(kind, id, panel = "") {
  db.prepare("DELETE FROM records WHERE kind=? AND id=? AND panel=?").run(
    kind,
    id,
    panel,
  );
}
function json(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "http://localhost:5173",
  });
  res.end(JSON.stringify(data));
}
function cleanPanel(p) {
  if (!["client", "owner", "admin"].includes(p)) throw Error("Invalid panel");
  return p;
}
async function body(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 2000000) throw Error("Request too large");
  }
  return raw ? JSON.parse(raw) : {};
}
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] !== "api") return json(res, 404, { error: "Not found" });
    const method = req.method;
    const sessionUid = sessions.get(
      String(req.headers.authorization || "").replace(/^Bearer /, ""),
    );
    const sessionProfile = sessionUid && row("user", sessionUid, "admin");
    const adminSession =
      sessionProfile?.role === "admin" && sessionProfile.status === "active"
        ? sessionUid
        : null;
    if (parts[1] === "health") return json(res, 200, { ok: true });
    if (parts[1] === "auth" && parts[2] === "admin" && parts[3] === "setup") {
      const needed =
        db.prepare("SELECT COUNT(*) n FROM credentials").get().n === 0;
      if (method === "GET") return json(res, 200, { needed });
      if (method === "POST") {
        if (!needed)
          return json(res, 403, { error: "Admin setup is already complete" });
        const d = await body(req),
          email = String(d.email || "")
            .trim()
            .toLowerCase(),
          password = String(d.password || "");
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8)
          throw Error(
            "Use a valid email and a password of at least 8 characters",
          );
        const salt = randomBytes(16).toString("hex"),
          hash = scryptSync(password, salt, 64).toString("hex"),
          now = new Date().toISOString();
        db.prepare(
          "INSERT INTO credentials(email,salt,hash) VALUES(?,?,?)",
        ).run(email, salt, hash);
        put("user", email, "admin", {
          id: email,
          uid: email,
          email,
          displayName: "Admin",
          photoURL: "",
          provider: "password",
          status: "active",
          role: "admin",
          createdAt: now,
          lastLoginAt: now,
        });
        return json(res, 200, { ok: true });
      }
    }
    if (parts[1] === "auth" && parts[2] === "admin" && method === "DELETE") {
      sessions.delete(
        String(req.headers.authorization || "").replace(/^Bearer /, ""),
      );
      return json(res, 200, { ok: true });
    }
    if (parts[1] === "auth" && parts[2] === "admin" && method === "GET") {
      const profile = adminSession && row("user", adminSession, "admin");
      return profile?.role === "admin" && profile.status === "active"
        ? json(res, 200, { uid: profile.uid, email: profile.email })
        : json(res, 401, { error: "Admin sign-in required" });
    }
    if (parts[1] === "auth" && parts[2] === "admin" && method === "POST") {
      const { email, password } = await body(req);
      const c = db
        .prepare("SELECT salt,hash FROM credentials WHERE email=?")
        .get(String(email).toLowerCase());
      const profile = row("user", String(email).toLowerCase(), "admin");
      if (
        !c ||
        !profile ||
        profile.role !== "admin" ||
        profile.status !== "active" ||
        !timingSafeEqual(
          Buffer.from(c.hash, "hex"),
          scryptSync(String(password), c.salt, 64),
        )
      )
        return json(res, 401, { error: "Invalid credentials" });
      const token = randomUUID();
      sessions.set(token, profile.uid);
      return json(res, 200, {
        uid: profile.uid,
        role: "admin",
        email: profile.email,
        displayName: profile.displayName,
        photoURL: profile.photoURL,
        providerData: [{ providerId: "password" }],
        token,
      });
    }
    if (parts[1] === "profiles" && parts[2]) {
      const uid = decodeURIComponent(parts[2]);
      if (method === "GET") return json(res, 200, row("profile", uid));
      if (method === "PUT") {
        const profile = validateProfile(await body(req));
        put("profile", uid, "", {
          ...profile,
          uid,
          updatedAt: new Date().toISOString(),
        });
        return json(res, 200, { ok: true });
      }
    }
    if (parts[1] === "recommendations" && method === "POST") {
      const d = await body(req);
      const profile = d.uid
        ? row("profile", String(d.uid))
        : validateProfile(d.profile);
      if (!profile)
        return json(res, 404, { error: "Save your preferences first" });
      const feedback = new Map();
      for (const item of all("feedback").filter((item) => item.uid === d.uid)) {
        if (!feedback.has(item.listingId))
          feedback.set(item.listingId, item.action);
      }
      return json(
        res,
        200,
        recommend(
          profile,
          all("listing").filter(
            (item) =>
              (!d.uid || item.authorUid !== d.uid) &&
              feedback.get(item.id) !== "dismissed",
          ),
          d.limit,
        ).map((item) => ({ ...item, feedback: feedback.get(item.listingId) })),
      );
    }
    if (parts[1] === "feedback" && method === "POST") {
      const d = await body(req);
      if (
        !d.uid ||
        !d.listingId ||
        !["saved", "dismissed", "contacted"].includes(d.action) ||
        !row("listing", String(d.listingId))
      )
        throw Error("Invalid feedback");
      const profile = row("profile", String(d.uid));
      if (!profile)
        throw Error("Save your search profile before giving feedback");
      const id = JSON.stringify([String(d.uid), String(d.listingId)]);
      put("feedback", id, "", {
        id,
        uid: String(d.uid),
        listingId: String(d.listingId),
        action: d.action,
        profile,
        listing: Object.fromEntries(
          [
            "area",
            "rent",
            "seats",
            "amenities",
            "smoking",
            "sleepSchedule",
            "cleanliness",
            "guestPreference",
            "furnished",
            "type",
          ].map((key) => [key, row("listing", String(d.listingId))[key]]),
        ),
        createdAt: new Date().toISOString(),
      });
      return json(res, 200, { ok: true });
    }
    if (parts[1] === "listings") {
      const id = parts[2];
      if (method === "GET")
        return json(
          res,
          200,
          id
            ? row("listing", id)
            : all("listing").filter(
                (x) =>
                  !url.searchParams.get("status") ||
                  x.status === url.searchParams.get("status"),
              ),
        );
      if (method === "POST") {
        const d = await body(req);
        if (
          (d.authorRole === "Student" || d.posterType === "student") &&
          !String(d.educationalInstitute || "").trim()
        )
          throw Error(
            "Educational institute name is required for student posts",
          );
        if (
          !d.title?.trim() ||
          !d.area?.trim() ||
          !d.description?.trim() ||
          !d.authorName?.trim() ||
          !Number.isFinite(Number(d.rent)) ||
          Number(d.rent) <= 0 ||
          !Number.isInteger(Number(d.seats)) ||
          Number(d.seats) <= 0 ||
          !Array.isArray(d.amenities) ||
          (d.photos &&
            (!Array.isArray(d.photos) ||
              d.photos.length > 5 ||
              d.photos.some(
                (p) =>
                  typeof p !== "string" ||
                  !p.startsWith("data:image/") ||
                  p.length > 300000,
              )))
        )
          throw Error("Invalid listing details or photos");
        const id = randomUUID(),
          now = new Date().toISOString();
        put("listing", id, "", {
          ...d,
          id,
          status: "pending",
          createdAt: now,
          updatedAt: now,
        });
        return json(res, 200, id);
      }
      if (method === "PATCH" && id) {
        if (!adminSession)
          return json(res, 403, { error: "Admin sign-in required" });
        const old = row("listing", id);
        if (!old) return json(res, 404, { error: "Not found" });
        const update = await body(req);
        if (
          !["approved", "rejected"].includes(update.status) ||
          (update.status === "rejected" &&
            !String(update.rejectionReason || "").trim())
        )
          throw Error("Invalid review decision");
        put("listing", id, "", {
          ...old,
          status: update.status,
          rejectionReason:
            update.status === "rejected"
              ? String(update.rejectionReason).trim()
              : undefined,
          updatedAt: new Date().toISOString(),
        });
        return json(res, 200, { ok: true });
      }
    }
    if (parts[1] === "requests") {
      const id = parts[2];
      if (method === "GET") return json(res, 200, all("request"));
      if (method === "POST") {
        const d = await body(req),
          id = randomUUID();
        put("request", id, "", {
          ...d,
          id,
          createdAt: new Date().toISOString(),
        });
        return json(res, 200, id);
      }
      if (method === "DELETE" && id) {
        del("request", id);
        return json(res, 200, { ok: true });
      }
    }
    if (parts[1] === "users") {
      const panel = cleanPanel(parts[2]),
        id = parts[3] ? decodeURIComponent(parts[3]) : undefined;
      if (method === "GET")
        return json(res, 200, id ? row("user", id, panel) : all("user", panel));
      if (method === "POST" && !id) {
        if (panel === "admin" && !adminSession)
          return json(res, 403, { error: "Admin sign-in required" });
        const d = await body(req);
        if (!d.uid) throw Error("Missing uid");
        const old = row("user", d.uid, panel),
          now = new Date().toISOString();
        put("user", d.uid, panel, {
          ...old,
          ...d,
          id: d.uid,
          status: old?.status ?? d.status ?? "active",
          role: old?.role ?? d.role ?? panel,
          createdAt: old?.createdAt ?? now,
          lastLoginAt: now,
        });
        return json(res, 200, { ok: true });
      }
      if (method === "PATCH" && id) {
        if (!adminSession)
          return json(res, 403, { error: "Admin sign-in required" });
        const old = row("user", id, panel);
        if (!old) return json(res, 404, { error: "Not found" });
        const update = await body(req);
        if (update.status && !["active", "suspended"].includes(update.status))
          throw Error("Invalid user status");
        if (
          update.role &&
          !(panel === "admin" ? ["admin"] : ["client", "owner"]).includes(
            update.role,
          )
        )
          throw Error("Use administrator account setup to create admins");
        if (
          panel === "admin" &&
          id === adminSession &&
          (update.status === "suspended" ||
            (update.role && update.role !== "admin"))
        )
          throw Error("You cannot disable your own administrator account");
        const nextPanel = update.role || panel;
        if (nextPanel !== panel && row("user", id, nextPanel))
          throw Error(
            "This user already has an account in the destination workspace",
          );
        put("user", id, nextPanel, {
          ...old,
          status: update.status || old.status,
          role: update.role || old.role,
        });
        if (nextPanel !== panel) del("user", id, panel);
        return json(res, 200, { ok: true });
      }
      if (method === "DELETE" && id) {
        if (!adminSession)
          return json(res, 403, { error: "Admin sign-in required" });
        if (panel === "admin" && id === adminSession)
          throw Error("You cannot remove your own administrator account");
        del("user", id, panel);
        return json(res, 200, { ok: true });
      }
    }
    return json(res, 404, { error: "Not found" });
  } catch (e) {
    json(res, 400, { error: e.message });
  }
}).listen(Number(process.env.FLATMATE_API_PORT || 3001), "127.0.0.1", () =>
  console.log(
    `Local API ready at http://127.0.0.1:${process.env.FLATMATE_API_PORT || 3001}`,
  ),
);
