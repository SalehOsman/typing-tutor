# Plan: FEAT-21 — Built-in Sample Dictations, Slower Playback Without Distortion, and Bug Fixes

- Feature id: `FEAT-21`
- Task: Task 012
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)

---

## 1. Approach & Rejected Alternative

### Chosen Approach

1. **Sample Dictations Staging & Embedding (Acceptance Criteria A)**:
   - Copy `ar-sample-01.mp3`, `en-sample-01.mp3`, and `samples.json` byte-for-byte from `F:\arabictyping_samples_staging\` into `assets/ui/dictation-samples/`.
   - Add `assets/ui/dictation-samples/README.md` containing exactly:
     `"Provided by the project owner, who holds the distribution rights."`
   - Files will be automatically embedded in the release executable by `RustEmbed` under `assets/ui/`.
   - In `assets/ui/dictation-core.js`, implement pure helper `DictationCore.mergeDictationLists(samples, userList, trainingLanguage, showSamples)`:
     - Filters `samples` by `trainingLanguage` (case-insensitive); if `showSamples` is true, prepends them in original given order with `isSample: true`.
     - Filters `userList` by `trainingLanguage` (case-insensitive), sorts them newest first by `created_at`, and appends them with `isSample: false`.
     - Handles invalid/empty inputs gracefully without mutating input arrays.
   - At startup, fetch `dictation-samples/samples.json` (relative URL).
   - In `assets/ui/app.js` (`populateDictationDropdown`), render merged items for current training language:
     - Sample items are rendered first with a localized "sample" badge (`t('dictation.sample_badge')`) and `data-dictation-id="${id}" data-is-sample="true"`.
     - Titles remain in their original language.
     - Empty-state message appears only when both samples and user dictations are empty.
   - Settings -> Dictations tab: Render sample dictations in a separate read-only group titled "Sample dictations" (`t('settings.dictations.samples_group')`) with no delete button.
   - Settings -> Preferences tab: Add "Show sample dictations" toggle/checkbox (`localStorage` key `show_sample_dictations`, default `true`, wrapped in try/catch). Toggling updates the dictation dropdown immediately.
   - History persistence: When a sample dictation completes, record in history as `ExerciseType::Dictation { id: "sample:<id>" }` (e.g. `sample:ar-sample-01`).
   - In `src/ui/ipc.rs`, extend `IpcRequest::SaveSessionResult` with optional `#[serde(default)] exercise_type: Option<ExerciseType>`. When provided, store it directly in `SessionRecord.exercise_type` (supporting `ExerciseType::Dictation { id: ... }`).

2. **Playback Speed & Pitch Preservation (Acceptance Criteria B)**:
   - In `assets/ui/dictation-core.js`, implement pure helper `DictationCore.normalizePlaybackRate(x)`:
     - Allowed rates: `[1, 0.9, 0.8, 0.75]`.
     - Returns nearest allowed value.
     - Non-number / `NaN` / `<= 0` falls back to `1`. Below `0.75` clamps to `0.75`. Above `1` clamps to `1`.
   - In `assets/ui/index.html`, add speed control inside `#dictation-player-bar`:
     - Styled speed select `<select id="select-dictation-speed">` with options `100%`, `90%`, `80%`, `75%`, labeled via i18n (`audio_player.speed_100`, etc.).
   - In `assets/ui/app.js`:
     - Maintain `currentDictationSpeed` (restored from `localStorage['dictation_speed']` on startup via `normalizePlaybackRate`, default `1`).
     - Set `audio.preservesPitch = true`, `audio.webkitPreservesPitch = true`, and `audio.mozPreservesPitch = true` before playback.
     - Apply `audio.playbackRate = currentDictationSpeed` on load (`playDictationTrack`), on replay (`replayDictationAudio`), after pause/resume (`toggleDictationAudio`), and immediately when changing the speed selector.
     - Persist choice to `localStorage` key `dictation_speed` (try/catch).

