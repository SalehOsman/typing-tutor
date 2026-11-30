const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const typingCore = require('../../assets/ui/typing-core.js');
const {
  matchKeystroke,
  applyKeystrokeStats,
  computeSpanUpdates,
  getKeySoundProfile,
  filterWeakKeysByLanguage,
  buildWeakKeysDrill,
  calculateTypingMetrics,
  resolveInputKeyForExercise,
  shouldCollectKeypressForKeydown,
  combineCollectedKeypressChars,
  collectKeyEventsToKeystrokes,
  createKeyEventCollector,
  formatWpm,
  formatAccuracy,
  normalizeExerciseText,
  resolveRepeatTarget,
  LAM_ALEF_KEYS
} = typingCore;

/* ==========================================================================
   A. Keystroke Matching Tests
   ========================================================================== */

test('test_match_keystroke_single_code_point_correct: matches expected single char and advances 1', () => {
  const chars = Array.from('سلام');
  const res = matchKeystroke(chars, 0, 'س');
  assert.deepStrictEqual(res, { status: 'correct', advance: 1 });
});

test('test_match_keystroke_single_code_point_error: mismatches expected single char with 0 advance', () => {
  const chars = Array.from('سلام');
  const res = matchKeystroke(chars, 0, 'ب');
  assert.deepStrictEqual(res, { status: 'error', advance: 0 });
});

test('test_match_keystroke_lam_alef_bare_correct: matches "لا" and advances 2', () => {
  const chars = Array.from('لا إله إلا الله');
  const res = matchKeystroke(chars, 0, 'لا');
  assert.deepStrictEqual(res, { status: 'correct', advance: 2 });
});

test('test_match_keystroke_lam_alef_madda_correct: matches "لآ" and advances 2', () => {
  // 'الآلاء' -> chars[1] is 'ل', chars[2] is 'آ'
  const chars = Array.from('الآلاء');
  const res = matchKeystroke(chars, 1, 'لآ');
  assert.deepStrictEqual(res, { status: 'correct', advance: 2 });
});

test('test_match_keystroke_lam_alef_hamza_below_correct: matches "لإ" and advances 2', () => {
  // 'الإسلام' -> chars[1] is 'ل', chars[2] is 'إ'
  const chars = Array.from('الإسلام');
  const res = matchKeystroke(chars, 1, 'لإ');
  assert.deepStrictEqual(res, { status: 'correct', advance: 2 });
});

test('test_match_keystroke_lam_alef_hamza_above_correct: matches "لأ" and advances 2', () => {
  // 'الأمل' -> chars[1] is 'ل', chars[2] is 'أ'
  const chars = Array.from('الأمل');
  const res = matchKeystroke(chars, 1, 'لأ');
  assert.deepStrictEqual(res, { status: 'correct', advance: 2 });
});

test('test_match_keystroke_sequential_lam_then_alef_progression: typing ل then ا separately succeeds', () => {
  const chars = Array.from('لا');
  const step1 = matchKeystroke(chars, 0, 'ل');
  assert.deepStrictEqual(step1, { status: 'correct', advance: 1 });

  const step2 = matchKeystroke(chars, 1, 'ا');
  assert.deepStrictEqual(step2, { status: 'correct', advance: 1 });
});

test('test_match_keystroke_lam_alef_mismatch_error: typing Lam-Alef on non-matching text returns error and 0 advance', () => {
  const chars = Array.from('كتب');
  const res = matchKeystroke(chars, 0, 'لا');
  assert.deepStrictEqual(res, { status: 'error', advance: 0 });
});

test('test_match_keystroke_lam_alef_single_char_remaining_error: typing Lam-Alef when only 1 char is left returns error', () => {
  const chars = Array.from('قل');
  // cursor at 1 ('ل'), no subsequent char exists
  const res = matchKeystroke(chars, 1, 'لا');
  assert.deepStrictEqual(res, { status: 'error', advance: 0 });
});

test('test_match_keystroke_cursor_out_of_bounds_ignored: cursor >= chars.length or < 0 returns ignored', () => {
  const chars = Array.from('نص');
  assert.deepStrictEqual(matchKeystroke(chars, 2, 'ن'), { status: 'ignored', advance: 0 });
  assert.deepStrictEqual(matchKeystroke(chars, 10, 'لا'), { status: 'ignored', advance: 0 });
  assert.deepStrictEqual(matchKeystroke(chars, -1, 'ن'), { status: 'ignored', advance: 0 });
});

test('test_match_keystroke_control_and_meta_keys_ignored: non-typing and multi-char key names are ignored', () => {
  const chars = Array.from('نص تجريبي');
  // Note: FEAT-21 updated Enter to be a typing key matching \n (or returning error), so Enter is tested separately.
  const ignoredKeys = [
    'Shift', 'Dead', 'Unidentified', 'Process', 'Tab',
    'Backspace', 'Escape', 'Control', 'Alt', 'Meta', 'CapsLock',
    'ArrowLeft', 'ArrowRight', 'Home', 'End'
  ];
  for (const k of ignoredKeys) {
    assert.deepStrictEqual(
      matchKeystroke(chars, 0, k),
      { status: 'ignored', advance: 0 },
      `Key "${k}" should be ignored`
    );
  }
});

test('test_match_keystroke_null_undefined_empty_chars_ignored: handles invalid arguments safely', () => {
  assert.deepStrictEqual(matchKeystroke(null, 0, 'a'), { status: 'ignored', advance: 0 });
  assert.deepStrictEqual(matchKeystroke([], 0, 'a'), { status: 'ignored', advance: 0 });
  assert.deepStrictEqual(matchKeystroke(undefined, 0, 'a'), { status: 'ignored', advance: 0 });
  assert.deepStrictEqual(matchKeystroke(['a'], 0, null), { status: 'ignored', advance: 0 });
  assert.deepStrictEqual(matchKeystroke(['a'], 0, ''), { status: 'ignored', advance: 0 });
});

