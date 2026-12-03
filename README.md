# Leaf & Bloom

React Native for Web price board for the markets of Gurgaon district, Haryana. The Node backend reads stored Gurgaon district-average prices and checks data.gov.in for newer ones (`DATAGOV_API_KEY` in `.env`).

## Run locally

Install dependencies with `npm install`. Run `npm start` to build and serve the frontend and API together at http://localhost:4173. On Windows PowerShell you can use `npm.cmd start`.

For development with hot reload, run `npm run web` and use the URL Expo prints. The Gurgaon API is available at the same origin in both modes.

## How prices work

- **Seed:** `data/gurgaon-seed.json` is built by `node scripts/build-gurgaon-seed.mjs` from the Agmarknet Gurgaon reports in `data/source/` (vegetables and fruits, 1 Apr to 30 Nov 2026, plus the November vegetables file, which overlaps and must agree row for row). These are district weighted-average modal prices in Rs/Quintal; the API converts to Rs/kg (÷ 100). They are the only historical source. To add a newer report, drop its CSV into `data/source/`, run the script and redeploy: records already stored are kept, and an official report figure replaces a derived data.gov.in point for the same date.
- **Live board:** one card per vegetable or fruit showing its newest stored price. No dates or "live/last available" labels are shown; the price stays until a newer valid one is stored.
- **Updates:** `gurgaon-update.mjs` fetches Gurgaon rows from data.gov.in, drops invalid rows (zero, empty, non-numeric, future dates, other districts, vegetables not on the board) and only appends a district point whose date is newer than the stored latest date (simple mean of the reporting Gurgaon mandis' modal prices, with the mandi count recorded). Stored records are never edited or deleted. Individual mandi prices go in separate per-mandi series and never mix with the district series.
- **Graph:** the last 30 days of real records (counted back from the newest record). Dates with no record are left blank.
- **Persistence on Vercel:** the function filesystem is read-only, so updates are saved to Upstash Redis (Vercel Marketplace → Storage → Upstash Redis; it injects `KV_REST_API_URL` / `KV_REST_API_TOKEN`). Without it the site serves the seed read-only and no updates are saved. Locally, updates go to `data/gurgaon-store.json` (git-ignored).
- **Refresh triggers:** `/api/gurgaon` checks data.gov.in at most every 30 minutes, and a Vercel cron calls `/api/gurgaon/refresh` once a day (the Hobby plan allows one run per day) (set `CRON_SECRET` in Environment Variables).

## Deploy on Vercel

Vercel does not run `server.js`; the functions in `api/gurgaon/` reuse `gurgaon-api.mjs`. Add `DATAGOV_API_KEY` and `CRON_SECRET` under Project Settings, Environment Variables, connect an Upstash Redis store to the project, then redeploy. Test `https://your-site.vercel.app/api/gurgaon`.
# Leaf-Bloom
