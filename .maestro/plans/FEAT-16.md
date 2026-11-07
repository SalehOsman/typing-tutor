# Plan: FEAT-16 — Lam-Alef Typing, O(1) Text Rendering, Keystroke Sounds, and Certificate Print

## Context & Objectives
Task 007 addresses backlog items `GAP-01` (Windows Arabic 101 Lam-Alef ligature keystroke dropping), `GAP-02` (O(N) DOM thrashing on keystrokes in long texts), and two user-reported bugs (keystroke sound selection ignored/unsaved, and certificate print including background summary modal).

Key deliverables:
1. **Keystroke matching (`assets/ui/typing-core.js`)**: Pure, deterministic `matchKeystroke(chars, cursor, key)` supporting 1-code-point keys and 2-code-point Lam-Alef ligatures (`لا`, `لآ`, `لإ`, `لأ`), advancing 1 or 2 characters accordingly, ignoring non-typing keys (`Shift`, `Dead`, `Enter`, etc.) and out-of-bounds cursors. Full integration into `app.js` without breaking sequential `ل` + `ا` typing, maintaining correct character statistics and visual guide key/finger/Shift illumination.
2. **O(1) DOM Rendering (`GAP-02`)**: Spans created once on drill load and incrementally appended when timed tests extend text buffer. Pure decision function `computeSpanUpdates(...)` determines changed span indices and their target states (`correct`, `current`, `error`, `pending`), touching $\le 4$ indices per keystroke. Smooth active character scrolling.
3. **Keystroke Sound Selector**: Pure `getKeySoundProfile(type)` returning three distinct acoustic profiles (`mechanical`, `typewriter`, `soft`), `null` for `'mute'`, and mechanical fallback for unknown values. Persistence in `localStorage['key_sound']` with startup restoration and synchronized UI state across settings dropdown and header sound toggle.
4. **Isolated Certificate Print**: `@media print` rules hiding `.win-frame` and all `.modal-overlay` siblings except `#modal-certificate`, ensuring clean A4 landscape single-page certificate printing without modal bleed-through.

---

## Approach & Rejected Alternative

### Chosen Approach
- **Pure JavaScript Module (`typing-core.js`)**: Create `assets/ui/typing-core.js` adhering to the same dual CommonJS / Browser environment pattern as `dictation-core.js`. It contains zero DOM manipulation or side-effects, enabling comprehensive Node.js unit testing with 100% code coverage.
- **Code-Point Array Uniformity**: Guarantee that comparison, cursor advancement, and DOM span indices operate on the exact same unit: `Array.from(currentText)`. This eliminates UTF-16 surrogate mismatches (`currentText[cursor]` vs `chars[cursor]`).
- **Bounded O(1) Span Mutation**: Instead of clearing `container.innerHTML` on every single keypress, instantiate spans once (`char-box char-pending`, with index 0 as `char-current`). Keystrokes call `computeSpanUpdates(oldCursor, newCursor, oldPendingError, newPendingError)` and mutate `className` only on the returned list of changed spans ($\le 4$ DOM nodes).
- **Audio Synthesizer Profiles**: Drive WebAudio oscillator and gain nodes dynamically based on profile configurations returned by `getKeySoundProfile(currentSoundType)`.
- **CSS Hierarchy Specificity**: Target `.modal-overlay:not(#modal-certificate)` and `.win-frame` in `@media print` to isolate `#modal-certificate` completely on an A4 landscape page.

### Rejected Alternative
- **Virtual DOM / External Diffing Library or Arabic Unicode Presentation Form Normalization**:
  - *Reason for Rejection*: Introducing an external library (e.g. morphdom, snabbdom, or Preact) violates the project's zero-bloat, offline architecture and introduces build step requirements. Furthermore, attempting to normalize Arabic text into presentation-form ligature code points (`\uFEFB` - `\uFEFC`) corrupts standard Arabic Unicode text representation (`\u0644\u0627`), breaks clipboard copying, and diverges from standard typing tutor metrics. Pure index math on native code points achieves $O(1)$ performance with zero dependencies.

---

## Files to Create or Change

1. `assets/ui/typing-core.js` (NEW):
   - Pure `matchKeystroke(chars, cursor, key)` returning `{ status: 'correct' | 'error' | 'ignored', advance: number }`.
   - Pure `computeSpanUpdates(oldCursor, newCursor, oldPendingError, newPendingError)` returning array of `{ index: number, state: 'correct' | 'current' | 'error' | 'pending' }`.
   - Pure `getKeySoundProfile(type)` returning `{ waveform, frequency, gain, duration, envelope }` or `null`.
   - Dual module export (CommonJS `module.exports` and browser `window.TypingCore`).