/* ==========================================================================
   A. Statistics & Accuracy Counting (Reviewer Note 1)
   ========================================================================== */

test('test_apply_keystroke_stats_correct_single_char: adds 1 to total and correct', () => {
  const stats = { totalKeystrokes: 0, correctKeystrokes: 0, errorKeystrokes: 0 };
  const updated = applyKeystrokeStats(stats, { status: 'correct', advance: 1 });
  assert.strictEqual(updated.totalKeystrokes, 1);
  assert.strictEqual(updated.correctKeystrokes, 1);
  assert.strictEqual(updated.errorKeystrokes, 0);
  assert.strictEqual(updated.accuracy, 100);
});

test('test_apply_keystroke_stats_correct_lam_alef_adds_2_correct_and_total: preserves accuracy balance', () => {
  const stats = { totalKeystrokes: 0, correctKeystrokes: 0, errorKeystrokes: 0 };
  const updated = applyKeystrokeStats(stats, { status: 'correct', advance: 2 });
  assert.strictEqual(updated.totalKeystrokes, 2);
  assert.strictEqual(updated.correctKeystrokes, 2);
  assert.strictEqual(updated.errorKeystrokes, 0);
  assert.strictEqual(updated.accuracy, 100);
});

test('test_apply_keystroke_stats_accuracy_never_exceeds_100_percent: series of Lam-Alef and regular strokes', () => {
  let stats = { totalKeystrokes: 0, correctKeystrokes: 0, errorKeystrokes: 0 };
  stats = applyKeystrokeStats(stats, { status: 'correct', advance: 2 }); // Lam-Alef
  stats = applyKeystrokeStats(stats, { status: 'correct', advance: 1 }); // Regular
  stats = applyKeystrokeStats(stats, { status: 'correct', advance: 2 }); // Lam-Alef
  assert.strictEqual(stats.totalKeystrokes, 5);
  assert.strictEqual(stats.correctKeystrokes, 5);
  assert.strictEqual(stats.accuracy, 100);
});

test('test_apply_keystroke_stats_error_counts_as_one: single error on ligature attempt adds 1 error and 1 total', () => {
  const stats = { totalKeystrokes: 4, correctKeystrokes: 4, errorKeystrokes: 0 };
  const updated = applyKeystrokeStats(stats, { status: 'error', advance: 0 });
  assert.strictEqual(updated.totalKeystrokes, 5);
  assert.strictEqual(updated.correctKeystrokes, 4);
  assert.strictEqual(updated.errorKeystrokes, 1);
  assert.strictEqual(updated.accuracy, 80);
});

test('test_apply_keystroke_stats_ignored_does_not_modify_stats: ignored stroke leaves stats unchanged', () => {
  const stats = { totalKeystrokes: 10, correctKeystrokes: 9, errorKeystrokes: 1 };
  const updated = applyKeystrokeStats(stats, { status: 'ignored', advance: 0 });
  assert.strictEqual(updated.totalKeystrokes, 10);
  assert.strictEqual(updated.correctKeystrokes, 9);
  assert.strictEqual(updated.errorKeystrokes, 1);
  assert.strictEqual(updated.accuracy, 90);
});

/* ==========================================================================
   B. O(1) Rendering & Span Updates Tests
   ========================================================================== */

test('test_compute_span_updates_advance_1: touches old and new cursor (2 indexes)', () => {
  const updates = computeSpanUpdates({
    oldCursor: 0,
    newCursor: 1,
    oldPendingError: false,
    newPendingError: false
  });
  assert.deepStrictEqual(updates, [
    { index: 0, state: 'correct' },
    { index: 1, state: 'current' }
  ]);
  assert.strictEqual(updates.length, 2);
});

test('test_compute_span_updates_advance_2_lam_alef: touches old, old+1, and new cursor (3 indexes)', () => {
  const updates = computeSpanUpdates({
    oldCursor: 5,
    newCursor: 7,
    oldPendingError: false,
    newPendingError: false
  });
  assert.deepStrictEqual(updates, [
    { index: 5, state: 'correct' },
    { index: 6, state: 'correct' },
    { index: 7, state: 'current' }
  ]);
  assert.strictEqual(updates.length, 3);
});

test('test_compute_span_updates_pending_error_enter: sets error on current char (1 index)', () => {
  const updates = computeSpanUpdates({
    oldCursor: 3,
    newCursor: 3,
    oldPendingError: false,
    newPendingError: true
  });
  assert.deepStrictEqual(updates, [
    { index: 3, state: 'error' }
  ]);
  assert.strictEqual(updates.length, 1);
});

test('test_compute_span_updates_pending_error_on_last_character: handles error at last index (Reviewer Note 2)', () => {
  const updates = computeSpanUpdates({
    oldCursor: 99,
    newCursor: 99,
    oldPendingError: false,
    newPendingError: true
  });
  assert.deepStrictEqual(updates, [
    { index: 99, state: 'error' }
  ]);
  assert.strictEqual(updates.length, 1);
});

test('test_compute_span_updates_backspace_clears_error: clears error back to current (1 index)', () => {
  const updates = computeSpanUpdates({
    oldCursor: 4,
    newCursor: 4,
    oldPendingError: true,
    newPendingError: false
  });
  assert.deepStrictEqual(updates, [
    { index: 4, state: 'current' }
  ]);
  assert.strictEqual(updates.length, 1);
});

test('test_compute_span_updates_correct_recovery_from_error: recovers from error with advance 1 or 2', () => {
  // Recovery advance 1
  const rec1 = computeSpanUpdates({
    oldCursor: 4,
    newCursor: 5,
    oldPendingError: true,
    newPendingError: false
  });
  assert.deepStrictEqual(rec1, [
    { index: 4, state: 'correct' },
    { index: 5, state: 'current' }
  ]);

  // Recovery advance 2 (Lam-Alef)
  const rec2 = computeSpanUpdates({
    oldCursor: 4,
    newCursor: 6,
    oldPendingError: true,
    newPendingError: false
  });
  assert.deepStrictEqual(rec2, [
    { index: 4, state: 'correct' },
    { index: 5, state: 'correct' },
    { index: 6, state: 'current' }
  ]);
});