3. **User-Reported Bug Fixes (Acceptance Criteria B2)**:
   - **Enter for line breaks**:
     - Implement pure helper `TypingCore.normalizeExerciseText(text)`:
       - Converts `\r\n` and `\r` to `\n`.
       - Strips trailing spaces before `\n` (`/[ \t]+(?=\n)/g`).
       - Collapses 2+ consecutive `\n` into a single `\n` (`/\n{2,}/g`).
       - Trims leading/trailing whitespace of the whole text.
       - Safely handles non-string/null/undefined inputs returning `''`.
       - Every exercise text (lesson, test, article, custom article, dictation, sample, weak-keys drill) passes through it on load.
     - Update `matchKeystroke(chars, cursor, key)`:
       - When `key === 'Enter'`, return `{ status: 'correct', advance: 1 }` if `chars[cursor] === '\n'`, else `{ status: 'error', advance: 0 }`.
       - Any other control key stays `{ status: 'ignored', advance: 0 }`.
     - Update `createKeyEventCollector` in `typing-core.js` and `setupKeyboardListener` in `app.js` to emit and process `Enter` when exercise is in progress.
     - Line break display: `.char-box` on `\n` has `.char-newline`. When `cursor === idx`, `.char-current` displays visible `"↵"` marker (`.char-box.char-newline.char-current::before { content: "↵"; }`).
     - Visual guide: When `currentChars[cursor] === '\n'`, highlight Enter key (`.key[data-key="Enter"]`) and right pinky finger (`#hand-r-pinky`).
   - **Repeat reloads the wrong exercise**:
     - Implement pure helper `TypingCore.resolveRepeatTarget(state)`:
       - Resolves reload target strictly from state properties (`currentExerciseType` + id/category/index), never inspecting DOM tab classes (`nav-tab-*.active`).
       - Returns target descriptor e.g. `{ kind: 'article', category, index, key }`, `{ kind: 'dictation', id, isSample }`, `{ kind: 'lesson', id }`, `{ kind: 'test', id }`, `{ kind: 'custom-article', id }`, `{ kind: 'weak-keys' }`.
     - Refactor `repeatCurrentLesson()` to call `resolveRepeatTarget` and reload the exact current exercise.
   - **Native browser dialogs**:
     - Create accessible in-app modal `#modal-app-dialog` in `assets/ui/index.html` (message, icon, OK / Confirm / Cancel buttons, focus trapped, Esc to cancel/close, Enter to confirm, mirrored in RTL/LTR).
     - Replace all 6 `alert()` and `confirm()` calls in `assets/ui/app.js`:
       1. Line 763: Delete last trainee warning -> `showAppDialog({ type: 'alert', message: t('trainees.cannot_delete_only') })`.
       2. Line 769: Delete trainee confirmation -> `showAppDialog({ type: 'confirm', message: t('trainees.confirm_delete', { name }) })`.
       3. Line 2643: Weak keys no mistakes alert -> `showAppDialog({ type: 'alert', message: t('weak_keys.no_mistakes') })` (localized in both Arabic and English).
       4. Line 3069: Delete custom article confirmation -> `showAppDialog({ type: 'confirm', message: t('articles.confirm_delete') })`.
       5. Line 3568: Delete custom dictation confirmation -> `showAppDialog({ type: 'confirm', message: t('dictation.confirm_delete') })`.
       6. Line 4578: Game over score alert -> `showAppDialog({ type: 'alert', message: t('game.game_over_score', { score: gameScore }) })`.
     - Add static test asserting 0 occurrences of `alert(`, `confirm(`, `prompt(` across all `assets/ui/*.js`.

### Rejected Alternative

- **Alternative (for dialogs)**: Using HTML5 `<dialog>` element with `.showModal()`.
- **Reason rejected**: In WebView2 and Chromium embedded wrappers, native `<dialog>::backdrop` styling, top-layer z-index management, and animation consistency can conflict with existing modal overlay styles (`.modal-overlay`). Implementing a cohesive Fluent in-app dialog matching existing modals (`#modal-settings`, `#modal-summary`) guarantees pixel-perfect theming (light/dark mode), reliable keyboard focus traps, and flawless RTL/LTR mirroring without runtime browser quirks.

- **Alternative (for repeat target)**: Relying on DOM active tab classes or saving the last action as a string command.
- **Reason rejected**: Tab classes drift easily when menus are opened, closed, or switched without finishing an exercise. A pure functional state resolver `TypingCore.resolveRepeatTarget(state)` guarantees deterministic reloads, is trivially unit-testable for all combinations (including dictation -> article -> repeat), and decouples application state from CSS class mutations.

---

## 1.1 Reviewer Notes & Added Requirement F

### Reviewer Notes
1. **Enter Key Priority Rules**:
   - While an exercise is in progress and no dropdown/dialog is open: `Enter` is strictly a typing key (produces correct keystroke only when `chars[cursor] === '\n'`, else error).
   - When an in-app dialog is open: `Enter` confirms the dialog.
   - When a dropdown menu is open: `Enter` selects the highlighted item.
   - After exercise completion (exercise completed bar or summary modal active): `Enter` retains its shortcut meaning (`goToNextLesson`).
   - Covered by dedicated tests for each of these states.
