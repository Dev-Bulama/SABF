const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const express = require('express');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const { rateLimit } = require('express-rate-limit');
const db = require('../db');
const resources = require('../resources');
const settingFields = require('../settings-fields');
const { slugify, wrap } = require('../util');

const router = express.Router();
const UPLOADS = require('../uploads');
const DUMMY_HASH = bcrypt.hashSync('no-such-account', 12);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 6 * 1024 * 1024, files: 1 } });
const bad = (message, status = 400) => Object.assign(new Error(message), { status });

// The type is decided from the file's own bytes, never its name or claimed type.
function imageExt(b) {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}
async function saveImage(file) {
  const ext = imageExt(file.buffer);
  if (!ext) throw bad('Please upload a JPG, PNG or WebP photo.');
  const name = `${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(UPLOADS, name), file.buffer);
  return `/uploads/${name}`;
}

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  req.session.csrf ||= crypto.randomBytes(24).toString('hex');
  Object.assign(res.locals, { csrf: req.session.csrf, admin: req.session.admin, resources });
  next();
});
function csrf(req, res, next) {
  const sent = Buffer.from(String((req.body && req.body._csrf) || ''));
  const want = Buffer.from(req.session.csrf);
  if (sent.length !== want.length || !crypto.timingSafeEqual(sent, want)) return next(bad('Your session expired. Go back, refresh the page and try again.', 403));
  next();
}

router.get('/login', (req, res) => (req.session.admin ? res.redirect('/admin') : res.render('admin/login', { error: null })));
router.post('/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false }), csrf, wrap(async (req, res, next) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const [[user]] = await db.query('SELECT * FROM admins WHERE email = ?', [email]);
  const ok = await bcrypt.compare(String(req.body.password || ''), user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) return res.status(401).render('admin/login', { error: 'Email or password is incorrect.' });
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.admin = { id: user.id, email: user.email };
    req.session.save((e) => (e ? next(e) : res.redirect('/admin')));
  });
}));

router.use((req, res, next) => (req.session.admin ? next() : res.redirect('/admin/login')));
router.post('/logout', csrf, (req, res, next) => req.session.destroy((e) => (e ? next(e) : res.redirect('/admin/login'))));

router.get('/', wrap(async (req, res) => {
  const counts = {};
  for (const key of Object.keys(resources)) [[{ n: counts[key] }]] = await db.query('SELECT COUNT(*) n FROM ??', [key]);
  const [[{ unread }]] = await db.query('SELECT COUNT(*) unread FROM submissions WHERE is_read = 0');
  const [[{ subscribers }]] = await db.query('SELECT COUNT(*) subscribers FROM subscribers');
  const [recent] = await db.query('SELECT * FROM submissions ORDER BY created_at DESC, id DESC LIMIT 5');
  res.render('admin/dashboard', { counts, unread, subscribers, recent });
}));

router.get('/messages', wrap(async (req, res) => {
  const [rows] = await db.query('SELECT * FROM submissions ORDER BY created_at DESC, id DESC LIMIT 200');
  res.render('admin/messages', { rows });
}));
router.post('/messages/:id/:action(read|delete)', csrf, wrap(async (req, res) => {
  await db.query(req.params.action === 'read' ? 'UPDATE submissions SET is_read = 1 WHERE id = ?' : 'DELETE FROM submissions WHERE id = ?', [req.params.id]);
  res.redirect('/admin/messages');
}));
router.get('/subscribers', wrap(async (req, res) => {
  const [rows] = await db.query('SELECT * FROM subscribers ORDER BY id DESC');
  res.render('admin/subscribers', { rows });
}));

router.get('/settings', (req, res) => res.render('admin/settings', { fields: settingFields, saved: 'saved' in req.query }));
router.post('/settings', csrf, wrap(async (req, res) => {
  for (const f of settingFields) {
    const value = String(req.body[f.name] ?? '').trim();
    if (f.type === 'url' && value && !/^https?:\/\//i.test(value)) throw bad(`${f.label} must start with https://`);
    await db.query('INSERT INTO settings (name, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)', [f.name, value]);
  }
  res.redirect('/admin/settings?saved');
}));

