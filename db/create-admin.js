// Creates an admin or resets a password, from ADMIN_EMAIL and ADMIN_PASSWORD.
const bcrypt = require('bcryptjs');
const db = require('../src/db');

(async () => {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || (ADMIN_PASSWORD || '').length < 10) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (10+ characters)');
  const hash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  await db.query('INSERT INTO admins (email, password_hash) VALUES (?, ?) ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)',
    [ADMIN_EMAIL.toLowerCase(), hash]);
  console.log('Admin saved');
})().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => db.end());
