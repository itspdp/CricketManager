# Zero-Cost Production Deployment Guide

## 1. Extract All Zip Chunks
Extract all 12 `cricpulse-*.zip` archives into the same parent directory. Every archive shares the `cricpulse-os/` root folder, so they merge cleanly into a single project directory.

## 2. Instant Local Testing (Zero Accounts Needed)
CricPulse OS uses native browser ES Modules plus a built-in LocalStorage + BroadcastChannel Realtime adapter:
- Using Vite: `cd cricpulse-os && npm install && npm run dev`
- Or using Python 3 (zero Node needed): `cd cricpulse-os && python -m http.server 8080`
- Run unit tests: `npm test` (or `node --test tests/cricket-engine.test.mjs`)

Open `http://localhost:5173` (or `:8080`) in Tab 1 and `http://localhost:5173/obs.html?mode=ticker&match=m_live_01` in Tab 2 to watch live cross-tab OBS sync!

## 3. $0/Month Production Cloud (Supabase + Cloudflare Pages)
1. Create a free Supabase project (no credit card required).
2. Execute SQL files in order inside Supabase SQL Editor:
   - `supabase/migrations/001_schema.sql`
   - `supabase/migrations/002_rls_policies.sql`
   - `supabase/migrations/003_stat_views_and_rpc.sql`
   - `supabase/seed.sql` (optional demo data)
3. Enable Realtime on `auction_live` and `live_match_snapshot` in Supabase Database -> Replication.
4. Connect your GitHub repo to Cloudflare Pages (`npm run build`, output `dist`) and add the env vars from `.env.example`.
5. Add `APP_HEALTH_URL` secret in GitHub Actions so `.github/workflows/keep-alive.yml` prevents free-tier database pause.