2. `tests/js/typing_core.test.js` (NEW):
   - Comprehensive test suite for all pure functions in `typing-core.js` and static CSS inspection for print rules.
3. `tests/js/index.js`:
   - Require `./typing_core.test.js` to run alongside `dictation_core.test.js`.
4. `assets/ui/index.html`:
   - Load `<script src="typing-core.js"></script>` immediately prior to `<script src="dictation-core.js"></script>` and `<script src="app.js"></script>`.
5. `assets/ui/style.css`:
   - Configure `@page { size: A4 landscape; margin: 0; }`.
   - Update `@media print` rules to hide `.win-frame` and `.modal-overlay:not(#modal-certificate)`, hide `.cert-actions-bar`, and render `#modal-certificate` cleanly on one page.
6. `assets/ui/app.js`:
   - Replace UTF-16 string indexing with unified `currentChars = Array.from(currentText)`.
   - Update `renderExerciseText()` to perform initial span creation or append new spans when timed tests extend `currentText`.
   - Add span class update helper using `computeSpanUpdates(...)` for $O(1)$ keystroke updates.
   - Refactor `handleKeystroke` and `setupKeyboardListener` to use `matchKeystroke` for all input characters (single code points and Lam-Alef ligatures `لا`, `لآ`, `لإ`, `لأ`).
   - Add Lam-Alef pairs (`لا`, `لآ`, `لإ`, `لأ`) to `ARABIC_MAPPINGS` with appropriate KeyB, KeyT, KeyG codes and Shift flags; update `updateVisualGuide` to highlight them when cursor is at a Lam-Alef sequence.
   - Update `playSound('click')` to use `getKeySoundProfile(currentSoundType)`.
   - Persist sound type to `localStorage['key_sound']` in `changeSoundType` and `toggleSound`; restore at startup and synchronize header toggle with settings dropdown.

---

## Planned Tests

### Requirement Tests (Positive Paths)
1. `test_match_keystroke_single_char_correct`: Verifies `matchKeystroke` returns `{ status: 'correct', advance: 1 }` when typed single-character key matches `chars[cursor]`.
2. `test_match_keystroke_lam_alef_bare_correct`: Verifies `matchKeystroke` returns `{ status: 'correct', advance: 2 }` when key is `'لا'` and next two chars are `'ل'` and `'ا'`.
3. `test_match_keystroke_lam_alef_madda_correct`: Verifies `matchKeystroke` returns `{ status: 'correct', advance: 2 }` when key is `'لآ'` and next two chars are `'ل'` and `'آ'`.
4. `test_match_keystroke_lam_alef_hamza_below_correct`: Verifies `matchKeystroke` returns `{ status: 'correct', advance: 2 }` when key is `'لإ'` and next two chars are `'ل'` and `'إ'`.
5. `test_match_keystroke_lam_alef_hamza_above_correct`: Verifies `matchKeystroke` returns `{ status: 'correct', advance: 2 }` when key is `'لأ'` and next two chars are `'ل'` and `'أ'`.
6. `test_match_keystroke_sequential_lam_then_alef`: Verifies that typing `'ل'` followed by `'ا'` at a `'لا'` sequence succeeds with two consecutive `{ status: 'correct', advance: 1 }` calls.
7. `test_compute_span_updates_advance_1`: Verifies single-step advance transitions `oldCursor` to `'correct'` and `newCursor` to `'current'` (touches 2 indices).
8. `test_compute_span_updates_advance_2_lam_alef`: Verifies Lam-Alef advance transitions `oldCursor` and `oldCursor + 1` to `'correct'` and `newCursor` to `'current'` (touches 3 indices).
9. `test_compute_span_updates_touches_at_most_4_indices`: Property assertion confirming that regardless of text length (tested on 3,500+ characters), span updates never touch more than 4 indices.
10. `test_get_key_sound_profile_mechanical`: Verifies mechanical profile has triangle waveform, expected frequency (~800Hz), and non-null envelope.
11. `test_get_key_sound_profile_typewriter`: Verifies typewriter profile has square/distinct waveform and higher frequency click.
12. `test_get_key_sound_profile_soft`: Verifies soft profile has sine waveform and lower frequency pop.
13. `test_get_key_sound_profile_mute`: Verifies `'mute'` returns `null`.
14. `test_print_css_modal_overlay_isolation`: Reads `assets/ui/style.css` and verifies `@media print` explicitly hides `.modal-overlay:not(#modal-certificate)` and `.win-frame`.
15. `test_print_css_page_landscape`: Verifies `@page` defines `size: A4 landscape` or landscape with zero margins.

