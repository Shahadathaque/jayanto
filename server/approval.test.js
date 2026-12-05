import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("owner and renter posts require real admin approval", async () => {
  const directory = mkdtempSync(join(tmpdir(), "flatmate-approval-"));
  const port = 33000 + Math.floor(Math.random() * 15000);
  const origin = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ["server/index.js"], {
    cwd: new URL("../", import.meta.url).pathname,
    env: {
      ...process.env,
      FLATMATE_DB_PATH: join(directory, "test.sqlite"),
      FLATMATE_API_PORT: String(port),
    },
    stdio: "ignore",
  });
  async function request(path, method = "GET", body, token) {
    const response = await fetch(`${origin}/api${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, data: await response.json() };
  }
  try {
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      try {
        ready = (await request("/health")).status === 200;
        if (ready) break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
    assert.ok(ready, "isolated API server started");
    assert.deepEqual((await request("/auth/admin/setup")).data, {
      needed: true,
    });

    const base = {
      area: "Savar",
      rent: 6000,
      seats: 1,
      description: "One quiet room with shared kitchen access and Wi-Fi.",
      amenities: ["Wi-Fi"],
      authorName: "Test poster",
      authorUid: "test@example.com",
    };
    const owner = await request("/listings", "POST", {
      ...base,
      title: "Owner test room",
      type: "Room for rent",
      authorRole: "Owner",
    });
    const renter = await request("/listings", "POST", {
      ...base,
      title: "Renter test roommate",
      type: "Roommate needed",
      authorRole: "Roommate",
    });
    assert.equal(owner.status, 200);
    assert.equal(renter.status, 200);
    const rejected = await request("/listings", "POST", {
      ...base,
      title: "Post to reject",
      type: "Room for rent",
      authorRole: "Owner",
    });
    assert.equal(rejected.status, 200);
    const profile = {
      mode: "both",
      area: "Savar",
      budgetMin: 0,
      budgetMax: 10000,
      renterType: "professional",
      gender: "undisclosed",
      facilities: ["Wi-Fi"],
      smoking: "any",
      sleepSchedule: "any",
      cleanliness: 3,
      guestPreference: "any",
      about: "",
    };
    assert.equal(
      (await request("/profiles/test-renter", "PUT", profile)).status,
      200,
    );
    assert.equal(
      (await request("/profiles/test-renter")).data.budgetMax,
      10000,
    );
    const before = (
      await request("/recommendations", "POST", {
        uid: "test-renter",
        limit: 50,
      })
    ).data;
    assert.ok(
      !before.some((item) =>
        [owner.data, renter.data].includes(item.listingId),
      ),
      "pending posts stay out of recommendations",
    );
    const pending = (await request("/listings?status=pending")).data;
    assert.ok(pending.some((row) => row.id === owner.data));
    assert.ok(pending.some((row) => row.id === renter.data));
    assert.equal(
      (
        await request(`/listings/${owner.data}`, "PATCH", {
          status: "approved",
        })
      ).status,
      403,
    );

    assert.equal(
      (
        await request("/auth/admin/setup", "POST", {
          email: "admin@example.com",
          password: "testing-only-password",
        })
      ).status,
      200,
    );
    assert.deepEqual((await request("/auth/admin/setup")).data, {
      needed: false,
    });
    const signedIn = await request("/auth/admin", "POST", {
      email: "admin@example.com",
      password: "testing-only-password",
    });
    assert.equal(signedIn.status, 200);
    assert.equal(signedIn.data.role, "admin");
    const token = signedIn.data.token;
    assert.equal(
      (await request("/auth/admin", "GET", undefined, token)).status,
      200,
    );
    assert.equal(
      (
        await request(
          `/listings/${owner.data}`,
          "PATCH",
          { status: "approved" },
          token,
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await request(
          `/listings/${renter.data}`,
          "PATCH",
          { status: "approved" },
          token,
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await request(
          `/listings/${rejected.data}`,
          "PATCH",
          { status: "rejected" },
          token,
        )
      ).status,
      400,
    );
    assert.equal(
      (
        await request(
          `/listings/${rejected.data}`,
          "PATCH",
          {
            status: "rejected",
            rejectionReason: "Please add more property details.",
          },
          token,
        )
      ).status,
      200,
    );
    const rejectedPost = (await request(`/listings/${rejected.data}`)).data;
    assert.equal(rejectedPost.status, "rejected");
    assert.equal(
      rejectedPost.rejectionReason,
      "Please add more property details.",
    );
    const after = (
      await request("/recommendations", "POST", {
        uid: "test-renter",
        limit: 50,
      })
    ).data;
    assert.ok(after.some((item) => item.listingId === owner.data));
    assert.ok(after.some((item) => item.listingId === renter.data));
    assert.ok(!after.some((item) => item.listingId === rejected.data));
    assert.equal(
      (
        await request("/feedback", "POST", {
          uid: "test-renter",
          listingId: owner.data,
          action: "saved",
        })
      ).status,
      200,
    );
    let refreshed = (
      await request("/recommendations", "POST", {
        uid: "test-renter",
        limit: 50,
      })
    ).data;
    assert.equal(
      refreshed.find((item) => item.listingId === owner.data).feedback,
      "saved",
    );
    assert.equal(
      (
        await request("/feedback", "POST", {
          uid: "test-renter",
          listingId: owner.data,
          action: "dismissed",
        })
      ).status,
      200,
    );
    refreshed = (
      await request("/recommendations", "POST", {
        uid: "test-renter",
        limit: 50,
      })
    ).data;
    assert.ok(
      !refreshed.some((item) => item.listingId === owner.data),
      "dismissal survives a recommendation reload",
    );
    assert.equal(
      (
        await request("/feedback", "POST", {
          uid: "test-renter",
          listingId: owner.data,
          action: "contacted",
        })
      ).status,
      200,
    );
    refreshed = (
      await request("/recommendations", "POST", {
        uid: "test-renter",
        limit: 50,
      })
    ).data;
    assert.equal(
      refreshed.find((item) => item.listingId === owner.data).feedback,
      "contacted",
    );
    assert.equal(
      (
        await request("/feedback", "POST", {
          uid: "missing-profile",
          listingId: owner.data,
          action: "saved",
        })
      ).status,
      400,
    );
    assert.equal(
      (await request("/profiles/invalid", "PUT", { ...profile, budgetMax: -1 }))
        .status,
      400,
    );
    assert.equal(
      (
        await request("/listings", "POST", {
          ...base,
          title: "Invalid capacity",
          seats: 0,
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await request("/auth/admin", "POST", {
          email: "admin@example.com",
          password: "wrong-password",
        })
      ).status,
      401,
    );
    assert.equal(
      (
        await request("/auth/admin/setup", "POST", {
          email: "extra@example.com",
          password: "testing-only-password",
        })
      ).status,
      403,
    );

    await request("/profiles/test%40example.com", "PUT", profile);
    const ownMatches = (
      await request("/recommendations", "POST", {
        uid: "test@example.com",
        limit: 50,
      })
    ).data;
    assert.ok(
      !ownMatches.some((item) =>
        [owner.data, renter.data].includes(item.listingId),
      ),
      "posters never receive their own listings as matches",
    );
    const uid = "audit+user@example.com",
      encoded = encodeURIComponent(uid);
    assert.equal(
      (
        await request("/users/client", "POST", {
          uid,
          email: uid,
          displayName: "Audit user",
          provider: "local",
        })
      ).status,
      200,
    );
    assert.equal((await request(`/users/client/${encoded}`)).data.email, uid);
    assert.equal(
      (
        await request(`/users/client/${encoded}`, "PATCH", {
          status: "suspended",
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await request(
          `/users/client/${encoded}`,
          "PATCH",
          { status: "suspended" },
          token,
        )
      ).status,
      200,
    );
    assert.equal(
      (await request(`/users/client/${encoded}`)).data.status,
      "suspended",
    );
    assert.equal(
      (
        await request(
          `/users/client/${encoded}`,
          "PATCH",
          { status: "active" },
          token,
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await request(
          `/users/client/${encoded}`,
          "PATCH",
          { role: "owner" },
          token,
        )
      ).status,
      200,
    );
    assert.equal((await request(`/users/client/${encoded}`)).data, null);
    assert.equal((await request(`/users/owner/${encoded}`)).data.role, "owner");
    assert.equal(
      (await request(`/users/owner/${encoded}`, "DELETE", undefined, token))
        .status,
      200,
    );
    assert.equal((await request(`/users/owner/${encoded}`)).data, null);
    assert.equal(
      (
        await request(
          `/users/admin/${encodeURIComponent("admin@example.com")}`,
          "PATCH",
          { status: "suspended" },
          token,
        )
      ).status,
      400,
    );
    assert.equal(
      (
        await request(
          `/users/admin/${encodeURIComponent("admin@example.com")}`,
          "DELETE",
          undefined,
          token,
        )
      ).status,
      400,
    );
    const approved = (await request("/listings?status=approved")).data;
    assert.ok(approved.some((row) => row.id === owner.data));
    assert.ok(approved.some((row) => row.id === renter.data));
    assert.ok(!approved.some((row) => row.id === rejected.data));
    assert.equal(
      (await request("/auth/admin", "DELETE", undefined, token)).status,
      200,
    );
    assert.equal(
      (await request("/auth/admin", "GET", undefined, token)).status,
      401,
    );
    assert.equal(
      (
        await request(
          `/listings/${owner.data}`,
          "PATCH",
          { status: "approved" },
          token,
        )
      ).status,
      403,
    );
  } finally {
    child.kill();
    rmSync(directory, { recursive: true, force: true });
  }
});
