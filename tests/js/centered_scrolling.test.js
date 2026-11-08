// Exercise box scrolling: the line being typed is kept as the SECOND visible line.
// (Replaces the earlier "centre the active character" tests, which pushed line 1 out of view.)
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { computeSecondLineScroll } = require(path.resolve(__dirname, '../../assets/ui/typing-core.js'));

const LH = 52.8; // 24px font * 2.2 line-height

test('line 1 stays at the top of the box', () => {
  assert.deepEqual(computeSecondLineScroll(0, LH, 500), { lineIndex: 0, lineTop: 0, scrollTop: 0 });
});

test('line 2 is already the second visible line: no scroll', () => {
  const p = computeSecondLineScroll(LH, LH, 500);
  assert.equal(p.lineIndex, 1);
  assert.equal(p.scrollTop, 0);
});

test('line 3 and later are scrolled to the second visible line', () => {
  assert.ok(Math.abs(computeSecondLineScroll(2 * LH, LH, 500).scrollTop - LH) < 1e-6);
  assert.ok(Math.abs(computeSecondLineScroll(3 * LH, LH, 500).scrollTop - 2 * LH) < 1e-6);
  // a span slightly off the exact line top still maps to its line
  assert.equal(computeSecondLineScroll(2 * LH + 3, LH, 500).lineIndex, 2);
});

test('never scrolls past the end of the text', () => {
  assert.equal(computeSecondLineScroll(9 * LH, LH, 100).scrollTop, 100);
});

test('safe with missing layout metrics', () => {
  assert.deepEqual(computeSecondLineScroll(NaN, 0, 0), { lineIndex: 0, lineTop: 0, scrollTop: 0 });
  assert.deepEqual(computeSecondLineScroll(undefined, undefined, undefined), { lineIndex: 0, lineTop: 0, scrollTop: 0 });
  assert.equal(computeSecondLineScroll(-20, LH, 500).scrollTop, 0);
});
