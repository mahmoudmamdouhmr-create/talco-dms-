const express = require('express'), cookieParser = require('cookie-parser'), multer = require('multer');
const crypto = require('crypto'), path = require('path'), fs = require('fs');
const { q, tx, DATA, ready } = require('./db'); const storage = require('./storage');
const app = express();
app.set('trust proxy', 1);
app.get('/healthz', async (req, res) => { try { await q('SELECT 1'); res.send('ok'); } catch { res.status(500).send('db'); } });
app.use(express.json()); app.use(cookieParser());
// serve the app page pre-compressed (one gzip at boot), everything else static with etags
const zlib = require('zlib'); const PAGE = fs.readFileSync(path.join(__dirname, 'public', 'index.html')); const PAGE_GZ = zlib.gzipSync(PAGE, { level: 9 });
const PAGE_TAG = '"' + crypto.createHash('md5').update(PAGE).digest('hex') + '"';
app.get(['/', '/index.html'], (req, res) => {
  res.set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', ETag: PAGE_TAG, Vary: 'Accept-Encoding' });
  if (req.headers['if-none-match'] === PAGE_TAG) return res.status(304).end();
  if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) { res.set('Content-Encoding', 'gzip'); return res.send(PAGE_GZ); }
  res.send(PAGE);
});
// PWA (manifest, service worker, icons): installable via Add to Home Screen
const __PWA_ICONS = {"180": "iVBORw0KGgoAAAANSUhEUgAAALQAAAC0CAIAAACyr5FlAAABkklEQVR42u3VoQ3CQBSAYY50DUa4ELpADQMg6k6SoHAsUNMJasmNgMXWoBiAhAkYowJbhSv3ff6Su5c/70KKeQVz1kaAOBAH4kAciANxIA7EgTgQB4gDcSAOxIE4EAfiQByIA3GAOBAH4kAciANxIA7EgTgQB4gDcSAOxIE4EAfiQByIA3EgDhAH4kAciANxIA7EgTgQB+WpFnHLw2nbnut/mvu1e4y3t82BbwVxIA4QB+JAHIgDcSAOxIE4EAfioGAhxVzUg3fN5jLsfzvbH++v58fmAHEgDsSBOBAH4kAciANxIA7EAeJAHIgDcSAOxIE4EAfiQBwgDsSBOBAH4kAciANxIA7EAeJAHIgDcSAOxIE4EAfiQByIA8SBOBAH4kAciANxIA7EgThAHIgDcSAOxIE4EAfLFVLMpoDNgTgQB+JAHIgDcSAOxIE4QByIA3EgDsSBOBAH4kAciAPEgTgQB+JAHIgDcSAOxIE4EAeIA3EgDsSBOBAH4kAciANxgDgQB+JAHIgDcSAOxIE4EAd8TawnENpXVNQfAAAAAElFTkSuQmCC", "192": "iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAIAAADdvvtQAAABrUlEQVR42u3VsQnCQBSAYU9cJuCVARcIBFwgckWyQIpYukNWuAVcwcYJHEKwsXUAN0hxnfH7+oPcu5+XkGLeQKmtESAgBISAEBAICAEhIAQEAkJACAgBgYAQEAJCQCAgBISAEBACAgEhIASEgEBACAgBISAQEAJCQAgIBISAEBACQkAgIASEgBAQCAgBISAEBAJCQAgIAYGAEBACYhV2v/W5x2F/Otcrfo+pvb5fHxsIvzAQEAJCQAgIBISAEBACAgEhIASEgBAQlAkp5n++f385NF1VfHweb4/70wYCASEgBISAQEAICAEhIBAQAkJACAgEhIAQEAJCQEaAgBAQAkJAICAEhIAQEAgIASEgBAQCQkAICAGBgBAQAkJACAgEhIAQEAICASEgBISAQEAICAEhIBAQAkJACAgBgYAQEAJCQCAgBISAEBAsCSlmU8AGQkAICAGBgBAQAkJAICAEhIAQEAgIASEgBAQCQkAICAEhIBAQAkJACAgEhIAQEAICASEgBISAQEAICAEhIAQEAkJACAgBgYAQEAJCQCAgBISAEBAICAEhIASEgKDcF3KbEPJkBWg2AAAAAElFTkSuQmCC", "512": "iVBORw0KGgoAAAANSUhEUgAAAgAAAAIACAIAAAB7GkOtAAAF40lEQVR42u3XoRHCMBiG4aaHRVexQSNZAl3VCIboAJ0AwwCZAhQCX1vdOzxLoPEVDTzPBLkv4r0/pJgrAP5PbQIAAQBAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAAAQBAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAAAQBAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABABAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABABAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABAAAAQAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABAAAAQAQAAAEAAABAEAAABAAAAQAgJLtTPB7+uF4Ord2YEXX4Tk9XnZwAQAgAAAIAAACAIAAACAAAAgAAAIAgAAAIAAACAAAAgCAAAAgAAAIAAACAIAAACAAAAgAgAAAIAAACAAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAAIAAACAAAAgCAAAAgAAAIAAACAIAAACAAAHwLKWYrUITLvWsO+40/cpnfY7r5LFwAAAgAAAIAgAAAIAAACAAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAACAAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAAIAAACAAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAACAAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAAIAAACAAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAACIAJAAQAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAAAQAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAAAQAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAABAAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAABAAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABAAAAQBgDSHFbAUAFwAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAAIAAACAAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAACAAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAAIAAACAAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAACAAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAAIAAACAAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAAIAAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAAIAAACAAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAAIAAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAAIAAACAAAAgCAAAAgAAAIAAACAIAAACAAAAgAAAIAgAAAIAAAAmACAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAABAAAAQAAAEAQAAAEAAABAAAAQBAAAAQAAAEAAABAEAAABAAAAEAQAAAEAAABAAAAQBAAAAQAADK8gEuIhNyuAy7NAAAAABJRU5ErkJggg=="};
const __PWA_MANIFEST = "{\"name\": \"Talco DMS\", \"short_name\": \"Talco DMS\", \"start_url\": \"/\", \"scope\": \"/\", \"display\": \"standalone\", \"dir\": \"rtl\", \"lang\": \"ar\", \"background_color\": \"#5b2d9e\", \"theme_color\": \"#5b2d9e\", \"icons\": [{\"src\": \"/icon-192.png\", \"sizes\": \"192x192\", \"type\": \"image/png\", \"purpose\": \"any maskable\"}, {\"src\": \"/icon-512.png\", \"sizes\": \"512x512\", \"type\": \"image/png\", \"purpose\": \"any maskable\"}]}";
const __PWA_SW = "const C='shell-v1';self.addEventListener('install',e=>{self.skipWaiting()});self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin)return;if(r.mode==='navigate'){e.respondWith(fetch(r).then(x=>{const c=x.clone();caches.open(C).then(h=>h.put('/__shell',c));return x}).catch(()=>caches.match('/__shell').then(m=>m||new Response('Offline',{status:503}))))}});";
app.get('/manifest.webmanifest', (q, r) => r.type('application/manifest+json').send(__PWA_MANIFEST));
app.get('/sw.js', (q, r) => r.set('Cache-Control', 'no-cache').type('application/javascript').send(__PWA_SW));
for (const [n, s] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) app.get('/' + n, (q, r) => r.set('Cache-Control', 'public, max-age=86400').type('image/png').send(Buffer.from(__PWA_ICONS[s], 'base64')));
app.use(express.static(path.join(__dirname, 'public')));
const one = async (s, p) => (await q(s, p))[0];
const DOCT = ['SD', 'MS', 'BA', 'MIR', 'WIR', 'SAMPLE'];
const autoFolder = async (pid, type, disc) => {
  const t = type === 'DWG' ? 'SD' : type;
  const key = DOCT.includes(t) ? 'T:' + t : ['RPT', 'CON', 'TND'].includes(t) ? t : 'other';
  const node = await one('SELECT id FROM folders WHERE project_id=$1 AND key=$2 ORDER BY id LIMIT 1', [pid, key]); if (!node) return null;
  const sub = disc ? await one('SELECT id FROM folders WHERE parent_id=$1 AND name=$2 ORDER BY id LIMIT 1', [node.id, disc]) : null;
  return (sub || node).id;
};
const SUBTREE = n => `(WITH RECURSIVE s AS (SELECT id FROM folders WHERE id=${n} UNION ALL SELECT f.id FROM folders f JOIN s ON f.parent_id=s.id) SELECT id FROM s)`;

// ---------- helpers ----------
const hash = (pw, salt = crypto.randomBytes(16).toString('hex')) => salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex');
const verify = (pw, h) => { const [s, x] = h.split(':'); const y = crypto.scryptSync(pw, s, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(x, 'hex'), Buffer.from(y, 'hex')); };
const audit = (uid, action, detail, qq = q) => qq('INSERT INTO audit(user_id,action,detail) VALUES($1,$2,$3)', [uid, action, detail || null]);
const notify = (uid, message, docId) => q('INSERT INTO notifications(user_id,message,document_id) VALUES($1,$2,$3)', [uid, message, docId || null]);
const TYPES = { SD: 'مخططات تنفيذية', MS: 'اعتماد مواد', BA: 'اعتماد براند', MIR: 'طلب فحص مواد', WIR: 'طلب فحص أعمال', SAMPLE: 'عينة', RPT: 'تقرير', CON: 'عقد', TND: 'تندر', OTH: 'ملفات أخرى', DWG: 'مخطط', SUB: 'اعتماد', COR: 'مراسلة', PHO: 'صورة' };
const ACTIVE = ['SD', 'MS', 'BA', 'MIR', 'WIR', 'SAMPLE', 'RPT', 'CON', 'TND', 'OTH'];
const RESPONSES = ['', 'submitted', 'A', 'B', 'C', 'D']; // '' = not submitted, A approved, B approved with comments, C revise and resubmit, D rejected
const DISCIPLINES = ['معماري', 'إنشائي', 'كهرباء', 'ميكانيكا', 'مدني', 'عام'];
const DISC_EN = { Architectural: 'معماري', Structural: 'إنشائي', Mechanical: 'ميكانيكا', Electrical: 'كهرباء', Civil: 'مدني', General: 'عام' };
const CAN_UPLOAD = ['admin', 'doc_controller', 'engineer'];

const SC = new Map(); // short in-memory session cache: saves a DB round trip on every request
const auth = async (req, res, next) => {
  try {
    const t = req.cookies.sid; if (!t) return res.status(401).json({ error: 'سجل الدخول أولاً' });
    const hit = SC.get(t); if (hit && hit.exp > Date.now()) { req.user = hit.u; return next(); }
    const u = await one(`SELECT u.id,u.username,u.full_name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=$1 AND s.expires_at>$2 AND u.active=1`, [t, Date.now()]);
    if (!u) return res.status(401).json({ error: 'انتهت الجلسة' });
    SC.set(t, { u, exp: Date.now() + 20000 }); if (SC.size > 500) SC.clear(); req.user = u; next();
  } catch (e) { next(e); }
};
const need = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'لا تملك صلاحية لهذا الإجراء' });
const wrap = fn => async (req, res) => { try { await fn(req, res); } catch (e) { console.error(e); if (!res.headersSent) res.status(400).json({ error: /duplicate key|unique/i.test(e.message) ? 'القيمة مكررة' : e.message }); } };

app.get('/api/setup', wrap(async (req, res) => res.json({ needed: (await one('SELECT COUNT(*)::int c FROM users')).c === 0 })));
app.post('/api/setup', wrap(async (req, res) => {
  if ((await one('SELECT COUNT(*)::int c FROM users')).c) return res.status(403).json({ error: 'تم الإعداد مسبقاً' });
  const { username, full_name, password } = req.body;
  if (!username || !full_name || !password || password.length < 8) return res.status(400).json({ error: 'البيانات ناقصة (كلمة المرور 8 أحرف على الأقل)' });
  await q('INSERT INTO users(username,full_name,password_hash,role) VALUES($1,$2,$3,$4)', [username, full_name, hash(password), 'admin']);
  await audit(null, 'setup', username); res.json({ ok: true });
}));

// ---------- auth ----------
const attempts = new Map();
app.post('/api/login', wrap(async (req, res) => {
  const { username, password } = req.body; const k = req.ip + (username || '');
  const a = attempts.get(k) || { n: 0, t: Date.now() };
  if (a.n >= 8 && Date.now() - a.t < 600000) return res.status(429).json({ error: 'محاولات كثيرة، حاول بعد 10 دقائق' });
  const u = await one('SELECT * FROM users WHERE lower(username)=lower($1) AND active=1', [username || '']);
  if (!u || !verify(password || '', u.password_hash)) { attempts.set(k, { n: a.n + 1, t: a.t }); await audit(null, 'login_failed', username); return res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' }); }
  attempts.delete(k);
  const token = crypto.randomBytes(32).toString('hex');
  await q('INSERT INTO sessions VALUES($1,$2,$3)', [token, u.id, Date.now() + 7 * 864e5]);
  res.cookie('sid', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 7 * 864e5 });
  await q('UPDATE users SET last_login_at=now(), last_login_ip=$1 WHERE id=$2', [String(req.ip || '').replace(/^::ffff:/, '').slice(0, 64), u.id]);
  await audit(u.id, 'login'); res.json({ id: u.id, username: u.username, full_name: u.full_name, role: u.role });
}));
app.post('/api/logout', auth, wrap(async (req, res) => { SC.delete(req.cookies.sid); await q('DELETE FROM sessions WHERE token=$1', [req.cookies.sid]); res.clearCookie('sid'); res.json({ ok: true }); }));
app.get('/api/me', auth, (req, res) => res.json({ ...req.user, types: TYPES, disciplines: DISCIPLINES, active: ACTIVE, responses: RESPONSES }));
app.post('/api/me/password', auth, wrap(async (req, res) => {
  const { old_password, new_password } = req.body; const u = await one('SELECT * FROM users WHERE id=$1', [req.user.id]);
  if (!verify(old_password || '', u.password_hash) || !new_password || new_password.length < 8) return res.status(400).json({ error: 'كلمة المرور غير صالحة' });
  await q('UPDATE users SET password_hash=$1 WHERE id=$2', [hash(new_password), u.id]); await audit(u.id, 'password_change'); res.json({ ok: true });
}));

