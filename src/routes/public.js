const express = require('express');
const { rateLimit } = require('express-rate-limit');
const db = require('../db');
const resources = require('../resources');
const { notify } = require('../mailer');
const { isEmail, wrap } = require('../util');

const router = express.Router();

const list = async (table, limit = 100) =>
  (await db.query(`SELECT * FROM ?? WHERE published = 1 ORDER BY ${resources[table].order} LIMIT ?`, [table, limit]))[0];

const page = (url, view, title, load = async () => ({})) =>
  router.get(url, wrap(async (req, res) => res.render(`pages/${view}`, { title, form: {}, error: null, sent: 'sent' in req.query, ...(await load(req)) })));

page('/', 'home', '', async () => ({
  slides: await list('slides', 8), programs: await list('programs'), projects: await list('projects', 3), posts: await list('posts', 3), gallery: await list('gallery', 6), team: await list('team', 8),
}));
page('/about', 'about', 'About us', async () => ({ team: await list('team') }));
page('/programmes', 'programs', 'Programmes', async () => ({ programs: await list('programs') }));
page('/projects', 'projects', 'Projects', async () => ({ projects: await list('projects') }));
page('/news', 'news', 'News', async () => ({ posts: await list('posts') }));
page('/gallery', 'gallery', 'Gallery', async () => ({ gallery: await list('gallery') }));
page('/get-involved', 'get-involved', 'Get involved');
page('/contact', 'contact', 'Contact us');

const detail = (url, table, view) => router.get(`${url}/:slug`, wrap(async (req, res, next) => {
  const [[item]] = await db.query('SELECT * FROM ?? WHERE slug = ? AND published = 1', [table, req.params.slug]);
  if (!item) return next();
  const others = (await list(table)).filter((r) => r.id !== item.id).slice(0, 3);
  res.render(`pages/${view}`, { title: item.title, item, others, base: url });
}));
detail('/programmes', 'programs', 'detail');
detail('/projects', 'projects', 'detail');
detail('/news', 'posts', 'detail');

router.use(require('./donate')({ list }));

const formLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
const form = (url, kind, view, title) => router.post(url, formLimit, wrap(async (req, res) => {
  if (req.body.website) return res.redirect(`${url}?sent#form`); // hidden field only bots fill in
  const get = (k, max) => String(req.body[k] ?? '').trim().slice(0, max);
  const data = { kind, name: get('name', 190), email: get('email', 190), phone: get('phone', 60), subject: get('subject', 190), message: get('message', 5000) };
  let error = null;
  if (!data.name) error = 'Please enter your name.';
  else if (!isEmail(data.email)) error = 'Please enter a valid email address.';
  else if (!data.message) error = 'Please write a short message.';
  if (error) return res.status(422).render(`pages/${view}`, { title, form: data, error, sent: false });
  await db.query('INSERT INTO submissions SET ?', data);
  notify(data);
  res.redirect(`${url}?sent#form`);
}));
form('/contact', 'contact', 'contact', 'Contact us');
form('/get-involved', 'volunteer', 'get-involved', 'Get involved');

router.post('/subscribe', formLimit, wrap(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!req.body.website) {
    if (!isEmail(email)) throw Object.assign(new Error('Please enter a valid email address.'), { status: 422 });
    await db.query('INSERT IGNORE INTO subscribers (email) VALUES (?)', [email]);
  }
  res.render('pages/error', { title: 'Thank you', text: 'You are on our mailing list.' });
}));

router.get('/sitemap.xml', wrap(async (req, res) => {
  const urls = ['/', '/about', '/programmes', '/projects', '/news', '/gallery', '/get-involved', '/donate', '/contact'];
  for (const [t, base] of [['programs', '/programmes'], ['projects', '/projects'], ['posts', '/news']]) for (const r of await list(t)) urls.push(`${base}/${r.slug}`);
  res.type('xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${res.locals.siteUrl}${u}</loc></url>`).join('')}</urlset>`);
}));
router.get('/robots.txt', (req, res) => res.type('text').send(`User-agent: *\nDisallow: /admin\nSitemap: ${res.locals.siteUrl}/sitemap.xml\n`));

module.exports = router;
