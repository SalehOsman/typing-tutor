# Plan: FEAT-21 Fix Round 1: Speed Control, Visible Dialogs, Game Input, and Weak-Keys Translation

- Feature id: `FEAT-21`
- Task: Task 016 (Review Round 1 Fixes)
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)

---

## 1. Approach & Rejected Alternative

### Chosen Approach

1. **Finding 1 (Blocking) — Dictation Speed Conversion at the Boundary**:
   - In `assets/ui/app.js`:
     - In `setDictationSpeed(speed)`: parse `speed` to a number using `Number(speed)` at the boundary *before* calling `DictationCore.normalizePlaybackRate`.
     - In `initDictationSpeed()`: parse `saved` from `localStorage.getItem('dictation_speed')` using `Number(saved)` before calling `DictationCore.normalizePlaybackRate`.
     - Keep `DictationCore.normalizePlaybackRate(x)` strict: it strictly requires `typeof x === 'number'` and returns `1` for non-numbers, NaN, or non-finite inputs.
     - Ensure `audio.playbackRate` is set to `currentDictationSpeed` (0.75, 0.8, 0.9, 1.0), `audio.preservesPitch = true` (plus vendor prefixes `webkitPreservesPitch` and `mozPreservesPitch`), and value persists in `localStorage['dictation_speed']` and survives replay, pause/resume, and app restart.
     - Sync the select element `#select-dictation-speed` value to `String(currentDictationSpeed)`.

2. **Finding 2 (Blocking) — In-App Dialog Visibility, Layering, and Focus Management**:
   - In `assets/ui/style.css`:
     - Set `.modal-overlay.app-dialog-modal { z-index: 10050; }` so the dialog is rendered above all other modals (`.modal-overlay` has `z-index: 9999`).
     - Set `.modal-overlay.app-dialog-modal.active { display: flex; }` so the class toggle controls visibility reliably.
   - In `assets/ui/app.js`:
     - In `showAppDialog`: set `modal.style.display = 'flex'`, `modal.classList.add('active')`, and `modal.setAttribute('aria-hidden', 'false')`.
     - In `closeAppDialog`: set `modal.style.display = 'none'`, `modal.classList.remove('active')`, and `modal.setAttribute('aria-hidden', 'true')`.
     - Implement keyboard focus trapping inside `#modal-app-dialog` while open (Tab and Shift+Tab cycle focus between `#btn-dialog-confirm` and `#btn-dialog-cancel`).
     - Ensure Confirm button click, OK button click, and Enter key resolve the Promise to `true`.
     - Ensure Cancel button click, Escape key, and backdrop click resolve the Promise to `false`.
     - End-to-end custom article deletion (`deleteCustomArticle`) and custom dictation deletion (`deleteCustomDictation`) work after confirming and leave data untouched after cancelling.

3. **Finding 3 (Blocking) — Keyboard Listeners & Words War / Editable Element Isolation**:
   - In `assets/ui/app.js`:
     - Add helper `isEditableElement(target)`: returns true if `target` is an `INPUT`, `TEXTAREA`, `SELECT`, or has `isContentEditable === true`.
     - Add helper `isWordsWarActive()`: returns true if `#game-container` is displayed (`display !== 'none'`).
     - In `setupKeyboardListener`:
       - `keydown`:
         - If in-app dialog is active: handle Escape, Enter, Tab (focus trap), then `return` (never send to exercise or collector).
         - If Words War is active: if `e.key === 'Escape'` call `exitGameMode()`, then `return` immediately without calling `preventDefault` or feeding the collector.
         - If `isEditableElement(e.target)`: `return` immediately without calling `preventDefault` or feeding the collector.
       - `keypress`:
         - If `isWordsWarActive() || isEditableElement(e.target)`: `return` immediately without calling `preventDefault` or feeding the collector.
       - `keyup`:
         - If `isWordsWarActive() || isEditableElement(e.target)`: `return` immediately without calling `preventDefault` or feeding the collector.
     - This ensures `#game-word-input` receives all keys ("abc", etc.) without interference, all settings/search inputs and textareas receive typed characters, while exercise typing (including Lam-Alef ligatures and Enter line-breaks) functions without regression.