router.get('/chatbot', (req, res) => res.render('admin/chatbot', { saved: 'saved' in req.query }));
router.post('/chatbot', csrf, wrap(async (req, res) => {
  const code = String(req.body.chat_script || '').trim();
  if (code && !/<script\b/i.test(code)) throw bad('Paste the full code from your chatbot provider, including the <script> tags.');
  if (code.length > 20000) throw bad('That code is too long.');
  await db.query("INSERT INTO settings (name, value) VALUES ('chat_script', ?) ON DUPLICATE KEY UPDATE value = VALUES(value)", [code]);
  res.redirect('/admin/chatbot?saved');
}));

router.get('/password', (req, res) => res.render('admin/password', { error: null, saved: 'saved' in req.query }));
router.post('/password', csrf, wrap(async (req, res) => {
  const { current = '', password = '', repeat = '' } = req.body;
  const [[user]] = await db.query('SELECT password_hash FROM admins WHERE id = ?', [req.session.admin.id]);
  let error = null;
  if (!user || !(await bcrypt.compare(String(current), user.password_hash))) error = 'Your current password is incorrect.';
  else if (String(password).length < 10) error = 'Use at least 10 characters for the new password.';
  else if (password !== repeat) error = 'The two new passwords do not match.';
  if (error) return res.status(422).render('admin/password', { error, saved: false });
  await db.query('UPDATE admins SET password_hash = ? WHERE id = ?', [await bcrypt.hash(String(password), 12), req.session.admin.id]);
  res.redirect('/admin/password?saved');
}));

router.param('resource', (req, res, next, key) => {
  if (!Object.hasOwn(resources, key)) return next('router');
  req.resource = resources[key];
  Object.assign(res.locals, { key, resource: req.resource });
  next();
});
async function readForm(req) {
  const out = {};
  for (const f of req.resource.fields) {
    if (f.type === 'image') {
      if (req.file) out.image = await saveImage(req.file);
      else if (req.body.remove_image) out.image = '';
      continue;
    }
    const v = String(req.body[f.name] ?? '').trim();
    if (f.required && !v) throw bad(`${f.label} is required.`);
    if (f.max && v.length > f.max) throw bad(`${f.label} can be at most ${f.max} characters.`);
    if (f.type === 'checkbox') out[f.name] = v ? 1 : 0;
    else if (f.type === 'number') out[f.name] = Math.max(-1e6, Math.min(1e6, parseInt(v, 10) || 0));
    else if (f.type === 'date') {
      if (v && !(/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)))) throw bad(`${f.label} is not a valid date.`);
      out[f.name] = v || null;
    } else if (f.type === 'url' && v && !/^https?:\/\//i.test(v)) throw bad(`${f.label} must start with https://`);
    else out[f.name] = v;
  }
  return out;
}
async function freeSlug(table, title) {
  const base = slugify(title);
  for (let i = 1; ; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const [[hit]] = await db.query('SELECT id FROM ?? WHERE slug = ?', [table, slug]);
    if (!hit) return slug;
  }
}

router.get('/:resource', wrap(async (req, res) => {
  const [rows] = await db.query(`SELECT * FROM ?? ORDER BY ${req.resource.order}`, [req.params.resource]);
  res.render('admin/list', { rows });
}));
router.get('/:resource/new', (req, res) => res.render('admin/form', { row: { published: 1, sort_order: 0 }, action: 'new' }));
router.post('/:resource/new', upload.single('image'), csrf, wrap(async (req, res) => {
  const row = await readForm(req);
  if (req.resource.slug) row.slug = await freeSlug(req.params.resource, row.title);
  await db.query('INSERT INTO ?? SET ?', [req.params.resource, row]);
  res.redirect(`/admin/${req.params.resource}`);
}));
router.get('/:resource/:id(\\d+)', wrap(async (req, res) => {
  const [[row]] = await db.query('SELECT * FROM ?? WHERE id = ?', [req.params.resource, req.params.id]);
  if (!row) throw bad('That item no longer exists.', 404);
  res.render('admin/form', { row, action: row.id });
}));
// The slug stays the same on edit so that shared links keep working.
router.post('/:resource/:id(\\d+)', upload.single('image'), csrf, wrap(async (req, res) => {
  await db.query('UPDATE ?? SET ? WHERE id = ?', [req.params.resource, await readForm(req), req.params.id]);
  res.redirect(`/admin/${req.params.resource}`);
}));
router.post('/:resource/:id(\\d+)/delete', csrf, wrap(async (req, res) => {
  await db.query('DELETE FROM ?? WHERE id = ?', [req.params.resource, req.params.id]);
  res.redirect(`/admin/${req.params.resource}`);
}));

module.exports = router;
