const test = require('node:test');
const assert = require('node:assert');
const { toMinor, decimal, newReference } = require('../src/payments');
const { encrypt, decrypt } = require('../src/payment-config');
const { fileType } = require('../src/uploads');
const embedUrl = require('../src/video');
const db = require('../src/db');

test.after(() => db.end());
test('amounts convert exactly', () => {
  for (const [text, minor] of [['2,500.50', 250050], ['10', 1000], ['0.1', 10], ['1.15', 115]]) assert.equal(toMinor(text), minor);
  for (const text of ['-5', '1e9', '1.234', 'abc', '', '0x10']) assert.equal(toMinor(text), null);
  assert.equal(decimal(1050), '10.50');
  assert.equal(decimal(5), '0.05');
});
test('references are well formed', () => assert.match(newReference(), /^SAB-[2-9A-HJ-NP-Z]{10}$/));
test('keys survive encryption and tampering is noticed', () => {
  const e = encrypt('sk_test_abc');
  assert.ok(!e.includes('sk_test'));
  assert.equal(decrypt(e), 'sk_test_abc');
  const b = Buffer.from(e, 'base64');
  b[b.length - 1] ^= 1;
  assert.throws(() => decrypt(b.toString('base64')));
});
test('video links', () => {
  assert.equal(embedUrl('https://www.youtube.com/watch?v=Mhtjq-eORYc'), 'https://www.youtube-nocookie.com/embed/Mhtjq-eORYc');
  assert.equal(embedUrl('https://www.instagram.com/sabfoundationng/reel/ABCdef123/'), 'https://www.instagram.com/reel/ABCdef123/embed');
  for (const bad of ['javascript:alert(1)', 'https://youtube.com.evil.example/watch?v=Mhtjq-eORYc', 'nonsense']) assert.equal(embedUrl(bad), '');
});
test('file types come from content', () => {
  assert.equal(fileType(Buffer.from('%PDF-1.7 and more')), 'pdf');
  assert.equal(fileType(Buffer.from('<svg onload=alert(1)>')), null);
});
