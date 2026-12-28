const path = require('path');
const express = require('express');
const db = require('../db');
const uploads = require('../uploads');
const payments = require('../payments');
const { PROVIDERS, CURRENCIES, load, save } = require('../payment-config');
const { wrap } = require('../util');

const STATUS = { paid: 'Received', review: 'Needs checking', pending: 'Waiting', failed: 'Failed', abandoned: 'Not completed' };
const METHOD = { paystack: 'Paystack', paystack_transfer: 'Paystack transfer', stripe: 'Stripe', paypal: 'PayPal', transfer: 'Bank transfer' };

module.exports = ({ csrf, bad }) => {
  const router = express.Router();
  router.use((req, res, next) => { Object.assign(res.locals, { STATUS, METHOD }); next(); });

  const filtered = (req, max) => {
    const status = Object.hasOwn(STATUS, req.query.status || '') ? req.query.status : '';
    const q = String(req.query.q || '').trim().slice(0, 100);
    const where = [];
    const args = [];
    if (status) { where.push('status = ?'); args.push(status); }
    if (q) { where.push('(reference LIKE ? OR name LIKE ? OR email LIKE ?)'); args.push(...Array(3).fill(`%${q.replace(/[%_\\]/g, '\\$&')}%`)); }
    return { status, q, run: async () => (await db.query(`SELECT * FROM donations ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY id DESC LIMIT ${max}`, args))[0] };
  };

  router.get('/donations', wrap(async (req, res) => {
    const f = filtered(req, 300);
    const [totals] = await db.query("SELECT currency, SUM(amount) total, COUNT(*) n, SUM(IF(paid_at >= DATE_FORMAT(NOW(), '%Y-%m-01'), amount, 0)) month FROM donations WHERE status = 'paid' AND test_mode = 0 GROUP BY currency ORDER BY currency");
    res.render('admin/donations', { rows: await f.run(), totals, status: f.status, q: f.q });
  }));

  router.get('/donations.csv', wrap(async (req, res) => {
    // A leading apostrophe stops spreadsheets from running donor text as a formula.
    const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
    const rows = await filtered(req, 100000).run();
    const lines = rows.map((d) => [d.reference, d.created_at, d.paid_at, STATUS[d.status], d.name, d.email, d.phone, payments.decimal(Number(d.amount)), d.currency, METHOD[d.method], d.purpose, d.message, d.receipt_ref, d.confirmed_by, d.test_mode ? 'yes' : ''].map(cell).join(','));
    res.type('csv').attachment('donations.csv').send(`\ufeffReference,Started,Received,Status,Name,Email,Phone,Amount,Currency,Method,Purpose,Message,Provider receipt,Confirmed by,Test\r\n${lines.join('\r\n')}\r\n`);
  }));

  router.param('donation', (req, res, next, id) => {
    db.query('SELECT * FROM donations WHERE id = ?', [id]).then(([[d]]) => {
      if (!d) return next(bad('That donation no longer exists.', 404));
      req.donation = d;
      next();
    }, next);
  });
  router.get('/donations/:donation(\\d+)', (req, res) => res.render('admin/donation', { d: req.donation, online: payments.isOnline(req.donation.method) }));
  router.get('/donations/:donation(\\d+)/proof', (req, res, next) => {
    if (!/^[\w-]+\.(jpg|png|webp|pdf)$/.test(req.donation.proof)) return next();
    if (req.donation.proof.endsWith('.pdf')) res.attachment(`${req.donation.reference}.pdf`);
    res.sendFile(path.join(uploads.privateDir, req.donation.proof), { dotfiles: 'allow' });
  });
  router.post('/donations/:donation(\\d+)/:action(received|failed|recheck)', csrf, wrap(async (req, res) => {
    const { donation: d, params: { action } } = req;
    if (action === 'recheck') await payments.verify(d);
    else if (action === 'received') await payments.markPaid(d.id, { by: req.session.admin.email });
    else await db.query("UPDATE donations SET status = 'failed', confirmed_by = ? WHERE id = ? AND status <> 'paid'", [req.session.admin.email, d.id]);
    res.redirect(`/admin/donations/${d.id}`);
  }));

  router.get('/payments', wrap(async (req, res) => {
    res.render('admin/payments', { PROVIDERS, CURRENCIES, config: await load(), saved: req.query.saved, base: `${req.protocol}://${req.get('host')}` });
  }));
  router.post('/payments/:provider', csrf, wrap(async (req, res, next) => {
    const name = req.params.provider;
    if (!Object.hasOwn(PROVIDERS, name)) return next();
    const p = PROVIDERS[name];
    const old = (await load())[name];
    const config = {};
    for (const f of p.fields) {
      const v = String(req.body[f.name] ?? '').trim().slice(0, 500);
      if (f.type === 'checkbox') { config[f.name] = !!v; continue; }
      if (f.secret && !v) { config[f.name] = req.body.forget ? '' : old[f.name] || ''; continue; }
      if (v && f.pattern && !f.pattern.test(v)) throw bad(`That does not look like a ${p.label} ${f.label.toLowerCase()}. Copy it again from your ${p.label} dashboard.`);
      config[f.name] = v;
    }
    const chosen = [].concat(req.body.currencies || []).filter((c) => Object.hasOwn(CURRENCIES, c));
    config.currencies = chosen.join(',') || p.currencies;
    await save(name, config, !!req.body.enabled);
    res.redirect(`/admin/payments?saved=${name}#${name}`);
  }));

  return router;
};