4. **Finding 4 (Should-Fix) — Weak-Keys "No Mistakes" Message Localization**:
   - In `assets/ui/i18n/ar.json` and `en.json`:
     - Update `weak_keys.no_mistakes` to use placeholder `{lang}`:
       - ar: `"لا توجد أخطاء مسجلة بعد في {lang} لهذا المتدرب! تدرب على بعض الدروس أولاً وسيقوم النظام بتحليل نقاط ضعفك تلقائياً."`
       - en: `"No mistakes recorded yet in {lang} for this trainee! Practice some lessons first and the system will automatically analyze your weak keys."`
     - Add language name keys:
       - `common.language_arabic`: `"اللغة العربية"` (ar) / `"Arabic"` (en).
       - `common.language_english`: `"اللغة الإنجليزية"` (ar) / `"English"` (en).
   - In `assets/ui/app.js` (`startWeakKeysDrill`):
     - When no weak keys exist and `!silentIfEmpty`:
       - Determine `langName = (currentLanguage === 'english') ? t('common.language_english') : t('common.language_arabic');`
       - Construct `msg = t('weak_keys.no_mistakes', { lang: langName });`
       - Display via `showAppDialog({ type: 'alert', message: msg });`
     - Completely eliminate the hard-coded Arabic/English sentences in `app.js`.

### Rejected Alternative

- **Alternative Rejected**: Loosening `DictationCore.normalizePlaybackRate` to accept strings internally (e.g. `const num = parseFloat(x)` inside `normalizePlaybackRate`), and handling editable elements via `keydown` only without gating `keypress` and `keyup`.
- **Reason Rejected**:
  1. The reviewer finding explicitly demands keeping `normalizePlaybackRate` strict: `"convert with Number() at the boundary before normalizePlaybackRate (keep the helper strict)"`. A strict mathematical core helper should not perform loose coercion or hide boundary type bugs.
  2. The root cause of the Words War regression was precisely that `keypress` and `keyup` listeners were missing target/state gating and called `collector.keypress(e)` which unconditionally returned `preventDefault: true` for printable characters. Gating only `keydown` would leave `keypress` active and continue preventing typing into `#game-word-input` and other inputs. All three listeners (`keydown`, `keypress`, `keyup`) must strictly check `isWordsWarActive() || isEditableElement(e.target)`.

---

## 2. Files to Create or Change

- `assets/ui/app.js` (Modify: boundary `Number()` parsing in `setDictationSpeed` and `initDictationSpeed`; `showAppDialog` / `closeAppDialog` display and focus trapping; keyboard listener gating for Words War and editable targets; `weak_keys.no_mistakes` localization)
- `assets/ui/style.css` (Modify: `.modal-overlay.app-dialog-modal` z-index 10050 and `.active` display rule)
- `assets/ui/index.html` (Modify: remove or adjust inline `style="display: none;"` on `#modal-app-dialog` to cooperate with CSS/JS display)
- `assets/ui/i18n/ar.json` (Modify: `weak_keys.no_mistakes` with `{lang}` placeholder; `common.language_arabic`, `common.language_english`)
- `assets/ui/i18n/en.json` (Modify: `weak_keys.no_mistakes` with `{lang}` placeholder; `common.language_arabic`, `common.language_english`)
- `tests/js/dictation_core.test.js` (Modify: add string input tests at boundary, localStorage restoration, and strict helper verification)
- `tests/js/scripts_load_together.test.js` (Modify: add VM tests for dialog computed visibility, focus trap, Confirm/Cancel resolution, article/dictation deletion, Words War game input "abc", editable input typing, and weak-keys translation)
- `tests/js/i18n_keys.test.js` (Modify: parity checks for new language keys and `weak_keys.no_mistakes` placeholder)

---

## 3. Tests to Write