2. **App Dialog Security & Async Contracts**:
   - In-app dialog displays messages strictly via `textContent` (or `textNode`), never `innerHTML`, since trainee names and article/dictation titles contain user-provided data.
   - `showAppDialog` returns a `Promise<boolean>`; all confirmation callers (`confirmDeleteTrainee`, `deleteCustomArticle`, `deleteCustomDictation`) must `await` the Promise before executing deletions.
3. **Sample Dictation History Identity & Titles**:
   - History identifier `sample:<id>` (e.g. `sample:ar-sample-01`) is prefixed to prevent collision with user dictation IDs.
   - History table renders the sample dictation's real title.

### Requirement F: Unified Exercise Lifecycle & Invariant Safety (`startExercise`)
- **Single Exercise Launcher (`startExercise(spec)`)**:
  - Unify all exercise startup entry points into a single deterministic function:
    - Menu selections (`loadLesson`, `loadTest`, `loadArticle`, `loadCustomArticle`, `loadDictation`).
    - Summary & completion actions (`repeatCurrentLesson`, `goToNextLesson`, Space/Enter completion shortcuts).
    - Header retry buttons.
    - Training-language toggle reloads.
    - Timer expiry -> summary -> restart sequences.
  - Lifecycle clean-slate guarantee:
    - Generates a unique monotonic run ID (`currentExerciseRunId++`).
    - Immediately cancels and clears all active timers/intervals from any previous run:
      - `timerInterval` (stats timer)
      - `testCountdownInterval` (timed test clock)
      - `paceRacerInterval` / auto-advance timeouts
    - Closes summary modal and completed action bars (`isExerciseCompleted = false`, `setExerciseCompletedUi(false)`).
    - Resets all exercise state: `cursor = 0`, `pendingError = false`, `startTime = null`, `totalKeystrokes = 0`, `correctKeystrokes = 0`, `errorKeystrokes = 0`.
    - Resets the keypress event collector.
    - Sets `currentTextOriginal` and `currentText = TypingCore.normalizeExerciseText(rawText)`.
    - Increments `currentTextVersion++` and fully rebuilds character spans (`renderExerciseText(true)`).
  - Timer staleness guard:
    - Every asynchronous timer/interval callback checks `if (runId !== currentExerciseRunId) return;` and immediately terminates if the run ID has changed, preventing ghost timers from mutating the active exercise.
- **Invariant Test (`tests/js/scripts_load_together.test.js`)**:
  - Scripted VM sequence:
    1. Select 60s timed test duration.
    2. Load Test 1.
    3. Type 8 characters.
    4. Load Test 1 again from the dropdown menu while in progress.
    5. Type several characters.
    6. Press Repeat.
    7. Type several characters.
    8. Simulate timer expiration.
    9. Press Space/Enter completion shortcut.
    10. Type several characters.
    11. Press Next.
    12. Type several characters.
  - After **every single step**, assert the following DOM & state invariants:
    - Exactly one `.char-current` span exists.
    - At most one `.char-error` span exists.
    - Any `.char-error` is present only on the current span (`.char-current`).
    - Total number of `.char-box` spans equals `currentChars.length`.
    - Zero `.char-correct` spans at or after `cursor`.
    - At most one active countdown timer.
- **Manual Verification & Screenshot**:
  - Execute the exact sequence in the real release build and capture screenshot evidence for the report.

---

## 2. Files to Create or Change

