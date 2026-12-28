const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const compression = require('compression');
const db = require('./db');
const embedUrl = require('./video');
const uploads = require('./uploads');
const { handleWebhook } = require('./payments');
const { esc, richText, formatDate, money, wrap } = require('./util');

const production = process.env.NODE_ENV === 'production';
if (!process.env.SESSION_SECRET && production) throw new Error('SESSION_SECRET is not set');

const app = express();
app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));
app.disable('x-powered-by');

app.use(helmet({ contentSecurityPolicy: false, strictTransportSecurity: { includeSubDomains: false } })); // set below, once settings are known
app.use(compression());
app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: production ? '7d' : 0 }));
app.use('/uploads', express.static(uploads.dir, { maxAge: production ? '7d' : 0 }));
app.post('/webhooks/:provider(paystack|stripe|paypal)', rateLimit({ windowMs: 60 * 1000, limit: 120 }), express.json({ limit: '300kb' }),
  wrap(async (req, res) => { await handleWebhook(req.params.provider, req.body); res.sendStatus(200); }));
app.use(express.urlencoded({ extended: false, limit: '300kb' }));
app.use(session({
  name: 'sabf.sid',
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  store: new MySQLStore({ createDatabaseTable: true }, db),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: production ? 'auto' : false, maxAge: 8 * 60 * 60 * 1000 },
}));

app.use(wrap(async (req, res, next) => {
  const [rows] = await db.query('SELECT name, value FROM settings');
  res.locals.site = Object.fromEntries(rows.map((r) => [r.name, r.value]));
  res.locals.nonce = crypto.randomBytes(16).toString('base64');
  res.locals.path = req.path;
  res.locals.siteUrl = (process.env.SITE_URL || '').replace(/\/$/, '');
  res.locals.richText = richText;
  res.locals.formatDate = formatDate;
  res.locals.embedUrl = embedUrl;
  res.locals.money = money;
  // Marks content that is still missing. Visitors on the live site never see these.
  res.locals.slot = (text) => (production ? '' : `<p class="slot"><b>To add</b> ${esc(text)}</p>`);
  res.locals.preview = !production;
  res.locals.year = new Date().getFullYear();
  next();
}));

// Scripts need this page's nonce. A chatbot also has to reach its provider's servers,
// so public pages allow https connections only while a chatbot is set up.
app.use((req, res, next) => {
  const chat = !!res.locals.site.chat_script && !/^\/admin(\/|$)/i.test(req.path);
  const more = chat ? ['https:'] : [];
  helmet.contentSecurityPolicy({ directives: {
    'script-src': [`'nonce-${res.locals.nonce}'`, "'strict-dynamic'"],
    'img-src': ["'self'", 'data:', 'blob:', ...more],
    'connect-src': ["'self'", ...more, ...(chat ? ['wss:'] : [])],
    'frame-src': ["'self'", 'https://www.youtube-nocookie.com', 'https://player.vimeo.com', 'https://www.instagram.com', 'https://www.facebook.com', ...more],
    // Browsers also apply this to the page a form redirects to.
    'form-action': ["'self'", 'https://checkout.paystack.com', 'https://checkout.stripe.com', 'https://www.paypal.com', 'https://www.sandbox.paypal.com'],
    'media-src': ["'self'", ...more],
    // Only on https pages: before the SSL certificate is ready this would block all styles and images.
    'upgrade-insecure-requests': production && req.secure ? [] : null,
  } })(req, res, next);
});

app.use('/admin', require('./routes/admin'));
app.use('/', require('./routes/public'));

app.use((req, res) => res.status(404).render('pages/error', { title: 'Page not found', text: 'This page has moved or never existed.' }));
app.use((err, req, res, next) => {
  const status = err.status || (err.code === 'LIMIT_FILE_SIZE' ? 413 : 500);
  if (status >= 500) console.error(err);
  if (res.headersSent) return next(err);
  Object.assign(res.locals, { site: {}, nonce: '', siteUrl: '', path: req.path, year: new Date().getFullYear(), preview: false, slot: () => '', richText, formatDate, ...res.locals });
  const text = status === 413 ? 'That file is too large. Photos can be up to 8 MB and videos up to 60 MB.' : status < 500 ? err.message : 'Something went wrong on our side. Please try again shortly.';
  res.status(status).render('pages/error', { title: status < 500 ? 'That did not work' : 'Server error', text }, (e, html) => {
    if (e) { console.error(e); return res.type('text').send(text); }
    res.send(html);
  });
});

module.exports = app;
