const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const typingCore = require('../../assets/ui/typing-core.js');

test('test_arabic_symbols_map_matches_spec_section_8_table', () => {
  const map = typingCore.ARABIC_SYMBOLS_MAP;
  assert.ok(map, 'ARABIC_SYMBOLS_MAP must be exported');

  // Spec §8 Table checks
  assert.deepEqual(map['،'], { code: 'KeyK', hand: 'right', finger: 'middle', shift: true });
  assert.deepEqual(map['.'], { code: 'Period', hand: 'right', finger: 'ring', shift: true });
  assert.deepEqual(map[','], { code: 'Comma', hand: 'right', finger: 'middle', shift: true });
  assert.deepEqual(map['؟'], { code: 'Slash', hand: 'right', finger: 'pinky', shift: true });
  assert.deepEqual(map[':'], { code: 'Semicolon', hand: 'right', finger: 'pinky', shift: true });
  assert.deepEqual(map['؛'], { code: 'KeyP', hand: 'right', finger: 'pinky', shift: true });
  assert.deepEqual(map['"'], { code: 'Quote', hand: 'right', finger: 'pinky', shift: true });
  assert.deepEqual(map['/'], { code: 'KeyL', hand: 'right', finger: 'ring', shift: true });
  assert.deepEqual(map['['], { code: 'KeyF', hand: 'left', finger: 'index', shift: true });
  assert.deepEqual(map[']'], { code: 'KeyD', hand: 'left', finger: 'middle', shift: true });
  assert.deepEqual(map['ـ'], { code: 'KeyJ', hand: 'right', finger: 'index', shift: true });
});

test('test_arabic_digits_mapped_and_labeled_as_123', () => {
  const labels = typingCore.KEY_LABELS_ARABIC;
  assert.ok(labels, 'KEY_LABELS_ARABIC must exist');

  assert.equal(labels['Digit1'][0], '1');
  assert.equal(labels['Digit2'][0], '2');
  assert.equal(labels['Digit3'][0], '3');
  assert.equal(labels['Digit4'][0], '4');
  assert.equal(labels['Digit5'][0], '5');
  assert.equal(labels['Digit6'][0], '6');
  assert.equal(labels['Digit7'][0], '7');
  assert.equal(labels['Digit8'][0], '8');
  assert.equal(labels['Digit9'][0], '9');
  assert.equal(labels['Digit0'][0], '0');
});

test('test_arabic_symbols_map_rejects_english_symbol_positions', () => {
  const map = typingCore.ARABIC_SYMBOLS_MAP;
  // In English, period is unshifted on Period key. In Arabic, it MUST require Shift.
  assert.notEqual(map['.'].shift, false, 'Arabic period must not be unshifted');
  // In English, [ is BracketLeft. In Arabic, it is Shift + KeyF.
  assert.notEqual(map['['].code, 'BracketLeft', 'Arabic [ must not map to BracketLeft');
});

test('test_special_key_labels_in_html_have_data_i18n', () => {
  const htmlPath = path.resolve(__dirname, '../../assets/ui/index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');

  assert.ok(html.includes('data-key="Backspace" data-i18n="keyboard.backspace"'));
  assert.ok(html.includes('data-key="Tab" data-i18n="keyboard.tab"'));
  assert.ok(html.includes('data-key="CapsLock" data-i18n="keyboard.caps"'));
  assert.ok(html.includes('data-key="Enter" data-i18n="keyboard.enter"'));
  assert.ok(html.includes('data-key="ShiftLeft" data-i18n="keyboard.shift_left"'));
  assert.ok(html.includes('data-key="ShiftRight" data-i18n="keyboard.shift_right"'));
  assert.ok(html.includes('data-key="Space" data-i18n="keyboard.space"'));

  // Digit row has 1..0
  assert.ok(html.includes('data-key="Digit1">1<span'));
  assert.ok(html.includes('data-key="Digit0">0<span'));
});

test('test_special_key_translations_exist_in_both_dictionaries', () => {
  const arDict = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../assets/ui/i18n/ar.json'), 'utf8'));
  const enDict = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../assets/ui/i18n/en.json'), 'utf8'));

  const specialKeys = [
    'keyboard.backspace',
    'keyboard.tab',
    'keyboard.caps',
    'keyboard.enter',
    'keyboard.shift_left',
    'keyboard.shift_right',
    'keyboard.space'
  ];

  for (const k of specialKeys) {
    assert.ok(arDict[k], `Missing ${k} in ar.json`);
    assert.ok(enDict[k], `Missing ${k} in en.json`);
  }
});
