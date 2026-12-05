# Standalone Tournament Selector — Frontend

This branch uses the existing selector interface without Globus login. Tournament schedules come from the standalone backend's direct room adapters.

## Development

1. Run the backend from the standalone branch.
2. Set `VITE_API_BASE_URL` to that backend's URL. Local development defaults to `http://localhost:8000`.
3. Run `npm install` and `npm run dev`.

The frontend does not fall back to the production backend. This branch is not deployed to production.