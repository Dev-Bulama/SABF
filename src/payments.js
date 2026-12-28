// Starts payments and confirms them. A donation is only ever marked paid after asking
// the provider's own API, so a forged webhook or return link cannot confirm anything.
const crypto = require('crypto');
const db = require('./db');
const configs = require('./payment-config');
const { sendThanks } = require('./mailer');

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const newReference = () => `SAB-${Array.from({ length: 10 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('')}`;
const decimal = (minor) => `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, '0')}`;

// "2,500.50" to 250050. Returns null unless it is a plain positive amount.
function toMinor(text) {
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(String(text || '').replace(/[,\s]/g, ''));
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0') || 0);
}

async function api(url, { method = 'GET', headers = {}, body } = {}) {
  const res = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(15000) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.message || data.error_description || (data.error && data.error.message) || '';
    throw Object.assign(new Error(`${new URL(url).host} answered ${res.status} ${detail}`), { status: 502, apiStatus: res.status, data });
  }
  return data;
}
const json = (body) => ({ method: 'POST', body: JSON.stringify(body) });

const paystack = {
  async start(d, c, urls) {
    const { data } = await api('https://api.paystack.co/transaction/initialize', {
      ...json({
        email: d.email, amount: d.amount, currency: d.currency, reference: d.reference, callback_url: urls.done,
        ...(d.method === 'paystack_transfer' ? { channels: ['bank_transfer'] } : {}),
        metadata: { cancel_action: urls.cancel, custom_fields: [{ display_name: 'Donor', variable_name: 'donor', value: d.name }] },
      }),
      headers: { Authorization: `Bearer ${c.secret_key}`, 'Content-Type': 'application/json' },
    });
    return { url: data.authorization_url, providerRef: d.reference };
  },
  async check(d, c) {
    const { data } = await api(`https://api.paystack.co/transaction/verify/${encodeURIComponent(d.reference)}`, { headers: { Authorization: `Bearer ${c.secret_key}` } });
    if (data.status === 'success') return { paid: true, amount: data.amount, currency: data.currency, reference: data.reference, receipt: String(data.id || '') };
    return { failed: ['failed', 'reversed'].includes(data.status) };
  },
};