test('test_compute_span_updates_touches_at_most_4_indexes_property: touches <= 4 indexes regardless of text length (3,500+ chars)', () => {
  const textLength = 4000;
  for (let cursor = 0; cursor < textLength - 3; cursor += 100) {
    // Normal advance 1
    const u1 = computeSpanUpdates({ oldCursor: cursor, newCursor: cursor + 1, oldPendingError: false, newPendingError: false });
    assert.ok(u1.length <= 4, `Advance 1 touched ${u1.length} indices at cursor ${cursor}`);

    // Lam-Alef advance 2
    const u2 = computeSpanUpdates({ oldCursor: cursor, newCursor: cursor + 2, oldPendingError: false, newPendingError: false });
    assert.ok(u2.length <= 4, `Advance 2 touched ${u2.length} indices at cursor ${cursor}`);

    // Error entry
    const u3 = computeSpanUpdates({ oldCursor: cursor, newCursor: cursor, oldPendingError: false, newPendingError: true });
    assert.ok(u3.length <= 4, `Error entry touched ${u3.length} indices at cursor ${cursor}`);

    // Error clearing
    const u4 = computeSpanUpdates({ oldCursor: cursor, newCursor: cursor, oldPendingError: true, newPendingError: false });
    assert.ok(u4.length <= 4, `Error clear touched ${u4.length} indices at cursor ${cursor}`);

    // Recovery from error with advance 2
    const u5 = computeSpanUpdates({ oldCursor: cursor, newCursor: cursor + 2, oldPendingError: true, newPendingError: false });
    assert.ok(u5.length <= 4, `Recovery advance 2 touched ${u5.length} indices at cursor ${cursor}`);
  }
});

test('test_create_appended_span_indices_removed_dead_code: createAppendedSpanIndices is no longer exported', () => {
  assert.strictEqual(typingCore.createAppendedSpanIndices, undefined);
});

/* ==========================================================================
   C. Keystroke Sound Profiles Tests (Sample URL, Space Sample URL, Gain, Mute)
   ========================================================================== */

test('test_get_key_sound_profile_mechanical: returns mechanical sample URLs, gain, and no dead oscillator fields', () => {
  const profile = getKeySoundProfile('mechanical');
  assert.ok(profile !== null && typeof profile === 'object');
  assert.strictEqual(profile.sampleUrl, 'sounds/mechanical.wav');
  assert.strictEqual(profile.spaceSampleUrl, 'sounds/mechanical_space.wav');
  assert.ok(profile.gain >= 0.25 && profile.gain <= 1.0, `Expected audible mechanical gain, got ${profile.gain}`);
  assert.strictEqual(profile.waveform, undefined);
  assert.strictEqual(profile.frequency, undefined);
  assert.strictEqual(profile.duration, undefined);
  assert.strictEqual(profile.envelope, undefined);
  assert.ok(fs.existsSync(path.resolve(__dirname, '../../assets/ui', profile.sampleUrl)));
  assert.ok(fs.existsSync(path.resolve(__dirname, '../../assets/ui', profile.spaceSampleUrl)));
});

test('test_get_key_sound_profile_typewriter: returns distinct typewriter sample URLs, gain, and no dead oscillator fields', () => {
  const profile = getKeySoundProfile('typewriter');
  assert.ok(profile !== null && typeof profile === 'object');
  assert.strictEqual(profile.sampleUrl, 'sounds/typewriter.wav');
  assert.strictEqual(profile.spaceSampleUrl, 'sounds/typewriter_space.wav');
  assert.notStrictEqual(profile.sampleUrl, getKeySoundProfile('mechanical').sampleUrl);
  assert.ok(profile.gain >= 0.25 && profile.gain <= 1.0, `Expected audible typewriter gain, got ${profile.gain}`);
  assert.strictEqual(profile.waveform, undefined);
  assert.strictEqual(profile.frequency, undefined);
  assert.strictEqual(profile.duration, undefined);
  assert.strictEqual(profile.envelope, undefined);
  assert.ok(fs.existsSync(path.resolve(__dirname, '../../assets/ui', profile.sampleUrl)));
  assert.ok(fs.existsSync(path.resolve(__dirname, '../../assets/ui', profile.spaceSampleUrl)));
});

test('test_get_key_sound_profile_soft: returns soft sample URLs, gain, and no dead oscillator fields', () => {
  const profile = getKeySoundProfile('soft');
  assert.ok(profile !== null && typeof profile === 'object');
  assert.strictEqual(profile.sampleUrl, 'sounds/soft.wav');
  assert.strictEqual(profile.spaceSampleUrl, 'sounds/soft.wav');
  assert.ok(profile.gain >= 0.25 && profile.gain <= 1.0, `Expected audible soft gain, got ${profile.gain}`);
  assert.strictEqual(profile.waveform, undefined);
  assert.strictEqual(profile.frequency, undefined);
  assert.strictEqual(profile.duration, undefined);
  assert.strictEqual(profile.envelope, undefined);
  assert.ok(fs.existsSync(path.resolve(__dirname, '../../assets/ui', profile.sampleUrl)));
});

test('test_get_key_sound_profile_mute: returns null for mute', () => {
  assert.strictEqual(getKeySoundProfile('mute'), null);
});

test('test_get_key_sound_profile_unknown_fallback_to_mechanical: unknown types default to mechanical profile', () => {
  const mechanical = getKeySoundProfile('mechanical');
  assert.deepStrictEqual(getKeySoundProfile('unknown'), mechanical);
  assert.deepStrictEqual(getKeySoundProfile(undefined), mechanical);
  assert.deepStrictEqual(getKeySoundProfile(null), mechanical);
  assert.deepStrictEqual(getKeySoundProfile(''), mechanical);
});

/* ==========================================================================
   D. Certificate Print CSS Static Inspection Tests
   ========================================================================== */

