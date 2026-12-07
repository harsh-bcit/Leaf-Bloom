# Release the mandi history integration

Run market-history.sql once in the shared Supabase project's SQL Editor **before** deploying the Mandi app. The same file is safe to rerun. It creates three ordinary, read-only query views and grants SELECT only to the backend service role. It does not import data, update source tables, add frontend policies, or reschedule the sync function.

The last three queries show coverage by winning source, duplicate identities (expect no rows), and conflicts. The identity uses the stored normalized commodity key, reported date, region, mandi, variety and grade. For the legacy Gurgaon sync table, rows without location columns inherit its existing Haryana/Gurgaon scope. Explicit other regions are excluded. Before deploying, confirm that any location-less live rows originate from the Gurgaon-only sync. The two data sources must use the same normalized commodity keys. A different price on a matched day is reported without rewriting either observation. In particular, live rows win even if a reported minimum or maximum is null. If one identity occurs repeatedly within the sync table, its newest fetched entry wins; the historical comparison uses that entry.

Release the Mandi backend and frontend together. Retailer continues to call the shared catalog and order endpoints on Mandi. The standalone /live screen retains its existing direct Data.gov.in today-only behaviour. The historical board, catalog, graphs and order validation use the stored data.

Board previews contain up to 12 observations per series, retailer responses up to two. Raw board previews are shared in server memory for up to 60 seconds, never priced responses. Checkout rereads prices and pricing settings. The chart endpoint loads a single selected mandi series or a separate legacy district series. Monthly values are the arithmetic mean of daily government modal prices in the selected range, converted to ₹/kg and then priced for the caller's role. The Owner/Admin conflict inspector is paginated and uses original ₹/quintal. Existing owner-only date labels and private HTTP cache controls remain in place.

## Local checks

Run node --test supabase/integration/test-api.mjs from the repository root for role, catalog, chart and permission tests. The SQL integration test uses an isolated PostgreSQL-compatible database and loads the actual 5,695 imported observations. Install @electric-sql/pglite in a temporary directory, point PGLITE_MODULE at that installed module, then run node supabase/integration/test-history.mjs. No Supabase credentials are required for either test.

## After release

Compare one known market, variety and grade against the SQL results. Check its Owner chart, Merchant price and Retailer price. Open the Owner or Admin history inspector to review any conflicting government reports. The import count is the historical source count; the merged count depends on current synchronized observations.