// ---------- users (admin) ----------
app.get('/api/users', auth, wrap(async (req, res) => res.json(await q(req.user.role === 'admin' ? 'SELECT id,username,full_name,role,active,last_login_at,last_login_ip FROM users WHERE deleted_at IS NULL ORDER BY full_name' : 'SELECT id,username,full_name,role,active FROM users WHERE deleted_at IS NULL ORDER BY full_name'))));
app.post('/api/users', auth, need('admin'), wrap(async (req, res) => {
  const { username, full_name, password, role } = req.body;
  if (!username || !full_name || !password || password.length < 8 || !['admin', 'doc_controller', 'engineer', 'viewer'].includes(role)) return res.status(400).json({ error: 'بيانات غير صالحة' });
  const r = await one('INSERT INTO users(username,full_name,password_hash,role) VALUES($1,$2,$3,$4) RETURNING id', [username, full_name, hash(password), role]);
  await audit(req.user.id, 'user_create', username); res.json({ id: r.id });
}));
app.patch('/api/users/:id', auth, need('admin'), wrap(async (req, res) => {
  const id = +req.params.id, { role, active, password, full_name } = req.body;
  if (id === req.user.id && (active === 0 || (role && role !== 'admin'))) return res.status(400).json({ error: 'لا يمكنك تعطيل أو خفض صلاحية حسابك' });
  if (role) await q('UPDATE users SET role=$1 WHERE id=$2', [role, id]);
  if (active !== undefined) { await q('UPDATE users SET active=$1 WHERE id=$2', [active ? 1 : 0, id]); if (!active) await q('DELETE FROM sessions WHERE user_id=$1', [id]); }
  if (password) { if (password.length < 8) return res.status(400).json({ error: 'كلمة المرور قصيرة' }); await q('UPDATE users SET password_hash=$1 WHERE id=$2', [hash(password), id]); }
  if (full_name) await q('UPDATE users SET full_name=$1 WHERE id=$2', [full_name, id]);
  await audit(req.user.id, 'user_update', String(id)); res.json({ ok: true });
}));
// delete a user: the login is removed and the username is freed; their name stays on past documents and logs
app.delete('/api/users/:id', auth, need('admin'), wrap(async (req, res) => {
  const id = +req.params.id;
  if (id === req.user.id) return res.status(400).json({ error: 'لا يمكنك حذف حسابك' });
  const u = await one('SELECT * FROM users WHERE id=$1 AND deleted_at IS NULL', [id]);
  if (!u) return res.status(404).json({ error: 'غير موجود' });
  if (u.role === 'admin' && u.active && (await one("SELECT COUNT(*)::int c FROM users WHERE role='admin' AND active=1 AND deleted_at IS NULL AND id<>$1", [id])).c === 0) return res.status(400).json({ error: 'لا يمكن حذف آخر مدير للنظام' });
  await q("UPDATE users SET active=0, deleted_at=now(), username='deleted_'||id, password_hash='!deleted', last_login_ip=NULL WHERE id=$1", [id]);
  await q('DELETE FROM sessions WHERE user_id=$1', [id]); SC.clear();
  await audit(req.user.id, 'user_delete', u.username); res.json({ ok: true });
}));


// ---------- folder structure: 01 المستندات (types > disciplines), 02 التقارير, 03 العقود, 04 التندر, 05 ملفات أخرى ----------
const ensureStructure = async pid => {
  const mk = async (parent, name, sort, key) => (await q('INSERT INTO folders(project_id,parent_id,name,sort,key) VALUES($1,$2,$3,$4,$5) RETURNING id', [pid, parent, name, sort, key]))[0].id;
  const byKey = k => one('SELECT id FROM folders WHERE project_id=$1 AND key=$2 ORDER BY id LIMIT 1', [pid, k]);
  const legacy = async like => one("SELECT id FROM folders WHERE project_id=$1 AND parent_id IS NULL AND key IS NULL AND name LIKE $2 ORDER BY id LIMIT 1", [pid, like]);
  const top = async (key, like, name, sort) => {
    let f = await byKey(key); if (f) { await q('UPDATE folders SET name=$1, sort=$2 WHERE id=$3', [name, sort, f.id]); return f.id; }
    f = await legacy(like); if (f) { await q('UPDATE folders SET name=$1, sort=$2, key=$3 WHERE id=$4', [name, sort, key, f.id]); return f.id; }
    return mk(null, name, sort, key);
  };
  const oldDocs = await legacy('%المخططات%'), oldApp = await legacy('%الاعتمادات%'), oldCor = await legacy('%المراسلات%'), oldPho = await legacy('%صور الموقع%');
  const hadDocs = await byKey('docs');
  await q("UPDATE folders SET key='D' WHERE project_id=$1 AND key IS NULL AND name=ANY($2::text[]) AND parent_id IN (SELECT id FROM folders WHERE project_id=$1 AND key IS NOT NULL AND key<>'D')", [pid, DISCIPLINES]);
  const docsTop = await top('docs', '%المخططات%', '01 المستندات', 0);
  const rpt = await top('RPT', '%التقارير%', '02 التقارير', 1), con = await top('CON', '%العقود%', '03 العقود', 2), tnd = await top('TND', '__none__', '04 التندر', 3);
  const other = await top('other', '%المراسلات%', '05 ملفات أخرى', 4);
  for (let i = 0; i < DOCT.length; i++) {
    let tf = await byKey('T:' + DOCT[i]); if (!tf) tf = { id: await mk(docsTop, TYPES[DOCT[i]], i, 'T:' + DOCT[i]) }; else await q('UPDATE folders SET name=$1, sort=$2 WHERE id=$3', [TYPES[DOCT[i]], i, tf.id]);
    for (let j = 0; j < DISCIPLINES.length; j++) if (!(await one('SELECT id FROM folders WHERE parent_id=$1 AND name=$2', [tf.id, DISCIPLINES[j]]))) await mk(tf.id, DISCIPLINES[j], j, 'D');
  }
  for (const f of [rpt, con, tnd]) for (let j = 0; j < DISCIPLINES.length; j++) if (!(await one('SELECT id FROM folders WHERE parent_id=$1 AND name=$2', [f, DISCIPLINES[j]]))) await mk(f, DISCIPLINES[j], j, 'D');
  if (!hadDocs) {
    // move documents out of the legacy folders, then drop the empty legacy folders
    const legacyIds = [oldApp && oldApp.id, oldPho && oldPho.id].filter(Boolean);
    const inOld = await q(`SELECT d.id, d.type, d.discipline FROM documents d WHERE d.project_id=$1 AND d.folder_id IN (SELECT id FROM folders WHERE project_id=$1 AND key IS NULL AND (parent_id=$2 OR id=$2 OR parent_id=ANY($3::int[]) OR id=ANY($3::int[]) OR ($4::int IS NOT NULL AND (id=$4 OR parent_id=$4))))`, [pid, oldDocs ? oldDocs.id : 0, legacyIds, oldCor ? oldCor.id : null]);
    for (const d of inOld) { const nf = await autoFolder(pid, d.type, d.discipline); if (nf) await q('UPDATE documents SET folder_id=$1 WHERE id=$2', [nf, d.id]); }
    if (oldDocs) await q('DELETE FROM folders f WHERE f.parent_id=$1 AND f.key IS NULL AND f.name=ANY($2::text[]) AND NOT EXISTS(SELECT 1 FROM documents d WHERE d.folder_id=f.id)', [docsTop, DISCIPLINES]);
    for (const o of [oldApp, oldPho]) if (o) {
      await q('DELETE FROM folders f WHERE f.parent_id=$1 AND NOT EXISTS(SELECT 1 FROM documents d WHERE d.folder_id=f.id)', [o.id]);
      await q('DELETE FROM folders f WHERE f.id=$1 AND NOT EXISTS(SELECT 1 FROM documents d WHERE d.folder_id=f.id OR d.folder_id IN (SELECT id FROM folders WHERE parent_id=f.id)) AND NOT EXISTS(SELECT 1 FROM folders c WHERE c.parent_id=f.id)', [o.id]);
    }
  }
  return docsTop;
};
const migrateStructure = async () => { for (const p of await q('SELECT id FROM projects')) { try { await ensureStructure(p.id); } catch (e) { console.error('structure', p.id, e.message); } } };
// ---------- projects & folders ----------
app.get('/api/projects', auth, wrap(async (req, res) => res.json(await q('SELECT * FROM projects ORDER BY created_at DESC'))));
app.post('/api/projects', auth, need('admin', 'doc_controller'), wrap(async (req, res) => {
  const { code, name, client, description } = req.body;
  if (!/^[A-Z0-9]{2,6}$/.test(code || '') || !name) return res.status(400).json({ error: 'رمز المشروع: 2-6 حروف/أرقام إنجليزية كبيرة' });
  const id = await tx(async t => {
    const pid = (await t('INSERT INTO projects(code,name,client,description) VALUES($1,$2,$3,$4) RETURNING id', [code, name, client || null, description || null]))[0].id;
    return pid;

  });
  await ensureStructure(id); await audit(req.user.id, 'project_create', code); res.json({ id });
}));
app.patch('/api/projects/:id', auth, need('admin', 'doc_controller'), wrap(async (req, res) => {
  const { name, client, description } = req.body; if (!name || !String(name).trim()) return res.status(400).json({ error: 'اسم المشروع مطلوب' });
  await q('UPDATE projects SET name=$1, client=$2, description=$3 WHERE id=$4', [String(name).trim(), client || null, description || null, +req.params.id]);
  await audit(req.user.id, 'project_edit', String(name)); res.json({ ok: true });
}));
app.get('/api/projects/:id/folders', auth, wrap(async (req, res) => res.json(await q(`SELECT f.*, (SELECT COUNT(*)::int FROM documents d WHERE d.folder_id=f.id AND d.deleted_at IS NULL) own FROM folders f WHERE f.deleted_at IS NULL AND project_id=$1 ORDER BY sort, id`, [+req.params.id]))));
app.get('/api/projects/:id/auto-folder', auth, wrap(async (req, res) => res.json({ id: await autoFolder(+req.params.id, req.query.type, req.query.discipline) })));
app.post('/api/projects/:id/folders', auth, need('admin', 'doc_controller'), wrap(async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 80); if (!name) return res.status(400).json({ error: 'اسم المجلد مطلوب' });
  const pid = +req.params.id; const par = req.body.parent_id ? +req.body.parent_id : null;
  if (par && !(await one('SELECT id FROM folders WHERE id=$1 AND project_id=$2', [par, pid]))) return res.status(400).json({ error: 'المجلد الأب غير موجود' });
  if (await one('SELECT id FROM folders WHERE deleted_at IS NULL AND project_id=$1 AND parent_id IS NOT DISTINCT FROM $2 AND name=$3', [pid, par, name])) return res.status(400).json({ error: 'يوجد مجلد بنفس الاسم في هذا المكان' });
  const mx = await one('SELECT COALESCE(MAX(sort),$3) m FROM folders WHERE project_id=$1 AND parent_id IS NOT DISTINCT FROM $2', [pid, par, par ? 0 : 99]);
  const r = await one('INSERT INTO folders(project_id,parent_id,name,sort) VALUES($1,$2,$3,$4) RETURNING id', [pid, par, name, mx.m + 1]);
  await audit(req.user.id, 'folder_create', name); res.json({ id: r.id });
}));
const customFolder = async id => { const f = await one('SELECT * FROM folders WHERE id=$1', [id]); if (!f) return null; return f.key ? { sys: true } : f; };
app.patch('/api/folders/:id', auth, need('admin', 'doc_controller'), wrap(async (req, res) => {
  const f = await customFolder(+req.params.id); if (!f) return res.status(404).json({ error: 'غير موجود' }); if (f.sys) return res.status(400).json({ error: 'لا يمكن تعديل مجلدات النظام' });
  const name = String(req.body.name || '').trim().slice(0, 80); if (!name) return res.status(400).json({ error: 'اسم المجلد مطلوب' });
  if (await one('SELECT id FROM folders WHERE project_id=$1 AND parent_id IS NOT DISTINCT FROM $2 AND name=$3 AND id<>$4', [f.project_id, f.parent_id, name, f.id])) return res.status(400).json({ error: 'يوجد مجلد بنفس الاسم في هذا المكان' });
  await q('UPDATE folders SET name=$1 WHERE id=$2', [name, f.id]); await audit(req.user.id, 'folder_rename', f.name + ' -> ' + name); res.json({ ok: true });
}));
app.delete('/api/folders/:id', auth, need('admin', 'doc_controller'), wrap(async (req, res) => {
  const f = await customFolder(+req.params.id); if (!f) return res.status(404).json({ error: 'غير موجود' }); if (f.sys) return res.status(400).json({ error: 'لا يمكن حذف مجلدات النظام' });
  if (await one('SELECT id FROM folders WHERE parent_id=$1 AND deleted_at IS NULL LIMIT 1', [f.id])) return res.status(400).json({ error: 'المجلد يحتوي على مجلدات فرعية. احذفها أو انقلها أولاً' });
  if (await one('SELECT id FROM documents WHERE folder_id=$1 AND deleted_at IS NULL LIMIT 1', [f.id])) return res.status(400).json({ error: 'المجلد يحتوي على مستندات. انقلها أو احذفها أولاً' });
  await q('UPDATE folders SET deleted_at=now(), deleted_by=$2 WHERE id=$1', [f.id, req.user.id]); await audit(req.user.id, 'folder_trash', f.name); res.json({ ok: true });
}));


app.get('/api/projects/:id/systems', auth, wrap(async (req, res) => res.json((await q("SELECT system FROM documents WHERE project_id=$1 AND deleted_at IS NULL AND COALESCE(system,'')<>'' GROUP BY system ORDER BY COUNT(*) DESC, system LIMIT 200", [+req.params.id])).map(r => r.system))));
app.get('/api/projects/:id/locations', auth, wrap(async (req, res) => res.json((await q("SELECT location FROM documents WHERE project_id=$1 AND deleted_at IS NULL AND COALESCE(location,'')<>'' GROUP BY location ORDER BY COUNT(*) DESC, location LIMIT 200", [+req.params.id])).map(r => r.location))));
// ---------- documents ----------
const upload = multer({ dest: path.join(DATA, 'tmp'), limits: { fileSize: 200 * 1024 * 1024 } });
const nextCode = async (t, pid, type) => {
  const p = (await t('SELECT code FROM projects WHERE id=$1', [pid]))[0]; if (!p) throw new Error('مشروع غير موجود');
  const n = (await t(`INSERT INTO counters(project_id,type,n) VALUES($1,$2,1) ON CONFLICT(project_id,type) DO UPDATE SET n=counters.n+1 RETURNING n`, [pid, type]))[0].n;
  return `TAL-${p.code}-${type}-${String(n).padStart(4, '0')}`;
};
const supaUsed = async () => +(await one("SELECT (SELECT COALESCE(SUM(size),0) FROM versions WHERE backend='supabase') + (SELECT COALESCE(SUM(src_size),0) FROM versions WHERE src_backend='supabase') b")).b;
// store the uploaded file in the cloud, then return the version row values
const stash = async f => {
  const orig = Buffer.from(f.originalname, 'latin1').toString('utf8');
  const r = await storage.put({ path: f.path, name: orig, size: f.size, mime: f.mimetype }, await supaUsed());
  return { orig, ...r, size: f.size, mime: f.mimetype };
};
const SRC_EXT = /\.(dwg|dxf|dwf|zip)$/i;
const withSrc = (req, res, next) => upload.fields([{ name: 'file', maxCount: 1 }, { name: 'source', maxCount: 1 }])(req, res, err => {
  if (err) return next(err);
  req.file = (req.files && req.files.file || [])[0]; req.src = (req.files && req.files.source || [])[0];
  if (req.src && !SRC_EXT.test(Buffer.from(req.src.originalname, 'latin1').toString('utf8'))) { [req.file, req.src].forEach(f => f && fs.unlink(f.path, () => {})); return res.status(400).json({ error: 'ملف الأوتوكاد يجب أن يكون DWG أو DXF أو DWF أو ZIP' }); }
  next();
});
const putSrc = (t, docId, rev, s) => t('UPDATE versions SET src_name=$3, src_backend=$4, src_key=$5, src_size=$6, src_mime=$7 WHERE document_id=$1 AND rev=$2', [docId, rev, s.orig, s.backend, s.key, s.size, s.mime]);
const addVersion = (t, docId, rev, uid, s, note) => t('INSERT INTO versions(document_id,rev,original_name,backend,storage_key,size,mime,note,uploaded_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',
  [docId, rev, s.orig, s.backend, s.key, s.size, s.mime, note || null, uid]);
