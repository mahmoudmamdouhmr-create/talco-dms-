// end-to-end smoke test: node test.js
process.env.DATA_DIR = require('fs').mkdtempSync('/tmp/dmstest-');
const app = require('./server'); const assert = require('assert');
const srv = app.listen(0); const base = 'http://localhost:' + srv.address().port; let cookie = '';
const call = async (m, p, body, raw) => { const r = await fetch(base + '/api' + p, { method: m, headers: { ...(body && !raw ? { 'Content-Type': 'application/json' } : {}), cookie }, body: raw ? body : body && JSON.stringify(body) });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0]; return { s: r.status, j: await r.json().catch(() => ({})) }; };
const file = (name, txt) => { const f = new FormData(); f.append('file', new Blob([txt]), name); return f; };
(async () => {
  assert((await call('GET', '/setup')).j.needed);
  await call('POST', '/setup', { username: 'admin', full_name: 'المدير', password: 'adminpass1' });
  assert.equal((await call('POST', '/login', { username: 'admin', password: 'bad' })).s, 401);
  await call('POST', '/login', { username: 'admin', password: 'adminpass1' });
  await call('POST', '/users', { username: 'eng', full_name: 'مهندس', password: 'engpass123', role: 'engineer' });
  await call('POST', '/users', { username: 'view', full_name: 'مطالع', password: 'viewpass12', role: 'viewer' });
  const p = await call('POST', '/projects', { code: 'P01', name: 'مشروع' }); assert(p.j.id);
  const fl = (await call('GET', `/projects/${p.j.id}/folders`)).j; assert(fl.length >= 6);
  const f = file('مخطط.pdf', 'x'); f.append('project_id', p.j.id); f.append('title', 'مخطط أول'); f.append('type', 'SUB'); f.append('folder_id', fl[1].id);
  const d = await call('POST', '/documents', f, true); assert.equal(d.j.code, 'TAL-P01-SUB-0001');
  const g = file('b.pdf', 'y'); g.append('project_id', p.j.id); g.append('title', 't2'); g.append('type', 'SUB');
  assert.equal((await call('POST', '/documents', g, true)).j.code, 'TAL-P01-SUB-0002');
  assert((await call('GET', '/documents?q=' + encodeURIComponent('مخطط'))).j.length >= 1);
  const eng = (await call('GET', '/users')).j.find(u => u.username === 'eng');
  assert.equal((await call('POST', `/documents/${d.j.id}/submit`, { reviewer_id: eng.id })).s, 200);
  // engineer reviews
  cookie = ''; await call('POST', '/login', { username: 'eng', password: 'engpass123' });
  assert.equal((await call('GET', '/notifications')).j.length, 1);
  assert.equal((await call('POST', `/documents/${d.j.id}/review`, { decision: 'rejected' })).s, 400); // needs comment
  assert.equal((await call('POST', `/documents/${d.j.id}/review`, { decision: 'approved' })).s, 200);
  assert.equal((await call('GET', '/documents/' + d.j.id)).j.status, 'approved');
  assert.equal((await call('GET', '/audit')).s, 403);
  // viewer cannot upload
  cookie = ''; await call('POST', '/login', { username: 'view', password: 'viewpass12' });
  const h = file('c.pdf', 'z'); h.append('project_id', p.j.id); h.append('title', 'x'); h.append('type', 'DWG');
  assert.equal((await call('POST', '/documents', h, true)).s, 403);
  assert.equal((await call('GET', '/documents')).s, 200);
  const dl = await fetch(base + '/api/versions/1/download', { headers: { cookie } }); assert.equal(await dl.text(), 'x');
  assert.equal((await fetch(base + '/api/versions/1/download')).status, 401);
  console.log('ALL TESTS PASSED'); srv.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
