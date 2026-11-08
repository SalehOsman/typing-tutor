const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '../..');
const styleCssPath = path.join(rootDir, 'assets', 'ui', 'style.css');
const indexHtmlPath = path.join(rootDir, 'assets', 'ui', 'index.html');
const appJsPath = path.join(rootDir, 'assets', 'ui', 'app.js');

test('test_style_css_defines_key_shift_active_with_luminous_blue_glow', () => {
  assert.ok(fs.existsSync(styleCssPath), 'style.css exists');
  const css = fs.readFileSync(styleCssPath, 'utf8');

  // Must define .key.shift-active rule
  const hasShiftActive = /\.key\.shift-active\s*\{[^}]+\}/m.test(css);
  assert.ok(hasShiftActive, 'style.css must define .key.shift-active selector');

  const match = css.match(/\.key\.shift-active\s*\{([^}]+)\}/m);
  assert.ok(match, 'match for .key.shift-active block found');
  const block = match[1];

  // Must contain var(--primary-color) or glowing blue background
  assert.ok(
    block.includes('var(--primary-color)') || block.includes('#0078d4'),
    '.key.shift-active must use primary luminous blue color'
  );

  // Must contain glowing box-shadow
  assert.ok(
    block.includes('box-shadow'),
    '.key.shift-active must declare glowing box-shadow'
  );

  // Must declare pulse animation or transform
  assert.ok(
    block.includes('animation') && block.includes('pulse-shift-key'),
    '.key.shift-active must declare pulse-shift-key animation'
  );

  // Keyframes must exist
  assert.ok(
    css.includes('@keyframes pulse-shift-key'),
    'style.css must define @keyframes pulse-shift-key'
  );
});

test('test_keyboard_html_contains_both_shift_keys', () => {
  assert.ok(fs.existsSync(indexHtmlPath), 'index.html exists');
  const html = fs.readFileSync(indexHtmlPath, 'utf8');

  assert.ok(
    html.includes('data-key="ShiftLeft"'),
    'index.html must declare data-key="ShiftLeft"'
  );
  assert.ok(
    html.includes('data-key="ShiftRight"'),
    'index.html must declare data-key="ShiftRight"'
  );
  assert.ok(
    html.includes('class="key shift-key" data-key="ShiftLeft"'),
    'ShiftLeft must have key shift-key classes'
  );
  assert.ok(
    html.includes('class="key shift-key" data-key="ShiftRight"'),
    'ShiftRight must have key shift-key classes'
  );
});

test('test_opposite_hand_shift_key_selection_arabic_and_english', () => {
  const appJs = fs.readFileSync(appJsPath, 'utf8');

  // Extract ARABIC_MAPPINGS and ENGLISH_MAPPINGS from app.js using VM or Function sandbox
  const sandboxContext = {};
  const fn = new Function('context', `
    ${appJs}
    context.ARABIC_MAPPINGS = ARABIC_MAPPINGS;
    context.ENGLISH_MAPPINGS = ENGLISH_MAPPINGS;
  `);
  
  // Provide minimal mock environment
  const originalDoc = global.document;
  const originalWin = global.window;
  try {
    global.window = {
      addEventListener: () => {},
      matchMedia: () => ({ matches: false, addEventListener: () => {} }),
      TypingCore: require('../../assets/ui/typing-core.js')
    };
    global.document = {
      addEventListener: () => {},
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => []
    };
    fn(sandboxContext);
  } finally {
    global.document = originalDoc;
    global.window = originalWin;
  }

  const arMap = sandboxContext.ARABIC_MAPPINGS;
  const enMap = sandboxContext.ENGLISH_MAPPINGS;
  assert.ok(arMap, 'ARABIC_MAPPINGS extracted');
  assert.ok(enMap, 'ENGLISH_MAPPINGS extracted');

  // Arabic shifted characters
  const arShiftSamples = [
    { char: 'أ', expectedHand: 'right', expectedShift: 'ShiftLeft' },
    { char: 'إ', expectedHand: 'right', expectedShift: 'ShiftLeft' },
    { char: 'آ', expectedHand: 'right', expectedShift: 'ShiftLeft' },
    { char: 'لأ', expectedHand: 'left', expectedShift: 'ShiftRight' },
    { char: 'لإ', expectedHand: 'left', expectedShift: 'ShiftRight' },
    { char: 'لآ', expectedHand: 'left', expectedShift: 'ShiftRight' },
    { char: '،', expectedHand: 'right', expectedShift: 'ShiftLeft' },
    { char: '؛', expectedHand: 'right', expectedShift: 'ShiftLeft' },
    { char: '؟', expectedHand: 'right', expectedShift: 'ShiftLeft' },
    { char: ':', expectedHand: 'right', expectedShift: 'ShiftLeft' },
    { char: '"', expectedHand: 'right', expectedShift: 'ShiftLeft' }
  ];

  for (const s of arShiftSamples) {
    const info = arMap[s.char];
    assert.ok(info, `Mapping exists for Arabic '${s.char}'`);
    assert.equal(info.shift, true, `'${s.char}' must have shift: true`);
    assert.equal(info.hand, s.expectedHand, `'${s.char}' must be typed with ${s.expectedHand} hand`);
    const routedShift = info.hand === 'left' ? 'ShiftRight' : 'ShiftLeft';
    assert.equal(routedShift, s.expectedShift, `'${s.char}' must route to ${s.expectedShift}`);
  }

  // English shifted characters
  const enShiftSamples = [
    { char: 'A', expectedHand: 'left', expectedShift: 'ShiftRight' },
    { char: 'B', expectedHand: 'left', expectedShift: 'ShiftRight' },
    { char: 'Q', expectedHand: 'left', expectedShift: 'ShiftRight' },
    { char: 'P', expectedHand: 'right', expectedShift: 'ShiftLeft' },
    { char: 'H', expectedHand: 'right', expectedShift: 'ShiftLeft' },
    { char: 'M', expectedHand: 'right', expectedShift: 'ShiftLeft' },
    { char: '!', expectedHand: 'left', expectedShift: 'ShiftRight' },
    { char: '?', expectedHand: 'right', expectedShift: 'ShiftLeft' }
  ];

  for (const s of enShiftSamples) {
    const info = enMap[s.char];
    assert.ok(info, `Mapping exists for English '${s.char}'`);
    assert.equal(info.shift, true, `'${s.char}' must have shift: true`);
    assert.equal(info.hand, s.expectedHand, `'${s.char}' must be typed with ${s.expectedHand} hand`);
    const routedShift = info.hand === 'left' ? 'ShiftRight' : 'ShiftLeft';
    assert.equal(routedShift, s.expectedShift, `'${s.char}' must route to ${s.expectedShift}`);
  }
});

test('test_app_js_update_visual_guide_dual_hand_badges_implementation', () => {
  const appJs = fs.readFileSync(appJsPath, 'utf8');

  // Verify that updateVisualGuide sets the opposite hand badge when info.shift is true
  assert.ok(
    appJs.includes('info.shift'),
    'app.js must check info.shift in updateVisualGuide'
  );

  // Must explicitly set opposite badge text containing ⇧ Shift when info.shift is true
  const hasOppositeBadgeAssignment = /if\s*\(info\.shift\)\s*\{[\s\S]*?(?:badgeRight|badgeLeft)\.textContent\s*=\s*[\s\S]*?⇧ Shift/m.test(appJs);
  assert.ok(
    hasOppositeBadgeAssignment,
    'app.js updateVisualGuide must populate opposite hand badge with (⇧ Shift) when info.shift is true'
  );
});
