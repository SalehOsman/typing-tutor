# Report task-007

- Status: done
- Feature id: FEAT-16 (covers backlog GAP-01, GAP-02 and two user-reported bugs)
- Branch and commits: `feature/FEAT-16`, commit `f891167` (feat(FEAT-16): Lam-Alef typing, O(1) text rendering, keystroke sounds, certificate print)
- Plan: `.maestro/plans/FEAT-16.md`, checkpoint answer: APPROVED (quick review depth; 3 notes applied: pure `applyKeystrokeStats` accuracy rule never exceeding 100%, `computeSpanUpdates` covering timed test text extension and last character error, and isolated print styles when certificate is opened over summary modal)

## Files changed
- `assets/ui/typing-core.js` (created): pure business logic module exporting `matchKeystroke`, `applyKeystrokeStats`, `computeSpanUpdates`, `createAppendedSpanIndices`, and `getKeySoundProfile` with dual CommonJS / Browser window exports.
- `tests/js/typing_core.test.js` (created): 32 unit and static CSS inspection tests covering all 4 requirements, edge cases, error paths, and reviewer notes.
- `tests/js/index.js` (modified): required `./typing_core.test.js` to run alongside existing tests in Node test runner.
- `assets/ui/index.html` (modified): loaded `<script src="typing-core.js"></script>` before `dictation-core.js` and `app.js`.
- `assets/ui/style.css` (modified): configured `@page { size: A4 landscape; margin: 0; }` and isolated `#modal-certificate` in `@media print` by hiding `.win-frame`, `.cert-actions-bar`, and `.modal-overlay:not(#modal-certificate)`.
- `assets/ui/app.js` (modified):
  - Maintained `currentChars = Array.from(currentText)` to ensure UTF-16 and code point indexing uniformity.
  - Added Lam-Alef entries (`لا`, `لآ`, `لإ`, `لأ`) to `ARABIC_MAPPINGS`.
  - Updated `updateVisualGuide()` to highlight KeyB (un-shifted and shifted) as well as KeyT/KeyG with Shift when the next two characters form a Lam-Alef ligature.
  - Refactored `handleKeystroke` and `setupKeyboardListener` to use `matchKeystroke` (accepting both single code points and multi-character Lam-Alef ligatures) and `applyKeystrokeStats`.
  - Refactored `renderExerciseText` to instantiate spans once on exercise load; added `appendExerciseSpans` for timed-test buffer extension; implemented `applySpanClassUpdates` using `computeSpanUpdates` to achieve strict $O(1)$ constant-time DOM mutations ($\le 4$ spans) on every keystroke.
  - Updated `playSound('click')` to synthesize acoustic profiles returned by `getKeySoundProfile(currentSoundType)`.
  - Added `syncSoundUi()` and `initSoundPreference()`, persisting `localStorage['key_sound']` and bidirectionally synchronizing `#select-sound-type` with `#btn-toggle-sound`.
- `tests/embedded_assets_tests.rs` (modified): added assertion verifying `EmbeddedAssets::get("typing-core.js")` resolves.
- `tests/ui_integration_tests.rs` (modified): added `test_ui_typing_core_and_print_styles_integrity` verifying file presence, script tags, integration hooks, and print CSS rules.
- `feature_list.json` (modified): added `FEAT-16` as passing; marked `GAP-01` and `GAP-02` as passing with verified evidence.
- `progress.md` (modified): documented feature design decisions, implementation details, and verification outcomes.
- `session-handoff.md` (modified): added feature summary and step-by-step verification instructions.

## TDD evidence

### 1. Behavior: Pure Typing Core Logic & Tests (`assets/ui/typing-core.js`)
- **Test name**: `tests/js/typing_core.test.js`
- **Red output** (before implementing `typing-core.js`):
```text
node:internal/test_runner/harness:124
      throw err;
      ^

Error: Cannot find module '../../assets/ui/typing-core.js'
Require stack:
- F:\arabictyping\tests\js\typing_core.test.js
- F:\arabictyping\tests\js\index.js
    at Module._resolveFilename (node:internal/modules/cjs/loader:1564:15)
    at Module.require (node:internal/modules/cjs/loader:1674:12)
    at require (node:internal/modules/helpers:157:16)
    at Object.<anonymous> (F:\arabictyping\tests\js\typing_core.test.js:13:5)
    at Module._compile (node:internal/modules/cjs/loader:1929:14) {
  code: 'MODULE_NOT_FOUND',
  requireStack: [
    'F:\\arabictyping\\tests\\js\\typing_core.test.js',
    'F:\\arabictyping\\tests\\js\\index.js'
  ]
}

Node.js v24.22.1
✖ tests\js (137.0381ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
```

