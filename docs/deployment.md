# Deployment notes

The active application uses a Node.js HTTP API and a persistent SQLite database. A static frontend deployment alone does not provide a working backend. Earlier Firebase/Vercel-only instructions are superseded.

## Local development

Follow the root README. The public app runs at port 5173, the administrator app at 5175, and the API at 3001. Vite proxies `/api` to the API. `FLATMATE_API_URL` overrides that proxy target for development testing.

## Before a public deployment

The current renter/owner sign-in is a local demo identity, and the API is not a production authorization boundary. Implement server-verified sessions and authorization before exposing it publicly. Keep SQLite on persistent storage, configure backups and HTTPS, and route `/api` to the backend through the same origin as each frontend. Configure SPA fallback only for frontend routes, so it cannot swallow API requests.

The API currently binds to `127.0.0.1`. Any hosting arrangement must explicitly account for its bind address and reverse proxy. There is no checked-in automatic deployment configuration for this SQLite architecture.

Run `npm run build`, `npm run test:matching`, `npm run test:ml`, and `npm run test:approval` before releasing. Keep environment files, SQLite databases, admin credentials, feedback exports and model artifacts out of the public repository. Model artifacts must be provisioned privately if ML scoring is desired; without one, matching uses preference rules.
