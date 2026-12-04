# Leaf & Bloom

Gurgaon Mandi Price Tracking Platform.

## Technology Stack

- Expo / React Native Web
- Node.js backend
- Supabase PostgreSQL
- Supabase Authentication
- Supabase Edge Functions
- Supabase Cron
- Data.gov.in and Agmarknet

## Local Development

npm install
npm run web

## Production Build

npm run build

## Data Sources

Historical district prices are imported from
official Agmarknet CSV reports.

Live market prices are fetched from Data.gov.in
every 30 minutes using Supabase Edge Functions.

## Pricing

Guest: Original government modal price.
Merchant: Government price + merchant markup.
Consumer: Government price + consumer markup.
Owner: All three prices and pricing controls.

## Price Calculation

Original modal prices are stored in INR/quintal
and converted to INR/kg by dividing by 100.

Monthly averages use available daily prices.
Arrival quantity is not used for calculations.

District and mandi-level price histories are
maintained separately.

## Synchronization

Automatic synchronization runs every 30 minutes.

The Owner can also trigger manual synchronization
without resetting the automatic schedule.

Synchronization history is stored in Supabase.

## Deployment

Frontend and backend are deployed on Vercel.
Database and scheduled synchronization run on
Supabase.

No local price files or Redis storage are required.