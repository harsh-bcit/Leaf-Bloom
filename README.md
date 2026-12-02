# Leaf & Bloom

React Native for Web price board for the markets of Gurgaon district, Haryana. The Node backend reads stored Gurgaon district-average prices and checks data.gov.in for newer ones (`DATAGOV_API_KEY` in `.env`).

## Run locally

Install dependencies with `npm install`. Run `npm start` to build and serve the frontend and API together at http://localhost:4173. On Windows PowerShell you can use `npm.cmd start`.

For development with hot reload, run `npm run web` and use the URL Expo prints. The Gurgaon API is available at the same origin in both modes.

## How prices work

- **Seed:** `data/gurgaon-seed.json` is built from the Agmarknet Gurgaon report for November 2026 (`data/source/gurgaon-nov-2026.csv`) by `python3 scripts/build-gurgaon-seed.py`. These are district weighted-average modal prices in Rs/Quintal; the API converts to Rs/kg (÷ 100). It is the only historical source.
- **Live board:** one card per vegetable showing its newest stored price. No dates or "live/last available" labels are shown; the price stays until a newer valid one is stored.
- **Updates:** `gurgaon-update.mjs` fetches Gurgaon rows from data.gov.in, drops invalid rows (zero, empty, non-numeric, future dates, other districts, vegetables not on the board) and only appends a district point whose date is newer than the stored latest date (simple mean of the reporting Gurgaon mandis' modal prices, with the mandi count recorded). Stored records are never edited or deleted. Individual mandi prices go in separate per-mandi series and never mix with the district series.
- **Graph:** the last 30 days of real records (counted back from the newest record). Dates with no record are left blank.
- **Persistence on Vercel:** the function filesystem is read-only, so updates are saved to Upstash Redis (Vercel Marketplace → Storage → Upstash Redis; it injects `KV_REST_API_URL` / `KV_REST_API_TOKEN`). Without it the site serves the seed read-only and no updates are saved. Locally, updates go to `data/gurgaon-store.json` (git-ignored).
- **Refresh triggers:** `/api/gurgaon` checks data.gov.in at most every 30 minutes, and a Vercel cron calls `/api/gurgaon/refresh` twice a day (set `CRON_SECRET` in Environment Variables).

## Deploy on Vercel

Vercel does not run `server.js`; the functions in `api/gurgaon/` reuse `gurgaon-api.mjs`. Add `DATAGOV_API_KEY` and `CRON_SECRET` under Project Settings, Environment Variables, connect an Upstash Redis store to the project, then redeploy. Test `https://your-site.vercel.app/api/gurgaon`.
