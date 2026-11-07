const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const {
  matchKeystroke,
  applyKeystrokeStats,
  computeSpanUpdates,
  createAppendedSpanIndices,
  getKeySoundProfile,
  filterWeakKeysByLanguage,
  buildWeakKeysDrill,
  calculateTypingMetrics,
  LAM_ALEF_KEYS
} = require('../../assets/ui/typing-core.js');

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
  const ignoredKeys = [
    'Shift', 'Dead', 'Unidentified', 'Process', 'Enter', 'Tab',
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

test('test_create_appended_span_indices_starts_as_pending: extension starts as pending spans (Reviewer Note 2)', () => {
  const appended = createAppendedSpanIndices(100, 150);
  assert.strictEqual(appended.length, 50);
  assert.strictEqual(appended[0].index, 100);
  assert.strictEqual(appended[0].state, 'pending');
  assert.strictEqual(appended[49].index, 149);
  assert.strictEqual(appended[49].state, 'pending');
});

/* ==========================================================================
   C. Keystroke Sound Profiles Tests
   ========================================================================== */

test('test_get_key_sound_profile_mechanical: returns mechanical sound profile', () => {
  const profile = getKeySoundProfile('mechanical');
  assert.ok(profile !== null && typeof profile === 'object');
  assert.strictEqual(profile.waveform, 'triangle');
  assert.ok(profile.frequency > 500 && profile.frequency < 1200);
  assert.ok(profile.duration >= 0.04);
  assert.ok(profile.gain >= 0.25, `Expected audible mechanical gain >= 0.25, got ${profile.gain}`);
});

test('test_get_key_sound_profile_typewriter: returns distinct typewriter sound profile', () => {
  const profile = getKeySoundProfile('typewriter');
  assert.ok(profile !== null && typeof profile === 'object');
  assert.strictEqual(profile.waveform, 'square');
  assert.notStrictEqual(profile.frequency, getKeySoundProfile('mechanical').frequency);
  assert.notStrictEqual(profile.waveform, getKeySoundProfile('mechanical').waveform);
  assert.ok(profile.gain >= 0.25, `Expected audible typewriter gain >= 0.25, got ${profile.gain}`);
});

test('test_get_key_sound_profile_soft: returns soft sound profile with sine waveform', () => {
  const profile = getKeySoundProfile('soft');
  assert.ok(profile !== null && typeof profile === 'object');
  assert.strictEqual(profile.waveform, 'sine');
  assert.ok(profile.frequency < 600);
  assert.ok(profile.gain >= 0.25, `Expected audible soft gain >= 0.25, got ${profile.gain}`);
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

test('test_print_css_page_landscape_setup: verifies @page specifies landscape orientation', () => {
  const cssPath = path.resolve(__dirname, '../../assets/ui/style.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.match(
    css,
    /@page\s*\{[^}]*size:\s*A4\s+landscape/i,
    'style.css must define @page { size: A4 landscape; }'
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