### Requirement 1: Dictation Speed String Conversion & Invariants
1. `test_dictation_speed_string_input_converted_at_boundary_in_app`:
   - Calls `setDictationSpeed("0.75")`, `setDictationSpeed("0.8")`, `setDictationSpeed("0.9")`, `setDictationSpeed("1")`.
   - Asserts `currentDictationSpeed` is number `0.75`, `localStorage.getItem('dictation_speed') === "0.75"`, select element value is `"0.75"`, and `audio.playbackRate === 0.75` with `audio.preservesPitch === true`.
2. `test_dictation_speed_startup_restores_from_localstorage_string`:
   - Seeds `localStorage.setItem('dictation_speed', "0.8")`.
   - Calls `initDictationSpeed()`.
   - Asserts `currentDictationSpeed` is numeric `0.8` and `#select-dictation-speed` value is `"0.8"`.
3. `test_dictation_speed_error_path_invalid_string_defaults_to_1`:
   - Calls `setDictationSpeed("not_a_number")` and `setDictationSpeed("-5")`.
   - Asserts fallback to numeric `1.0`.
4. `test_dictation_core_normalize_playback_rate_remains_strict`:
   - Verifies `DictationCore.normalizePlaybackRate("0.75") === 1` (strict non-coercion) and `DictationCore.normalizePlaybackRate(0.75) === 0.75`.

### Requirement 2: In-App Dialog Visibility & Operations
5. `test_in_app_dialog_visible_when_opened_computed_style`:
   - Calls `showAppDialog({ type: 'confirm', message: 'Test message' })`.
   - Asserts `#modal-app-dialog` has `style.display === 'flex'` (or computed display `flex` ≠ `none`), class `active`, and `aria-hidden === 'false'`.
   - Asserts z-index is higher than standard modal overlay (`10050 > 9999`).
6. `test_in_app_dialog_confirm_ok_and_enter_resolves_true`:
   - Calls `showAppDialog({ type: 'confirm', message: 'Confirm test' })`.
   - Triggers Enter key / click on `#btn-dialog-confirm`.
   - Asserts promise resolves to `true` and dialog is closed (`display === 'none'`).
7. `test_in_app_dialog_cancel_and_esc_resolves_false`:
   - Calls `showAppDialog({ type: 'confirm', message: 'Cancel test' })`.
   - Triggers Escape key / click on `#btn-dialog-cancel`.
   - Asserts promise resolves to `false` and dialog is closed (`display === 'none'`).
8. `test_in_app_dialog_focus_trapping`:
   - With dialog open, dispatches Tab / Shift+Tab `keydown` events.
   - Asserts focus remains trapped within dialog buttons.
9. `test_delete_custom_article_end_to_end_confirm_and_cancel`:
   - Seeds a custom article into `localStorage['custom_articles']`.
   - Calls `deleteCustomArticle(id)` with confirm -> article is removed.
   - Calls `deleteCustomArticle(id)` with cancel -> article remains in storage.
10. `test_delete_custom_dictation_end_to_end_confirm_and_cancel`:
    - Calls `deleteCustomDictation(id)` with confirm -> sends DELETE request and refreshes.
    - Calls `deleteCustomDictation(id)` with cancel -> no DELETE request is sent.

### Requirement 3: Words War Game Input & Editable Field Isolation
11. `test_words_war_game_input_receives_abc_without_default_prevented`:
    - Activates Words War game mode (`startGameMode()`).
    - Dispatches `keydown`, `keypress`, `keyup` for 'a', 'b', 'c' on `#game-word-input`.
    - Asserts `defaultPrevented === false` for all events, `handleKeystroke` was not called, collector was not called, and `#game-word-input.value` receives `"abc"`.
12. `test_editable_elements_receive_typing_without_default_prevented`:
    - Focuses `#input-article-title`, `#custom-dictation-text`, and `.dropdown-search-input`.
    - Dispatches typing events.
    - Asserts `defaultPrevented === false` on `keydown`, `keypress`, and `keyup`.