app.get('/api/documents', auth, wrap(async (req, res) => {
  const { project, folder, q: qs, type, status, response } = req.query; const w = ['d.deleted_at IS NULL'], a = []; const add = (c, v) => { a.push(v); w.push(c.replace('?', '$' + a.length)); };
  if (project) add('d.project_id=?', +project); if (folder) { a.push(+folder); w.push(`d.folder_id IN ${SUBTREE('$' + a.length)}`); } if (req.query.discipline) add('d.discipline=?', req.query.discipline);
  if (req.query.system) add('d.system=?', req.query.system); if (req.query.location) add('d.location=?', req.query.location);
  const DCOL = { submitted: 'd.submitted_at', approval: 'd.approval_at', rejection: 'd.rejection_at', uploaded: '(SELECT MAX(created_at)::date FROM versions WHERE document_id=d.id)' };
  if (DCOL[req.query.df]) { for (const [k, op] of [['from', '>='], ['to', '<=']]) { const v = req.query[k]; if (/^\d{4}-\d{2}-\d{2}$/.test(v || '')) { a.push(v); w.push(`${DCOL[req.query.df]} ${op} $${a.length}::date`); } } }
  const SORTS = { updated: 'd.updated_at', title: 'd.title', code: 'd.code', uploaded: DCOL.uploaded, submitted: 'd.submitted_at', approval: 'd.approval_at', rejection: 'd.rejection_at' };
  const ord = `${SORTS[req.query.sort] || 'd.updated_at'} ${req.query.dir === 'asc' ? 'ASC' : 'DESC'} NULLS LAST, d.id DESC`; if (type) add('d.type=?', type); if (status) add('d.status=?', status); if (response) add('d.response=?', response === 'none' ? '' : response);
  if (qs) { const ws = String(qs).trim().split(/\s+/).filter(Boolean).slice(0, 8), parts = ws.map(wd => { a.push(`%${wd.replace(/[\\%_]/g, c => '\\' + c)}%`); const n = 'ar_norm($' + a.length + ')'; return `(ar_norm(d.title) LIKE ${n} OR ar_norm(d.code) LIKE ${n} OR ar_norm(d.description) LIKE ${n} OR ar_norm(d.location) LIKE ${n} OR ar_norm(d.system) LIKE ${n} OR EXISTS(SELECT 1 FROM versions v WHERE v.document_id=d.id AND ar_norm(v.original_name) LIKE ${n}))` }); if (parts.length) w.push('(' + parts.join(' OR ') + ')'); }
  res.json(await q(`SELECT d.*, to_char(d.submitted_at,'YYYY-MM-DD') submitted_at, to_char(d.due_at,'YYYY-MM-DD') due_at, to_char(d.approval_at,'YYYY-MM-DD') approval_at, to_char(d.rejection_at,'YYYY-MM-DD') rejection_at, (SELECT to_char(MAX(created_at),'YYYY-MM-DD') FROM versions WHERE document_id=d.id) uploaded_at, p.code project_code, f.name folder_name, u.full_name creator, r.full_name reviewer_name
    FROM documents d JOIN projects p ON p.id=d.project_id LEFT JOIN folders f ON f.id=d.folder_id JOIN users u ON u.id=d.created_by
    LEFT JOIN users r ON r.id=d.reviewer_id ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY ${ord} LIMIT 500`, a));
}));
app.get('/api/projects/:id/summary', auth, wrap(async (req, res) => {
  const a = [+req.params.id]; let w = 'deleted_at IS NULL AND project_id=$1'; if (req.query.type) { a.push(req.query.type); w += ' AND type=$2'; } if (req.query.folder) { a.push(+req.query.folder); w += ` AND folder_id IN ${SUBTREE('$' + a.length)}`; }
  res.json(await q(`SELECT type, COALESCE(discipline,'') discipline, response, COUNT(*)::int n FROM documents WHERE ${w} GROUP BY 1,2,3`, a));
}));
app.post('/api/documents', auth, need(...CAN_UPLOAD), withSrc, wrap(async (req, res) => {
  const { project_id, folder_id, type, title, description } = req.body; const discipline = DISC_EN[req.body.discipline] || req.body.discipline; const resp = req.body.response || ''; const nd0 = k => /^\d{4}-\d{2}-\d{2}$/.test(req.body[k] || '') ? req.body[k] : null; const ap0 = nd0('approval_at'), rj0 = nd0('rejection_at'), sb0 = nd0('submitted_at'); const sys0 = String(req.body.system || '').trim().slice(0, 40) || null, loc0 = String(req.body.location || '').trim().slice(0, 80) || null; const rev0 = req.body.rev === undefined || req.body.rev === '' ? 0 : +req.body.rev;
  if (!Number.isInteger(rev0) || rev0 < 0 || rev0 > 99) { if (req.file) fs.unlink(req.file.path, () => {}); return res.status(400).json({ error: 'رقم الـ Rev غير صالح (0 إلى 99)' }); }
  if (!RESPONSES.includes(resp)) { if (req.file) fs.unlink(req.file.path, () => {}); return res.status(400).json({ error: 'حالة غير صالحة' }); }
  if (!req.file || !project_id || !title || !TYPES[type]) { if (req.file) fs.unlink(req.file.path, () => {}); return res.status(400).json({ error: 'الملف والمشروع والعنوان والنوع مطلوبة' }); }
  const s = await stash(req.file); const ss = req.src ? await stash(req.src) : null;
  const af = folder_id ? +folder_id : await autoFolder(+project_id, type, discipline);
  const r = await tx(async t => {
    const code = await nextCode(t, +project_id, type);
    const id = (await t('INSERT INTO documents(project_id,folder_id,code,type,title,discipline,description,current_rev,created_by,response) VALUES($1,$2,$3,$4,$5,$6,$7,$10,$8,$9) RETURNING id',
      [+project_id, af, code, type, title, discipline || null, description || null, req.user.id, resp, rev0]))[0].id;
    await addVersion(t, id, rev0, req.user.id, s, 'الإصدار الأول'); if (ss) await putSrc(t, id, rev0, ss); await t('UPDATE versions SET response=$1, approval_at=$3::date, rejection_at=$4::date, submitted_at=$5::date WHERE document_id=$2', [resp, id, ap0, rj0, sb0]); await t('UPDATE documents SET approval_at=$1::date, rejection_at=$2::date, submitted_at=$4::date, system=$5, location=$6 WHERE id=$3', [ap0, rj0, id, sb0, sys0, loc0]); return { id, code };
  });
  await audit(req.user.id, 'document_create', r.code + ' rev ' + rev0); res.json(r);
}));
app.get('/api/documents/:id', auth, wrap(async (req, res) => {
  const d = await one(`SELECT d.*, to_char(d.submitted_at,'YYYY-MM-DD') submitted_at, to_char(d.due_at,'YYYY-MM-DD') due_at, to_char(d.approval_at,'YYYY-MM-DD') approval_at, to_char(d.rejection_at,'YYYY-MM-DD') rejection_at, (SELECT to_char(MAX(created_at),'YYYY-MM-DD') FROM versions WHERE document_id=d.id) uploaded_at, p.code project_code, f.name folder_name, u.full_name creator FROM documents d JOIN projects p ON p.id=d.project_id
    LEFT JOIN folders f ON f.id=d.folder_id JOIN users u ON u.id=d.created_by WHERE d.id=$1`, [+req.params.id]);
  if (!d) return res.status(404).json({ error: 'غير موجود' });
  d.versions = (await q('SELECT v.id,v.rev,v.original_name,v.size,v.note,v.created_at,v.backend,v.src_name,v.src_size,v.response,v.ref,to_char(v.submitted_at,\'YYYY-MM-DD\') submitted_at,to_char(v.responded_at,\'YYYY-MM-DD\') responded_at,to_char(v.approval_at,\'YYYY-MM-DD\') approval_at,to_char(v.rejection_at,\'YYYY-MM-DD\') rejection_at,u.full_name uploader FROM versions v JOIN users u ON u.id=v.uploaded_by WHERE document_id=$1 ORDER BY rev DESC', [d.id])).map(v => ({ ...v, size: +v.size, src_size: v.src_size == null ? null : +v.src_size }));
  d.reviews = await q('SELECT r.*,u.full_name reviewer FROM reviews r JOIN users u ON u.id=r.reviewer_id WHERE document_id=$1 ORDER BY r.id DESC', [d.id]);
  res.json(d);
}));
app.patch('/api/documents/:id', auth, need(...CAN_UPLOAD), wrap(async (req, res) => {
  const d = await one('SELECT * FROM documents WHERE id=$1', [+req.params.id]); if (!d) return res.status(404).json({ error: 'غير موجود' });
  const b = req.body; const resp = b.response === undefined ? d.response : b.response;
  if (!RESPONSES.includes(resp)) return res.status(400).json({ error: 'حالة غير صالحة' });
  const title = b.title === undefined ? d.title : String(b.title).trim(); if (!title) return res.status(400).json({ error: 'العنوان مطلوب' });
  const nd = b.discipline === undefined ? d.discipline : ((DISC_EN[b.discipline] || b.discipline) || null);
  const nt = b.type === undefined ? d.type : b.type; if (!TYPES[nt]) return res.status(400).json({ error: 'بيانات غير صالحة' });
  let nrev = d.current_rev; if (b.rev !== undefined && b.rev !== '') { nrev = +b.rev; if (!Number.isInteger(nrev) || nrev < 0 || nrev > 99) return res.status(400).json({ error: 'رقم الـ Rev غير صالح (0 إلى 99)' }); }
  const dv = k => b[k] === undefined ? undefined : (b[k] === '' || b[k] === null ? null : String(b[k])); const sub = dv('submitted_at'), due = dv('due_at');
  const ap = dv('approval_at'), rj = dv('rejection_at'); for (const x of [sub, due, ap, rj]) if (x && !/^\d{4}-\d{2}-\d{2}$/.test(x)) return res.status(400).json({ error: 'تاريخ غير صالح' });
  let fid = d.folder_id;
  if (nd !== d.discipline || nt !== d.type || b.move) { const cf = d.folder_id && await one('SELECT f.parent_id, f.name, f.key FROM folders f WHERE f.id=$1', [d.folder_id]); if (b.move || !cf || cf.key || cf.name === d.discipline) fid = await autoFolder(d.project_id, nt, nd); }
  if (b.folder_id) { const tf = await one('SELECT id FROM folders WHERE id=$1 AND project_id=$2', [+b.folder_id, d.project_id]); if (!tf) return res.status(400).json({ error: 'المجلد غير موجود' }); fid = tf.id; }
  let ncode = d.code;
  await tx(async t => {
    if (nt !== d.type) ncode = await nextCode(t, d.project_id, nt);
    await t('UPDATE documents SET system=$18, location=$19, title=$1, discipline=$2, folder_id=$6, description=$3, response=$4, type=$7, code=$8, current_rev=$9, submitted_at=COALESCE($10::date, CASE WHEN $11 THEN NULL ELSE submitted_at END), due_at=COALESCE($12::date, CASE WHEN $13 THEN NULL ELSE due_at END), approval_at=COALESCE($14::date, CASE WHEN $15 THEN NULL ELSE approval_at END), rejection_at=COALESCE($16::date, CASE WHEN $17 THEN NULL ELSE rejection_at END), updated_at=now() WHERE id=$5',
      [title, nd, b.description === undefined ? d.description : (b.description || null), resp, d.id, fid, nt, ncode, nrev, sub || null, sub === null, due || null, due === null, ap || null, ap === null, rj || null, rj === null, b.system === undefined ? d.system : (String(b.system).trim().slice(0, 40) || null), b.location === undefined ? d.location : (String(b.location).trim().slice(0, 80) || null)]);
    if (ap !== undefined || rj !== undefined || sub !== undefined) await t('UPDATE versions SET submitted_at=(SELECT submitted_at FROM documents WHERE id=$1), approval_at=(SELECT approval_at FROM documents WHERE id=$1), rejection_at=(SELECT rejection_at FROM documents WHERE id=$1) WHERE id=(SELECT MAX(id) FROM versions WHERE document_id=$1)', [d.id]);
    if (resp !== d.response) await t('UPDATE versions SET response=$1 WHERE id=(SELECT MAX(id) FROM versions WHERE document_id=$2)', [resp, d.id]);
    if (nrev !== d.current_rev) await t('UPDATE versions SET rev=$1 WHERE id=(SELECT id FROM versions WHERE document_id=$2 ORDER BY id DESC LIMIT 1)', [nrev, d.id]);
  });
  await audit(req.user.id, b.move ? 'document_move' : 'document_edit', d.code + (nt !== d.type ? ' type ' + d.type + ' -> ' + nt + ' number ' + d.code + ' -> ' + ncode : '') + (resp !== d.response ? ' -> ' + (resp || 'none') : '') + (nrev !== d.current_rev ? ' rev ' + d.current_rev + ' -> ' + nrev : '') + (nd !== d.discipline ? ' discipline ' + (d.discipline || '-') + ' -> ' + (nd || '-') : '')); res.json({ ok: true, code: ncode });
}));
app.delete('/api/documents/:id', auth, need('admin', 'doc_controller'), wrap(async (req, res) => {
  const d = await one('SELECT * FROM documents WHERE id=$1 AND deleted_at IS NULL', [+req.params.id]); if (!d) return res.status(404).json({ error: 'غير موجود' });
  await q('UPDATE documents SET deleted_at=now(), deleted_by=$2 WHERE id=$1', [d.id, req.user.id]);
  await audit(req.user.id, 'document_trash', d.code + ' - ' + d.title); res.json({ ok: true });
}));
app.post('/api/documents/:id/restore', auth, need('admin', 'doc_controller'), wrap(async (req, res) => {
  const d = await one('SELECT * FROM documents WHERE id=$1 AND deleted_at IS NOT NULL', [+req.params.id]); if (!d) return res.status(404).json({ error: 'غير موجود' });
  let fid = d.folder_id; const f = fid && await one('SELECT id FROM folders WHERE id=$1 AND deleted_at IS NULL', [fid]);
  if (!f) fid = await autoFolder(d.project_id, d.type, d.discipline);
  await q('UPDATE documents SET deleted_at=NULL, deleted_by=NULL, folder_id=$2, updated_at=now() WHERE id=$1', [d.id, fid]);
  await audit(req.user.id, 'document_restore', d.code + ' - ' + d.title); res.json({ ok: true });
}));
app.get('/api/trash', auth, need('admin', 'doc_controller'), wrap(async (req, res) => {
  const pid = +req.query.project; if (!pid) return res.json({ documents: [], folders: [], prs: [] });
  const documents = await q(`SELECT d.id, d.code, d.title, d.type, d.discipline, d.current_rev, d.response, d.deleted_at, u.full_name deleted_by_name,
    (SELECT COUNT(*)::int FROM versions v WHERE v.document_id=d.id) files FROM documents d LEFT JOIN users u ON u.id=d.deleted_by WHERE d.project_id=$1 AND d.deleted_at IS NOT NULL ORDER BY d.deleted_at DESC`, [pid]);
  const folders = await q(`SELECT f.id, f.name, f.deleted_at, u.full_name deleted_by_name FROM folders f LEFT JOIN users u ON u.id=f.deleted_by WHERE f.project_id=$1 AND f.deleted_at IS NOT NULL ORDER BY f.deleted_at DESC`, [pid]);
  const prs = await q(`SELECT p.id, p.number, p.category, to_char(p.pr_date,'YYYY-MM-DD') pr_date, p.deleted_at, u.full_name deleted_by_name FROM purchase_requests p LEFT JOIN users u ON u.id=p.deleted_by WHERE p.project_id=$1 AND p.deleted_at IS NOT NULL ORDER BY p.deleted_at DESC`, [pid]);
  const dns = await q(`SELECT d.id, d.serial, d.pr_number, to_char(d.dn_date,'YYYY-MM-DD') dn_date, d.deleted_at, u.full_name deleted_by_name FROM delivery_notes d LEFT JOIN users u ON u.id=d.deleted_by WHERE d.project_id=$1 AND d.deleted_at IS NOT NULL ORDER BY d.deleted_at DESC`, [pid]);
  res.json({ documents, folders, prs, dns });
}));
app.post('/api/folders/:id/restore', auth, need('admin', 'doc_controller'), wrap(async (req, res) => {
  const f = await one('SELECT * FROM folders WHERE id=$1 AND deleted_at IS NOT NULL', [+req.params.id]); if (!f) return res.status(404).json({ error: 'غير موجود' });
  const par = f.parent_id && await one('SELECT id FROM folders WHERE id=$1 AND deleted_at IS NULL', [f.parent_id]);
  const pid = par ? par.id : null; let name = f.name;
  if (await one('SELECT id FROM folders WHERE deleted_at IS NULL AND project_id=$1 AND parent_id IS NOT DISTINCT FROM $2 AND name=$3', [f.project_id, pid, name])) name += ' (مستعاد)';
  await q('UPDATE folders SET deleted_at=NULL, deleted_by=NULL, parent_id=$2, name=$3 WHERE id=$1', [f.id, pid, name]);
  await audit(req.user.id, 'folder_restore', name); res.json({ ok: true });
}));
app.delete('/api/folders/:id/purge', auth, need('admin', 'doc_controller'), wrap(async (req, res) => {
  const f = await one('SELECT * FROM folders WHERE id=$1 AND deleted_at IS NOT NULL', [+req.params.id]); if (!f) return res.status(404).json({ error: 'غير موجود' });
  if (await one('SELECT id FROM documents WHERE folder_id=$1', [f.id])) await q('UPDATE documents SET folder_id=NULL WHERE folder_id=$1', [f.id]);
  await q('UPDATE folders SET parent_id=NULL WHERE parent_id=$1', [f.id]);
  await q('DELETE FROM folders WHERE id=$1', [f.id]); await audit(req.user.id, 'folder_purge', f.name); res.json({ ok: true });
}));
app.delete('/api/documents/:id/purge', auth, need('admin', 'doc_controller'), wrap(async (req, res) => {
  const d = await one('SELECT * FROM documents WHERE id=$1', [+req.params.id]); if (!d || !d.deleted_at) return res.status(404).json({ error: 'غير موجود' });
  const vs = [...await q('SELECT backend, storage_key FROM versions WHERE document_id=$1', [d.id]), ...(await q('SELECT src_backend backend, src_key storage_key FROM versions WHERE document_id=$1 AND src_key IS NOT NULL', [d.id]))]; let failed = 0;
  for (const v of vs) { try { await storage.remove(v); } catch (e) { failed++; console.error('file delete failed', d.code, e.message); } }
  await tx(async t => { await t('DELETE FROM reviews WHERE document_id=$1', [d.id]); await t('DELETE FROM notifications WHERE document_id=$1', [d.id]); await t('DELETE FROM versions WHERE document_id=$1', [d.id]); await t('DELETE FROM documents WHERE id=$1', [d.id]); });
  await audit(req.user.id, 'document_purge', d.code + ' - ' + d.title + ' (' + vs.length + ' files' + (failed ? ', ' + failed + ' failed to delete from storage' : '') + ')'); res.json({ ok: true, files: vs.length, failed });
}));
app.post('/api/documents/:id/versions', auth, need(...CAN_UPLOAD), withSrc, wrap(async (req, res) => {
  const d = await one('SELECT * FROM documents WHERE id=$1', [+req.params.id]);
  if (!d || !req.file) { [req.file, req.src].forEach(f => f && fs.unlink(f.path, () => {})); return res.status(400).json({ error: 'طلب غير صالح' }); }
  if (d.status === 'under_review') { [req.file, req.src].forEach(f => f && fs.unlink(f.path, () => {})); return res.status(400).json({ error: 'المستند قيد المراجعة' }); }
  const rev = d.current_rev + 1; const s = await stash(req.file); const ss = req.src ? await stash(req.src) : null;
  await tx(async t => { await t('UPDATE versions SET response=$1, approval_at=$3::date, rejection_at=$4::date, submitted_at=$5::date WHERE id=(SELECT MAX(id) FROM versions WHERE document_id=$2)', [d.response, d.id, d.approval_at, d.rejection_at, d.submitted_at]); await addVersion(t, d.id, rev, req.user.id, s, req.body.note); if (ss) await putSrc(t, d.id, rev, ss); await t("UPDATE documents SET current_rev=$1, status='draft', response='', submitted_at=NULL, due_at=NULL, approval_at=NULL, rejection_at=NULL, updated_at=now() WHERE id=$2", [rev, d.id]); });
  await audit(req.user.id, 'version_add', `${d.code} rev ${rev}`); res.json({ rev });
}));
app.patch('/api/versions/:id', auth, need(...CAN_UPLOAD), wrap(async (req, res) => {
  const v = await one('SELECT v.*, d.code, d.response doc_resp FROM versions v JOIN documents d ON d.id=v.document_id WHERE v.id=$1', [+req.params.id]); if (!v) return res.status(404).json({ error: 'غير موجود' });
  const b = req.body; const resp = b.response === undefined ? v.response : b.response; if (!RESPONSES.includes(resp)) return res.status(400).json({ error: 'حالة غير صالحة' });
  const dt = k => { const x = b[k]; if (x === undefined) return v[k] ? 'keep' : null; return x ? String(x) : null; };
  const sb = b.submitted_at === undefined ? 'keep' : (b.submitted_at || null); const sa = b.approval_at === undefined ? 'keep' : (b.approval_at || null), ra = b.rejection_at === undefined ? 'keep' : (b.rejection_at || null);
  for (const x of [sa, ra, sb]) if (x && x !== 'keep' && !/^\d{4}-\d{2}-\d{2}$/.test(x)) return res.status(400).json({ error: 'تاريخ غير صالح' });
  const ref = b.ref === undefined ? v.ref : (String(b.ref).trim().slice(0, 120) || null);
  await tx(async t => {
    await t("UPDATE versions SET response=$1, ref=$2, approval_at=CASE WHEN $3='keep' THEN approval_at ELSE $3::date END, rejection_at=CASE WHEN $4='keep' THEN rejection_at ELSE $4::date END, submitted_at=CASE WHEN $6='keep' THEN submitted_at ELSE $6::date END WHERE id=$5", [resp, ref, sa, ra, v.id, sb]);
    const last = await t('SELECT MAX(id) m FROM versions WHERE document_id=$1', [v.document_id]);
    if ((last[0] || {}).m === v.id) await t('UPDATE documents SET response=$1, submitted_at=(SELECT submitted_at FROM versions WHERE id=$3), approval_at=(SELECT approval_at FROM versions WHERE id=$3), rejection_at=(SELECT rejection_at FROM versions WHERE id=$3), updated_at=now() WHERE id=$2', [resp, v.document_id, v.id]);
  });
  await audit(req.user.id, 'document_edit', v.code + ' rev ' + v.rev + ' -> ' + (resp || 'none')); res.json({ ok: true });
}));
app.get('/api/versions/:id/view', auth, wrap(async (req, res) => {
  const v = await one('SELECT v.*,d.code FROM versions v JOIN documents d ON d.id=v.document_id WHERE v.id=$1', [+req.params.id]);
  if (!v) return res.status(404).json({ error: 'غير موجود' });
  const ext = (v.original_name.split('.').pop() || '').toLowerCase();
  const MT = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
  if (!MT[ext]) return res.status(415).json({ error: 'المعاينة متاحة لملفات PDF والصور فقط' });
  const stream = await storage.get(v);
  res.setHeader('Content-Disposition', "inline; filename*=UTF-8''" + encodeURIComponent(v.original_name));
  res.setHeader('Content-Type', MT[ext]); res.setHeader('X-Content-Type-Options', 'nosniff');
  stream.pipe(res);
}));
app.get('/api/versions/:id/download', auth, wrap(async (req, res) => {
  const v = await one('SELECT v.*,d.code FROM versions v JOIN documents d ON d.id=v.document_id WHERE v.id=$1', [+req.params.id]);
  if (!v) return res.status(404).json({ error: 'غير موجود' });
  await audit(req.user.id, 'download', `${v.code} rev ${v.rev}`);
  const stream = await storage.get(v);
  res.setHeader('Content-Disposition', "attachment; filename*=UTF-8''" + encodeURIComponent(v.original_name));
  res.setHeader('Content-Type', v.mime || 'application/octet-stream'); stream.pipe(res);
}));

