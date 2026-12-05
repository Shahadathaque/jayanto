import { featureVector, loadModel, normalized, predict } from "./ranker.js";

const model = loadModel(
  process.env.FLATMATE_MODEL_PATH ||
    new URL("./data/matching-model.json", import.meta.url),
);
const modes = new Set(["room", "join_roommate", "both"]);
const renterTypes = new Set([
  "student",
  "professional",
  "family",
  "bachelor",
  "any",
]);
const genderTypes = new Set(["male", "female", "other", "undisclosed"]);
const has = (text, word) =>
  Boolean(
    normalized(text) &&
    normalized(word) &&
    normalized(text).includes(normalized(word)),
  );

export function validateProfile(input) {
  if (!input || !modes.has(input.mode))
    throw Error("Choose room, join roommate, or both");
  const budgetMin = Number(input.budgetMin || 0);
  const budgetMax = Number(input.budgetMax);
  if (
    !Number.isFinite(budgetMin) ||
    !Number.isFinite(budgetMax) ||
    budgetMin < 0 ||
    budgetMax <= 0 ||
    budgetMax < budgetMin
  )
    throw Error("Enter a valid budget range");
  if (!normalized(input.area)) throw Error("Enter a preferred area");
  if (!renterTypes.has(input.renterType)) throw Error("Choose a renter type");
  const educationalInstitute = String(input.educationalInstitute || "").trim();
  if (input.renterType === "student" && !educationalInstitute)
    throw Error("Educational institute name is required for students");
  if (!genderTypes.has(input.gender)) throw Error("Choose a gender option");
  const facilities = Array.isArray(input.facilities)
    ? [
        ...new Map(
          input.facilities.map((value) => [
            normalized(value),
            String(value).trim(),
          ]),
        ).values(),
      ]
        .filter(Boolean)
        .slice(0, 20)
    : [];
  if (
    !["any", "no", "yes", "outdoors"].includes(
      normalized(input.smoking || "any"),
    )
  )
    throw Error("Choose a valid smoking preference");
  if (
    !["any", "early", "normal", "late"].includes(
      normalized(input.sleepSchedule || "any"),
    )
  )
    throw Error("Choose a valid sleep schedule");
  if (
    !["any", "limited", "welcome"].includes(
      normalized(input.guestPreference || "any"),
    )
  )
    throw Error("Choose a valid guest preference");
  const cleanliness = Number(input.cleanliness || 0);
  if (!Number.isInteger(cleanliness) || cleanliness < 0 || cleanliness > 5)
    throw Error("Cleanliness must be between 0 and 5");
  return {
    mode: input.mode,
    area: String(input.area).trim(),
    budgetMin,
    budgetMax,
    renterType: input.renterType,
    educationalInstitute:
      input.renterType === "student" ? educationalInstitute.slice(0, 150) : "",
    gender: input.gender,
    facilities,
    smoking: normalized(input.smoking || "any"),
    sleepSchedule: normalized(input.sleepSchedule || "any"),
    cleanliness,
    guestPreference: normalized(input.guestPreference || "any"),
    about: String(input.about || "").slice(0, 1000),
  };
}

function eligible(profile, listing) {
  const seats = Number(listing.seats);
  if (
    listing.status !== "approved" ||
    !Number.isInteger(seats) ||
    seats < 1 ||
    !normalized(listing.area)
  )
    return false;
  const roommate =
    ["Student", "Roommate"].includes(listing.authorRole) ||
    ["roommate needed", "sublet needed"].includes(normalized(listing.type));
  if (profile.mode === "room" && roommate) return false;
  if (profile.mode === "join_roommate" && !roommate) return false;
  const rent = Number(listing.rent);
  if (
    !Number.isFinite(rent) ||
    rent <= 0 ||
    rent < profile.budgetMin ||
    rent > profile.budgetMax
  )
    return false;
  if (!has(listing.area, profile.area) && !has(profile.area, listing.area))
    return false;
  const gender = normalized(listing.genderPreference);
  if (gender === "family" && profile.renterType !== "family") return false;
  if (
    gender &&
    !["any", "family"].includes(gender) &&
    gender !== profile.gender
  )
    return false;
  const preferences = (listing.preferredRenters || []).map(normalized);
  if (preferences.length && !preferences.includes("any renter")) {
    const type = profile.renterType;
    const match = preferences.some((p) => {
      const occupation =
        p.includes(type) ||
        (type === "professional" && p.includes("job holder"));
      const genderAllowed =
        (!p.includes("male") && !p.includes("female")) ||
        (p.includes("female")
          ? profile.gender === "female"
          : profile.gender === "male");
      return occupation && genderAllowed;
    });
    if (!match) return false;
  }
  return true;
}

function compare(profile, listing) {
  let points = 40,
    possible = 40;
  const reasons = ["Budget, area and eligibility match"];
  const add = (weight, match, reason) => {
    possible += weight;
    if (match) {
      points += weight;
      reasons.push(reason);
    }
  };
  const ratio =
    (profile.budgetMax - Number(listing.rent)) / Math.max(profile.budgetMax, 1);
  add(25, ratio >= 0.15, "Rent leaves room in your budget");
  add(10, Number(listing.seats) >= 2, "More than one seat available");
  for (const facility of profile.facilities)
    add(
      10,
      (listing.amenities || []).some(
        (item) => normalized(item) === normalized(facility),
      ),
      `Has ${facility}`,
    );
  if (
    profile.smoking !== "any" &&
    listing.smoking &&
    normalized(listing.smoking) !== "any"
  )
    add(
      15,
      normalized(listing.smoking) === profile.smoking,
      "Smoking preference matches",
    );
  if (
    profile.sleepSchedule !== "any" &&
    listing.sleepSchedule &&
    normalized(listing.sleepSchedule) !== "any"
  )
    add(
      12,
      normalized(listing.sleepSchedule) === profile.sleepSchedule,
      "Sleep schedules match",
    );
  if (profile.cleanliness && listing.cleanliness)
    add(
      12,
      Math.abs(profile.cleanliness - Number(listing.cleanliness)) <= 1,
      "Cleanliness preferences match",
    );
  if (
    profile.guestPreference !== "any" &&
    listing.guestPreference &&
    normalized(listing.guestPreference) !== "any"
  )
    add(
      10,
      normalized(listing.guestPreference) === profile.guestPreference,
      "Guest preferences match",
    );
  if (listing.furnished) add(5, true, "Furniture provided");
  const ruleScore = Math.round((points / Math.max(possible, 1)) * 100);
  const trainedScore = predict(model, featureVector(profile, listing));
  const score =
    trainedScore === null
      ? ruleScore
      : Math.round((ruleScore + trainedScore) / 2);
  return {
    listingId: listing.id,
    listing,
    score,
    method:
      trainedScore === null
        ? "rules"
        : model.source === "synthetic"
          ? "rules-and-synthetic-model"
          : "rules-and-trained-model",
    reasons,
  };
}

export function recommend(profileInput, listings, limit = 10) {
  const profile = validateProfile(profileInput);
  return listings
    .filter((listing) => eligible(profile, listing))
    .map((listing) => compare(profile, listing))
    .sort(
      (a, b) =>
        b.score - a.score || Number(a.listing.rent) - Number(b.listing.rent),
    )
    .slice(0, Math.min(Math.max(Number(limit) || 10, 1), 50));
}