13. `test_exercise_typing_retains_lam_alef_and_enter_functionality`:
    - In normal exercise typing mode, dispatches `KeyB` sequence for `لا` -> advances 2 characters.
    - Dispatches `Enter` on `\n` -> advances 1 character.
    - Dispatches `Enter` on non-newline -> flags error.

### Requirement 4: Weak-Keys Localization
14. `test_weak_keys_no_mistakes_uses_t_in_ui_language_with_training_lang_param`:
    - With 0 mistakes and UI=en, training=arabic: calls `startWeakKeysDrill()`.
    - Asserts dialog message equals `"No mistakes recorded yet in Arabic for this trainee! Practice some lessons first and the system will automatically analyze your weak keys."`.
    - With 0 mistakes and UI=ar, training=english: calls `startWeakKeysDrill()`.
    - Asserts dialog message equals `"لا توجد أخطاء مسجلة بعد في اللغة الإنجليزية لهذا المتدرب! تدرب على بعض الدروس أولاً وسيقوم النظام بتحليل نقاط ضعفك تلقائياً."`.
15. `test_weak_keys_i18n_dictionary_parity_and_lang_placeholder`:
    - Asserts `weak_keys.no_mistakes` exists in both `ar.json` and `en.json` and contains `{lang}`.
    - Asserts `common.language_arabic` and `common.language_english` exist in both dictionaries.

---

## 4. Execution Steps (In Order)

1. **Step 1: Plan Checkpoint (Stop Point 1)**
   - Submit plan via `maestro_checkpoint(kind: "plan", project: "F:\\arabictyping", task_id: "016", summary: "...")`.
   - Wait for `APPROVED`.

2. **Step 2: TDD Red Phase — Author Failing Tests**
   - Add new tests in `tests/js/dictation_core.test.js`, `tests/js/scripts_load_together.test.js`, and `tests/js/i18n_keys.test.js`.
   - Run `node --test tests/js/*.test.js` and record failing outputs (Red).

3. **Step 3: Green Phase — Implement Fixes**
   - In `assets/ui/app.js`:
     - Fix `setDictationSpeed` and `initDictationSpeed` to convert values with `Number()` at boundary.
     - Fix `showAppDialog` and `closeAppDialog` display handling and focus trapping.
     - Implement `isEditableElement` and `isWordsWarActive`; gate `keydown`, `keypress`, and `keyup` listeners.
     - Update `startWeakKeysDrill` to use `t('weak_keys.no_mistakes', { lang: langName })`.
   - In `assets/ui/style.css`:
     - Add `.modal-overlay.app-dialog-modal { z-index: 10050; }` and `.modal-overlay.app-dialog-modal.active { display: flex; }`.
   - In `assets/ui/index.html`:
     - Ensure `#modal-app-dialog` works harmoniously with `showAppDialog` display toggle.
   - In `assets/ui/i18n/ar.json` and `en.json`:
     - Update `weak_keys.no_mistakes` with `{lang}` placeholder.
     - Add `common.language_arabic` and `common.language_english` keys.

4. **Step 4: Green Verification & Refactoring**
   - Run `node --test tests/js/*.test.js` (All tests green).
   - Run `cargo build --release && cargo test --all-targets` (All tests green).
   - Verify clippy with `cargo clippy --all-targets` (no new warnings).

5. **Step 5: Real-App WebView2 Manual Verification**
   - Launch release build with clean temp APPDATA/LOCALAPPDATA.
   - Check speed 75% (`audio.playbackRate === 0.75` and pitch preserved).
   - Delete custom article via visible in-app dialog end-to-end.
   - Open Words War and type "abc" into game input.
   - Finish a multi-line article using Enter at each line end.

6. **Step 6: Update Documentation & State Files**
   - Update `progress.md` with detailed fix log.
   - Update `feature_list.json` evidence for `FEAT-21` (status remains `passing`, review untouched).
   - Update `session-handoff.md` with "How to try it" instructions.

7. **Step 7: Report (Stop Point 2)**
   - Write `.maestro/reports/task-016.done.md` following `.maestro/report-template.md`.
