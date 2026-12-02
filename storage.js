// File storage adapters. Routing: size > SUPABASE_MAX (50MB) or Supabase not configured -> Drive; no cloud configured -> local disk (dev/tests/self-host).
// Drive: OAuth refresh tokens (scope drive.file) in env DRIVE_ACCOUNTS = JSON [{"name":"a","client_id":"..","client_secret":"..","refresh_token":"..","folder_id":".."}].
// Several Drive accounts can be listed; uploads go to the first with enough free space.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { Readable } = require('stream');
const { DATA, q } = require('./db');
const SUPA = process.env.SUPABASE_URL && (process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_KEY_1), BUCKET = process.env.SUPABASE_BUCKET || 'dms';
const SUPA_MAX = 50 * 1024 * 1024, SUPA_BUDGET = +(process.env.SUPABASE_BUDGET_BYTES || 800 * 1024 * 1024);
const ENV_DRIVE = (() => { try { return JSON.parse(process.env.DRIVE_ACCOUNTS || '[]'); } catch { return []; } })();
const GC = { client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET };
const driveAccounts = async () => [...ENV_DRIVE, ...(GC.client_id ? (await q('SELECT name,refresh_token,folder_id FROM drive_accounts ORDER BY id')).map(r => ({ ...GC, ...r })) : [])];
const tokens = {};
async function driveToken(a) {
  const t = tokens[a.name]; if (t && t.exp > Date.now() + 60000) return t.v;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: a.client_id, client_secret: a.client_secret, refresh_token: a.refresh_token, grant_type: 'refresh_token' }) });
  const j = await r.json(); if (!r.ok) throw new Error('Drive auth failed: ' + (j.error || r.status));
  tokens[a.name] = { v: j.access_token, exp: Date.now() + j.expires_in * 1000 }; return j.access_token;
}
async function driveFree(a) { const r = await fetch('https://www.googleapis.com/drive/v3/about?fields=storageQuota', { headers: { Authorization: 'Bearer ' + await driveToken(a) } });
  const j = await r.json(); const q = j.storageQuota || {}; return q.limit ? q.limit - q.usage : Infinity; }
async function drivePut(f) {
  let acc = null; for (const a of await driveAccounts()) { if (await driveFree(a) > f.size + 50e6) { acc = a; break; } }
  if (!acc) throw new Error('مساحة Google Drive ممتلئة');
  const auth = { Authorization: 'Bearer ' + await driveToken(acc) };
  const meta = { name: crypto.randomBytes(8).toString('hex') + '-' + f.name, ...(acc.folder_id && { parents: [acc.folder_id] }) };
  const init = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id', { method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json', 'X-Upload-Content-Length': String(f.size) }, body: JSON.stringify(meta) });
  if (!init.ok) throw new Error('Drive init failed ' + init.status);
  const up = await fetch(init.headers.get('location'), { method: 'PUT', headers: { 'Content-Length': String(f.size) }, body: fs.createReadStream(f.path), duplex: 'half' });
  const j = await up.json(); if (!up.ok) throw new Error('Drive upload failed ' + up.status);
  return { backend: 'drive', key: acc.name + ':' + j.id };
}
async function driveGet(key) {
  const [name, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)]; const a = (await driveAccounts()).find(x => x.name === name); if (!a) throw new Error('حساب Drive غير مضبوط');
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, { headers: { Authorization: 'Bearer ' + await driveToken(a) } });
  if (!r.ok) throw new Error('Drive download failed ' + r.status); return Readable.fromWeb(r.body);
}
const _k = process.env.SUPABASE_SERVICE_KEY || ((process.env.SUPABASE_KEY_1 || '') + (process.env.SUPABASE_KEY_2 || ''));
// legacy service_role keys are JWTs (send as Bearer too); new sb_secret_ keys go in apikey only
const sH = _k.startsWith('eyJ') ? { Authorization: 'Bearer ' + _k, apikey: _k } : { apikey: _k };
async function supaPut(f) {
  const key = crypto.randomBytes(16).toString('hex');
  const r = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${BUCKET}/${key}`, { method: 'POST', headers: { ...sH, 'Content-Type': f.mime || 'application/octet-stream', 'Content-Length': String(f.size) }, body: fs.createReadStream(f.path), duplex: 'half' });
  if (!r.ok) throw new Error('Supabase upload failed ' + r.status); return { backend: 'supabase', key };
}
async function supaGet(key) { const r = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${BUCKET}/${key}`, { headers: sH }); if (!r.ok) throw new Error('Supabase download failed'); return Readable.fromWeb(r.body); }
function localPut(f) { const key = crypto.randomBytes(16).toString('hex'); fs.copyFileSync(f.path, path.join(DATA, 'files', key)); return { backend: 'local', key }; }

