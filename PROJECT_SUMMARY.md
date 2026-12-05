# FlatMate BD — current project summary

FlatMate BD uses React, TypeScript and Vite for its public and admin apps, a local Node.js HTTP API, and SQLite persistence. Firebase is not used by the active application.

- The public app includes renter and owner sign-in, approved-listing search, rental details, publishing, dashboards, matching preferences and recommendations.
- The admin app supports password sign-in, pending-post review, rejection feedback and account management.
- Matching applies eligibility rules first, then optionally blends a logistic ranker with the preference score. The installed local model is synthetic; real-user accuracy has not been established.
- Feedback persists in SQLite. Export and retraining are explicit commands; model and database files remain local and ignored by Git.
- The original pure TypeScript matching/property utilities and their tests remain as reference code; the active API ranker lives in `server/`.
- There is no booking/payment flow, edit/resubmit flow, verified renter/owner authentication, or production hosting configuration.

See [README.md](README.md) for setup, commands, the workflow/model audit and current limitations. See [deployment notes](docs/deployment.md) before considering hosting. Earlier Firebase implementations remain available in Git history.
