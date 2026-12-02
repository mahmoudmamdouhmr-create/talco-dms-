// Full metadata export (all tables as JSON). Used by: nightly in-app job (uploads to Drive), GET /api/backup (admin download), CLI: node backup.js out.json
const { q } = require('./db');
const TABLES = ['users', 'projects', 'folders', 'counters', 'documents', 'versions', 'reviews', 'notifications', 'audit', 'purchase_requests', 'pr_versions', 'delivery_notes', 'dn_versions'];
async function exportAll() { const out = { exported_at: new Date().toISOString() }; for (const t of TABLES) out[t] = await q(`SELECT * FROM ${t}`); return out; }
module.exports = { exportAll };
if (require.main === module) (async () => { const f = process.argv[2] || 'backup.json'; require('fs').writeFileSync(f, JSON.stringify(await exportAll())); console.log('written', f); process.exit(0); })();