1. `assets/ui/dictation-samples/ar-sample-01.mp3` (Create/Copy from staging)
2. `assets/ui/dictation-samples/en-sample-01.mp3` (Create/Copy from staging)
3. `assets/ui/dictation-samples/samples.json` (Create/Copy from staging)
4. `assets/ui/dictation-samples/README.md` (Create: distribution rights notice)
5. `assets/ui/dictation-core.js` (Modify: add `normalizePlaybackRate`, `mergeDictationLists`, update exports)
6. `assets/ui/typing-core.js` (Modify: add `normalizeExerciseText`, `resolveRepeatTarget`, update `matchKeystroke`, `createKeyEventCollector`, `resolveInputKeyForExercise`)
7. `assets/ui/app.js` (Modify: sample dictations fetching/merging/playing, speed control, pitch preservation, in-app dialogs replacing 6 native calls, exercise text normalization, repeat logic, Enter key & finger highlighting)
8. `assets/ui/index.html` (Modify: dictation player speed select, `#modal-app-dialog` markup, "Show sample dictations" preference checkbox)
9. `assets/ui/style.css` (Modify: speed selector styling, sample badge styling, in-app dialog styles, `char-newline` visible "↵" marker)
10. `assets/ui/i18n/ar.json` & `assets/ui/i18n/en.json` (Modify: add keys for sample badge, speed control, dialog buttons and messages)
11. `src/ui/ipc.rs` (Modify: support optional `exercise_type` in `IpcRequest::SaveSessionResult`)
12. `tests/embedded_assets_tests.rs` (Modify: assert sample files and README are embedded)
13. `tests/js/dictation_core.test.js` (Modify: unit tests for `normalizePlaybackRate`, `mergeDictationLists`, samples.json schema and validator)
14. `tests/js/typing_core.test.js` (Modify: unit tests for `normalizeExerciseText`, `resolveRepeatTarget`, `matchKeystroke('Enter')`)
15. `tests/js/i18n_keys.test.js` (Modify: static test enforcing 0 `alert(`, `confirm(`, `prompt(` in `assets/ui/*.js`, and i18n key parity)
16. `tests/js/scripts_load_together.test.js` (Modify: VM test ensuring all updated scripts load together seamlessly)
17. `feature_list.json` (Modify: record `FEAT-21` passing with verification evidence)
18. `progress.md` (Modify: append `FEAT-21` progress and decisions)
19. `session-handoff.md` (Modify: update handoff and "How to try it" instructions)

---

## 3. Tests to Write

### Requirement & Error-Path Tests

1. `test_normalize_playback_rate_exact_values`:
   - Checks that exact allowed rates `1`, `0.9`, `0.8`, `0.75` return their exact values.
2. `test_normalize_playback_rate_nearest_and_clamps`:
   - Checks nearest neighbor rounding (e.g. `0.96` -> `1`, `0.84` -> `0.8`, `0.76` -> `0.75`), below `0.75` clamps to `0.75`, above `1` clamps to `1`.
3. `test_normalize_playback_rate_invalid_and_error_paths`:
   - Checks `NaN`, non-numbers (`null`, `undefined`, `"abc"`), zero, and negative values safely fall back to `1`.
4. `test_merge_dictation_lists_samples_first_with_badges`:
   - Checks matching language samples are placed first with `isSample: true` in given order, followed by matching user dictations sorted newest first by `created_at` with `isSample: false`.
5. `test_merge_dictation_lists_show_samples_false`:
   - Checks that when `showSamples` is `false`, sample dictations are omitted completely and only user dictations are returned.
6. `test_merge_dictation_lists_language_filtering`:
   - Checks that requesting Arabic returns only Arabic samples and dictations, and requesting English returns only English samples and dictations.
7. `test_merge_dictation_lists_invalid_inputs_error_path`:
   - Checks that `null`, `undefined`, or empty arrays for samples or userList return safe arrays without throwing exceptions.
8. `test_samples_json_validity_and_audio_files_exist`:
   - Validates that `samples.json` parses as an array of objects matching `{ id, language, title, text, file, mime }`, languages are `arabic`/`english`, both texts pass `validateDictationInput`, and the audio files exist on disk with valid file size.
9. `test_normalize_exercise_text_line_breaks_and_whitespace`:
   - Checks `\r\n` and `\r` are converted to `\n`, trailing spaces before `\n` are removed, multiple consecutive `\n` are collapsed to one, and leading/trailing whitespace of the text is trimmed.
10. `test_normalize_exercise_text_invalid_inputs_error_path`:
    - Checks that `null`, `undefined`, numbers, objects, and empty strings return empty string `''`.
11. `test_match_keystroke_enter_on_newline`:
    - Checks that `matchKeystroke(chars, cursor, 'Enter')` returns `{ status: 'correct', advance: 1 }` when `chars[cursor] === '\n'`.
12. `test_match_keystroke_enter_on_non_newline_error_path`:
    - Checks that `matchKeystroke(chars, cursor, 'Enter')` returns `{ status: 'error', advance: 0 }` when `chars[cursor] !== '\n'`.
13. `test_match_keystroke_other_control_keys_stay_ignored`:
    - Checks that `Shift`, `Backspace`, `Escape`, `Tab`, `Dead`, `Process` return `{ status: 'ignored', advance: 0 }`.
14. `test_resolve_repeat_target_all_exercise_types`:
    - Checks resolveRepeatTarget returns correct target for lesson, test, article, custom-article, dictation (including sample), and weak-keys.