### Error & Edge Path Tests
16. `test_match_keystroke_single_char_mismatch_error`: Verifies single character mismatch returns `{ status: 'error', advance: 0 }`.
17. `test_match_keystroke_lam_alef_mismatch_error`: Verifies typing `'لا'` when text contains `'كت'` returns `{ status: 'error', advance: 0 }`.
18. `test_match_keystroke_lam_alef_single_char_left_error`: Verifies typing `'لا'` at `cursor === chars.length - 1` (only 1 char left) returns `{ status: 'error', advance: 0 }`.
19. `test_match_keystroke_cursor_out_of_bounds_ignored`: Verifies `cursor >= chars.length` or `cursor < 0` returns `{ status: 'ignored', advance: 0 }`.
20. `test_match_keystroke_control_and_meta_keys_ignored`: Verifies keys like `'Shift'`, `'Dead'`, `'Unidentified'`, `'Process'`, `'Enter'`, `'Tab'`, `'Backspace'`, `'Escape'` return `{ status: 'ignored', advance: 0 }`.
21. `test_match_keystroke_null_undefined_empty_chars_ignored`: Verifies passing `null`, `undefined`, or empty arrays returns `{ status: 'ignored', advance: 0 }`.
22. `test_compute_span_updates_pending_error_transition`: Verifies transitioning from normal to error updates `oldCursor` to `'error'` (1 index touched).
23. `test_compute_span_updates_backspace_clearing_error`: Verifies backspace clears error on `oldCursor` without moving cursor (1 index touched).
24. `test_get_key_sound_profile_unknown_fallback`: Verifies unknown strings, `null`, or `undefined` fallback safely to the mechanical profile.

---

## Ordered Execution Steps

1. **Plan & Checkpoint**:
   - Write `.maestro/plans/FEAT-16.md`.
   - Submit checkpoint via `maestro_checkpoint` (kind: `"plan"`) and wait for approval.
2. **Red Phase (TDD Test First)**:
   - Create `tests/js/typing_core.test.js` with all 24 unit and static tests for Parts A, B, C, D.
   - Register `tests/js/typing_core.test.js` in `tests/js/index.js`.
   - Run tests via `node --test tests/js` and record failing Red output (missing module / missing functions).
3. **Green Phase: Core Logic Implementation**:
   - Implement `assets/ui/typing-core.js` containing `matchKeystroke`, `computeSpanUpdates`, and `getKeySoundProfile` with dual CommonJS / Browser exports.
   - Update `assets/ui/style.css` with `@page` and `@media print` rules isolating `#modal-certificate`.
   - Run `node --test tests/js` to confirm all 24 unit and static tests pass Green.
4. **Green Phase: UI Integration**:
   - In `assets/ui/index.html`: add `<script src="typing-core.js"></script>` before `app.js`.
   - In `assets/ui/app.js`:
     - Maintain `currentChars = Array.from(currentText)`.
     - Update `renderExerciseText()` for initial rendering and chunked appending on timed tests buffer extension.
     - Implement $O(1)$ class updates using `computeSpanUpdates(...)`.
     - Wire `matchKeystroke` into `setupKeyboardListener` and `handleKeystroke` (correctly advancing 2 chars for Lam-Alef and adding 2 to correct characters metric).
     - Update `ARABIC_MAPPINGS` and `updateVisualGuide` for `لا` (KeyB), `لآ` (KeyB+Shift), `لإ` (KeyT+Shift), `لأ` (KeyG+Shift).
     - Wire `getKeySoundProfile` into `playSound('click')`.
     - Implement `localStorage['key_sound']` persistence, startup restoration, and bidirectional synchronization between settings dropdown and header toggle.
5. **Full Self-Verification**:
   - Run `cargo build --release && cargo test --all-targets` to verify all Rust and JS integration tests pass.
   - Verify zero compiler warnings, zero clippy warnings, and zero broken tests.
6. **State & Documentation**:
   - Update `feature_list.json` marking `GAP-01` and `GAP-02` as `passing` with command evidence.
   - Update `progress.md` with accomplishments and architectural decisions.
   - Update `session-handoff.md` with explicit "How to try it" instructions.
7. **Report**:
   - Write `.maestro/reports/task-007.done.md` following `.maestro/report-template.md` as the final step.