app.post('/api/versions/:id/source', auth, need(...CAN_UPLOAD), upload.single('file'), wrap(async (req, res) => {
  const v = await one('SELECT v.*,d.code FROM versions v JOIN documents d ON d.id=v.document_id WHERE v.id=$1', [+req.params.id]);
  if (!v || !req.file) { if (req.file) fs.unlink(req.file.path, () => {}); return res.status(400).json({ error: 'طلب غير صالح' }); }
  if (!SRC_EXT.test(Buffer.from(req.file.originalname, 'latin1').toString('utf8'))) { fs.unlink(req.file.path, () => {}); return res.status(400).json({ error: 'ملف الأوتوكاد يجب أن يكون DWG أو DXF أو DWF أو ZIP' }); }
  const old = v.src_key ? { backend: v.src_backend, storage_key: v.src_key } : null;
  const s = await stash(req.file); await q('UPDATE versions SET src_name=$2, src_backend=$3, src_key=$4, src_size=$5, src_mime=$6 WHERE id=$1', [v.id, s.orig, s.backend, s.key, s.size, s.mime]);
  if (old) { try { await storage.remove(old); } catch (e) { console.error(e.message); } }
  await audit(req.user.id, 'source_add', `${v.code} rev ${v.rev}: ${s.orig}`); res.json({ ok: true, name: s.orig, size: s.size });
}));
app.get('/api/versions/:id/source', auth, wrap(async (req, res) => {
  const v = await one('SELECT v.*,d.code FROM versions v JOIN documents d ON d.id=v.document_id WHERE v.id=$1', [+req.params.id]);
  if (!v || !v.src_key) return res.status(404).json({ error: 'غير موجود' });
  await audit(req.user.id, 'download', `${v.code} rev ${v.rev} (source)`);
  const stream = await storage.get({ backend: v.src_backend, storage_key: v.src_key });
  res.setHeader('Content-Disposition', "attachment; filename*=UTF-8''" + encodeURIComponent(v.src_name));
  res.setHeader('Content-Type', v.src_mime || 'application/octet-stream'); stream.pipe(res);
}));
app.delete('/api/versions/:id/source', auth, need(...CAN_UPLOAD), wrap(async (req, res) => {
  const v = await one('SELECT v.*,d.code FROM versions v JOIN documents d ON d.id=v.document_id WHERE v.id=$1', [+req.params.id]);
  if (!v || !v.src_key) return res.status(404).json({ error: 'غير موجود' });
  try { await storage.remove({ backend: v.src_backend, storage_key: v.src_key }); } catch (e) { console.error(e.message); }
  await q('UPDATE versions SET src_name=NULL, src_backend=NULL, src_key=NULL, src_size=NULL, src_mime=NULL WHERE id=$1', [v.id]);
  await audit(req.user.id, 'source_remove', `${v.code} rev ${v.rev}`); res.json({ ok: true });
}));

// ---------- approval cycle ----------
app.post('/api/documents/:id/submit', auth, need(...CAN_UPLOAD), wrap(async (req, res) => {
  const d = await one('SELECT * FROM documents WHERE id=$1', [+req.params.id]); const rid = +req.body.reviewer_id;
  const rv = await one("SELECT * FROM users WHERE id=$1 AND active=1 AND role IN('admin','engineer')", [rid || 0]);
  if (!d || !rv) return res.status(400).json({ error: 'اختر مراجعاً (مهندس أو مدير)' });
  if (!['draft', 'rejected', 'approved_with_comments'].includes(d.status)) return res.status(400).json({ error: 'لا يمكن الإرسال في هذه الحالة' });
  await q("UPDATE documents SET status='under_review', reviewer_id=$1, updated_at=now() WHERE id=$2", [rid, d.id]);
  await notify(rid, `مستند جديد للمراجعة: ${d.code} - ${d.title}`, d.id); await audit(req.user.id, 'submit', d.code); res.json({ ok: true });
}));
app.post('/api/documents/:id/review', auth, wrap(async (req, res) => {
  const d = await one('SELECT * FROM documents WHERE id=$1', [+req.params.id]); const { decision, comment } = req.body;
  if (!d || d.status !== 'under_review') return res.status(400).json({ error: 'المستند ليس قيد المراجعة' });
  if (!(d.reviewer_id === req.user.id || req.user.role === 'admin')) return res.status(403).json({ error: 'لست المراجع المعيّن' });
  if (!['approved', 'approved_with_comments', 'rejected'].includes(decision)) return res.status(400).json({ error: 'قرار غير صالح' });
  if (decision !== 'approved' && !comment) return res.status(400).json({ error: 'الملاحظات مطلوبة' });
  await q('INSERT INTO reviews(document_id,rev,reviewer_id,decision,comment) VALUES($1,$2,$3,$4,$5)', [d.id, d.current_rev, req.user.id, decision, comment || null]);
  await q('UPDATE documents SET status=$1, updated_at=now() WHERE id=$2', [decision, d.id]);
  const L = { approved: 'معتمد', approved_with_comments: 'معتمد بملاحظات', rejected: 'مرفوض' };
  await notify(d.created_by, `${d.code}: ${L[decision]}`, d.id); await audit(req.user.id, 'review_' + decision, d.code); res.json({ ok: true });
}));

// ---------- notifications, audit, storage ----------
app.get('/api/notifications', auth, wrap(async (req, res) => res.json(await q('SELECT * FROM notifications WHERE user_id=$1 ORDER BY id DESC LIMIT 50', [req.user.id]))));
app.post('/api/notifications/read', auth, wrap(async (req, res) => { await q('UPDATE notifications SET read=1 WHERE user_id=$1', [req.user.id]); res.json({ ok: true }); }));
app.get('/api/audit', auth, need('admin'), wrap(async (req, res) => res.json(await q('SELECT a.*,u.full_name FROM audit a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 200'))));
app.get('/api/storage', auth, need('admin'), wrap(async (req, res) => {
  const rows = await q('SELECT backend, COALESCE(SUM(size),0)::bigint bytes, COUNT(*)::int files FROM versions GROUP BY backend');
  res.json({ by_backend: rows.map(r => ({ ...r, bytes: +r.bytes })), config: await storage.config() });
}));

app.get('/api/backup', auth, need('admin'), wrap(async (req, res) => {
  const data = await require('./backup').exportAll(); await audit(req.user.id, 'backup_download');
  res.setHeader('Content-Disposition', 'attachment; filename="talco-backup-' + new Date().toISOString().slice(0, 10) + '.json"'); res.json(data);
}));
// nightly metadata backup to Drive (a keep-awake pinger on the free host keeps this timer alive)

