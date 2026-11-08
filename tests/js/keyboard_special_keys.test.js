const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const UI_DIR = path.resolve(__dirname, '../../assets/ui');

test('test_special_keys_html_labels_match_physical_keyboard', () => {
  const htmlPath = path.join(UI_DIR, 'index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');

  // Verify exact key labels with standard symbols in index.html initial markup
  assert.ok(html.includes('>⌫ Backspace</div>'), 'Backspace key should render ⌫ Backspace');
  assert.ok(html.includes('>↹ Tab</div>'), 'Tab key should render ↹ Tab');
  assert.ok(html.includes('>⇪ Caps Lock</div>'), 'CapsLock key should render ⇪ Caps Lock');
  assert.ok(html.includes('>↵ Enter</div>'), 'Enter key should render ↵ Enter');
  assert.ok(html.includes('>⇧ Shift</div>'), 'Shift keys should render ⇧ Shift');
  assert.ok(html.includes('>Space</div>'), 'Space key should render Space');
});

test('test_special_keys_i18n_dictionaries_match_physical_keyboard', () => {
  const arDict = JSON.parse(fs.readFileSync(path.join(UI_DIR, 'i18n', 'ar.json'), 'utf8'));
  const enDict = JSON.parse(fs.readFileSync(path.join(UI_DIR, 'i18n', 'en.json'), 'utf8'));

  const expectedLabels = {
    'keyboard.backspace': '⌫ Backspace',
    'keyboard.tab': '↹ Tab',
    'keyboard.caps': '⇪ Caps Lock',
    'keyboard.enter': '↵ Enter',
    'keyboard.shift_left': '⇧ Shift',
    'keyboard.shift_right': '⇧ Shift',
    'keyboard.space': 'Space'
  };

  for (const [key, expected] of Object.entries(expectedLabels)) {
    assert.equal(arDict[key], expected, `ar.json ${key} should equal "${expected}"`);
    assert.equal(enDict[key], expected, `en.json ${key} should equal "${expected}"`);
  }
});

test('test_zero_archaic_keyboard_translations', () => {
  const html = fs.readFileSync(path.join(UI_DIR, 'index.html'), 'utf8');
  const arJson = fs.readFileSync(path.join(UI_DIR, 'i18n', 'ar.json'), 'utf8');
  const enJson = fs.readFileSync(path.join(UI_DIR, 'i18n', 'en.json'), 'utf8');

  const archaicPhrases = [
    'مسافة للخلف',
    'علامة جدولة',
    'تثبيت العالي',
    'مسطرة المسافة'
  ];

  for (const phrase of archaicPhrases) {
    assert.equal(html.includes(phrase), false, `index.html must not contain archaic phrase "${phrase}"`);
    assert.equal(arJson.includes(phrase), false, `ar.json must not contain archaic phrase "${phrase}"`);
    assert.equal(enJson.includes(phrase), false, `en.json must not contain archaic phrase "${phrase}"`);
  }
});
