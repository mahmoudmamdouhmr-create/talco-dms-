// Adapter test with a stubbed fetch (no real Drive/Supabase calls): node test-adapters.js
process.env.DATA_DIR = require('fs').mkdtempSync('/tmp/dmsad-');
process.env.DRIVE_ACCOUNTS = JSON.stringify([{ name: 'a', client_id: 'c', client_secret: 's', refresh_token: 'r', folder_id: 'F' }]);
process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_KEY = 'k';
const fs = require('fs'), assert = require('assert'); const calls = [];
global.fetch = async (url, o = {}) => { calls.push(url + ' ' + (o.method || 'GET')); const J = (j, h = {}) => ({ ok: true, status: 200, json: async () => j, headers: { get: k => h[k] } });
  if (url.includes('oauth2')) return J({ access_token: 't', expires_in: 3600 });
  if (url.includes('about')) return J({ storageQuota: { limit: '16106127360', usage: '1000' } });
  if (url.includes('uploadType=resumable')) return J({}, { location: 'https://upload.example/u1' });
  if (url.includes('upload.example')) { if (o.body && o.body.destroy) o.body.destroy(); return J({ id: 'DRIVEID' }); }
  if (url.includes('supabase.co')) return J({}); throw new Error('unexpected ' + url); };
const storage = require('./storage'); const tmp = n => { const p = process.env.DATA_DIR + '/' + n; fs.writeFileSync(p, 'data'); return p; };
(async () => {
  let r = await storage.put({ path: tmp('big'), name: 'big.pdf', size: 60 * 1024 * 1024, mime: 'application/pdf' }); assert.deepEqual(r, { backend: 'drive', key: 'a:DRIVEID' });
  r = await storage.put({ path: tmp('small'), name: 's.pdf', size: 1000, mime: 'application/pdf' }, 0); assert.equal(r.backend, 'supabase');
  r = await storage.put({ path: tmp('s2'), name: 's.pdf', size: 1000, mime: 'application/pdf' }, 900 * 1024 * 1024); assert.equal(r.backend, 'drive'); // supabase budget full -> Drive
  console.log('ADAPTER TESTS PASSED', calls.length, 'stub calls'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