// ---------- Purchase requests ----------
const PR_STATUS = ['draft', 'sent', 'received'];
const PR_ROLES = ['admin', 'doc_controller', 'engineer'];
const num = v => { const n = parseFloat(String(v ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/[^\d.\-]/g, '')); return Number.isFinite(n) ? n : null; };
const cleanItems = items => (Array.isArray(items) ? items : []).map(i => ({ ref: String(i.ref || '').slice(0, 200), desc: String(i.desc || '').slice(0, 1000), unit: String(i.unit || '').slice(0, 40), qty: num(i.qty), price: num(i.price) })).filter(i => i.desc.trim() || i.ref.trim() || i.qty != null || i.price != null).slice(0, 200);
const prTotals = items => { let sub = 0, priced = false; for (const i of items) if (i.qty != null && i.price != null) { sub += i.qty * i.price; priced = true; } const r2 = x => Math.round(x * 100) / 100; return priced ? { sub: r2(sub), vat: r2(sub * 0.15), total: r2(sub * 1.15) } : null; };
const PRSEL = `SELECT p.id, p.project_id, p.number, p.category, to_char(p.pr_date,'YYYY-MM-DD') pr_date, p.requester_id, p.requester_name, p.requester_title, p.supplier, p.manager, p.notes, p.status, p.items, p.discipline, p.created_by, p.version, p.att_name, p.att_size, p.created_at, p.updated_at, pr.name project_name, pr.code project_code FROM purchase_requests p JOIN projects pr ON pr.id=p.project_id`;
const DCODE = { ELEC: 'كهرباء', MECH: 'ميكانيكا', ARCH: 'معماري', STR: 'إنشائي', CIV: 'مدني', GEN: 'عام' };
const prCanEdit = (r, u) => PR_ROLES.includes(u.role) && (r.status === 'draft' ? (u.role === 'admin' || r.requester_id === u.id || r.created_by === u.id) : (u.role === 'admin' || r.requester_id === u.id));
const prOut = (r, u) => { const items = typeof r.items === 'string' ? JSON.parse(r.items) : r.items; const o = { ...r, discipline: r.discipline || DCODE[String(r.number).split('-')[1]] || '', items, totals: prTotals(items), has_att: !!r.att_name };
  if (u) { o.can_edit = prCanEdit(r, u); o.can_attach = PR_ROLES.includes(u.role) && (!r.att_name || o.can_edit); } return o; };
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const snapOf = c => JSON.stringify({ number: c.number, category: c.category, discipline: c.discipline || DCODE[String(c.number).split('-')[1]] || '', pr_date: typeof c.pr_date === 'string' ? c.pr_date.slice(0, 10) : new Date(c.pr_date).toISOString().slice(0, 10), requester_name: c.requester_name || '', requester_title: c.requester_title || '', supplier: c.supplier || '', manager: c.manager || '', notes: c.notes || '', status: c.status, project_name: c.project_name || '', items: cleanItems(typeof c.items === 'string' ? JSON.parse(c.items) : c.items) });
const supaUsedAll = async () => +(await one("SELECT (SELECT COALESCE(SUM(size),0) FROM versions WHERE backend='supabase') + (SELECT COALESCE(SUM(src_size),0) FROM versions WHERE src_backend='supabase') + (SELECT COALESCE(SUM(size),0) FROM pr_versions WHERE backend='supabase' AND deleted_at IS NULL) + (SELECT COALESCE(SUM(size),0) FROM dn_versions WHERE backend='supabase' AND deleted_at IS NULL) b")).b;
// freeze the current state of a non-draft PR as a new version (hash-chained); the PDF snapshot is rendered from the frozen data
async function prSnapshot(prId, user, why) {
  const c = await one(`${PRSEL} WHERE p.id=$1`, [prId]); const data = snapOf(c); const last = await one('SELECT version,hash FROM pr_versions WHERE pr_id=$1 ORDER BY version DESC LIMIT 1', [prId]);
  const ver = (last ? last.version : 0) + 1, prev = last ? last.hash : '';
  const v = await one('INSERT INTO pr_versions(pr_id,version,data_text,hash,prev_hash,created_by,created_by_name) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id', [prId, ver, data, sha(prev + data), prev, user ? user.id : null, user ? user.full_name : null]);
  await q('UPDATE purchase_requests SET version=$2 WHERE id=$1', [prId, ver]); await audit(user ? user.id : null, 'pr_version', `${c.number} → إصدار ${ver}${why ? ' (' + why + ')' : ''}`);
  return { id: v.id, version: ver };
}
async function prVersionPdf(vid) {
  const v = await one('SELECT * FROM pr_versions WHERE id=$1', [vid]); if (!v || v.deleted_at || !v.data_text) throw new Error('الإصدار غير متاح');
  if (v.storage_key) return v;
  const pdf = await renderPrPdf(cleanPrData(JSON.parse(v.data_text))); const f = path.join(DATA, 'tmp', 'v' + crypto.randomBytes(6).toString('hex') + '.pdf'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, pdf);
  const r = await storage.put({ path: f, name: 'pr.pdf', size: pdf.length, mime: 'application/pdf' }, await supaUsedAll());
  await q('UPDATE pr_versions SET backend=$2, storage_key=$3, size=$4, pdf_hash=$5 WHERE id=$1 AND storage_key IS NULL', [vid, r.backend, r.key, pdf.length, sha(pdf.toString('latin1'))]);
  return one('SELECT * FROM pr_versions WHERE id=$1', [vid]);
}
const bgPdf = vid => setTimeout(() => prVersionPdf(vid).catch(e => console.error('version pdf failed', e.message)), 50);
app.get('/api/projects/:id/pr-suggest', auth, wrap(async (req, res) => {
  const pid = +req.params.id; const col = async c => (await q(`SELECT ${c} v FROM purchase_requests WHERE project_id=$1 AND deleted_at IS NULL AND COALESCE(${c},'')<>'' GROUP BY ${c} ORDER BY COUNT(*) DESC, ${c} LIMIT 100`, [pid])).map(r => r.v);
  const units = (await q(`SELECT i->>'unit' v FROM purchase_requests p, jsonb_array_elements(p.items) i WHERE p.project_id=$1 AND p.deleted_at IS NULL AND COALESCE(i->>'unit','')<>'' GROUP BY 1 ORDER BY COUNT(*) DESC, 1 LIMIT 60`, [pid])).map(r => r.v);
  const last = await one(`SELECT number, discipline, requester_title FROM purchase_requests WHERE requester_id=$1 AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`, [req.user.id]);
  res.json({ categories: await col('category'), suppliers: await col('supplier'), managers: await col('manager'), titles: await col('requester_title'), units, last_title: last && last.requester_title || '', last_disc: last && (String(last.number).split('-')[1] || '') || '', last_discipline: last && (last.discipline || DCODE[String(last.number).split('-')[1]]) || '' });
}));
app.get('/api/projects/:id/pr-next', auth, wrap(async (req, res) => {
  const pr = await one('SELECT code FROM projects WHERE id=$1', [+req.params.id]); if (!pr) return res.status(404).json({ error: 'غير موجود' });
  const disc = String(req.query.disc || 'GEN').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'GEN'; const prefix = `${pr.code}-${disc}-`;
  const rows = await q(`SELECT number FROM purchase_requests WHERE project_id=$1 AND number LIKE $2`, [+req.params.id, prefix.replace(/[%_]/g, '') + '%']);
  let mx = 0; for (const r of rows) { const m = String(r.number).slice(prefix.length).match(/^(\d+)$/); if (m) mx = Math.max(mx, +m[1]); }
  res.json({ number: prefix + String(mx + 1).padStart(3, '0') });
}));
app.get('/api/purchase-requests', auth, wrap(async (req, res) => {
  const w = ['p.deleted_at IS NULL'], a = []; const add = (c, v) => { a.push(v); w.push(c.replace('?', '$' + a.length)); };
  if (req.query.project) add('p.project_id=?', +req.query.project); if (req.query.category) add('p.category=?', req.query.category); if (req.query.status) add('p.status=?', req.query.status); if (req.query.requester) add('p.requester_name=?', req.query.requester);
  if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.from || '')) add('p.pr_date>=?::date', req.query.from); if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.to || '')) add('p.pr_date<=?::date', req.query.to);
  if (req.query.q) { a.push('%' + String(req.query.q).trim() + '%'); w.push(`(ar_norm(p.number) LIKE ar_norm($${a.length}) OR ar_norm(p.category) LIKE ar_norm($${a.length}) OR ar_norm(p.supplier) LIKE ar_norm($${a.length}) OR ar_norm(p.requester_name) LIKE ar_norm($${a.length}) OR ar_norm(p.items::text) LIKE ar_norm($${a.length}))`); }
  const SORTS = { date: 'p.pr_date', number: 'p.number', category: 'p.category', updated: 'p.updated_at', created: 'p.id' };
  const ord = `${SORTS[req.query.sort] || 'p.pr_date'} ${req.query.dir === 'asc' ? 'ASC' : 'DESC'}, p.id DESC`;
  res.json((await q(`${PRSEL} WHERE ${w.join(' AND ')} ORDER BY ${ord} LIMIT 500`, a)).map(r => prOut(r, req.user)));
}));

// ---- PR PDF from the company's Excel template (LibreOffice) ----
const { execFile } = require('child_process'), osx = require('os');
let prPdfBusy = Promise.resolve();
const LO_PROFILE = path.join(osx.tmpdir(), 'lo-profile');
const cleanPrData = b => { const items = Array.isArray(b.items) ? b.items.slice(0, 200) : []; const nm = v => (v === null || v === undefined || v === '' || isNaN(+v)) ? null : +v;
  return { number: String(b.number || '').slice(0, 60), pr_date: String(b.pr_date || '').slice(0, 10), project_name: String(b.project_name || '').slice(0, 300), supplier: String(b.supplier || '').slice(0, 300), requester_name: String(b.requester_name || '').slice(0, 120), requester_title: String(b.requester_title || '').slice(0, 120), manager: String(b.manager || '').slice(0, 120), notes: String(b.notes || '').slice(0, 2000), category: String(b.category || '').slice(0, 120), items: items.map(i => ({ ref: String(i.ref || '').slice(0, 200), desc: String(i.desc || '').slice(0, 1000), unit: String(i.unit || '').slice(0, 40), qty: nm(i.qty), price: nm(i.price) })) }; };
const renderPrPdf = data => { const run = async () => {
    const dir = fs.mkdtempSync(path.join(osx.tmpdir(), 'pr-')); const jf = path.join(dir, 'd.json'); fs.writeFileSync(jf, JSON.stringify(data));
    const conv = prof => new Promise((ok, no) => execFile('python3', [path.join(__dirname, 'pr_fill.py'), jf, dir], { timeout: 100000, env: { ...process.env, LO_PROFILE: prof } }, (e, so, se) => e ? no(new Error(String(se || e).slice(0, 300))) : ok()));
    try { try { await conv(LO_PROFILE); } catch (e1) { console.error('pr-pdf first attempt failed, retrying with fresh profile:', e1.message); await conv(fs.mkdtempSync(path.join(osx.tmpdir(), 'lo-fresh-'))); } return fs.readFileSync(path.join(dir, 'pr.pdf')); }
    finally { fs.rm(dir, { recursive: true, force: true }, () => {}); } };
  const job = prPdfBusy.then(run, run); prPdfBusy = job.catch(() => {}); return job; };
app.post('/api/pr-pdf', auth, wrap(async (req, res) => {
  let pdf; try { pdf = await renderPrPdf(cleanPrData(req.body || {})); } catch (e) { return res.status(500).json({ error: 'تعذر إنشاء ملف PDF' }); }
  res.set('Content-Type', 'application/pdf'); res.send(pdf);
}));
app.get('/api/purchase-requests/:id', auth, wrap(async (req, res) => { const r = await one(`${PRSEL} WHERE p.id=$1`, [+req.params.id]); if (!r) return res.status(404).json({ error: 'غير موجود' }); const o = prOut(r, req.user); o.received = await prReceived(r.id); o.delivery_notes = await prDns(r.id); const lv = await one('SELECT version,data_text FROM pr_versions WHERE pr_id=$1 ORDER BY version DESC LIMIT 1', [r.id]); o.integrity = !lv ? (r.status === 'draft' ? 'draft' : 'none') : (!lv.data_text ? 'unknown' : ((a, b) => { a = JSON.parse(a); b = JSON.parse(b); delete a.project_name; delete b.project_name; return JSON.stringify(a) === JSON.stringify(b); })(lv.data_text, snapOf(r)) ? 'ok' : 'mismatch'); res.json(o); }));
const prFields = (b, req) => {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(b.pr_date || '') ? b.pr_date : new Date().toISOString().slice(0, 10);
  return { number: String(b.number || '').trim().slice(0, 60), category: String(b.category || '').trim().slice(0, 120), pr_date: date, requester_name: String(b.requester_name || req.user.full_name).trim().slice(0, 120), requester_title: String(b.requester_title || '').trim().slice(0, 120), supplier: String(b.supplier || '').trim().slice(0, 300), manager: String(b.manager || '').trim().slice(0, 120), notes: String(b.notes || '').trim().slice(0, 2000), discipline: String(b.discipline || '').trim().slice(0, 60), status: PR_STATUS.includes(b.status) ? b.status : 'draft', items: JSON.stringify(cleanItems(b.items)) };
};
app.post('/api/purchase-requests', auth, need(...PR_ROLES), wrap(async (req, res) => {
  const pid = +req.body.project_id; if (!pid || !(await one('SELECT id FROM projects WHERE id=$1', [pid]))) return res.status(400).json({ error: 'اختر المشروع' });
  const f = prFields(req.body, req); if (!f.number) return res.status(400).json({ error: 'رقم الطلب مطلوب' }); if (!f.category) return res.status(400).json({ error: 'نوع الطلب مطلوب' });
  if (await one('SELECT id FROM purchase_requests WHERE project_id=$1 AND number=$2 AND deleted_at IS NULL', [pid, f.number])) return res.status(400).json({ error: 'رقم الطلب مستخدم من قبل' });
  const r = await one(`INSERT INTO purchase_requests(project_id,number,category,pr_date,requester_id,requester_name,requester_title,supplier,manager,notes,status,items,created_by,discipline) VALUES($1,$2,$3,$4::date,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$5,$13) RETURNING id`, [pid, f.number, f.category, f.pr_date, req.user.id, f.requester_name, f.requester_title, f.supplier, f.manager, f.notes, f.status, f.items, f.discipline]);
  await audit(req.user.id, 'pr_create', f.number + ' - ' + f.category); if (f.status !== 'draft') { const sv = await prSnapshot(r.id, req.user, 'إنشاء'); bgPdf(sv.id); } res.json({ id: r.id });
}));
app.patch('/api/purchase-requests/:id', auth, need(...PR_ROLES), wrap(async (req, res) => {
  const cur = await one('SELECT * FROM purchase_requests WHERE id=$1 AND deleted_at IS NULL', [+req.params.id]); if (!cur) return res.status(404).json({ error: 'غير موجود' });
  if (!prCanEdit(cur, req.user)) return res.status(403).json({ error: cur.status === 'draft' ? 'المسودة يعدلها منشئها فقط' : 'الطلب مقفل للتعديل: المدير أو مقدم الطلب الأصلي فقط' });
  const f = prFields({ ...req.body, requester_name: req.body.requester_name || cur.requester_name }, req); if (!f.number) return res.status(400).json({ error: 'رقم الطلب مطلوب' }); if (!f.category) return res.status(400).json({ error: 'نوع الطلب مطلوب' });
  if (await one('SELECT id FROM purchase_requests WHERE project_id=$1 AND number=$2 AND deleted_at IS NULL AND id<>$3', [cur.project_id, f.number, cur.id])) return res.status(400).json({ error: 'رقم الطلب مستخدم من قبل' });
  await q(`UPDATE purchase_requests SET number=$2,category=$3,pr_date=$4::date,requester_name=$5,requester_title=$6,supplier=$7,manager=$8,notes=$9,status=$10,items=$11::jsonb,discipline=$12,updated_at=now() WHERE id=$1`, [cur.id, f.number, f.category, f.pr_date, f.requester_name, f.requester_title, f.supplier, f.manager, f.notes, f.status, f.items, f.discipline]);
  await audit(req.user.id, f.status !== cur.status ? 'pr_status' : 'pr_edit', f.number + (f.status !== cur.status ? ' → ' + f.status : '')); let ver = cur.version; if (f.status !== 'draft') { const sv = await prSnapshot(cur.id, req.user, f.status !== cur.status ? 'تغيير الحالة' : 'تعديل'); ver = sv.version; bgPdf(sv.id); } res.json({ ok: true, version: ver });
}));
app.post('/api/purchase-requests/:id/duplicate', auth, need(...PR_ROLES), wrap(async (req, res) => {
  const c = await one('SELECT * FROM purchase_requests WHERE id=$1 AND deleted_at IS NULL', [+req.params.id]); if (!c) return res.status(404).json({ error: 'غير موجود' });
  const pr = await one('SELECT code FROM projects WHERE id=$1', [c.project_id]); const m = String(c.number).match(/^(.*-)(\d+)$/); const prefix = m ? m[1] : `${pr.code}-GEN-`;
  const rows = await q('SELECT number FROM purchase_requests WHERE project_id=$1 AND number LIKE $2', [c.project_id, prefix.replace(/[%_]/g, '') + '%']); let mx = 0; for (const r of rows) { const mm = String(r.number).slice(prefix.length).match(/^(\d+)$/); if (mm) mx = Math.max(mx, +mm[1]); }
  const number = prefix + String(mx + 1).padStart(m ? m[2].length : 3, '0'); const items = typeof c.items === 'string' ? c.items : JSON.stringify(c.items);
  const r = await one(`INSERT INTO purchase_requests(project_id,number,category,pr_date,requester_id,requester_name,requester_title,supplier,manager,notes,status,items,created_by,discipline) VALUES($1,$2,$3,CURRENT_DATE,$4,$5,$6,$7,$8,$9,'draft',$10::jsonb,$4,$11) RETURNING id`, [c.project_id, number, c.category, req.user.id, req.user.full_name, c.requester_title, c.supplier, c.manager, c.notes, items, c.discipline || DCODE[String(c.number).split('-')[1]] || null]);
  await audit(req.user.id, 'pr_duplicate', c.number + ' → ' + number); res.json({ id: r.id, number });
}));
app.delete('/api/purchase-requests/:id', auth, need(...PR_ROLES), wrap(async (req, res) => {
  const c = await one('SELECT * FROM purchase_requests WHERE id=$1 AND deleted_at IS NULL', [+req.params.id]); if (!c) return res.status(404).json({ error: 'غير موجود' });
  if (!prCanEdit(c, req.user)) return res.status(403).json({ error: 'لا تملك صلاحية حذف هذا الطلب' });
  await q('UPDATE purchase_requests SET deleted_at=now(), deleted_by=$2 WHERE id=$1', [c.id, req.user.id]); await audit(req.user.id, 'pr_trash', c.number); res.json({ ok: true });
}));

