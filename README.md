# Standalone Tournament Selector — Frontend

This branch uses the existing selector interface without Globus login. Tournament schedules come from the standalone backend's direct room adapters.

## Development

1. Run the backend from the standalone branch.
2. Set `VITE_API_BASE_URL` to that backend's URL. Local development defaults to `http://localhost:8000`.
3. Run `npm install` and `npm run dev`.

The frontend does not fall back to the production backend. This branch is not deployed to production.

## Grid limits

The grid panel supports a maximum number of simultaneous tournaments and a maximum buy-in sum per room. The buy-in limit is evaluated in each room's native currency; values are not converted between currencies. For tournaments without a listed duration, the peak-overlap calculation uses the configurable duration estimate (default: 4 hours). Set either limit to 0 to disable it. These settings are stored in the current browser's local storage.
