// Postgres everywhere: real Postgres (Supabase) when DATABASE_URL is set, embedded PGlite for local dev/tests.
const fs = require('fs'), path = require('path');
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(path.join(DATA, 'files'), { recursive: true }); fs.mkdirSync(path.join(DATA, 'tmp'), { recursive: true });
let run, tx, raw;
if (process.env.DATABASE_URL || process.env.DB_HOST) {
  const { Pool } = require('pg');
  const pool = new Pool({ ...(process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL } : { host: process.env.DB_HOST, port: +(process.env.DB_PORT || 5432), user: process.env.DB_USER || 'postgres', password: process.env.DB_PASSWORD, database: process.env.DB_NAME || 'postgres' }), ssl: { rejectUnauthorized: false }, max: 5 });
  run = async (s, p) => (await pool.query(s, p)).rows;
  tx = async fn => { const c = await pool.connect(); try { await c.query('BEGIN'); const r = await fn(async (s, p) => (await c.query(s, p)).rows); await c.query('COMMIT'); return r; } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); } };
  raw = s => pool.query(s);
} else {
  const { PGlite } = require('@electric-sql/pglite'); const lite = new PGlite(path.join(DATA, 'pg'));
  run = async (s, p) => (await lite.query(s, p)).rows;
  tx = fn => lite.transaction(t => fn(async (s, p) => (await t.query(s, p)).rows));
  raw = s => lite.exec(s);
}
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users(id SERIAL PRIMARY KEY, username TEXT NOT NULL, full_name TEXT NOT NULL, password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN('admin','doc_controller','engineer','viewer')), active INTEGER NOT NULL DEFAULT 1, created_at TIMESTAMPTZ DEFAULT now());
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_ip TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower ON users(lower(username));
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS projects(id SERIAL PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, client TEXT, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS folders(id SERIAL PRIMARY KEY, project_id INTEGER NOT NULL REFERENCES projects(id), parent_id INTEGER REFERENCES folders(id), name TEXT NOT NULL, sort INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS counters(project_id INTEGER, type TEXT, n INTEGER DEFAULT 0, PRIMARY KEY(project_id,type));
CREATE TABLE IF NOT EXISTS documents(id SERIAL PRIMARY KEY, project_id INTEGER NOT NULL REFERENCES projects(id), folder_id INTEGER REFERENCES folders(id),
  code TEXT UNIQUE NOT NULL, type TEXT NOT NULL, title TEXT NOT NULL, discipline TEXT, description TEXT, status TEXT NOT NULL DEFAULT 'draft',
  current_rev INTEGER NOT NULL DEFAULT 0, reviewer_id INTEGER REFERENCES users(id), created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS versions(id SERIAL PRIMARY KEY, document_id INTEGER NOT NULL REFERENCES documents(id), rev INTEGER NOT NULL,
  original_name TEXT NOT NULL, backend TEXT NOT NULL DEFAULT 'local', storage_key TEXT NOT NULL, size BIGINT, mime TEXT, note TEXT,
  uploaded_by INTEGER NOT NULL REFERENCES users(id), created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS reviews(id SERIAL PRIMARY KEY, document_id INTEGER NOT NULL REFERENCES documents(id), rev INTEGER,
  reviewer_id INTEGER NOT NULL REFERENCES users(id), decision TEXT NOT NULL, comment TEXT, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS notifications(id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), message TEXT NOT NULL, document_id INTEGER, read INTEGER DEFAULT 0, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS audit(id SERIAL PRIMARY KEY, user_id INTEGER, action TEXT NOT NULL, detail TEXT, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS drive_accounts(id SERIAL PRIMARY KEY, name TEXT UNIQUE NOT NULL, email TEXT, refresh_token TEXT NOT NULL, folder_id TEXT, created_at TIMESTAMPTZ DEFAULT now());
CREATE INDEX IF NOT EXISTS idx_docs_proj ON documents(project_id, folder_id);
CREATE INDEX IF NOT EXISTS idx_versions_doc ON versions(document_id);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, id);
CREATE INDEX IF NOT EXISTS idx_reviews_doc ON reviews(document_id);
CREATE OR REPLACE FUNCTION ar_norm(t text) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT regexp_replace(translate(lower(coalesce(t,'')), 'أإآٱةى٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', 'ااااهي01234567890123456789'), '[\u064B-\u0652\u0640\u0670]', '', 'g') $$;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS response TEXT NOT NULL DEFAULT '';
ALTER TABLE documents ADD COLUMN IF NOT EXISTS submitted_at DATE;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS due_at DATE;
ALTER TABLE versions ADD COLUMN IF NOT EXISTS response TEXT NOT NULL DEFAULT '';
ALTER TABLE versions ADD COLUMN IF NOT EXISTS submitted_at DATE;
ALTER TABLE versions ADD COLUMN IF NOT EXISTS responded_at DATE;
ALTER TABLE versions ADD COLUMN IF NOT EXISTS ref TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS approval_at DATE;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS rejection_at DATE;
ALTER TABLE versions ADD COLUMN IF NOT EXISTS approval_at DATE;
ALTER TABLE versions ADD COLUMN IF NOT EXISTS rejection_at DATE;
ALTER TABLE versions ADD COLUMN IF NOT EXISTS src_name TEXT;
ALTER TABLE versions ADD COLUMN IF NOT EXISTS src_backend TEXT;
ALTER TABLE versions ADD COLUMN IF NOT EXISTS src_key TEXT;
ALTER TABLE versions ADD COLUMN IF NOT EXISTS src_size BIGINT;
ALTER TABLE versions ADD COLUMN IF NOT EXISTS src_mime TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS deleted_by INTEGER;
ALTER TABLE folders ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE folders ADD COLUMN IF NOT EXISTS deleted_by INTEGER;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS system TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS location TEXT;
CREATE TABLE IF NOT EXISTS systems(id SERIAL PRIMARY KEY, project_id INTEGER NOT NULL REFERENCES projects(id), name TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0, UNIQUE(project_id, name));
UPDATE versions v SET response=d.response FROM documents d WHERE d.id=v.document_id AND v.response='' AND d.response<>'' AND v.id=(SELECT MAX(id) FROM versions WHERE document_id=d.id);
ALTER TABLE projects ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE folders ADD COLUMN IF NOT EXISTS key TEXT;
UPDATE documents SET discipline = CASE discipline WHEN 'Architectural' THEN 'معماري' WHEN 'Structural' THEN 'إنشائي' WHEN 'Mechanical' THEN 'ميكانيكا' WHEN 'Electrical' THEN 'كهرباء' WHEN 'Civil' THEN 'مدني' WHEN 'General' THEN 'عام' ELSE discipline END WHERE discipline IN ('Architectural','Structural','Mechanical','Electrical','Civil','General');
UPDATE documents d SET folder_id = COALESCE((SELECT s.id FROM folders s WHERE s.parent_id=(SELECT x.id FROM (SELECT id, row_number() OVER (ORDER BY sort, id) rn FROM folders WHERE project_id=d.project_id AND parent_id IS NULL) x WHERE x.rn = (CASE WHEN d.type IN ('SD','DWG') THEN 1 ELSE 2 END)) AND s.name=d.discipline ORDER BY s.id LIMIT 1), (SELECT x.id FROM (SELECT id, row_number() OVER (ORDER BY sort, id) rn FROM folders WHERE project_id=d.project_id AND parent_id IS NULL) x WHERE x.rn = (CASE WHEN d.type IN ('SD','DWG') THEN 1 ELSE 2 END)), d.folder_id) WHERE d.folder_id IS NULL OR d.folder_id IN (SELECT id FROM folders WHERE parent_id IS NULL);
CREATE TABLE IF NOT EXISTS purchase_requests(id SERIAL PRIMARY KEY, project_id INTEGER NOT NULL, number TEXT NOT NULL, category TEXT NOT NULL DEFAULT '', pr_date DATE NOT NULL DEFAULT CURRENT_DATE, requester_id INTEGER, requester_name TEXT, requester_title TEXT, supplier TEXT, manager TEXT, notes TEXT, status TEXT NOT NULL DEFAULT 'draft', items JSONB NOT NULL DEFAULT '[]', created_by INTEGER, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now(), deleted_at TIMESTAMPTZ, deleted_by INTEGER);
CREATE INDEX IF NOT EXISTS pr_project ON purchase_requests(project_id);
ALTER TABLE purchase_requests ADD COLUMN IF NOT EXISTS discipline TEXT;
ALTER TABLE purchase_requests ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE purchase_requests ADD COLUMN IF NOT EXISTS att_backend TEXT;
ALTER TABLE purchase_requests ADD COLUMN IF NOT EXISTS att_key TEXT;
ALTER TABLE purchase_requests ADD COLUMN IF NOT EXISTS att_name TEXT;
ALTER TABLE purchase_requests ADD COLUMN IF NOT EXISTS att_size BIGINT;
ALTER TABLE purchase_requests ADD COLUMN IF NOT EXISTS att_mime TEXT;
CREATE TABLE IF NOT EXISTS pr_versions(id SERIAL PRIMARY KEY, pr_id INTEGER NOT NULL, version INTEGER NOT NULL, data_text TEXT, hash TEXT NOT NULL, prev_hash TEXT NOT NULL DEFAULT '', pdf_hash TEXT, backend TEXT, storage_key TEXT, size BIGINT, created_by INTEGER, created_by_name TEXT, created_at TIMESTAMPTZ DEFAULT now(), deleted_at TIMESTAMPTZ, UNIQUE(pr_id,version));
CREATE TABLE IF NOT EXISTS delivery_notes(id SERIAL PRIMARY KEY, project_id INTEGER NOT NULL, pr_id INTEGER NOT NULL, pr_number TEXT NOT NULL, serial TEXT NOT NULL, material_type TEXT DEFAULT '', dn_date DATE NOT NULL DEFAULT CURRENT_DATE, receiver_name TEXT, receiver_title TEXT, manager TEXT, notes TEXT, status TEXT NOT NULL DEFAULT 'draft', items JSONB NOT NULL DEFAULT '[]', created_by INTEGER, created_at TIMESTAMPTZ DEFAULT now(), updated_at TIMESTAMPTZ DEFAULT now(), deleted_at TIMESTAMPTZ, deleted_by INTEGER, version INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS dn_project ON delivery_notes(project_id);
CREATE INDEX IF NOT EXISTS dn_pr ON delivery_notes(pr_id);
CREATE TABLE IF NOT EXISTS dn_versions(id SERIAL PRIMARY KEY, dn_id INTEGER NOT NULL, version INTEGER NOT NULL, data_text TEXT, hash TEXT NOT NULL, prev_hash TEXT NOT NULL DEFAULT '', pdf_hash TEXT, backend TEXT, storage_key TEXT, size BIGINT, created_by INTEGER, created_by_name TEXT, created_at TIMESTAMPTZ DEFAULT now(), deleted_at TIMESTAMPTZ, UNIQUE(dn_id,version));`;
const ready = raw(SCHEMA);
module.exports = { q: async (s, p) => { await ready; return run(s, p); }, tx: async fn => { await ready; return tx(fn); }, DATA, ready };
