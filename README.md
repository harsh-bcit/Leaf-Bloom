# Leaf & Bloom

The repository contains two independently buildable Expo web apps connected to the same Supabase project.

| Vercel project | Root directory | Build command | Output |
| --- | --- | --- | --- |
| leaf-bloom-mandi | mandi | npm run build | dist |
| leaf-bloom-retailer | retailer | npm run build | dist |

## Local development

Run the following in separate PowerShell terminals from the repository root.

~~~powershell
cd mandi
npm.cmd ci
npm.cmd run web
~~~

~~~powershell
cd retailer
npm.cmd ci
npm.cmd run web
~~~

Open the Mandi board at http://localhost:8081 and the public grocery shop at http://localhost:8082. Both servers must be running for local shopping. Build either app with npm.cmd run build inside its directory.

## Applications

Mandi owns prices, graphs, merchant and owner screens, admin, and the backend API. Its public board uses government prices. Retailer shows consumer prices even before login. The shop forwards only catalog and order requests to Mandi. The backend rechecks consumer identity and prices when an order is submitted. Order history and tracking continue to use the existing Supabase permissions.

Guests can browse and search. Adding a product prompts consumer login and resumes checkout with the selected product. No order is placed until the consumer explicitly confirms it. Carts are scoped to the signed-in user. Sessions are separate on the two web origins.

## Configuration and release

Import the same GitHub repository twice using the project settings above. Both roots have their own lockfile and Vercel configuration. Release Mandi before Retailer so the catalog endpoint exists. If the assigned production domains differ from the names above, update the retailer API rewrites and Mandi legacy retailer redirect in their respective vercel.json files. Set EXPO_PUBLIC_RETAILER_URL on Mandi for its in-app redirect. Retailer preview deployments use the configured Mandi destination too. Point preview rewrites at a staging backend if production orders are undesirable.

Configure EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY on both projects for the same Supabase project. Only Mandi needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and DATAGOV_API_KEY. Never put service-role or government API keys in EXPO_PUBLIC variables. Both local .env files are ignored by Git.

Allow the retailer origin and local development URL in Supabase Auth redirect settings for email confirmation and password resets. Keep existing database policies, users, roles, orders and scheduled Edge Functions in the same project.