async function backupToDrive(name, text) {
  const a = (await driveAccounts())[0]; if (!a) return false; const auth = { Authorization: 'Bearer ' + await driveToken(a) };
  const boundary = 'b' + crypto.randomBytes(8).toString('hex'); const meta = { name, ...(a.folder_id && { parents: [a.folder_id] }) };
  const body = `--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${text}\r\n--${boundary}--`;
  const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { ...auth, 'Content-Type': 'multipart/related; boundary=' + boundary }, body });
  if (!r.ok) throw new Error('Drive backup failed ' + r.status);
  // keep the newest 14 backups
  const lq = encodeURIComponent("name contains 'talco-backup-' and trashed=false");
  const l = await (await fetch(`https://www.googleapis.com/drive/v3/files?q=${lq}&orderBy=createdTime desc&fields=files(id)`, { headers: auth })).json();
  for (const f of (l.files || []).slice(14)) await fetch('https://www.googleapis.com/drive/v3/files/' + f.id, { method: 'DELETE', headers: auth });
  return true;
}
// f = {path, name, size, mime}; supaUsed = bytes currently on Supabase
async function put(f, supaUsed = 0) {
  let r;
  const hasDrive = (await driveAccounts()).length > 0;
  if (hasDrive && (f.size > SUPA_MAX || !SUPA)) r = await drivePut(f);
  else if (SUPA && f.size <= SUPA_MAX && supaUsed + f.size < SUPA_BUDGET) r = await supaPut(f);
  else if (hasDrive) r = await drivePut(f);
  else if (process.env.NODE_ENV === 'production' && !process.env.ALLOW_LOCAL) throw new Error('لا يوجد تخزين سحابي مضبوط');
  else r = localPut(f);
  fs.unlink(f.path, () => {}); return r;
}
async function get(v) {
  if (v.backend === 'drive') return driveGet(v.storage_key);
  if (v.backend === 'supabase') return supaGet(v.storage_key);
  return fs.createReadStream(path.join(DATA, 'files', v.storage_key));
}
async function remove(v) {
  if (v.backend === 'drive') {
    const key = v.storage_key, name = key.slice(0, key.indexOf(':')), id = key.slice(key.indexOf(':') + 1); const a = (await driveAccounts()).find(x => x.name === name); if (!a) throw new Error('حساب Drive غير مضبوط');
    const r = await fetch('https://www.googleapis.com/drive/v3/files/' + id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + await driveToken(a) } }); if (!r.ok && r.status !== 404) throw new Error('Drive delete failed ' + r.status); return;
  }
  if (v.backend === 'supabase') { const r = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${BUCKET}/${v.storage_key}`, { method: 'DELETE', headers: sH }); if (!r.ok && r.status !== 404) throw new Error('Supabase delete failed ' + r.status); return; }
  fs.rmSync(path.join(DATA, 'files', v.storage_key), { force: true });
}
module.exports = { driveAccounts, put, get, remove, backupToDrive, config: async () => ({ drive_accounts: (await driveAccounts()).length, supabase: !!SUPA }), GC, driveToken };
