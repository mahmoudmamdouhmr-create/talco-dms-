# Talco DMS (Aconex-style, Arabic RTL)
Postgres (Supabase in prod, embedded PGlite locally), files in Google Drive (primary; >50MB always) / Supabase Storage (small files, 800MB budget) / local disk (dev).
Run locally: npm i && npm start. Tests: node test.js ; node test-adapters.js (stubbed Drive/Supabase; real services NOT yet tested).
Env (prod): DATABASE_URL, SUPABASE_URL, SUPABASE_SERVICE_KEY, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, PUBLIC_URL, NODE_ENV=production. See render.yaml.
Drive accounts: admin clicks 'التخزين > ربط حساب Google Drive' (OAuth, scope drive.file); click again to add a 2nd account (uploads go to the first with space).
Backups: nightly JSON export of all tables uploaded to Drive (keeps 14); admin can download /api/backup. Keep-awake pinger (e.g. UptimeRobot) hits /healthz.
Seed users: node seed.js users.json. Domain: attach in Render dashboard; app uses relative URLs and PUBLIC_URL for OAuth redirect.
