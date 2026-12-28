// Payment provider settings, edited in Admin > Payment settings. Secret keys are
// encrypted with a key derived from SESSION_SECRET and are never shown again.
const crypto = require('crypto');
const db = require('./db');

const PROVIDERS = {
  paystack: {
    label: 'Paystack', secret: 'secret_key', fields: [{ name: 'secret_key', label: 'Secret key', secret: true, pattern: /^sk_(live|test)_\w+$/, hint: 'Starts with sk_live_ or sk_test_. Paystack Dashboard > Settings > API Keys & Webhooks.' }],
    currencies: 'NGN', test: (c) => (c.secret_key || '').startsWith('sk_test_'),
  },
  paypal: {
    label: 'PayPal', secret: 'client_secret', fields: [
      { name: 'client_id', label: 'Client ID', pattern: /^[\w-]{20,}$/ },
      { name: 'client_secret', label: 'Client secret', secret: true, pattern: /^[\w-]{20,}$/, hint: 'developer.paypal.com > Apps & Credentials.' },
      { name: 'sandbox', label: 'Test mode (sandbox)', type: 'checkbox' },
    ],
    currencies: 'USD, GBP, EUR', test: (c) => !!c.sandbox,
  },
  stripe: {
    label: 'Stripe', secret: 'secret_key', fields: [{ name: 'secret_key', label: 'Secret key', secret: true, pattern: /^(sk|rk)_(live|test)_\w+$/, hint: 'Starts with sk_live_ or sk_test_. Stripe Dashboard > Developers > API keys.' }],
    currencies: 'USD, GBP, EUR', test: (c) => /^(sk|rk)_test_/.test(c.secret_key || ''),
  },
  transfer: {
    label: 'Bank transfer', fields: [
      { name: 'bank_name', label: 'Bank' }, { name: 'account_name', label: 'Account name' }, { name: 'account_number', label: 'Account number' },
      { name: 'extra', label: 'Other details (SWIFT code, branch)', type: 'textarea' },
    ],
    currencies: 'NGN', test: () => false,
  },
};
const CURRENCIES = { NGN: { symbol: '₦', min: 100 }, USD: { symbol: '$', min: 1 }, GBP: { symbol: '£', min: 1 }, EUR: { symbol: '€', min: 1 } };

const key = () => crypto.scryptSync(process.env.SESSION_SECRET || 'development-only', 'sabf-payment-config', 32);
let cachedKey;
function encrypt(text) {
  cachedKey ||= key();
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', cachedKey, iv);
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}
function decrypt(text) {
  cachedKey ||= key();
  const b = Buffer.from(text, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', cachedKey, b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}

const complete = (name, c) => (name === 'transfer' ? !!(c.bank_name && c.account_name && c.account_number)
  : PROVIDERS[name].fields.filter((f) => f.type !== 'checkbox').every((f) => c[f.name]));

async function load() {
  const [rows] = await db.query('SELECT * FROM payment_config');
  const out = {};
  for (const name of Object.keys(PROVIDERS)) {
    const row = rows.find((r) => r.provider === name);
    let config = {};
    let unreadable = false;
    if (row) { try { config = JSON.parse(decrypt(row.config)); } catch { unreadable = true; } }
    const currencies = (config.currencies || PROVIDERS[name].currencies).split(',').map((c) => c.trim().toUpperCase()).filter((c) => CURRENCIES[c]);
    out[name] = { ...config, enabled: !!(row && row.enabled) && complete(name, config), wanted: !!(row && row.enabled), complete: complete(name, config), currencies, unreadable, test: PROVIDERS[name].test(config) };
  }
  return out;
}
async function save(name, config, enabled) {
  await db.query('INSERT INTO payment_config (provider, enabled, config) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE enabled = VALUES(enabled), config = VALUES(config)',
    [name, enabled ? 1 : 0, encrypt(JSON.stringify(config))]);
}

module.exports = { PROVIDERS, CURRENCIES, load, save, encrypt, decrypt };
