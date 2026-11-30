const test = require('node:test');
const assert = require('node:assert/strict');
const TypingCore = require('../../assets/ui/typing-core.js');

test('test_clear_key_on_numlock_off_is_ignored_without_stalling_collector', () => {
  assert.equal(TypingCore.isControlOrModifierKey('Clear'), true, 'Clear (Numpad5 NumLock OFF) must be ignored as control key');

  const events = [
    { type: 'keydown', key: 'Clear', code: 'Numpad5', shiftKey: false },
    { type: 'keyup', key: 'Clear', code: 'Numpad5', shiftKey: false },
    { type: 'keydown', key: '4', code: 'Numpad4', shiftKey: false }
  ];
  const emitted = TypingCore.collectKeyEventsToKeystrokes(events);
  assert.deepStrictEqual(emitted.map(s => s.key), ['4'], 'Collector must not hang on Clear and must emit subsequent 4');
});

test('test_numpad_input_resolution_and_numlock_off_navigation_safety', () => {
  // NumLock OFF navigation keys sharing Numpad* codes MUST stay ignored, never remapped via code
  assert.equal(
    TypingCore.resolveInputKeyForExercise({ key: 'ArrowLeft', code: 'Numpad4', shiftKey: false }, ['4'], 0, 'arabic', { isNumpadLesson: true }),
    'ArrowLeft'
  );
  assert.equal(
    TypingCore.resolveInputKeyForExercise({ key: 'Delete', code: 'NumpadDecimal', shiftKey: false }, ['.'], 0, 'arabic', { isNumpadLesson: true }),
    'Delete'
  );

  // Eastern Arabic numerals or locale decimal comma/separator on physical Numpad keys resolve cleanly
  assert.equal(
    TypingCore.resolveInputKeyForExercise({ key: '٤', code: 'Numpad4', shiftKey: false }, ['4'], 0, 'arabic', { isNumpadLesson: true }),
    '4'
  );
  assert.equal(
    TypingCore.resolveInputKeyForExercise({ key: '٫', code: 'NumpadDecimal', shiftKey: false }, ['.'], 0, 'arabic', { isNumpadLesson: true }),
    '.'
  );
  assert.equal(
    TypingCore.resolveInputKeyForExercise({ key: ',', code: 'NumpadDecimal', shiftKey: false }, ['.'], 0, 'english', { isNumpadLesson: true }),
    '.'
  );
  assert.equal(
    TypingCore.resolveInputKeyForExercise({ key: 'Enter', code: 'NumpadEnter', shiftKey: false }, ['\n'], 0, 'arabic', { isNumpadLesson: true }),
    'Enter'
  );

  // Arabic OS layout laptop fallback for Numpad operators
  assert.equal(
    TypingCore.resolveInputKeyForExercise({ key: '×', code: 'KeyO', shiftKey: true }, ['*'], 0, 'arabic', { isNumpadLesson: true }),
    '*'
  );
  assert.equal(
    TypingCore.resolveInputKeyForExercise({ key: '÷', code: 'KeyI', shiftKey: true }, ['/'], 0, 'arabic', { isNumpadLesson: true }),
    '/'
  );
  assert.equal(
    TypingCore.resolveInputKeyForExercise({ key: '،', code: 'KeyK', shiftKey: true }, ['.'], 0, 'arabic', { isNumpadLesson: true }),
    '.'
  );
});

test('test_weak_keys_scoping_keeps_arabic_numpad_digits_isolated_from_english', () => {
  assert.equal(TypingCore.formatMistakeStorageKey('4', 'arabic'), 'ar:4');
  assert.equal(TypingCore.formatMistakeStorageKey('+', 'arabic'), 'ar:+');
  assert.equal(TypingCore.formatMistakeStorageKey('4', 'english'), 'en:4');
  assert.equal(TypingCore.formatMistakeStorageKey('ب', 'arabic'), 'ب');
  assert.equal(TypingCore.formatMistakeStorageKey('s', 'english'), 's');

  const mistakes = { 'ar:4': 5, 'ar:+': 3 };
  assert.deepStrictEqual(TypingCore.filterWeakKeysByLanguage(mistakes, 'english'), []);

  const arDrill = TypingCore.buildWeakKeysDrill(mistakes, 'arabic');
  assert.ok(arDrill, 'Arabic Numpad weak keys drill should be generated');
  assert.deepStrictEqual(arDrill.weakKeys, ['4', '+']);
  assert.doesNotMatch(arDrill.drillText, /[a-zA-Z\u0600-\u06FF]/, 'Numeric weak keys drill must use numeric/operator tokens rather than mixing Arabic letters');
});