const stripe = {
  async start(d, c, urls) {
    const s = await api('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${c.secret_key}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': d.reference },
      body: new URLSearchParams({
        mode: 'payment', submit_type: 'donate', client_reference_id: d.reference, customer_email: d.email,
        success_url: urls.done, cancel_url: urls.cancel,
        'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': d.currency.toLowerCase(),
        'line_items[0][price_data][unit_amount]': String(d.amount), 'line_items[0][price_data][product_data][name]': 'Donation to SAB Foundation',
        'payment_intent_data[description]': `Donation ${d.reference}`,
      }).toString(),
    });
    return { url: s.url, providerRef: s.id };
  },
  async check(d, c) {
    const s = await api(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(d.provider_ref)}`, { headers: { Authorization: `Bearer ${c.secret_key}` } });
    if (s.payment_status === 'paid') return { paid: true, amount: s.amount_total, currency: s.currency, reference: s.client_reference_id, receipt: String(s.payment_intent || '') };
    return { failed: s.status === 'expired' };
  },
};

const paypal = {
  base: (c) => (c.sandbox ? 'https://api-m.sandbox.paypal.com' : 'https://api-m.paypal.com'),
  async headers(c) {
    const { access_token: token } = await api(`${paypal.base(c)}/v1/oauth2/token`, {
      method: 'POST', body: 'grant_type=client_credentials',
      headers: { Authorization: `Basic ${Buffer.from(`${c.client_id}:${c.client_secret}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    });
    return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  },
  async start(d, c, urls) {
    const order = await api(`${paypal.base(c)}/v2/checkout/orders`, {
      ...json({
        intent: 'CAPTURE',
        purchase_units: [{ custom_id: d.reference, description: 'Donation to SAB Foundation', amount: { currency_code: d.currency, value: decimal(d.amount) } }],
        payment_source: { paypal: { experience_context: { brand_name: 'SAB Foundation', user_action: 'PAY_NOW', shipping_preference: 'NO_SHIPPING', return_url: urls.done, cancel_url: urls.cancel } } },
      }),
      headers: { ...(await paypal.headers(c)), 'PayPal-Request-Id': d.reference },
    });
    return { url: order.links.find((l) => l.rel === 'payer-action' || l.rel === 'approve').href, providerRef: order.id };
  },
  async check(d, c) {
    const headers = await paypal.headers(c);
    const url = `${paypal.base(c)}/v2/checkout/orders/${encodeURIComponent(d.provider_ref)}`;
    let order;
    try { order = await api(url, { headers }); } catch (e) { if (e.apiStatus === 404) return { failed: true }; throw e; }
    if (order.status === 'APPROVED') {
      // The request id makes a repeated capture return the first result instead of charging twice.
      try { await api(`${url}/capture`, { method: 'POST', body: '{}', headers: { ...headers, 'PayPal-Request-Id': `${d.reference}-capture` } }); }
      catch (e) { if (e.apiStatus !== 422) throw e; }
      order = await api(url, { headers });
    }
    const unit = (order.purchase_units || [])[0] || {};
    const capture = ((unit.payments || {}).captures || [])[0];
    if (order.status === 'COMPLETED' && capture && capture.status === 'COMPLETED') {
      return { paid: true, amount: toMinor(capture.amount.value), currency: capture.amount.currency_code, reference: unit.custom_id || capture.custom_id, receipt: capture.id };
    }
    return { failed: !!capture && ['DECLINED', 'FAILED'].includes(capture.status) };
  },
};

const drivers = { paystack, paystack_transfer: paystack, stripe, paypal };
const configName = (method) => (method === 'paystack_transfer' ? 'paystack' : method);
const isOnline = (method) => Object.hasOwn(drivers, method);

async function markPaid(id, { receipt = '', by }) {
  // Only the call that actually changes the row sends the thank-you email.
  const [r] = await db.query("UPDATE donations SET status = 'paid', paid_at = NOW(), receipt_ref = ?, confirmed_by = ? WHERE id = ? AND status <> 'paid'", [receipt, by, id]);
  if (!r.affectedRows) return false;
  const [[d]] = await db.query('SELECT * FROM donations WHERE id = ?', [id]);
  sendThanks(d);
  return true;
}

async function start(d, base) {
  const config = (await configs.load())[configName(d.method)];
  const urls = { done: `${base}/donate/status/${d.reference}`, cancel: `${base}/donate/status/${d.reference}?cancelled` };
  const { url, providerRef } = await drivers[d.method].start(d, config, urls);
  await db.query('UPDATE donations SET provider_ref = ? WHERE id = ?', [providerRef, d.id]);
  return url;
}

// Asks the provider about one donation and records the answer. Safe to call repeatedly.
async function verify(d) {
  if (d.status === 'paid' || !isOnline(d.method) || !d.provider_ref) return d.status;
  const config = (await configs.load())[configName(d.method)];
  if (!config.complete) return d.status;
  await db.query('UPDATE donations SET checked_at = NOW() WHERE id = ?', [d.id]);
  const r = await drivers[d.method].check(d, config);
  if (r.paid) {
    if (r.reference !== d.reference || String(r.currency).toUpperCase() !== d.currency || !(Number(r.amount) >= Number(d.amount))) {
      await db.query("UPDATE donations SET status = 'review', note = ? WHERE id = ? AND status <> 'paid'", [`Provider reported ${r.amount} ${r.currency} for ${r.reference}, which does not match.`, d.id]);
      return 'review';
    }
    await markPaid(d.id, { receipt: r.receipt, by: 'automatic' });
    return 'paid';
  }
  if (r.failed) { await db.query("UPDATE donations SET status = 'failed' WHERE id = ? AND status = 'pending'", [d.id]); return 'failed'; }
  return d.status;
}

// Catches payments whose donor closed the page and whose webhook never arrived.
async function reconcile() {
  const [rows] = await db.query("SELECT * FROM donations WHERE status = 'pending' AND provider_ref <> '' AND created_at > NOW() - INTERVAL 3 DAY AND (checked_at IS NULL OR checked_at < NOW() - INTERVAL 5 MINUTE) ORDER BY checked_at LIMIT 40");
  for (const d of rows) await verify(d).catch((e) => console.error(`Donation ${d.reference} not checked:`, e.message));
  await db.query("UPDATE donations SET status = 'abandoned' WHERE status = 'pending' AND method <> 'transfer' AND created_at < NOW() - INTERVAL 3 DAY");
}
function startReconciling() {
  const run = () => reconcile().catch((e) => console.error('Donation check failed:', e.message));
  setTimeout(run, 20000).unref();
  setInterval(run, 5 * 60 * 1000).unref();
}

// Webhook bodies are used only to find which donation to look up.
function referenceFrom(provider, body) {
  const b = body || {};
  if (provider === 'paystack') return { reference: b.data && b.data.reference };
  if (provider === 'stripe') return { providerRef: b.data && b.data.object && b.data.object.id };
  const r = b.resource || {};
  const related = r.supplementary_data && r.supplementary_data.related_ids;
  return { reference: r.custom_id, providerRef: (related && related.order_id) || r.id };
}
async function handleWebhook(provider, body) {
  const { reference, providerRef } = referenceFrom(provider, body);
  const [[d]] = await db.query('SELECT * FROM donations WHERE (reference = ? OR provider_ref = ?) LIMIT 1', [String(reference || '-'), String(providerRef || '-')]);
  if (d && configName(d.method) === provider) await verify(d);
}

module.exports = { newReference, toMinor, decimal, start, verify, markPaid, reconcile, startReconciling, handleWebhook, isOnline };