// ---- versions ----
app.get('/api/purchase-requests/:id/versions', auth, wrap(async (req, res) => {
  const rows = await q('SELECT id,version,hash,prev_hash,created_by_name,created_at,deleted_at,(storage_key IS NOT NULL) has_pdf,data_text FROM pr_versions WHERE pr_id=$1 ORDER BY version DESC', [+req.params.id]);
  const asc = rows.slice().reverse(); const bad = new Set(); let prev = '';
  for (const v of asc) { if (v.prev_hash !== prev) bad.add(v.id); if (v.data_text && sha(v.prev_hash + v.data_text) !== v.hash) bad.add(v.id); prev = v.hash; }
  res.json(rows.map(v => { let st = null, tot = null; if (v.data_text) { try { const d = JSON.parse(v.data_text); st = d.status; const t = prTotals(d.items); tot = t && t.total; } catch {} } return { id: v.id, version: v.version, hash: v.hash.slice(0, 10), created_by_name: v.created_by_name, created_at: v.created_at, deleted: !!v.deleted_at, has_pdf: v.has_pdf, status: st, total: tot, ok: !bad.has(v.id) }; }));
}));
app.get('/api/pr-versions/:id/pdf', auth, wrap(async (req, res) => {
  const v0 = await one('SELECT v.*,p.number FROM pr_versions v JOIN purchase_requests p ON p.id=v.pr_id WHERE v.id=$1', [+req.params.id]); if (!v0 || v0.deleted_at) return res.status(404).json({ error: 'غير موجود' });
  const v = await prVersionPdf(v0.id); const stream = await storage.get(v);
  res.setHeader('Content-Disposition', "attachment; filename*=UTF-8''" + encodeURIComponent(`${v0.number}-v${v0.version}.pdf`)); res.setHeader('Content-Type', 'application/pdf'); stream.pipe(res);
}));
app.delete('/api/pr-versions/:id', auth, need(...PR_ROLES), wrap(async (req, res) => {
  const v = await one('SELECT v.*,p.number,p.status,p.requester_id,p.created_by,p.version cur FROM pr_versions v JOIN purchase_requests p ON p.id=v.pr_id WHERE v.id=$1 AND v.deleted_at IS NULL', [+req.params.id]); if (!v) return res.status(404).json({ error: 'غير موجود' });
  if (!prCanEdit(v, req.user)) return res.status(403).json({ error: 'لا تملك صلاحية' }); if (v.version === v.cur) return res.status(400).json({ error: 'لا يمكن حذف الإصدار الحالي' });
  if (v.storage_key) { try { await storage.remove({ backend: v.backend, storage_key: v.storage_key }); } catch (e) { console.error(e.message); } }
  await q('UPDATE pr_versions SET deleted_at=now(), data_text=NULL, storage_key=NULL, backend=NULL WHERE id=$1', [v.id]); await audit(req.user.id, 'pr_version_delete', `${v.number} إصدار ${v.version}`); res.json({ ok: true });
}));
app.post('/api/pr-versions/:id/restore', auth, need(...PR_ROLES), wrap(async (req, res) => {
  const v = await one('SELECT v.*,p.number pn,p.status ps,p.requester_id,p.created_by FROM pr_versions v JOIN purchase_requests p ON p.id=v.pr_id WHERE v.id=$1 AND v.deleted_at IS NULL AND p.deleted_at IS NULL', [+req.params.id]); if (!v || !v.data_text) return res.status(404).json({ error: 'غير موجود' });
  if (!prCanEdit({ status: v.ps, requester_id: v.requester_id, created_by: v.created_by }, req.user)) return res.status(403).json({ error: 'لا تملك صلاحية' });
  const d = JSON.parse(v.data_text);
  await q('UPDATE purchase_requests SET category=$2,pr_date=$3::date,requester_name=$4,requester_title=$5,supplier=$6,manager=$7,notes=$8,status=$9,items=$10::jsonb,discipline=$11,updated_at=now() WHERE id=$1', [v.pr_id, d.category, d.pr_date, d.requester_name, d.requester_title, d.supplier, d.manager, d.notes, d.status, JSON.stringify(d.items), d.discipline]);
  await audit(req.user.id, 'pr_version_restore', `${v.pn} ← إصدار ${v.version}`); let ver = null; if (d.status !== 'draft') { const sv = await prSnapshot(v.pr_id, req.user, 'استرجاع إصدار ' + v.version); ver = sv.version; bgPdf(sv.id); } res.json({ ok: true, version: ver });
}));
// ---- signed original (scan) attachment ----
app.post('/api/purchase-requests/:id/attachment', auth, need(...PR_ROLES), upload.single('file'), wrap(async (req, res) => {
  const c = await one('SELECT * FROM purchase_requests WHERE id=$1 AND deleted_at IS NULL', [+req.params.id]); if (!c || !req.file) return res.status(404).json({ error: 'غير موجود' });
  if (c.att_name && !prCanEdit(c, req.user)) { fs.unlink(req.file.path, () => {}); return res.status(403).json({ error: 'استبدال المرفق للمدير أو مقدم الطلب الأصلي فقط' }); }
  const orig = Buffer.from(req.file.originalname, 'latin1').toString('utf8'); const ext = (orig.split('.').pop() || '').toLowerCase();
  if (!['pdf', 'png', 'jpg', 'jpeg', 'webp', 'heic'].includes(ext)) { fs.unlink(req.file.path, () => {}); return res.status(400).json({ error: 'المرفق يجب أن يكون PDF أو صورة' }); }
  if (req.file.size > 30 * 1024 * 1024) { fs.unlink(req.file.path, () => {}); return res.status(400).json({ error: 'الحد الأقصى للمرفق 30 ميجابايت' }); }
  const r = await storage.put({ path: req.file.path, name: orig, size: req.file.size, mime: req.file.mimetype }, await supaUsedAll());
  if (c.att_key) { try { await storage.remove({ backend: c.att_backend, storage_key: c.att_key }); } catch (e) { console.error(e.message); } }
  await q('UPDATE purchase_requests SET att_backend=$2,att_key=$3,att_name=$4,att_size=$5,att_mime=$6 WHERE id=$1', [c.id, r.backend, r.key, orig, req.file.size, req.file.mimetype]);
  await audit(req.user.id, 'pr_attach', `${c.number} - ${orig}`); res.json({ ok: true, name: orig });
}));
app.get('/api/purchase-requests/:id/attachment', auth, wrap(async (req, res) => {
  const c = await one('SELECT * FROM purchase_requests WHERE id=$1 AND att_key IS NOT NULL', [+req.params.id]); if (!c) return res.status(404).json({ error: 'لا يوجد مرفق' });
  const stream = await storage.get({ backend: c.att_backend, storage_key: c.att_key }); const ext = (c.att_name.split('.').pop() || '').toLowerCase();
  const MT = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
  res.setHeader('Content-Disposition', (req.query.view ? 'inline' : 'attachment') + "; filename*=UTF-8''" + encodeURIComponent(c.att_name)); res.setHeader('Content-Type', MT[ext] || c.att_mime || 'application/octet-stream'); res.setHeader('X-Content-Type-Options', 'nosniff'); stream.pipe(res);
}));
app.delete('/api/purchase-requests/:id/attachment', auth, need(...PR_ROLES), wrap(async (req, res) => {
  const c = await one('SELECT * FROM purchase_requests WHERE id=$1 AND att_key IS NOT NULL', [+req.params.id]); if (!c) return res.status(404).json({ error: 'لا يوجد مرفق' });
  if (!prCanEdit(c, req.user)) return res.status(403).json({ error: 'لا تملك صلاحية' });
  try { await storage.remove({ backend: c.att_backend, storage_key: c.att_key }); } catch (e) { console.error(e.message); }
  await q('UPDATE purchase_requests SET att_backend=NULL,att_key=NULL,att_name=NULL,att_size=NULL,att_mime=NULL WHERE id=$1', [c.id]); await audit(req.user.id, 'pr_attach_delete', c.number); res.json({ ok: true });
}));
// ---- import old PRs from Excel files in the company template ----
app.post('/api/purchase-requests/import', auth, need(...PR_ROLES), upload.array('files', 60), wrap(async (req, res) => {
  const files = req.files || []; const cleanup = () => files.forEach(f => fs.unlink(f.path, () => {}));
  try {
    const pid = +req.body.project_id; const pr = await one('SELECT id,code,name FROM projects WHERE id=$1', [pid]); if (!pr) return res.status(400).json({ error: 'اختر المشروع' }); if (!files.length) return res.status(400).json({ error: 'اختر ملفاً واحداً على الأقل' });
    const status = PR_STATUS.includes(req.body.status) ? req.body.status : 'received';
    const mf = path.join(DATA, 'tmp', 'm' + crypto.randomBytes(6).toString('hex') + '.json'); fs.mkdirSync(path.dirname(mf), { recursive: true });
    fs.writeFileSync(mf, JSON.stringify(files.map(f => ({ path: f.path, name: Buffer.from(f.originalname, 'latin1').toString('utf8') }))));
    const out = await new Promise((ok, no) => execFile('python3', [path.join(__dirname, 'pr_parse.py'), mf], { timeout: 100000, maxBuffer: 50e6 }, (e, so) => { fs.unlink(mf, () => {}); e ? no(new Error('تعذر قراءة الملفات')) : ok(JSON.parse(so)); }));
    const results = []; let imported = 0;
    for (const f of out) {
      if (f.error) { results.push({ file: f.file, state: 'error', reason: f.error }); continue; }
      for (const p of f.prs) {
        const number = String(p.number).trim(); const row = { file: f.file, number };
        if (await one('SELECT id FROM purchase_requests WHERE project_id=$1 AND number=$2 AND deleted_at IS NULL', [pid, number])) { results.push({ ...row, state: 'dup', reason: 'الرقم موجود مسبقاً، لم يتم الاستيراد' }); continue; }
        const disc = DCODE[number.split('-')[1]] || ''; const items = cleanItems(p.items); const warns = [];
        if (!p.pr_date) warns.push('التاريخ غير مقروء، استُخدم تاريخ اليوم'); if (number.split('-')[0] !== pr.code) warns.push('رمز المشروع في الرقم يختلف عن المشروع المختار'); if (!disc) warns.push('التخصص غير معروف من الرقم');
        const r = await one(`INSERT INTO purchase_requests(project_id,number,category,pr_date,requester_id,requester_name,requester_title,supplier,manager,notes,status,items,created_by,discipline) VALUES($1,$2,$3,$4::date,NULL,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13) RETURNING id`, [pid, number, 'غير محدد', /^\d{4}-\d{2}-\d{2}$/.test(p.pr_date || '') ? p.pr_date : new Date().toISOString().slice(0, 10), String(p.requester_name || '').slice(0, 120), String(p.requester_title || '').slice(0, 120), String(p.supplier || '').slice(0, 300), String(p.manager || '').slice(0, 120), String(p.notes || '').slice(0, 2000), status, JSON.stringify(items), req.user.id, disc || null]);
        if (status !== 'draft') await prSnapshot(r.id, req.user, 'استيراد');
        imported++; results.push({ ...row, state: 'ok', id: r.id, discipline: disc, items: items.length, warn: warns.join('، ') });
      }
    }
    await audit(req.user.id, 'pr_import', `${imported} من ${results.length}`); res.json({ imported, results });
  } finally { cleanup(); }
}));
app.post('/api/purchase-requests/:id/restore', auth, need('admin', 'doc_controller'), wrap(async (req, res) => {
  const c = await one('SELECT * FROM purchase_requests WHERE id=$1 AND deleted_at IS NOT NULL', [+req.params.id]); if (!c) return res.status(404).json({ error: 'غير موجود' });
  let number = c.number; if (await one('SELECT id FROM purchase_requests WHERE project_id=$1 AND number=$2 AND deleted_at IS NULL', [c.project_id, number])) number += ' (مستعاد)';
  await q('UPDATE purchase_requests SET deleted_at=NULL, deleted_by=NULL, number=$2 WHERE id=$1', [c.id, number]); await audit(req.user.id, 'pr_restore', number); res.json({ ok: true });
}));
app.delete('/api/purchase-requests/:id/purge', auth, need('admin', 'doc_controller'), wrap(async (req, res) => {
  const c = await one('SELECT * FROM purchase_requests WHERE id=$1 AND deleted_at IS NOT NULL', [+req.params.id]); if (!c) return res.status(404).json({ error: 'غير موجود' });
  for (const v of await q('SELECT backend,storage_key FROM pr_versions WHERE pr_id=$1 AND storage_key IS NOT NULL', [c.id])) { try { await storage.remove({ backend: v.backend, storage_key: v.storage_key }); } catch (e) { console.error(e.message); } } if (c.att_key) { try { await storage.remove({ backend: c.att_backend, storage_key: c.att_key }); } catch (e) { console.error(e.message); } }
  await q('DELETE FROM pr_versions WHERE pr_id=$1', [c.id]); await q('DELETE FROM purchase_requests WHERE id=$1', [c.id]); await audit(req.user.id, 'pr_purge', c.number); res.json({ ok: true });
}));
// ---------- Delivery notes (اذن استلام / استلام مواد) ----------
const DNSEL = `SELECT d.id, d.project_id, d.pr_id, d.pr_number, d.serial, d.material_type, to_char(d.dn_date,'YYYY-MM-DD') dn_date, d.receiver_name, d.receiver_title, d.manager, d.notes, d.status, d.items, d.created_by, d.version, d.created_at, d.updated_at, pr.name project_name, pr.code project_code FROM delivery_notes d JOIN projects pr ON pr.id=d.project_id`;
const dnCanEdit = (r, u) => PR_ROLES.includes(u.role) && (u.role === 'admin' || r.created_by === u.id);
const dnOut = (r, u) => { const items = typeof r.items === 'string' ? JSON.parse(r.items) : r.items; const o = { ...r, items }; if (u) o.can_edit = dnCanEdit(r, u); return o; };
const cleanDnItems = items => (Array.isArray(items) ? items : []).map(i => ({ ref: String(i.ref || '').slice(0, 200), desc: String(i.desc || '').slice(0, 1000), unit: String(i.unit || '').slice(0, 40), ordered: num(i.ordered), received: num(i.received), reason: String(i.reason || '').slice(0, 1000) })).filter(i => i.desc.trim() || i.ref.trim() || i.received != null || i.ordered != null).slice(0, 200);
const dnSnapOf = c => JSON.stringify({ serial: c.serial, pr_number: c.pr_number, material_type: c.material_type || '', dn_date: typeof c.dn_date === 'string' ? c.dn_date.slice(0, 10) : new Date(c.dn_date).toISOString().slice(0, 10), receiver_name: c.receiver_name || '', receiver_title: c.receiver_title || '', manager: c.manager || '', notes: c.notes || '', status: c.status, project_name: c.project_name || '', items: cleanDnItems(typeof c.items === 'string' ? JSON.parse(c.items) : c.items) });
async function dnSnapshot(dnId, user, why) {
  const c = await one(`${DNSEL} WHERE d.id=$1`, [dnId]); const data = dnSnapOf(c); const last = await one('SELECT version,hash FROM dn_versions WHERE dn_id=$1 ORDER BY version DESC LIMIT 1', [dnId]);
  const ver = (last ? last.version : 0) + 1, prev = last ? last.hash : '';
  const v = await one('INSERT INTO dn_versions(dn_id,version,data_text,hash,prev_hash,created_by,created_by_name) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id', [dnId, ver, data, sha(prev + data), prev, user ? user.id : null, user ? user.full_name : null]);
  await q('UPDATE delivery_notes SET version=$2 WHERE id=$1', [dnId, ver]); await audit(user ? user.id : null, 'dn_version', `${c.serial} → إصدار ${ver}${why ? ' (' + why + ')' : ''}`);
  return { id: v.id, version: ver };
}
const cleanDnData = b => { const items = Array.isArray(b.items) ? b.items.slice(0, 200) : []; const nm = v => (v === null || v === undefined || v === '' || isNaN(+v)) ? null : +v;
  return { pr_number: String(b.pr_number || '').slice(0, 60), dn_date: String(b.dn_date || '').slice(0, 10), project_name: String(b.project_name || '').slice(0, 300), material_type: String(b.material_type || '').slice(0, 300), receiver_name: String(b.receiver_name || '').slice(0, 120), receiver_title: String(b.receiver_title || '').slice(0, 120), manager: String(b.manager || '').slice(0, 120), notes: String(b.notes || '').slice(0, 2000), items: items.map(i => ({ ref: String(i.ref || '').slice(0, 200), desc: String(i.desc || '').slice(0, 1000), unit: String(i.unit || '').slice(0, 40), ordered: nm(i.ordered), received: nm(i.received), reason: String(i.reason || '').slice(0, 1000) })) }; };
