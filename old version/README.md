# Leaf & Bloom

React Native for Web price board for the markets of Gurgaon district, Haryana. The Node backend queries data.gov.in and MandiBhavAajKa with the keys in `.env` (`DATAGOV_API_KEY` and `MANDI_API_KEY`). Search, the ticker, and the detail view use the returned market records.

## Run locally

Install dependencies with `npm install`. Run `npm start` to build and serve the frontend and API together at http://localhost:4173. On Windows PowerShell you can use `npm.cmd start`.

For development with hot reload, run `npm run web` and use the URL Expo prints. The Gurgaon API is available at the same origin in both modes.

Each quote has a source and market date. The board displays ₹/kg when the provider identifies the currency and unit. Historical charts use available observations for the same source, market, commodity, variety, grade and unit. The local JSON feed at `/api/gurgaon` includes the original record for inspection.

## Deploy on Vercel

Vercel does not run `server.js`. The API is served by the functions in `api/gurgaon/`, which reuse `gurgaon-api.mjs`. `.env` is not uploaded, so add `DATAGOV_API_KEY` and `MANDI_API_KEY` under Project Settings, Environment Variables (Production), then redeploy. Test `https://your-site.vercel.app/api/gurgaon`, which should return JSON.

## Archived prices (last available)

`data/mandi_daily_2026.parquet` is the 2026 Agmarknet daily file from Hugging Face (sha256 `3f768db1…ea8fe2`, rows 2026-01-01 to 2026-04-21). `scripts/build-gurgaon-history.py` extracts Haryana, Gurgaon/Gurugram, last 30 days plus the final reported day (2026-03-21 to 2026-04-20, fruit and vegetables only) into `data/gurgaon-history-2026.json`. Prices stay in Rs/Quintal and are converted to ₹/kg in the API.

- Live prices still come from data.gov.in (and MandiBhavAajKa) through `/api/gurgaon`.
- A card is **Live** only when a live feed has a record dated today (India time) for that exact commodity, mandi and district. Otherwise it shows **Last Available**: the newest record for the same commodity and mandi, with its real date. Archive rows are never labelled Live.
- The app re-checks the API every 5 minutes, so a card switches to Live as soon as today's price is published.
- To refresh the archive with a newer file, replace the parquet and run `python3 scripts/build-gurgaon-history.py` (needs `pyarrow` and `pandas`).
