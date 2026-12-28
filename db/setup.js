// Creates the tables, loads the starting content into empty tables, and creates
// the first admin. Safe to run again: existing content is never overwritten.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('../src/db');
const runUpdates = require('../src/updates');

async function setup() {
  // The host may start several copies at once, so only one sets up at a time.
  const db = await pool.getConnection();
  try {
    await db.query("SELECT GET_LOCK(CONCAT('sabf-setup-', DATABASE()), 60)");
    await prepare(db);
  } finally {
    await db.query("SELECT RELEASE_LOCK(CONCAT('sabf-setup-', DATABASE()))").catch(() => {});
    db.release();
  }
}

async function prepare(db) {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  for (const sql of schema.split(/;\s*\n/)) if (sql.trim()) await db.query(sql);

  const seedFile = path.join(__dirname, 'content.js');
  if (fs.existsSync(seedFile)) {
    const { settings = {}, ...tables } = require(seedFile);
    for (const [name, value] of Object.entries(settings)) {
      await db.query('INSERT IGNORE INTO settings (name, value) VALUES (?, ?)', [name, String(value)]);
    }
    for (const [table, rows] of Object.entries(tables)) {
      const [[{ n }]] = await db.query('SELECT COUNT(*) n FROM ??', [table]);
      if (n) continue;
      for (const row of rows) await db.query('INSERT INTO ?? SET ?', [table, row]);
      console.log(`Loaded ${rows.length} into ${table}`);
    }
  }

  await runUpdates(db);

  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  const [[{ n }]] = await db.query('SELECT COUNT(*) n FROM admins');
  if (!n && ADMIN_EMAIL && ADMIN_PASSWORD) {
    if (ADMIN_PASSWORD.length < 10) throw new Error('ADMIN_PASSWORD must be at least 10 characters');
    await db.query('INSERT INTO admins (email, password_hash) VALUES (?, ?)',
      [ADMIN_EMAIL.toLowerCase(), await bcrypt.hash(ADMIN_PASSWORD, 12)]);
    console.log('Admin account created');
  } else if (!n) {
    console.log('No admin yet: set ADMIN_EMAIL and ADMIN_PASSWORD, then run this again');
  }
}

module.exports = setup;
if (require.main === module) {
  setup().then(() => console.log('Database ready')).catch((e) => { console.error(e.message); process.exitCode = 1; })
    .finally(() => pool.end());
}
