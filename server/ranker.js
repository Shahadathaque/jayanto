import { existsSync, readFileSync } from "node:fs";

export const featureNames = [
  "budgetMargin",
  "facilityCoverage",
  "smokingMatch",
  "sleepMatch",
  "cleanlinessMatch",
  "guestMatch",
  "furnished",
  "extraSeats",
];
export const normalized = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase();
const clamp = (value) => Math.max(0, Math.min(1, value));

// Keep this definition aligned with scripts/train-ranker.py and export-feedback.py.
export function featureVector(profile, listing) {
  const requested = [
    ...new Set((profile.facilities || []).map(normalized).filter(Boolean)),
  ];
  const offered = new Set((listing.amenities || []).map(normalized));
  const cleanliness = Number(listing.cleanliness);
  return [
    clamp(
      (profile.budgetMax - Number(listing.rent)) /
        Math.max(profile.budgetMax, 1),
    ),
    requested.filter((item) => offered.has(item)).length /
      Math.max(requested.length, 1),
    Number(normalized(profile.smoking) === normalized(listing.smoking)),
    Number(
      normalized(profile.sleepSchedule) === normalized(listing.sleepSchedule),
    ),
    listing.cleanliness != null && Number.isFinite(cleanliness)
      ? clamp(1 - Math.abs(profile.cleanliness - cleanliness) / 4)
      : 0,
    Number(
      normalized(profile.guestPreference) ===
        normalized(listing.guestPreference),
    ),
    Number(Boolean(listing.furnished || offered.has("furnished"))),
    clamp(Number(listing.seats) / 4),
  ];
}

export function loadModel(path) {
  if (!existsSync(path)) return null;
  try {
    const model = JSON.parse(readFileSync(path, "utf8"));
    if (
      model?.version !== 1 ||
      !["real", "synthetic"].includes(model.source) ||
      !Array.isArray(model.features) ||
      model.features.length !== featureNames.length ||
      !model.features.every((name, index) => name === featureNames[index]) ||
      !Array.isArray(model.weights) ||
      model.weights.length !== featureNames.length ||
      !model.weights.every(Number.isFinite) ||
      !Number.isFinite(model.bias)
    ) {
      throw Error("Unsupported model schema or non-finite weights");
    }
    return model;
  } catch (error) {
    console.warn(
      `Ranking model unavailable; using preference rules: ${error.message}`,
    );
    return null;
  }
}

export function predict(model, vector) {
  if (
    !model ||
    vector.length !== featureNames.length ||
    !vector.every(Number.isFinite)
  )
    return null;
  const logit =
    model.bias +
    model.weights.reduce(
      (sum, weight, index) => sum + weight * vector[index],
      0,
    );
  return Math.round(100 / (1 + Math.exp(-Math.max(-30, Math.min(30, logit)))));
}
