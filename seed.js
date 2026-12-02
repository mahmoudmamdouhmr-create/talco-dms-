// Usage: node seed.js users.json  (array of {username, full_name, role}); prints one-time temp passwords. Uses DATABASE_URL if set.
const crypto = require('crypto'); const { q } = require('./db');
(async () => {
  for (const u of JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8'))) {
    const pw = crypto.randomBytes(6).toString('base64url'), salt = crypto.randomBytes(16).toString('hex');
    const h = salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex');
    try { await q('INSERT INTO users(username,full_name,password_hash,role) VALUES($1,$2,$3,$4)', [u.username, u.full_name, h, u.role]); console.log(u.username, u.role, pw); }
    catch (e) { console.log(u.username, 'skipped:', e.message); }
  } process.exit(0);
})();