15. `test_resolve_repeat_target_dictation_then_article_then_repeat`:
    - Verifies that when state represents choosing a dictation and then selecting an article, `resolveRepeatTarget` resolves strictly to the article, not the dictation.
16. `test_resolve_repeat_target_invalid_or_missing_state_error_path`:
    - Checks that `null`, `undefined`, or empty state object defaults safely to `{ kind: 'lesson', id: 1 }`.
17. `test_static_no_native_dialogs_in_ui_js`:
    - Static code audit scanning all `.js` files in `assets/ui/` asserting zero occurrences of `alert(`, `confirm(`, or `prompt(`.
18. `test_static_no_native_dialogs_scanner_detects_violation_error_path`:
    - Verifies that the test scanner correctly detects and fails if a native dialog call is introduced.
19. `test_embedded_assets_include_dictation_samples` (Rust):
    - Asserts that `EmbeddedAssets::get` finds `dictation-samples/samples.json`, `dictation-samples/ar-sample-01.mp3`, `dictation-samples/en-sample-01.mp3`, and `dictation-samples/README.md`.

---

## 4. Steps in Order

1. **Stop Point 1**: Submit plan via `maestro_checkpoint` (kind: `plan`, task_id: `012`) and wait for `APPROVED`.
2. **Branch**: Create and checkout branch `feature/FEAT-21` from `main` at `ffb5bf2`.
3. **Staging Assets**: Copy files from `F:\arabictyping_samples_staging\` to `assets/ui/dictation-samples/`, add `README.md`.
4. **TDD Red Phase**:
   - Write unit tests in `tests/js/dictation_core.test.js`, `tests/js/typing_core.test.js`, `tests/js/i18n_keys.test.js`, and `tests/embedded_assets_tests.rs`.
   - Run tests and record the failing Red output.
5. **TDD Green Phase**:
   - Implement `DictationCore.normalizePlaybackRate` and `DictationCore.mergeDictationLists` in `assets/ui/dictation-core.js`.
   - Implement `TypingCore.normalizeExerciseText` and `TypingCore.resolveRepeatTarget` in `assets/ui/typing-core.js`.
   - Update `matchKeystroke`, `createKeyEventCollector`, and `resolveInputKeyForExercise` in `assets/ui/typing-core.js` to handle `Enter` on `\n`.
   - Update `src/ui/ipc.rs` to accept optional `exercise_type` in `IpcRequest::SaveSessionResult`.
   - Run tests to confirm Green.
6. **UI Integration**:
   - Implement in-app dialog component `#modal-app-dialog` in `assets/ui/index.html` and `showAppDialog` in `assets/ui/app.js`, replacing all 6 `alert` / `confirm` calls.
   - Add playback speed selector and pitch preservation logic (`preservesPitch`, `webkitPreservesPitch`, `mozPreservesPitch`) in dictation player bar.
   - Integrate sample dictations into dictation dropdown (with "sample" badge), Settings read-only group, and "Show sample dictations" preference toggle.
   - Implement line break rendering (real line break with "↵" marker on current newline) and visual guide highlighting for `Enter` key (right pinky).
   - Normalize exercise texts on load across all exercise types.
   - Add all required i18n translation keys in `assets/ui/i18n/ar.json` and `assets/ui/i18n/en.json`.
7. **Verification & Refactoring**:
   - Run full verification command: `cargo build --release && cargo test --all-targets && node --test tests/js/*.test.js`.
   - Run `cargo clippy --all-targets` to verify 0 new warnings.
   - Verify `tests/js/scripts_load_together.test.js` passes with all updated modules.
8. **Manual Verification**:
   - Launch release binary `target/release/typing-tutor.exe` with clean isolated temp `%APPDATA%` and `%LOCALAPPDATA%`.
   - Confirm zero console errors.
   - Confirm Arabic sample appears under training = Arabic, English sample appears under training = English.
   - Play audio and test speed change to 75%: verify playback slows down with preserved pitch.
   - Verify speed setting survives restart.
   - Test Enter key on multi-line text (e.g. sample dictation or article).
   - Test Repeat after dictation -> article -> Repeat.
   - Test in-app dialogs.
9. **Harness Updates**:
   - Update `feature_list.json` marking `FEAT-21` as `passing` with real command evidence.
   - Append detailed accomplishment summary to `progress.md`.
   - Update `session-handoff.md` with "How to try it" instructions.
10. **Stop Point 2**: Write final report `.maestro/reports/task-012.done.md` following `.maestro/report-template.md`.