test('test_print_css_modal_overlay_isolation: verifies @media print hides all .modal-overlay except #modal-certificate and hides .win-frame', () => {
  const cssPath = path.resolve(__dirname, '../../assets/ui/style.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  // Must isolate modal overlays
  assert.match(
    css,
    /\.modal-overlay:not\(#modal-certificate\)[^{]*\{[^}]*display:\s*none\s*!important/s,
    'style.css @media print must hide .modal-overlay:not(#modal-certificate)'
  );

  // Must hide win-frame
  assert.match(
    css,
    /\.win-frame[^{]*\{[^}]*display:\s*none\s*!important/s,
    'style.css @media print must hide .win-frame'
  );

  // Must display #modal-certificate
  assert.match(
    css,
    /#modal-certificate[^{]*\{[^}]*display:\s*block\s*!important/s,
    'style.css @media print must display #modal-certificate'
  );

  // Must hide cert-actions-bar
  assert.match(
    css,
    /\.cert-actions-bar[^{]*\{[^}]*display:\s*none\s*!important/s,
    'style.css @media print must hide .cert-actions-bar'
  );
});

test('test_print_css_page_portrait_setup: verifies @page specifies portrait orientation', () => {
  const cssPath = path.resolve(__dirname, '../../assets/ui/style.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.match(
    css,
    /@page\s*\{[^}]*size:\s*A4\s+portrait/i,
    'style.css must define @page { size: A4 portrait; }'
  );
});

/* ==========================================================================
   F. Weak Keys Adaptive Drill Language Separation Tests
   ========================================================================== */

test('test_weak_keys_drill_separates_arabic_and_english_mistakes', () => {
  const mixedMistakes = { 'ي': 5, 's': 4, 'l': 3, 'a': 2 };

  const arDrill = buildWeakKeysDrill(mixedMistakes, 'arabic');
  assert.ok(arDrill, 'Arabic drill should be generated when Arabic mistake exists');
  assert.deepStrictEqual(arDrill.weakKeys, ['ي']);
  assert.doesNotMatch(arDrill.drillText, /[a-zA-Z]/, 'Arabic drill text must never contain English letters');
  assert.strictEqual(arDrill.title, 'تمرين نقاط الضعف الذكي: التركيز على الحروف (ي)');
  assert.strictEqual(new Set(arDrill.drillChars).size, 4, 'Must pad to 4 distinct Arabic characters');

  const enDrill = buildWeakKeysDrill(mixedMistakes, 'english');
  assert.ok(enDrill, 'English drill should be generated when English mistakes exist');
  assert.deepStrictEqual(enDrill.weakKeys, ['s', 'l', 'a']);
  assert.doesNotMatch(enDrill.drillText, /[\u0600-\u06FF]/, 'English drill text must never contain Arabic letters');
  assert.strictEqual(enDrill.title, 'Weak Keys Adaptive Drill: Focus on (s, l, a)');
  assert.strictEqual(new Set(enDrill.drillChars).size, 4, 'Must pad to 4 distinct English characters');
});

test('test_weak_keys_drill_returns_null_when_no_mistakes_for_target_language', () => {
  const onlyEnglishMistakes = { 's': 4, 'l': 3 };
  assert.strictEqual(buildWeakKeysDrill(onlyEnglishMistakes, 'arabic'), null);
  assert.deepStrictEqual(filterWeakKeysByLanguage(onlyEnglishMistakes, 'arabic'), []);
});

test('test_calculate_typing_metrics_matches_rust_engine_formula', () => {
  // 200 total strokes, 198 correct, 2 errors in 60 seconds (1 minute):
  // Gross WPM = (200 / 5) / 1 = 40
  // Net WPM   = 40 - (2 / 1)  = 38 (1 full word penalty per error)
  // Accuracy  = (198 / 200) * 100 = 99%
  const res = calculateTypingMetrics({
    totalKeystrokes: 200,
    correctKeystrokes: 198,
    errorKeystrokes: 2,
    elapsedSecs: 60
  });
  assert.deepStrictEqual(res, {
    grossWpm: 40,
    netWpm: 38,
    accuracy: 99
  });
});

test('test_unrounded_accuracy_89_point_5_is_preserved_in_metrics_and_stats', () => {
  // 179 correct out of 200 total = 89.5% (must NOT be rounded to 90 in metrics or stats!)
  const res = calculateTypingMetrics({
    totalKeystrokes: 200,
    correctKeystrokes: 179,
    errorKeystrokes: 21,
    elapsedSecs: 60
  });
  assert.strictEqual(res.accuracy, 89.5);

  const stats = applyKeystrokeStats(
    { totalKeystrokes: 199, correctKeystrokes: 179, errorKeystrokes: 20 },
    { status: 'error', advance: 0 }
  );
  assert.strictEqual(stats.accuracy, 89.5);
});

test('test_unrounded_net_wpm_29_point_5_is_preserved_in_metrics', () => {
  // 295 correct strokes in 120 seconds (2 minutes), 0 errors:
  // Gross WPM = (295 / 5) / 2 = 29.5
  // Net WPM   = 29.5 (must NOT be rounded to 30 before the pass check!)
  const res = calculateTypingMetrics({
    totalKeystrokes: 295,
    correctKeystrokes: 295,
    errorKeystrokes: 0,
    elapsedSecs: 120
  });
  assert.strictEqual(res.grossWpm, 29.5);
  assert.strictEqual(res.netWpm, 29.5);
  assert.strictEqual(res.accuracy, 100);
});

/* ==========================================================================
   G. Keyboard Layout Remapping Tests (Requirement 10)
   ========================================================================== */

test('test_resolve_input_key_for_exercise_remaps_arabic_and_english_layouts_and_digits', () => {
  // 1. OS layout is Arabic ('ش' on KeyA), exercise expects English 'a' or 'A'
  assert.strictEqual(
    resolveInputKeyForExercise({ key: 'ش', code: 'KeyA', shiftKey: false }, Array.from('apple'), 0),
    'a'
  );
  assert.strictEqual(
    resolveInputKeyForExercise({ key: 'ش', code: 'KeyA', shiftKey: true }, Array.from('Apple'), 0),
    'A'
  );

  // 2. OS layout is English ('a' on KeyA), exercise expects Arabic 'ش'
  assert.strictEqual(
    resolveInputKeyForExercise({ key: 'a', code: 'KeyA', shiftKey: false }, Array.from('شمس'), 0),
    'ش'
  );
  // OS layout is English ('b' on KeyB), exercise expects Arabic Lam-Alef 'لا' or shifted 'لآ'
  assert.strictEqual(
    resolveInputKeyForExercise({ key: 'b', code: 'KeyB', shiftKey: false }, Array.from('لا'), 0),
    'لا'
  );
  assert.strictEqual(
    resolveInputKeyForExercise({ key: 'B', code: 'KeyB', shiftKey: true }, Array.from('لآ'), 0),
    'لآ'
  );

  // 3. Digit keys match expected ASCII or Eastern Arabic numerals
  assert.strictEqual(
    resolveInputKeyForExercise({ key: '٥', code: 'Digit5', shiftKey: false }, Array.from('50'), 0),
    '5'
  );
  assert.strictEqual(
    resolveInputKeyForExercise({ key: '5', code: 'Digit5', shiftKey: false }, Array.from('٥٠'), 0),
    '٥'
  );

  // 4. Null/empty safety
  assert.strictEqual(resolveInputKeyForExercise(null, Array.from('نص'), 0), '');
  assert.strictEqual(resolveInputKeyForExercise({ key: 'س', code: 'KeyS' }, [], 0), 'س');
});

/* ==========================================================================
   H. Windows Arabic 101 Unidentified KeyB + Keypress Sequence (Requirement 12)
   ========================================================================== */

test('test_unidentified_keyb_keypress_sequence_combines_lam_alef_ligatures_and_prevents_double_counting', () => {
  assert.strictEqual(typeof shouldCollectKeypressForKeydown, 'function');
  assert.strictEqual(typeof combineCollectedKeypressChars, 'function');
  assert.strictEqual(typeof collectKeyEventsToKeystrokes, 'function');

  // 1. Exact Windows Arabic 101 sequence for KeyB ("لا"):
  //    keydown key="Unidentified" code="KeyB" keyCode=66
  //    keypress key="ل" code="KeyB"
  //    keypress key="ا" code="KeyB"
  const bareLamAlefSeq = [
    { type: 'keydown', key: 'Unidentified', code: 'KeyB', keyCode: 66, shiftKey: false },
    { type: 'keypress', key: 'ل', code: 'KeyB', shiftKey: false },
    { type: 'keypress', key: 'ا', code: 'KeyB', shiftKey: false }
  ];
  const strokes1 = collectKeyEventsToKeystrokes(bareLamAlefSeq);
  assert.deepStrictEqual(strokes1, [{ key: 'لا', code: 'KeyB', shiftKey: false }]);

  // Feed into matchKeystroke & applyKeystrokeStats: advances 2, +2 correct / +2 total
  const chars1 = Array.from('لا إله');
  const match1 = matchKeystroke(chars1, 0, strokes1[0].key);
  assert.deepStrictEqual(match1, { status: 'correct', advance: 2 });
  const stats1 = applyKeystrokeStats({ totalKeystrokes: 0, correctKeystrokes: 0, errorKeystrokes: 0 }, match1);
  assert.strictEqual(stats1.correctKeystrokes, 2);
  assert.strictEqual(stats1.totalKeystrokes, 2);
  assert.strictEqual(stats1.errorKeystrokes, 0);

  // Mismatch on "لا" counts as 1 error
  const errMatch = matchKeystroke(Array.from('كتب'), 0, strokes1[0].key);
  assert.deepStrictEqual(errMatch, { status: 'error', advance: 0 });
  const errStats = applyKeystrokeStats({ totalKeystrokes: 0, correctKeystrokes: 0, errorKeystrokes: 0 }, errMatch);
  assert.strictEqual(errStats.errorKeystrokes, 1);
  assert.strictEqual(errStats.totalKeystrokes, 1);

  // 2. Shift+B gives "ل" then "آ" -> combines into "لآ"
  const maddaSeq = [
    { type: 'keydown', key: 'Unidentified', code: 'KeyB', keyCode: 66, shiftKey: true },
    { type: 'keypress', key: 'ل', code: 'KeyB', shiftKey: true },
    { type: 'keypress', key: 'آ', code: 'KeyB', shiftKey: true },
    { type: 'keyup', key: 'Unidentified', code: 'KeyB', keyCode: 66, shiftKey: true }
  ];
  assert.deepStrictEqual(collectKeyEventsToKeystrokes(maddaSeq), [
    { key: 'لآ', code: 'KeyB', shiftKey: true }
  ]);

  // 3. Other Lam-Alef forms: "ل" + "إ" -> "لإ", and "ل" + "أ" -> "لأ"
  assert.deepStrictEqual(combineCollectedKeypressChars(['ل', 'إ']), ['لإ']);
  assert.deepStrictEqual(combineCollectedKeypressChars(['ل', 'أ']), ['لأ']);

  // 4. Non-ligature collected chars feed each char as its own keystroke
  assert.deepStrictEqual(combineCollectedKeypressChars(['س', 'م']), ['س', 'م']);
  const nonLigatureSeq = [
    { type: 'keydown', key: 'Unidentified', code: 'KeyX', keyCode: 88, shiftKey: false },
    { type: 'keypress', key: 'س', code: 'KeyX', shiftKey: false },
    { type: 'keypress', key: 'م', code: 'KeyX', shiftKey: false },
    { type: 'keyup', key: 'Unidentified', code: 'KeyX', keyCode: 88, shiftKey: false }
  ];
  assert.deepStrictEqual(collectKeyEventsToKeystrokes(nonLigatureSeq), [
    { key: 'س', code: 'KeyX', shiftKey: false },
    { key: 'م', code: 'KeyX', shiftKey: false }
  ]);

  // 5. Normal letter keydown followed by its keypress must count ONCE (no double counting)
  const normalLetterThenLamAlef = [
    { type: 'keydown', key: 'ب', code: 'KeyF', keyCode: 70, shiftKey: false },
    { type: 'keypress', key: 'ب', code: 'KeyF', shiftKey: false },
    { type: 'keyup', key: 'ب', code: 'KeyF', keyCode: 70, shiftKey: false },
    { type: 'keydown', key: 'Unidentified', code: 'KeyB', keyCode: 66, shiftKey: false },
    { type: 'keypress', key: 'ل', code: 'KeyB', shiftKey: false },
    { type: 'keypress', key: 'ا', code: 'KeyB', shiftKey: false },
    { type: 'keyup', key: 'Unidentified', code: 'KeyB', keyCode: 66, shiftKey: false }
  ];
  assert.deepStrictEqual(collectKeyEventsToKeystrokes(normalLetterThenLamAlef), [
    { key: 'ب', code: 'KeyF', shiftKey: false },
    { key: 'لا', code: 'KeyB', shiftKey: false }
  ]);
});

test('test_stateful_key_event_collector_sequences_and_stray_keypress', async () => {
  assert.strictEqual(typeof createKeyEventCollector, 'function', 'createKeyEventCollector must be exported by TypingCore');

  // 1. Unidentified/KeyB + 100ms delay + keypress ل + 100ms delay + keypress ا -> one لا
  const collector = createKeyEventCollector();
  const r1 = collector.keydown({ key: 'Unidentified', code: 'KeyB', shiftKey: false });
  assert.deepStrictEqual(r1.strokes, []);
  assert.strictEqual(r1.preventDefault, false);

  await new Promise(resolve => setTimeout(resolve, 100));
  const r2 = collector.keypress({ key: 'ل', code: 'KeyB', shiftKey: false });
  assert.deepStrictEqual(r2.strokes, []);
  assert.strictEqual(r2.preventDefault, true);

  await new Promise(resolve => setTimeout(resolve, 100));
  const r3 = collector.keypress({ key: 'ا', code: 'KeyB', shiftKey: false });
  assert.deepStrictEqual(r3.strokes, [{ key: 'لا', code: 'KeyB', shiftKey: false }]);
  assert.strictEqual(r3.preventDefault, true);

  const r4 = collector.keyup({ key: 'Unidentified', code: 'KeyB', shiftKey: false });
  assert.deepStrictEqual(r4.strokes, []);

  // 2. Unidentified keydown + one non-Lam char ('ب') -> flushed on keyup as that char once
  const r5 = collector.keydown({ key: 'Unidentified', code: 'KeyF', shiftKey: false });
  assert.deepStrictEqual(r5.strokes, []);
  const r6 = collector.keypress({ key: 'ب', code: 'KeyF', shiftKey: false });
  assert.deepStrictEqual(r6.strokes, []);
  const r7 = collector.keyup({ key: 'Unidentified', code: 'KeyF', shiftKey: false });
  assert.deepStrictEqual(r7.strokes, [{ key: 'ب', code: 'KeyF', shiftKey: false }]);

  // 3. Unidentified keydown + one non-Lam char ('ت') -> flushed on next keydown as that char once
  collector.keydown({ key: 'Unidentified', code: 'KeyJ', shiftKey: false });
  collector.keypress({ key: 'ت', code: 'KeyJ', shiftKey: false });
  const rNextKd = collector.keydown({ key: 'م', code: 'KeyL', shiftKey: false });
  assert.deepStrictEqual(rNextKd.strokes, [
    { key: 'ت', code: 'KeyJ', shiftKey: false },
    { key: 'م', code: 'KeyL', shiftKey: false }
  ]);
  // Its own keypress is suppressed
  const rSuppressed = collector.keypress({ key: 'م', code: 'KeyL', shiftKey: false });
  assert.deepStrictEqual(rSuppressed.strokes, []);
  collector.keyup({ key: 'م', code: 'KeyL', shiftKey: false });

  // 4. Stray single-char keypress (no collector open, keydown not handled) -> counts once
  const rStray = collector.keypress({ key: 'ك', code: 'Semicolon', shiftKey: false });
  assert.deepStrictEqual(rStray.strokes, [{ key: 'ك', code: 'Semicolon', shiftKey: false }]);
  assert.strictEqual(rStray.preventDefault, true);
});

/* ==========================================================================
   H. Display Formatting of Speed & Accuracy (Requirement E)
   ========================================================================== */

test('test_format_wpm_rounds_and_handles_edge_cases', () => {
  assert.strictEqual(typeof formatWpm, 'function', 'formatWpm must be exported');
  assert.strictEqual(formatWpm(16.400277970813065), 16);
  assert.strictEqual(formatWpm(28.908964558721333), 29);
  assert.strictEqual(formatWpm(29.5), 30);
  assert.strictEqual(formatWpm(0), 0);
  assert.strictEqual(formatWpm(null), 0);
  assert.strictEqual(formatWpm(undefined), 0);
  assert.strictEqual(formatWpm(NaN), 0);
  assert.strictEqual(formatWpm('25.4'), 25);
});

test('test_format_accuracy_rounds_and_handles_edge_cases', () => {
  assert.strictEqual(typeof formatAccuracy, 'function', 'formatAccuracy must be exported');
  assert.strictEqual(formatAccuracy(98.6), 99);
  assert.strictEqual(formatAccuracy(89.4), 89);
  assert.strictEqual(formatAccuracy(89.5), 90);
  assert.strictEqual(formatAccuracy(100), 100);
  assert.strictEqual(formatAccuracy(null), 0);
  assert.strictEqual(formatAccuracy(undefined), 0);
  assert.strictEqual(formatAccuracy(NaN), 0);
  assert.strictEqual(formatAccuracy('95.2'), 95);
});

/* ==========================================================================
   H. Trainee Initials Tests (FEAT-22 / Requirement C)
   ========================================================================== */

test('test_typing_core_get_initials_handles_arabic_latin_and_edge_cases', () => {
  const getInitials = typingCore.getInitials;
  assert.strictEqual(typeof getInitials, 'function', 'getInitials must be exported by TypingCore');
  assert.strictEqual(getInitials('Saleh Osman'), 'SO');
  assert.strictEqual(getInitials('سارة أحمد علي'), 'سأ');
  assert.strictEqual(getInitials('  maria  '), 'M');
  assert.strictEqual(getInitials('Ali'), 'A');
  assert.strictEqual(getInitials('أحمد'), 'أ');
  assert.strictEqual(getInitials('john doe smith'), 'JD');
  assert.strictEqual(getInitials('محمد بن راشد'), 'مب');
  assert.strictEqual(getInitials('  alexander   the   great  '), 'AT');
  assert.strictEqual(getInitials('إبراهيم عيسى'), 'إع');
});

test('test_typing_core_get_initials_error_path_invalid_inputs', () => {
  const getInitials = typingCore.getInitials;
  assert.strictEqual(typeof getInitials, 'function', 'getInitials must be exported by TypingCore');
  assert.strictEqual(getInitials(''), '?');
  assert.strictEqual(getInitials('   '), '?');
  assert.strictEqual(getInitials(null), '?');
  assert.strictEqual(getInitials(undefined), '?');
  assert.strictEqual(getInitials(123), '?');
  assert.strictEqual(getInitials({}), '?');
  assert.strictEqual(getInitials([]), '?');
});

/* ==========================================================================
   I. FEAT-21: normalizeExerciseText, matchKeystroke('Enter'), resolveRepeatTarget
   ========================================================================== */

test('test_normalize_exercise_text_line_breaks_and_whitespace: normalizes CRLF, CR, trailing spaces before newline, collapses consecutive newlines, and trims', () => {
  assert.strictEqual(typeof normalizeExerciseText, 'function', 'normalizeExerciseText must be exported');

  // 1. CRLF and CR -> LF
  assert.strictEqual(normalizeExerciseText('Line 1\r\nLine 2\rLine 3'), 'Line 1\nLine 2\nLine 3');

  // 2. Trailing spaces before \n stripped
  assert.strictEqual(normalizeExerciseText('Line 1   \nLine 2\t\nLine 3'), 'Line 1\nLine 2\nLine 3');

  // 3. More than one consecutive \n collapsed to one
  assert.strictEqual(normalizeExerciseText('Line 1\n\n\nLine 2\n\nLine 3'), 'Line 1\nLine 2\nLine 3');

  // 4. Leading / trailing whitespace of whole text trimmed
  assert.strictEqual(normalizeExerciseText('   \n\n  Hello World!  \n\n  '), 'Hello World!');

  // Combined complex realistic multiline text
  const rawText = "   First paragraph with spaces   \r\n\r\n   \r\nSecond paragraph! \t \rThird paragraph.   \n\n\n ";
  const expected = "First paragraph with spaces\nSecond paragraph!\nThird paragraph.";
  assert.strictEqual(normalizeExerciseText(rawText), expected);
});

test('test_normalize_exercise_text_typographic_punctuation_and_invisible_chars: normalizes dashes, curly quotes, ellipsis, nbsp, and zero-width chars', () => {
  const input = '\uFEFF“Hello,\u00A0world\u200B!” — It\u2019s a\u2013test\u2212case\u2026 \u2018ok\u02BC';
  const expected = '"Hello, world!" - It\'s a-test-case... \'ok\'';
  assert.strictEqual(normalizeExerciseText(input), expected);
});

test('test_normalize_exercise_text_invalid_inputs_error_path: handles invalid and empty inputs safely', () => {
  assert.strictEqual(typeof normalizeExerciseText, 'function');
  assert.strictEqual(normalizeExerciseText(''), '');
  assert.strictEqual(normalizeExerciseText('   '), '');
  assert.strictEqual(normalizeExerciseText(null), '');
  assert.strictEqual(normalizeExerciseText(undefined), '');
  assert.strictEqual(normalizeExerciseText(123), '');
  assert.strictEqual(normalizeExerciseText({}), '');
  assert.strictEqual(normalizeExerciseText([]), '');
});

test('test_match_keystroke_enter_on_newline: Enter matches \\n and advances 1', () => {
  const chars = Array.from('Line 1\nLine 2');
  const newlineIndex = 6;
  assert.strictEqual(chars[newlineIndex], '\n');

  const res = matchKeystroke(chars, newlineIndex, 'Enter');
  assert.deepStrictEqual(res, { status: 'correct', advance: 1 });
});

test('test_match_keystroke_enter_on_non_newline_error_path: Enter on regular character returns error with advance 0', () => {
  const chars = Array.from('Line 1\nLine 2');
  const res = matchKeystroke(chars, 0, 'Enter');
  assert.deepStrictEqual(res, { status: 'error', advance: 0 });
});

test('test_match_keystroke_other_control_keys_stay_ignored: non-typing keys return ignored', () => {
  const chars = Array.from('Line 1\nLine 2');
  assert.deepStrictEqual(matchKeystroke(chars, 0, 'Shift'), { status: 'ignored', advance: 0 });
  assert.deepStrictEqual(matchKeystroke(chars, 6, 'Shift'), { status: 'ignored', advance: 0 });
  assert.deepStrictEqual(matchKeystroke(chars, 0, 'Backspace'), { status: 'ignored', advance: 0 });
  assert.deepStrictEqual(matchKeystroke(chars, 0, 'Escape'), { status: 'ignored', advance: 0 });
  assert.deepStrictEqual(matchKeystroke(chars, 0, 'Tab'), { status: 'ignored', advance: 0 });
  assert.deepStrictEqual(matchKeystroke(chars, 0, 'Process'), { status: 'ignored', advance: 0 });
  assert.deepStrictEqual(matchKeystroke(chars, 0, 'Dead'), { status: 'ignored', advance: 0 });
});

test('test_resolve_repeat_target_all_exercise_types: resolves state for each supported exercise type', () => {
  assert.strictEqual(typeof resolveRepeatTarget, 'function', 'resolveRepeatTarget must be exported');

  // Lesson (with and without explicit exercise index)
  assert.deepStrictEqual(
    resolveRepeatTarget({ currentExerciseType: 'lesson', currentLessonId: 4 }),
    { kind: 'lesson', id: 4 }
  );
  assert.deepStrictEqual(
    resolveRepeatTarget({ currentExerciseType: 'lesson', currentLessonId: 5, currentExerciseIndex: 3 }),
    { kind: 'lesson', id: 5, exercise: 3 }
  );

  // Test
  assert.deepStrictEqual(
    resolveRepeatTarget({ currentExerciseType: 'test', currentTestId: 2 }),
    { kind: 'test', id: 2 }
  );

  // Standard Article
  assert.deepStrictEqual(
    resolveRepeatTarget({ currentExerciseType: 'article', currentArticleCat: 'history', currentArticleIdx: 3 }),
    { kind: 'article', category: 'history', index: 3, key: 'history:3' }
  );

  // Custom Article
  assert.deepStrictEqual(
    resolveRepeatTarget({ currentExerciseType: 'custom-article', currentCustomArticleId: 'custom_art_1' }),
    { kind: 'custom-article', id: 'custom_art_1' }
  );

  // User Dictation
  assert.deepStrictEqual(
    resolveRepeatTarget({ currentExerciseType: 'dictation', currentDictationId: 'dict_u1', isSampleDictation: false }),
    { kind: 'dictation', id: 'dict_u1', isSample: false }
  );

  // Sample Dictation
  assert.deepStrictEqual(
    resolveRepeatTarget({ currentExerciseType: 'dictation', currentDictationId: 'ar-sample-01', isSampleDictation: true }),
    { kind: 'dictation', id: 'ar-sample-01', isSample: true }
  );

  // Weak Keys Drill
  assert.deepStrictEqual(
    resolveRepeatTarget({ currentExerciseType: 'weak-keys' }),
    { kind: 'weak-keys' }
  );
});

test('test_resolve_repeat_target_dictation_then_article_then_repeat: reloads the exact article, never dictation', () => {
  // Simulating state progression: dictation was selected, then article was selected
  const state = {
    currentExerciseType: 'article',
    currentArticleCat: 'science',
    currentArticleIdx: 1,
    // Stale dictation id still sitting in memory
    currentDictationId: 'ar-sample-01',
    isSampleDictation: true
  };

  const target = resolveRepeatTarget(state);
  assert.strictEqual(target.kind, 'article');
  assert.strictEqual(target.category, 'science');
  assert.strictEqual(target.index, 1);
  assert.notStrictEqual(target.kind, 'dictation');
});

test('test_resolve_repeat_target_supports_app_currentArticleId_for_articles_and_custom_articles', () => {
  assert.deepStrictEqual(
    resolveRepeatTarget({ currentExerciseType: 'article', currentArticleId: 'science/1' }),
    { kind: 'article', category: 'science', index: '1', key: 'science:1' }
  );
  assert.deepStrictEqual(
    resolveRepeatTarget({ currentExerciseType: 'custom-article', currentArticleId: 'custom_42' }),
    { kind: 'custom-article', id: 'custom_42' }
  );
});

test('test_resolve_repeat_target_invalid_or_missing_state_error_path: defaults safely to lesson 1', () => {
  assert.deepStrictEqual(resolveRepeatTarget(null), { kind: 'lesson', id: 1 });
  assert.deepStrictEqual(resolveRepeatTarget(undefined), { kind: 'lesson', id: 1 });
  assert.deepStrictEqual(resolveRepeatTarget({}), { kind: 'lesson', id: 1 });
  assert.deepStrictEqual(resolveRepeatTarget('unknown'), { kind: 'lesson', id: 1 });
});

test('test_arabic_punctuation_shadda_and_capslock_cross_layout_remapping', () => {
  const { KEY_LABELS_ARABIC } = require('../../assets/ui/typing-core.js');
  assert.deepStrictEqual(KEY_LABELS_ARABIC['Backquote'], ['ذ', 'ّ']);

  // Arabic exercise expecting '.', OS keyboard layout is English (Shift+Period produces '>')
  assert.strictEqual(
    resolveInputKeyForExercise({ key: '>', code: 'Period', shiftKey: true }, ['.'], 0, 'arabic'),
    '.'
  );
  // Arabic exercise expecting '/', OS layout is English (Shift+KeyL produces 'L')
  assert.strictEqual(
    resolveInputKeyForExercise({ key: 'L', code: 'KeyL', shiftKey: true }, ['/'], 0, 'arabic'),
    '/'
  );
  // Arabic exercise expecting '[', OS layout is English (Shift+KeyF produces 'F')
  assert.strictEqual(
    resolveInputKeyForExercise({ key: 'F', code: 'KeyF', shiftKey: true }, ['['], 0, 'arabic'),
    '['
  );
  // Arabic exercise expecting Shadda 'ّ', OS layout is English (Shift+Backquote produces '~')
  assert.strictEqual(
    resolveInputKeyForExercise({ key: '~', code: 'Backquote', shiftKey: true }, ['ّ'], 0, 'arabic'),
    'ّ'
  );
  // English exercise expecting 'H', OS layout is Arabic with CapsLock ON (shiftKey: false)
  assert.strictEqual(
    resolveInputKeyForExercise({ key: 'ا', code: 'KeyH', shiftKey: false, capsLock: true }, ['H'], 0, 'english'),
    'H'
  );
  // English exercise expecting 'a', OS layout is Arabic with Shift+CapsLock ON
  assert.strictEqual(
    resolveInputKeyForExercise({ key: 'ِ', code: 'KeyA', shiftKey: true, capsLock: true }, ['a'], 0, 'english'),
    'a'
  );
});