const renderDnPdf = data => { const run = async () => {
    const dir = fs.mkdtempSync(path.join(osx.tmpdir(), 'dn-')); const jf = path.join(dir, 'd.json'); fs.writeFileSync(jf, JSON.stringify(data));
    const conv = prof => new Promise((ok, no) => execFile('python3', [path.join(__dirname, 'dn_fill.py'), jf, dir], { timeout: 100000, env: { ...process.env, LO_PROFILE: prof } }, (e, so, se) => e ? no(new Error(String(se || e).slice(0, 300))) : ok()));
    try { try { await conv(LO_PROFILE); } catch (e1) { console.error('dn-pdf first attempt failed, retrying with fresh profile:', e1.message); await conv(fs.mkdtempSync(path.join(osx.tmpdir(), 'lo-fresh-'))); } return fs.readFileSync(path.join(dir, 'dn.pdf')); }
    finally { fs.rm(dir, { recursive: true, force: true }, () => {}); } };
  const job = prPdfBusy.then(run, run); prPdfBusy = job.catch(() => {}); return job; };
async function dnVersionPdf(vid) {
  const v = await one('SELECT * FROM dn_versions WHERE id=$1', [vid]); if (!v || v.deleted_at || !v.data_text) throw new Error('الإصدار غير متاح');
  if (v.storage_key) return v;
  const pdf = await renderDnPdf(cleanDnData(JSON.parse(v.data_text))); const f = path.join(DATA, 'tmp', 'v' + crypto.randomBytes(6).toString('hex') + '.pdf'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, pdf);
  const r = await storage.put({ path: f, name: 'dn.pdf', size: pdf.length, mime: 'application/pdf' }, await supaUsedAll());
  await q('UPDATE dn_versions SET backend=$2, storage_key=$3, size=$4, pdf_hash=$5 WHERE id=$1 AND storage_key IS NULL', [vid, r.backend, r.key, pdf.length, sha(pdf.toString('latin1'))]);
  return one('SELECT * FROM dn_versions WHERE id=$1', [vid]);
}
const bgDnPdf = vid => setTimeout(() => dnVersionPdf(vid).catch(e => console.error('dn version pdf failed', e.message)), 50);
const prReceived = async prId => { const acc = []; for (const d of await q(`SELECT items FROM delivery_notes WHERE pr_id=$1 AND deleted_at IS NULL AND status<>'draft'`, [prId])) { const its = typeof d.items === 'string' ? JSON.parse(d.items) : d.items; its.forEach((it, i) => { if (it.received != null) acc[i] = (acc[i] || 0) + it.received; }); } return acc; };
const prDns = async prId => q(`SELECT id, serial, to_char(dn_date,'YYYY-MM-DD') dn_date, status FROM delivery_notes WHERE pr_id=$1 AND deleted_at IS NULL ORDER BY id DESC`, [prId]);
app.get('/api/projects/:id/pr-lookup', auth, need(...PR_ROLES), wrap(async (req, res) => {
  const r = await one(`${PRSEL} WHERE p.project_id=$1 AND p.number=$2 AND p.deleted_at IS NULL`, [+req.params.id, String(req.query.number || '').trim()]);
  if (!r) return res.status(404).json({ error: 'لم يتم العثور على طلب شراء بهذا الرقم في هذا المشروع' });
  res.json({ ...prOut(r, req.user), received: await prReceived(r.id), delivery_notes: await prDns(r.id) });
}));
app.get('/api/delivery-notes', auth, wrap(async (req, res) => {
  const w = ['d.deleted_at IS NULL'], a = []; if (req.query.project) { a.push(+req.query.project); w.push('d.project_id=$' + a.length); }
  res.json((await q(`${DNSEL} WHERE ${w.join(' AND ')} ORDER BY d.dn_date DESC, d.id DESC LIMIT 500`, a)).map(r => dnOut(r, req.user)));
}));
const dnFields = (b, req) => { const date = /^\d{4}-\d{2}-\d{2}$/.test(b.dn_date || '') ? b.dn_date : new Date().toISOString().slice(0, 10);
  return { material_type: String(b.material_type || '').trim().slice(0, 300), dn_date: date, receiver_name: String(b.receiver_name || req.user.full_name).trim().slice(0, 120), receiver_title: String(b.receiver_title || '').trim().slice(0, 120), manager: String(b.manager || '').trim().slice(0, 120), notes: String(b.notes || '').trim().slice(0, 2000), status: PR_STATUS.includes(b.status) ? b.status : 'draft', items: JSON.stringify(cleanDnItems(b.items)) }; };
app.post('/api/delivery-notes', auth, need(...PR_ROLES), wrap(async (req, res) => {
  const pid = +req.body.project_id; const pr0 = await one(`${PRSEL} WHERE p.project_id=$1 AND p.number=$2 AND p.deleted_at IS NULL`, [pid, String(req.body.pr_number || '').trim()]);
  if (!pr0) return res.status(400).json({ error: 'لم يتم العثور على طلب شراء بهذا الرقم في هذا المشروع' });
  const f = dnFields(req.body, req); if (f.items === '[]') return res.status(400).json({ error: 'أضف بنداً واحداً على الأقل' });
  const code = (await one('SELECT code FROM projects WHERE id=$1', [pid])).code;
  const rows = await q(`SELECT serial FROM delivery_notes WHERE project_id=$1 AND serial LIKE $2`, [pid, code + '-DN-%']); let mx = 0;
  for (const r of rows) { const m = String(r.serial).slice(code.length + 4).match(/^(\d+)$/); if (m) mx = Math.max(mx, +m[1]); }
  const serial = `${code}-DN-${String(mx + 1).padStart(3, '0')}`;
  const r = await one(`INSERT INTO delivery_notes(project_id,pr_id,pr_number,serial,material_type,dn_date,receiver_name,receiver_title,manager,notes,status,items,created_by) VALUES($1,$2,$3,$4,$5,$6::date,$7,$8,$9,$10,$11,$12::jsonb,$13) RETURNING id`, [pid, pr0.id, pr0.number, serial, f.material_type, f.dn_date, f.receiver_name, f.receiver_title, f.manager, f.notes, f.status, f.items, req.user.id]);
  await audit(req.user.id, 'dn_create', `${serial} (${pr0.number})`); if (f.status !== 'draft') { const sv = await dnSnapshot(r.id, req.user, 'إنشاء'); bgDnPdf(sv.id); } res.json({ id: r.id, serial });
}));
app.post('/api/delivery-notes/import', auth, need(...PR_ROLES), upload.array('files', 60), wrap(async (req, res) => {
  const files = req.files || []; const cleanup = () => files.forEach(f => fs.unlink(f.path, () => {}));
  try {
    const pid = +req.body.project_id; const pr = await one('SELECT id,code FROM projects WHERE id=$1', [pid]); if (!pr) return res.status(400).json({ error: 'اختر المشروع' }); if (!files.length) return res.status(400).json({ error: 'اختر ملفاً واحداً على الأقل' });
    const status = PR_STATUS.includes(req.body.status) ? req.body.status : 'received';
    const mf = path.join(DATA, 'tmp', 'm' + crypto.randomBytes(6).toString('hex') + '.json'); fs.mkdirSync(path.dirname(mf), { recursive: true });
    fs.writeFileSync(mf, JSON.stringify(files.map(f => ({ path: f.path, name: Buffer.from(f.originalname, 'latin1').toString('utf8') }))));
    const out = await new Promise((ok, no) => execFile('python3', [path.join(__dirname, 'dn_parse.py'), mf], { timeout: 100000, maxBuffer: 50e6 }, (e, so) => { fs.unlink(mf, () => {}); e ? no(new Error('تعذر قراءة الملفات')) : ok(JSON.parse(so)); }));
    const results = []; let imported = 0;
    for (const f of out) {
      if (f.error) { results.push({ file: f.file, state: 'error', reason: f.error }); continue; }
      for (const d of f.dns) {
        const row = { file: f.file, number: d.pr_number };
        const pr0 = await one('SELECT id,number FROM purchase_requests WHERE project_id=$1 AND number=$2 AND deleted_at IS NULL', [pid, d.pr_number]);
        if (!pr0) { results.push({ ...row, state: 'error', reason: 'لا يوجد طلب شراء بهذا الرقم في المشروع. استورد طلب الشراء أولاً' }); continue; }
        const items = cleanDnItems(d.items); if (!items.length) { results.push({ ...row, state: 'error', reason: 'لا توجد بنود' }); continue; }
        const date = /^\d{4}-\d{2}-\d{2}$/.test(d.dn_date || '') ? d.dn_date : null;
        const dup = await one(`SELECT serial FROM delivery_notes WHERE pr_id=$1 AND deleted_at IS NULL AND dn_date=COALESCE($2::date,dn_date) AND items=$3::jsonb`, [pr0.id, date, JSON.stringify(items)]);
        if (dup) { results.push({ ...row, state: 'dup', reason: 'مستورد مسبقاً (' + dup.serial + ')' }); continue; }
        const rows = await q(`SELECT serial FROM delivery_notes WHERE project_id=$1 AND serial LIKE $2`, [pid, pr.code + '-DN-%']); let mx = 0;
        for (const r of rows) { const m = String(r.serial).slice(pr.code.length + 4).match(/^(\d+)$/); if (m) mx = Math.max(mx, +m[1]); }
        const serial = `${pr.code}-DN-${String(mx + 1).padStart(3, '0')}`;
        const r = await one(`INSERT INTO delivery_notes(project_id,pr_id,pr_number,serial,material_type,dn_date,receiver_name,receiver_title,manager,notes,status,items,created_by) VALUES($1,$2,$3,$4,$5,COALESCE($6::date,CURRENT_DATE),$7,$8,$9,$10,$11,$12::jsonb,$13) RETURNING id`, [pid, pr0.id, pr0.number, serial, String(d.material_type || '').slice(0, 300), date, String(d.receiver_name || '').slice(0, 120), String(d.receiver_title || '').slice(0, 120), String(d.manager || '').slice(0, 120), String(d.notes || '').slice(0, 2000), status, JSON.stringify(items), req.user.id]);
        if (status !== 'draft') { const sv = await dnSnapshot(r.id, req.user, 'استيراد'); bgDnPdf(sv.id); }
        imported++; results.push({ ...row, state: 'ok', id: r.id, serial, items: items.length, warn: date ? '' : 'التاريخ غير مقروء، استُخدم تاريخ اليوم' });
      }
    }
    await audit(req.user.id, 'dn_import', `${imported} من ${results.length}`); res.json({ imported, results });
  } finally { cleanup(); }
}));
app.get('/api/delivery-notes/:id', auth, wrap(async (req, res) => { const r = await one(`${DNSEL} WHERE d.id=$1 AND d.deleted_at IS NULL`, [+req.params.id]); if (!r) return res.status(404).json({ error: 'غير موجود' });
  const o = dnOut(r, req.user); const lv = await one('SELECT version,data_text FROM dn_versions WHERE dn_id=$1 ORDER BY version DESC LIMIT 1', [r.id]);
  o.integrity = !lv ? (r.status === 'draft' ? 'draft' : 'none') : (!lv.data_text ? 'unknown' : ((a, b) => { a = JSON.parse(a); b = JSON.parse(b); delete a.project_name; delete b.project_name; return JSON.stringify(a) === JSON.stringify(b); })(lv.data_text, dnSnapOf(r)) ? 'ok' : 'mismatch'); res.json(o); }));