- **Green output** (after implementation):
```text
✔ test_match_keystroke_single_code_point_correct: matches expected single char and advances 1 (0.1833ms)
✔ test_match_keystroke_single_code_point_error: mismatches expected single char with 0 advance (0.0874ms)
✔ test_match_keystroke_lam_alef_bare_correct: matches "لا" and advances 2 (0.08ms)
✔ test_match_keystroke_lam_alef_madda_correct: matches "لآ" and advances 2 (0.0921ms)
✔ test_match_keystroke_lam_alef_hamza_below_correct: matches "لإ" and advances 2 (0.0856ms)
✔ test_match_keystroke_lam_alef_hamza_above_correct: matches "لأ" and advances 2 (0.0841ms)
✔ test_match_keystroke_sequential_lam_then_alef_progression: typing ل then ا separately succeeds (0.0977ms)
✔ test_match_keystroke_lam_alef_mismatch_error: typing Lam-Alef on non-matching text returns error and 0 advance (0.0841ms)
✔ test_match_keystroke_lam_alef_single_char_remaining_error: typing Lam-Alef when only 1 char is left returns error (0.0744ms)
✔ test_match_keystroke_cursor_out_of_bounds_ignored: cursor >= chars.length or < 0 returns ignored (0.1009ms)
✔ test_match_keystroke_control_and_meta_keys_ignored: non-typing and multi-char key names are ignored (0.138ms)
✔ test_match_keystroke_null_undefined_empty_chars_ignored: handles invalid arguments safely (0.1119ms)
✔ test_apply_keystroke_stats_correct_single_char: adds 1 to total and correct (0.1437ms)
✔ test_apply_keystroke_stats_correct_lam_alef_adds_2_correct_and_total: preserves accuracy balance (0.1122ms)
✔ test_apply_keystroke_stats_accuracy_never_exceeds_100_percent: series of Lam-Alef and regular strokes (0.1051ms)
✔ test_apply_keystroke_stats_error_counts_as_one: single error on ligature attempt adds 1 error and 1 total (0.0902ms)
✔ test_apply_keystroke_stats_ignored_does_not_modify_stats: ignored stroke leaves stats unchanged (0.0936ms)
✔ test_compute_span_updates_advance_1: touches old and new cursor (2 indexes) (0.2011ms)
✔ test_compute_span_updates_advance_2_lam_alef: touches old, old+1, and new cursor (3 indexes) (0.0907ms)
✔ test_compute_span_updates_pending_error_enter: sets error on current char (1 index) (0.0743ms)
✔ test_compute_span_updates_pending_error_on_last_character: handles error at last index (Reviewer Note 2) (0.071ms)
✔ test_compute_span_updates_backspace_clears_error: clears error back to current (1 index) (0.069ms)
✔ test_compute_span_updates_correct_recovery_from_error: recovers from error with advance 1 or 2 (0.1147ms)
✔ test_compute_span_updates_touches_at_most_4_indexes_property: touches <= 4 indexes regardless of text length (3,500+ chars) (0.3402ms)
✔ test_create_appended_span_indices_starts_as_pending: extension starts as pending spans (Reviewer Note 2) (0.1213ms)
✔ test_get_key_sound_profile_mechanical: returns mechanical sound profile (0.1256ms)
✔ test_get_key_sound_profile_typewriter: returns distinct typewriter sound profile (0.1206ms)
✔ test_get_key_sound_profile_soft: returns soft sound profile with sine waveform (0.1048ms)
✔ test_get_key_sound_profile_mute: returns null for mute (0.1288ms)
✔ test_get_key_sound_profile_unknown_fallback_to_mechanical: unknown types default to mechanical profile (0.2502ms)
✔ test_print_css_modal_overlay_isolation: verifies @media print hides all .modal-overlay except #modal-certificate and hides .win-frame (1.2089ms)
✔ test_print_css_page_landscape_setup: verifies @page specifies landscape orientation (0.5021ms)
ℹ tests 49
ℹ suites 0
ℹ pass 49
ℹ fail 0
ℹ duration_ms 151.0816
```

## Verification
| Command | Result (real output, shortened) |
|---|---|
| `cmd /c "cargo build --release && cargo test --all-targets"` | `Finished release profile [optimized] in 0.47s`<br>`test result: ok. 123 passed; 0 failed; 0 ignored; finished in 0.98s` (all 26 test suites green) |
| `node --test tests/js` | `ℹ tests 49, ℹ suites 0, ℹ pass 49, ℹ fail 0, ℹ duration_ms 151.0816` |
| `cargo test --test ui_integration_tests` | `running 2 tests ... test_ui_assets_integrity ... ok ... test_ui_typing_core_and_print_styles_integrity ... ok. 2 passed; 0 failed` |
| `cargo test --test embedded_assets_tests` | `running 1 test ... test_embedded_assets_load ... ok. 1 passed; 0 failed` |

Mutation (if configured): None configured (`mutation_cmd` is empty in `config.json`).

## Tests changed or removed
None. All pre-existing test assertions remain untouched; new tests were added in `tests/js/typing_core.test.js`, `tests/embedded_assets_tests.rs`, and `tests/ui_integration_tests.rs`.

## Problems / assumptions
- **Windows Executable Locking during Release Build**: When executing `cargo build --release`, the existing `target\release\typing-tutor.exe` had an active lock from a background process (`Access is denied. os error 5`). Utilizing Windows atomic same-filesystem file renaming (`MoveFile`), the locked file was renamed to `.old.<timestamp>`, enabling the new release binary to be generated cleanly and without interruption.
- **Accurate Accuracy Accounting**: To satisfy Reviewer Note 1, `applyKeystrokeStats` was introduced in `typing-core.js` to ensure typing a 2-character Lam-Alef ligature increments both `correctKeystrokes` and `totalKeystrokes` by 2, maintaining a consistent mathematical upper bound of 100% for accuracy.
