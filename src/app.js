const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const helmet = require('helmet');
const compression = require('compression');
const db = require('./db');
const { esc, richText, formatDate, wrap } = require('./util');

const production = process.env.NODE_ENV === 'production';
if (!process.env.SESSION_SECRET && production) throw new Error('SESSION_SECRET is not set');

const app = express();
app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));
app.disable('x-powered-by');

app.use(helmet({ contentSecurityPolicy: false })); // set below, once settings are known
app.use(compression());
app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: production ? '7d' : 0 }));
app.use('/uploads', express.static(require('./uploads'), { maxAge: production ? '7d' : 0 }));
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
    'frame-src': ["'self'", ...more],
    'media-src': ["'self'", ...more],
    'upgrade-insecure-requests': production ? [] : null,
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
  const text = status === 413 ? 'That file is too large. Photos can be up to 6 MB.' : status < 500 ? err.message : 'Something went wrong on our side. Please try again shortly.';
  res.status(status).render('pages/error', { title: status < 500 ? 'That did not work' : 'Server error', text }, (e, html) => {
    if (e) { console.error(e); return res.type('text').send(text); }
    res.send(html);
  });
});

module.exports = app;