app.patch('/api/delivery-notes/:id', auth, need(...PR_ROLES), wrap(async (req, res) => {
  const cur = await one('SELECT * FROM delivery_notes WHERE id=$1 AND deleted_at IS NULL', [+req.params.id]); if (!cur) return res.status(404).json({ error: 'غير موجود' });
  if (!dnCanEdit(cur, req.user)) return res.status(403).json({ error: cur.status === 'draft' ? 'المسودة يعدلها منشئها فقط' : 'الإذن مقفل للتعديل: المدير أو منشئه فقط' });
  const f = dnFields({ ...req.body, receiver_name: req.body.receiver_name || cur.receiver_name }, req);
  await q(`UPDATE delivery_notes SET material_type=$2,dn_date=$3::date,receiver_name=$4,receiver_title=$5,manager=$6,notes=$7,status=$8,items=$9::jsonb,updated_at=now() WHERE id=$1`, [cur.id, f.material_type, f.dn_date, f.receiver_name, f.receiver_title, f.manager, f.notes, f.status, f.items]);
  await audit(req.user.id, f.status !== cur.status ? 'dn_status' : 'dn_edit', cur.serial + (f.status !== cur.status ? ' → ' + f.status : '')); let ver = cur.version; if (f.status !== 'draft') { const sv = await dnSnapshot(cur.id, req.user, f.status !== cur.status ? 'تغيير الحالة' : 'تعديل'); ver = sv.version; bgDnPdf(sv.id); } res.json({ ok: true, version: ver });
}));
app.delete('/api/delivery-notes/:id', auth, need(...PR_ROLES), wrap(async (req, res) => {
  const c = await one('SELECT * FROM delivery_notes WHERE id=$1 AND deleted_at IS NULL', [+req.params.id]); if (!c) return res.status(404).json({ error: 'غير موجود' });
  if (!dnCanEdit(c, req.user)) return res.status(403).json({ error: 'لا تملك صلاحية حذف هذا الإذن' });
  await q('UPDATE delivery_notes SET deleted_at=now(), deleted_by=$2 WHERE id=$1', [c.id, req.user.id]); await audit(req.user.id, 'dn_trash', c.serial); res.json({ ok: true });
}));
app.post('/api/delivery-notes/:id/restore', auth, need('admin', 'doc_controller'), wrap(async (req, res) => {
  const c = await one('SELECT * FROM delivery_notes WHERE id=$1 AND deleted_at IS NOT NULL', [+req.params.id]); if (!c) return res.status(404).json({ error: 'غير موجود' });
  await q('UPDATE delivery_notes SET deleted_at=NULL, deleted_by=NULL WHERE id=$1', [c.id]); await audit(req.user.id, 'dn_restore', c.serial); res.json({ ok: true });
}));
app.delete('/api/delivery-notes/:id/purge', auth, need('admin', 'doc_controller'), wrap(async (req, res) => {
  const c = await one('SELECT * FROM delivery_notes WHERE id=$1 AND deleted_at IS NOT NULL', [+req.params.id]); if (!c) return res.status(404).json({ error: 'غير موجود' });
  for (const v of await q('SELECT backend,storage_key FROM dn_versions WHERE dn_id=$1 AND storage_key IS NOT NULL', [c.id])) { try { await storage.remove({ backend: v.backend, storage_key: v.storage_key }); } catch (e) { console.error(e.message); } }
  await q('DELETE FROM dn_versions WHERE dn_id=$1', [c.id]); await q('DELETE FROM delivery_notes WHERE id=$1', [c.id]); await audit(req.user.id, 'dn_purge', c.serial); res.json({ ok: true });
}));
app.get('/api/delivery-notes/:id/versions', auth, wrap(async (req, res) => {
  const rows = await q('SELECT id,version,hash,prev_hash,created_by_name,created_at,deleted_at,(storage_key IS NOT NULL) has_pdf,data_text FROM dn_versions WHERE dn_id=$1 ORDER BY version DESC', [+req.params.id]);
  const asc = rows.slice().reverse(); const bad = new Set(); let prev = '';
  for (const v of asc) { if (v.prev_hash !== prev) bad.add(v.id); if (v.data_text && sha(v.prev_hash + v.data_text) !== v.hash) bad.add(v.id); prev = v.hash; }
  res.json(rows.map(v => { let st = null; if (v.data_text) { try { st = JSON.parse(v.data_text).status; } catch {} } return { id: v.id, version: v.version, hash: v.hash.slice(0, 10), created_by_name: v.created_by_name, created_at: v.created_at, deleted: !!v.deleted_at, has_pdf: v.has_pdf, status: st, ok: !bad.has(v.id) }; }));
}));
app.get('/api/dn-versions/:id/pdf', auth, wrap(async (req, res) => {
  const v0 = await one('SELECT v.*,d.serial FROM dn_versions v JOIN delivery_notes d ON d.id=v.dn_id WHERE v.id=$1', [+req.params.id]); if (!v0 || v0.deleted_at) return res.status(404).json({ error: 'غير موجود' });
  const v = await dnVersionPdf(v0.id); const stream = await storage.get(v);
  res.setHeader('Content-Disposition', "attachment; filename*=UTF-8''" + encodeURIComponent(`${v0.serial}-v${v0.version}.pdf`)); res.setHeader('Content-Type', 'application/pdf'); stream.pipe(res);
}));
app.delete('/api/dn-versions/:id', auth, need(...PR_ROLES), wrap(async (req, res) => {
  const v = await one('SELECT v.*,d.serial,d.status,d.created_by,d.version cur FROM dn_versions v JOIN delivery_notes d ON d.id=v.dn_id WHERE v.id=$1 AND v.deleted_at IS NULL', [+req.params.id]); if (!v) return res.status(404).json({ error: 'غير موجود' });
  if (!dnCanEdit(v, req.user)) return res.status(403).json({ error: 'لا تملك صلاحية' }); if (v.version === v.cur) return res.status(400).json({ error: 'لا يمكن حذف الإصدار الحالي' });
  if (v.storage_key) { try { await storage.remove({ backend: v.backend, storage_key: v.storage_key }); } catch (e) { console.error(e.message); } }
  await q('UPDATE dn_versions SET deleted_at=now(), data_text=NULL, storage_key=NULL, backend=NULL WHERE id=$1', [v.id]); await audit(req.user.id, 'dn_version_delete', `${v.serial} إصدار ${v.version}`); res.json({ ok: true });
}));
app.post('/api/dn-versions/:id/restore', auth, need(...PR_ROLES), wrap(async (req, res) => {
  const v = await one('SELECT v.*,d.serial sn,d.status ds,d.created_by FROM dn_versions v JOIN delivery_notes d ON d.id=v.dn_id WHERE v.id=$1 AND v.deleted_at IS NULL AND d.deleted_at IS NULL', [+req.params.id]); if (!v || !v.data_text) return res.status(404).json({ error: 'غير موجود' });
  if (!dnCanEdit({ status: v.ds, created_by: v.created_by }, req.user)) return res.status(403).json({ error: 'لا تملك صلاحية' });
  const d = JSON.parse(v.data_text);
  await q('UPDATE delivery_notes SET material_type=$2,dn_date=$3::date,receiver_name=$4,receiver_title=$5,manager=$6,notes=$7,status=$8,items=$9::jsonb,updated_at=now() WHERE id=$1', [v.dn_id, d.material_type, d.dn_date, d.receiver_name, d.receiver_title, d.manager, d.notes, d.status, JSON.stringify(d.items)]);
  await audit(req.user.id, 'dn_version_restore', `${v.sn} ← إصدار ${v.version}`); let ver = null; if (d.status !== 'draft') { const sv = await dnSnapshot(v.dn_id, req.user, 'استرجاع إصدار ' + v.version); ver = sv.version; bgDnPdf(sv.id); } res.json({ ok: true, version: ver });
}));
app.post('/api/dn-pdf', auth, wrap(async (req, res) => {
  let pdf; try { pdf = await renderDnPdf(cleanDnData(req.body || {})); } catch (e) { return res.status(500).json({ error: 'تعذر إنشاء ملف PDF' }); }
  res.set('Content-Type', 'application/pdf'); res.send(pdf);
}));

// ---- one-shot admin task: purge a project by name/code (set PURGE_PROJECT env, redeploy, then unset) ----
if (process.env.PURGE_PROJECT) (async () => {
  try {
    await require('./db').ready;
    const needle = String(process.env.PURGE_PROJECT).trim();
    const p = await one('SELECT * FROM projects WHERE name=$1 OR code=$1', [needle]);
    if (!p) { console.log('PURGE_PROJECT: not found:', needle); return; }
    const docs = await q('SELECT id,code,title FROM documents WHERE project_id=$1', [p.id]);
    const vers = await q('SELECT v.backend,v.storage_key FROM versions v JOIN documents d ON d.id=v.document_id WHERE d.project_id=$1 AND v.storage_key IS NOT NULL UNION ALL SELECT v.src_backend, v.src_key FROM versions v JOIN documents d ON d.id=v.document_id WHERE d.project_id=$1 AND v.src_key IS NOT NULL', [p.id]);
    const prs = await q('SELECT id,number FROM purchase_requests WHERE project_id=$1', [p.id]);
    const dns = await q('SELECT id,serial FROM delivery_notes WHERE project_id=$1', [p.id]);
    const attRows = await q(`SELECT att_backend b, att_key k FROM purchase_requests WHERE project_id=$1 AND att_key IS NOT NULL UNION ALL SELECT backend, storage_key FROM pr_versions v JOIN purchase_requests p2 ON p2.id=v.pr_id WHERE p2.project_id=$1 AND v.storage_key IS NOT NULL UNION ALL SELECT backend, storage_key FROM dn_versions v JOIN delivery_notes d2 ON d2.id=v.dn_id WHERE d2.project_id=$1 AND v.storage_key IS NOT NULL`, [p.id]);
    console.log(`PURGE_PROJECT: "${p.name}" (${p.code}) id=${p.id} → documents=${docs.length} files=${vers.length + attRows.length} purchase_requests=${prs.length} delivery_notes=${dns.length}`);
    console.log('PURGE_PROJECT documents:', JSON.stringify(docs.map(d => d.code + ' ' + d.title)));
    console.log('PURGE_PROJECT purchase_requests:', JSON.stringify(prs.map(r => r.number)), 'delivery_notes:', JSON.stringify(dns.map(r => r.serial)));
    let removed = 0, failed = 0;
    for (const v of [...vers, ...attRows.map(a => ({ backend: a.b, storage_key: a.k }))]) { try { await storage.remove({ backend: v.backend, storage_key: v.storage_key }); removed++; } catch (e) { failed++; console.error('PURGE_PROJECT file remove failed:', e.message); } }
    await q('DELETE FROM notifications WHERE document_id IN (SELECT id FROM documents WHERE project_id=$1)', [p.id]);
    await q('DELETE FROM reviews WHERE document_id IN (SELECT id FROM documents WHERE project_id=$1)', [p.id]);
    await q('DELETE FROM versions WHERE document_id IN (SELECT id FROM documents WHERE project_id=$1)', [p.id]);
    await q('DELETE FROM documents WHERE project_id=$1', [p.id]);
    await q('DELETE FROM pr_versions WHERE pr_id IN (SELECT id FROM purchase_requests WHERE project_id=$1)', [p.id]);
    await q('DELETE FROM purchase_requests WHERE project_id=$1', [p.id]);
    await q('DELETE FROM dn_versions WHERE dn_id IN (SELECT id FROM delivery_notes WHERE project_id=$1)', [p.id]);
    await q('DELETE FROM delivery_notes WHERE project_id=$1', [p.id]);
    await q('DELETE FROM folders WHERE project_id=$1', [p.id]);
    await q('DELETE FROM counters WHERE project_id=$1', [p.id]);
    await q('DELETE FROM systems WHERE project_id=$1', [p.id]);
    await q('DELETE FROM projects WHERE id=$1', [p.id]);
    await audit(null, 'project_purge', `${p.name} (${p.code}): ${docs.length} مستند، ${prs.length} طلب شراء، ${dns.length} إذن استلام، ملفات ${removed}${failed ? '، فشل ' + failed : ''}`);
    console.log(`PURGE_PROJECT: done. files removed=${removed} failed=${failed}`);
  } catch (e) { console.error('PURGE_PROJECT failed:', e.message); }
})();

const nightly = async () => { try { if (await storage.backupToDrive(`talco-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await require('./backup').exportAll()))) console.log('backup uploaded'); } catch (e) { console.error('backup failed', e.message); } };
if (require.main === module && process.env.NODE_ENV === 'production') { setTimeout(nightly, 60000); setInterval(nightly, 24 * 3600 * 1000); }

// ---- connect a Google Drive account (admin clicks a button; no tokens are ever pasted) ----
const redirectUri = req => (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`) + '/api/drive/callback';
app.get('/api/drive/connect', auth, need('admin'), wrap(async (req, res) => {
  if (!storage.GC.client_id) return res.status(400).json({ error: 'GOOGLE_CLIENT_ID غير مضبوط' });
  const state = crypto.randomBytes(16).toString('hex'); res.cookie('dstate', state, { httpOnly: true, sameSite: 'lax', maxAge: 600000 });
  res.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: storage.GC.client_id, redirect_uri: redirectUri(req), response_type: 'code',
    scope: 'https://www.googleapis.com/auth/drive.file email', access_type: 'offline', prompt: 'consent', state }));
}));
app.get('/api/drive/callback', auth, need('admin'), wrap(async (req, res) => {
  if (!req.query.code || req.query.state !== req.cookies.dstate) return res.status(400).send('طلب غير صالح');
  const tr = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code: req.query.code, client_id: storage.GC.client_id, client_secret: storage.GC.client_secret, redirect_uri: redirectUri(req), grant_type: 'authorization_code' }) });
  const t = await tr.json(); if (!tr.ok || !t.refresh_token) return res.status(400).send('فشل الربط: ' + (t.error_description || t.error || 'لا يوجد refresh token'));
  const H = { Authorization: 'Bearer ' + t.access_token, 'Content-Type': 'application/json' };
  const email = (await (await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: H })).json()).email || null;
  const fol = await (await fetch('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: H, body: JSON.stringify({ name: 'Talco DMS', mimeType: 'application/vnd.google-apps.folder' }) })).json();
  const n = (await one('SELECT COUNT(*)::int c FROM drive_accounts')).c;
  await q('INSERT INTO drive_accounts(name,email,refresh_token,folder_id) VALUES($1,$2,$3,$4)', ['d' + (n + 1), email, t.refresh_token, fol.id || null]);
  await audit(req.user.id, 'drive_connect', email); res.redirect('/?drive=ok');
}));

const PORT = process.env.PORT || 3000;
if (require.main === module) ready.then(migrateStructure).catch(e => console.error('migrate', e.message)).then(() => app.listen(PORT, () => { console.log('Talco DMS on :' + PORT); setTimeout(() => { const t0 = Date.now(); renderPrPdf(cleanPrData({ number: 'warmup', items: [{ ref: '1', desc: 'warmup', unit: 'pc', qty: 1, price: 1 }] })).then(() => console.log('pdf warm-up ms', Date.now() - t0)).catch(e => console.error('pdf warm-up failed', e.message)); }, 3000); }));
module.exports = app;
