const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Plain text to safe HTML: "## " headings, "- " bullets, blank line between paragraphs.
function richText(text) {
  return String(text || '').replace(/\r/g, '').split(/\n\s*\n/).filter((b) => b.trim()).map((block) => {
    const lines = block.trim().split('\n');
    if (lines[0].startsWith('## ')) {
      const rest = lines.slice(1).join('\n');
      return `<h2>${esc(lines[0].slice(3))}</h2>${rest ? richText(rest) : ''}`;
    }
    if (lines.every((l) => l.startsWith('- '))) return `<ul>${lines.map((l) => `<li>${esc(l.slice(2))}</li>`).join('')}</ul>`;
    return `<p>${lines.map(esc).join('<br>')}</p>`;
  }).join('\n');
}

const slugify = (s) => String(s).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 170) || 'item';

function formatDate(d) {
  if (!d) return '';
  return new Date(`${String(d).slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

const money = (minor, currency) => `${{ NGN: '₦', USD: '$', GBP: '£', EUR: '€' }[currency] || `${currency} `}${(Number(minor) / 100).toLocaleString('en-GB', { minimumFractionDigits: Number(minor) % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

const isEmail = (s) => s.length <= 190 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(s);
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { esc, richText, slugify, formatDate, money, isEmail, wrap };
