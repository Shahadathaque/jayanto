# FlatMate BD — local development

Requires Node.js 24 or newer. Run `npm run setup` once, then start three terminals:

```sh
npm run dev:api
npm run dev:client
npm run dev:admin
```

Open the public app at http://localhost:5173 for both renters and owners. Owners sign in there and use `/owner` and `/owner/post`. The separate admin app is at http://localhost:5175. The API uses SQLite at `server/data/flatmate.sqlite` and listens on `127.0.0.1:3001`. The database is created automatically and is ignored by Git. No Firebase project or environment variables are needed.

On a fresh database, open the admin app and create the first administrator with your own email and password. You can also create or reset it from the terminal with `npm run create-admin`. Renter and owner sign-in use a local name and email form in the same public app. These local demo identities are for development and do not provide production security.

The owner **Publish a property** form saves property or room details, renter preferences, restrictions, and up to five small photos to SQLite. The renter **Post a room** form saves roommate and sublet posts. Both enter the same pending review queue. The admin **Review posts** screen opens on that real queue and approves or rejects them; approved posts appear in renter search with price, facility, gender, renter type, and restriction filters. This is a local development setup, not production authentication or file storage.

Run `npm run build` to check the public and admin frontend builds.

## Matching and dataset import

Renter **My matches** saves a search profile in SQLite. Modes are: find a new owner room/flat/hotel room, join an existing tenant's room, or both. The API filters approved posts by availability, rent, area and eligibility, then ranks compatible posts by facilities and lifestyle. The percentage is an explainable compatibility score, not a trained probability.

The tenant who already has a room uses **Post a room** to advertise a vacant seat, per-seat rent, deposit, utilities and roommate preferences. An admin approves the post in **Live listings** before it can appear in matches. Owners use **Publish listing** for room, flat, hostel or hotel offerings.

CSV examples are in `scripts/listings-template.csv` and `scripts/profiles-template.csv`. Separate multiple facilities with `|`. Validate files first with `python3 scripts/import-data.py --listings path/to/listings.csv --profiles path/to/profiles.csv --dry-run`, then rerun without `--dry-run` to import. Imported listings are approved sample data, so use only reviewed/trusted files. `npm run seed:demo` imports the small example dataset for local testing. Reusing an `id` or `uid` replaces that record.

Saved, dismissed and contacted actions are stored as feedback. Export labelled interactions for later model training with `python3 scripts/export-feedback.py /tmp/flatmate-feedback.csv`. A learned ranking model should wait until there is enough genuine feedback to evaluate; synthetic listings and profiles alone do not supply reliable preference labels. Run `npm run test:matching` for the matching rules.

The current local installation includes a **provisional model trained on simulated renter choices** generated from the imported listings. Rebuild it with `npm run train:demo`. The API blends its ranking with the rule score, while hard eligibility filters always run first. Its displayed reasons are explicit preference matches, not a full explanation of the learned weights. Synthetic holdout metrics only measure how well it reproduces simulated choices.

When genuine feedback reaches at least 50 interactions from 10 renters, including 10 positive and 10 dismissed examples, run `npm run export:feedback` followed by `npm run train:ranker`. The trainer splits by renter so holdout renters are separate from training renters. It saves weights and evaluation metadata in `server/data/matching-model.json`; restart the API to load it. Real feedback training replaces the provisional model. Both model and database stay local and are ignored by Git.

## Renter profile and recommendation UI

In the client app, sign in with a local name and email at `/login`. New renters then land on `/matches` to create a profile with search mode, area, budget, occupation, student institute (when applicable), facilities and living preferences. Saving the profile immediately shows ranked recommendations. Returning renters see fresh results from their saved profile and can edit it. The renter dashboard previews the top three matches and links to the full results.

## Demo listings and account choice

The API adds eight curated showcase listings on startup when their IDs are missing: owner rooms/flats and existing-room roommate posts in Savar, Mirpur and Mohammadpur. Run `npm run seed:showcase` to add them to an already-running database. This does not overwrite existing posts. The imported 500-listing CSV remains separate.

The public sign-in page asks whether the visitor is a renter or owner. Renters enter a local name and email, then create their search profile and see recommendations. Owners use the same app and go to their owner dashboard to publish a listing and track its review status. These local identities are for development only and do not verify email ownership. Area and institute fields offer common suggestions while allowing custom text.

## UI integration

The public app uses the photo-based homepage from the newer FlatMate BD UI, with a shared visual treatment for renter and owner dashboards, matching, publishing and admin moderation. The owner flow remains inside the public app. Authentication, listing approval, search profiles, matching and feedback continue to use the existing local API and SQLite; Firebase is not required.

The public feed displays approved API records only, refreshes every 30 seconds and when the browser regains focus, and reports loading or connection errors. Advanced filters can be expanded above the results. Room details show rent basis, deposit, utilities and contact information when supplied. Sample listings seeded by the API remain demo data.

## Workflow and model audit — 5 December 2026

Browser checks used fictional accounts and a separate SQLite database. Checked renter sign-in, matching profile save, recommendation detail navigation, Save and Dismiss after reload, empty search/filter reset, renter post submission, dashboard review status, admin login/approval/rejection validation, owner submission, rejection feedback, account suspension/reactivation, and a 440px mobile owner dashboard. External email/telephone apps and real communication were not invoked. The unused legacy standalone owner app is outside this active public/admin workflow audit.

Fixed encoded email IDs in user-management endpoints, actual workspace moves for role changes, administrator self-lockout actions, admin logout token invalidation, feedback persistence and deduplication, self-post recommendations, conflicting owner facility inputs, invalid listing/model scores, model schema validation, and training/export feature consistency. Saved profile editing now has a cancel action. New feedback stores the ranking inputs at interaction time; legacy feedback without snapshots uses current records when exported.

Run `npm run test:matching`, `npm run test:ml`, `npm run test:approval`, and `npm run build`. The ML tests cover JavaScript/Python inference parity, malformed artifacts, finite scores, feedback snapshots/deduplication, invalid training data rejection, deterministic fitting, and renter-level holdout evaluation. `FLATMATE_API_URL` can point a Vite development app at an isolated test API, and `FLATMATE_MODEL_PATH` can select a test model artifact. Restart the API after changing server code or training a model.

The installed model remains synthetic. A temporary retraining run reproduced precision@3 of 0.858 versus 0.333 for the unranked baseline, using 1,920 training and 480 holdout interactions from 40 held-out fictional renters. These metrics describe simulated choices, not real-world matching accuracy. No genuine feedback records existed in the working database at audit time; feedback collection does not retrain the model automatically.

Remaining product limits: renter/owner identities are local development identities rather than verified production sessions; rejected posts show feedback but have no edit/resubmit action; saved recommendations have no separate saved-items page or undo-dismiss control; only the top 10 matches are returned by default; free-text utilities are displayed but not added to the rent-only eligibility budget. Local identity checks are not production access controls. These limits should be addressed before a public launch. Visual checks are representative and do not certify every browser, screen size or assistive technology.
