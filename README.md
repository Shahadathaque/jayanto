# FlatMate BD — local development

Requires Node.js 24 or newer. Run `npm run setup` once, then start three terminals:

```sh
npm run dev:api
npm run dev:client
npm run dev:admin
```

Open the public app at http://localhost:5173 for both renters and owners. Owners sign in there and use `/owner` and `/owner/post`. The separate admin app is at http://localhost:5175. The API uses SQLite at `server/data/flatmate.sqlite` and listens on `127.0.0.1:3001`. The repository includes a SQLite snapshot; the database is also created automatically if it is missing. No Firebase project or environment variables are needed.

On a fresh database, open the admin app and create the first administrator with your own email and password. You can also create or reset it from the terminal with `npm run create-admin`. Renter and owner sign-in use a local name and email form in the same public app. These local demo identities are for development and do not provide production security.

The owner **Publish a property** form saves property or room details, renter preferences, restrictions, and up to five small photos to SQLite. The renter **Post a room** form saves roommate and sublet posts. Both enter the same pending review queue. The admin **Review posts** screen opens on that real queue and approves or rejects them; approved posts appear in renter search with price, facility, gender, renter type, and restriction filters. This is a local development setup, not production authentication or file storage.

Run `npm run build` to check the public and admin frontend builds.

## Matching and dataset import

Renter **My matches** saves a search profile in SQLite. Modes are: find a new owner room/flat/hotel room, join an existing tenant's room, or both. The API filters approved posts by availability, rent, area and eligibility, then ranks compatible posts by facilities and lifestyle. The percentage is an explainable compatibility score, not a trained probability.

The tenant who already has a room uses **Post a room** to advertise a vacant seat, per-seat rent, deposit, utilities and roommate preferences. An admin approves the post in **Live listings** before it can appear in matches. Owners use **Publish listing** for room, flat, hostel or hotel offerings.

CSV examples are in `scripts/listings-template.csv` and `scripts/profiles-template.csv`. Separate multiple facilities with `|`. Validate files first with `python3 scripts/import-data.py --listings path/to/listings.csv --profiles path/to/profiles.csv --dry-run`, then rerun without `--dry-run` to import. Imported listings are approved sample data, so use only reviewed/trusted files. `npm run seed:demo` imports the small example dataset for local testing. Reusing an `id` or `uid` replaces that record.

Saved, dismissed and contacted actions are stored as feedback. Export labelled interactions for later model training with `python3 scripts/export-feedback.py /tmp/flatmate-feedback.csv`. A learned ranking model should wait until there is enough genuine feedback to evaluate; synthetic listings and profiles alone do not supply reliable preference labels. Run `npm run test:matching` for the matching rules.

The current local installation includes a **provisional model trained on simulated renter choices** generated from the imported listings. Rebuild it with `npm run train:demo`. The API blends its ranking with the rule score, while hard eligibility filters always run first. Its displayed reasons are explicit preference matches, not a full explanation of the learned weights. Synthetic holdout metrics only measure how well it reproduces simulated choices.

When genuine feedback reaches at least 50 interactions from 10 renters, including 10 positive and 10 dismissed examples, run `npm run export:feedback` followed by `npm run train:ranker`. The trainer splits by renter so holdout renters are separate from training renters. It saves weights and evaluation metadata in `server/data/matching-model.json`; restart the API to load it. Real feedback training replaces the provisional model. This private repository includes the model and a SQLite database snapshot.

## Renter profile and recommendation UI

In the client app, sign in with a local name and email at `/login`. New renters then land on `/matches` to create a profile with search mode, area, budget, occupation, student institute (when applicable), facilities and living preferences. Saving the profile immediately shows ranked recommendations. Returning renters see fresh results from their saved profile and can edit it. The renter dashboard previews the top three matches and links to the full results.

## Demo listings and account choice

The API adds eight curated showcase listings on startup when their IDs are missing: owner rooms/flats and existing-room roommate posts in Savar, Mirpur and Mohammadpur. Run `npm run seed:showcase` to add them to an already-running database. This does not overwrite existing posts. The imported 500-listing CSV remains separate.

The public sign-in page asks whether the visitor is a renter or owner. Renters enter a local name and email, then create their search profile and see recommendations. Owners use the same app and go to their owner dashboard to publish a listing and track its review status. These local identities are for development only and do not verify email ownership. Area and institute fields offer common suggestions while allowing custom text.

## Included data in this private repository

- `server/data/flatmate.sqlite` is a consistent snapshot of the local database. It includes owner/renter posts, saved search profiles, users, and review statuses.
- `datasets/flatmate_rental_training_500.csv` is the supplied 500-listing dataset.
- `server/data/synthetic-training.csv` contains the simulated renter choices used for provisional training.
- `server/data/matching-model.json` contains the resulting provisional model weights. The model has not been validated against real renter choices.

New posts and profile edits update the local SQLite file only. To update this GitHub snapshot later, back up the database, commit the changed data files, and push again. Keep the repository private because the database can contain contact and profile information. Dependencies and build output can be regenerated with `npm run setup` and `npm run build`.
