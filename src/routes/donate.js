const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const express = require('express');
const multer = require('multer');
const { rateLimit } = require('express-rate-limit');
const db = require('../db');
const uploads = require('../uploads');
const payments = require('../payments');
const { load, CURRENCIES } = require('../payment-config');
const { isEmail, money, wrap } = require('../util');

const limit = (n) => rateLimit({ windowMs: 15 * 60 * 1000, limit: n, standardHeaders: true, legacyHeaders: false });
const proof = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } }).single('proof');

async function options() {
  const c = await load();
  return [
    { id: 'paystack', label: 'Card, bank or USSD', by: 'Paystack', config: c.paystack },
    { id: 'paystack_transfer', label: 'Bank transfer, confirmed automatically', by: 'Paystack', config: { ...c.paystack, currencies: c.paystack.currencies.filter((x) => x === 'NGN') } },
    { id: 'stripe', label: 'International card', by: 'Stripe', config: c.stripe },
    { id: 'paypal', label: 'PayPal', by: 'PayPal', config: c.paypal },
    { id: 'transfer', label: 'Transfer to our bank account', by: 'we confirm it by hand', config: c.transfer },
  ].filter((m) => m.config.enabled && m.config.currencies.length).map(({ config, ...m }) => ({ ...m, currencies: config.currencies, test: config.test }));
}

module.exports = ({ list }) => {
  const router = express.Router();

  const show = async (res, form = {}, error = null) => {
    const methods = await options();
    const currencies = Object.keys(CURRENCIES).filter((c) => methods.some((m) => m.currencies.includes(c)));
    res.status(error ? 422 : 200).render('pages/donate', { title: 'Donate', methods, currencies, CURRENCIES, programs: await list('programs'), form, error });
  };
  router.get('/donate', wrap((req, res) => show(res)));

  router.post('/donate', limit(20), wrap(async (req, res) => {
    if (req.body.website) return res.redirect('/donate'); // hidden field only bots fill in
    const get = (k, max) => String(req.body[k] ?? '').trim().slice(0, max);
    const f = { name: get('name', 190), email: get('email', 190), phone: get('phone', 60), amount: get('amount', 20), currency: get('currency', 3), method: get('method', 20), purpose: get('purpose', 190), message: get('message', 1000) };
    const method = (await options()).find((m) => m.id === f.method);
    const amount = payments.toMinor(f.amount);
    const currency = Object.hasOwn(CURRENCIES, f.currency) ? CURRENCIES[f.currency] : null;
    if (!currency) return show(res, f, 'Please choose a currency.');
    if (!amount || amount < currency.min * 100) return show(res, f, `Please enter an amount of at least ${money(currency.min * 100, f.currency)}.`);
    if (!f.name) return show(res, f, 'Please enter your name.');
    if (!isEmail(f.email)) return show(res, f, 'Please enter a valid email address.');
    if (!method) return show(res, f, 'Please choose how you would like to pay.');
    if (!method.currencies.includes(f.currency)) return show(res, f, `${method.label} is not available in ${f.currency}. Please choose another way to pay.`);

    const d = { ...f, amount, reference: payments.newReference(), test_mode: method.test ? 1 : 0 };
    const [{ insertId }] = await db.query('INSERT INTO donations SET ?', [d]);
    if (!payments.isOnline(d.method)) return res.redirect(`/donate/status/${d.reference}`);
    try {
      // The address the donor is using now, so payments work before the domain is live everywhere.
      return res.redirect(303, await payments.start({ ...d, id: insertId }, `${req.protocol}://${req.get('host')}`));
    } catch (e) {
      console.error(`Donation ${d.reference} could not start:`, e.message);
      await db.query("UPDATE donations SET status = 'failed', note = ? WHERE id = ?", [e.message.slice(0, 500), insertId]);
      return show(res, f, `${method.by} could not start the payment. You have not been charged. Please try again or choose another way to pay.`);
    }
  }));

  const find = async (reference) => (await db.query('SELECT * FROM donations WHERE reference = ?', [reference]))[0][0];

  router.get('/donate/status/:reference', limit(120), wrap(async (req, res, next) => {
    let d = await find(req.params.reference);
    if (!d) return next();
    const online = payments.isOnline(d.method);
    const [[{ due }]] = await db.query('SELECT checked_at IS NULL OR checked_at < NOW() - INTERVAL 8 SECOND due FROM donations WHERE id = ?', [d.id]);
    if (online && due && !['paid', 'review'].includes(d.status)) {
      await payments.verify(d).catch((e) => console.error(`Donation ${d.reference} not checked:`, e.message));
      d = await find(d.reference);
    }
    const tries = Math.min(parseInt(req.query.n, 10) || 0, 20);
    res.set('Cache-Control', 'no-store');
    res.set('Referrer-Policy', 'no-referrer');
    res.render('pages/donation-status', {
      title: 'Your donation', d, online, cancelled: 'cancelled' in req.query && d.status === 'pending',
      refresh: online && d.status === 'pending' && !('cancelled' in req.query) && tries < 20 ? tries + 1 : 0,
      bank: d.method === 'transfer' ? (await load()).transfer : null,
    });
  }));

  router.post('/donate/status/:reference/proof', limit(10), proof, wrap(async (req, res, next) => {
    const d = await find(req.params.reference);
    if (!d || d.method !== 'transfer') return next();
    if (d.status === 'paid') return res.redirect(`/donate/status/${d.reference}`);
    const ext = req.file && uploads.fileType(req.file.buffer);
    if (!['jpg', 'png', 'webp', 'pdf'].includes(ext)) throw Object.assign(new Error('Please upload a photo, screenshot or PDF of your receipt.'), { status: 422 });
    const name = `${crypto.randomUUID()}.${ext}`;
    await fs.writeFile(path.join(uploads.privateDir, name), req.file.buffer);
    await db.query("UPDATE donations SET proof = ?, status = 'review' WHERE id = ? AND status <> 'paid'", [name, d.id]);
    if (d.proof) await fs.unlink(path.join(uploads.privateDir, d.proof)).catch(() => {});
    res.redirect(`/donate/status/${d.reference}`);
  }));

  return router;
};
