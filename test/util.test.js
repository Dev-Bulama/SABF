const test = require('node:test');
const assert = require('node:assert');
const { richText, slugify, isEmail, formatDate } = require('../src/util');

test('richText escapes HTML and formats blocks', () => {
  assert.equal(richText('## A <b>\n\n- one\n- two\n\nx & y'), '<h2>A &lt;b&gt;</h2>\n<ul><li>one</li><li>two</li></ul>\n<p>x &amp; y</p>');
});
test('slugify', () => { assert.equal(slugify(' Clean Water: Phase 2! '), 'clean-water-phase-2'); assert.equal(slugify('!!!'), 'item'); });
test('isEmail', () => { assert.ok(isEmail('a@b.org')); assert.ok(!isEmail('a@b')); assert.ok(!isEmail('a b@c.org')); });
test('formatDate', () => assert.equal(formatDate('2024-09-17'), '17 September 2024'));
