import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { featureNames, featureVector, loadModel, predict } from "./ranker.js";
import { recommend, validateProfile } from "./matching.js";

const profile = {
  mode: "both",
  area: "Dhaka",
  budgetMin: 0,
  budgetMax: 10000,
  renterType: "professional",
  gender: "undisclosed",
  facilities: ["Wi-Fi", "Furnished"],
  smoking: "no",
  sleepSchedule: "normal",
  cleanliness: 4,
  guestPreference: "limited",
};
const listing = {
  id: "valid",
  status: "approved",
  area: "Mirpur, Dhaka",
  rent: 6000,
  seats: 2,
  authorRole: "Owner",
  amenities: ["wi-fi", "Furnished"],
  smoking: "no",
  sleepSchedule: "normal",
  cleanliness: 4,
  guestPreference: "limited",
};

test("malformed listing values cannot produce invalid model scores", () => {
  for (const invalid of [
    { seats: undefined },
    { seats: NaN },
    { seats: 1.5 },
    { area: "" },
    { rent: 0 },
    { rent: "invalid" },
  ]) {
    assert.equal(recommend(profile, [{ ...listing, ...invalid }]).length, 0);
  }
  for (const cleanliness of [undefined, "invalid", null]) {
    const result = recommend(profile, [{ ...listing, cleanliness }])[0];
    assert.ok(Number.isFinite(result.score));
    assert.ok(result.score >= 0 && result.score <= 100);
  }
  assert.throws(
    () => validateProfile({ ...profile, cleanliness: "invalid" }),
    /Cleanliness/,
  );
  assert.throws(
    () => validateProfile({ ...profile, smoking: "unknown" }),
    /smoking/,
  );
});

test("invalid or absent model falls back without crashing and features must match", () => {
  const dir = mkdtempSync(join(tmpdir(), "flatmate-model-"));
  try {
    assert.equal(loadModel(join(dir, "missing.json")), null);
    const path = join(dir, "model.json");
    const valid = {
      version: 1,
      source: "synthetic",
      features: featureNames,
      weights: featureNames.map(() => 1),
      bias: -1,
    };
    for (const value of [
      "invalid JSON",
      JSON.stringify({ ...valid, bias: null }),
      JSON.stringify({ ...valid, weights: [1] }),
      JSON.stringify({ ...valid, features: [...featureNames].reverse() }),
    ]) {
      writeFileSync(path, value);
      assert.equal(loadModel(path), null);
    }
    writeFileSync(path, JSON.stringify(valid));
    const model = loadModel(path);
    const score = predict(model, featureVector(profile, listing));
    assert.ok(Number.isFinite(score) && score >= 0 && score <= 100);
    assert.equal(predict(model, [NaN]), null);
    assert.equal(predict(null, featureVector(profile, listing)), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("runtime inference matches Python training features and logistic prediction", () => {
  const model = loadModel(
    new URL("./data/matching-model.json", import.meta.url),
  );
  if (!model) return;
  const row = {
    budgetMax: 10000,
    rent: 6000,
    facilityMatches: 2,
    facilityRequests: 2,
    smokingMatch: 1,
    sleepMatch: 1,
    cleanlinessGap: 0,
    guestMatch: 1,
    furnished: 1,
    seats: 2,
  };
  const code =
    "import importlib.util,json,sys; s=importlib.util.spec_from_file_location('ranker','scripts/train-ranker.py'); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); d=json.load(sys.stdin); v=m.features(d['row']); print(json.dumps({'vector':v,'score':int(m.predict(d['model']['weights'],d['model']['bias'],v)*100+0.5)}))";
  const result = spawnSync("python3", ["-B", "-c", code], {
    input: JSON.stringify({ row, model }),
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  const python = JSON.parse(result.stdout);
  assert.deepEqual(featureVector(profile, listing), python.vector);
  assert.equal(predict(model, python.vector), python.score);
});

test("feedback export uses snapshots, normalizes features, and deduplicates actions", () => {
  const dir = mkdtempSync(join(tmpdir(), "flatmate-export-"));
  try {
    const database = join(dir, "test.sqlite"),
      csv = join(dir, "feedback.csv");
    const code = `import sqlite3,json,sys
p=json.loads(sys.stdin.read()); db=sqlite3.connect(sys.argv[1]); db.execute('create table records(kind text,id text,payload text)')
for kind,identifier,payload in p: db.execute('insert into records values(?,?,?)',(kind,identifier,json.dumps(payload)))
db.commit()`;
    const current = { ...profile, budgetMax: 99999 };
    const events = [
      ["profile", "renter", current],
      ["listing", "room", { ...listing, rent: 1 }],
      [
        "feedback",
        "old",
        {
          uid: "renter",
          listingId: "room",
          action: "dismissed",
          createdAt: "2026-01-01",
        },
      ],
      [
        "feedback",
        "new",
        {
          uid: "renter",
          listingId: "room",
          action: "saved",
          createdAt: "2026-01-02",
          profile,
          listing,
        },
      ],
    ];
    assert.equal(
      spawnSync("python3", ["-B", "-c", code, database], {
        input: JSON.stringify(events),
      }).status,
      0,
    );
    const result = spawnSync(
      "python3",
      ["-B", "scripts/export-feedback.py", csv, "--database", database],
      { encoding: "utf8" },
    );
    assert.equal(result.status, 0, result.stderr);
    const parse = spawnSync(
      "python3",
      [
        "-B",
        "-c",
        "import csv,json,sys; print(json.dumps(list(csv.DictReader(open(sys.argv[1])))))",
        csv,
      ],
      { encoding: "utf8" },
    );
    const rows = JSON.parse(parse.stdout);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].label, "1");
    assert.equal(rows[0].rent, "6000");
    assert.equal(rows[0].budgetMax, "10000");
    assert.equal(rows[0].facilityMatches, "2");
    assert.equal(rows[0].furnished, "1");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
