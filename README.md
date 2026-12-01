# Leaf & Bloom

React Native for Web price board for the markets of Gurgaon district, Haryana. The Node backend queries data.gov.in and MandiBhavAajKa with the keys in `.env` (`DATAGOV_API_KEY` and `MANDI_API_KEY`). Search, the ticker, and the detail view use the returned market records.

## Run locally

Install dependencies with `npm install`. Run `npm start` to build and serve the frontend and API together at http://localhost:4173. On Windows PowerShell you can use `npm.cmd start`.

For development with hot reload, run `npm run web` and use the URL Expo prints. The Gurgaon API is available at the same origin in both modes.

Each quote has a source and market date. The board displays ₹/kg when the provider identifies the currency and unit. Historical charts use available observations for the same source, market, commodity, variety, grade and unit. The local JSON feed at `/api/gurgaon` includes the original record for inspection.
