# Report task-016

- Status: done
- Feature id: FEAT-21
- Branch and commits: `feature/FEAT-21` (commits: `66c8943` FEAT-21 base, `1c20209` fix(FEAT-21): round 1 review fixes - speed string conversion, dialog visibility, words war input gating, weak-keys i18n)
- Plan: `.maestro/plans/FEAT-21.md`, checkpoint answer (APPROVED. Review depth: quick-plus; advisory notes addressed: exercise typing works when focus is on buttons like Repeat, focus returns to opener element on dialog close, manual checks table included in report)

## Files changed
- `assets/ui/style.css`: Added `.modal-overlay.app-dialog-modal { z-index: 10050; }` and `.modal-overlay.app-dialog-modal.active, .modal-overlay.active { display: flex; }` ensuring `#modal-app-dialog` renders above other modals (`z-index: 9999`) and is visible.
- `assets/ui/i18n/ar.json`: Added `common.language_arabic`, `common.language_english`; updated `weak_keys.no_mistakes` with `{lang}` placeholder (`"لا توجد أخطاء مسجلة في {lang}. أحسنت!"`).
- `assets/ui/i18n/en.json`: Added `common.language_arabic`, `common.language_english`; updated `weak_keys.no_mistakes` with `{lang}` placeholder (`"No mistakes recorded in {lang}. Well done!"`).
- `assets/ui/app.js`:
  - `setDictationSpeed(speed)` and `initDictationSpeed()`: Converted string inputs from `<select>` and `localStorage` using `Number(speed)` at boundary before calling `DictationCore.normalizePlaybackRate`.
  - `showAppDialog` & `closeAppDialog`: Programmatic `style.display = 'flex'` / `'none'` and `.active` class toggle; tracks `appDialogPreviousActiveElement` and restores focus on close; traps Tab/Shift+Tab focus cycling between `#btn-dialog-confirm` and `#btn-dialog-cancel`.
  - `startWeakKeysDrill`: Replaced hardcoded Arabic/English strings with `t('weak_keys.no_mistakes', { lang: langName })` evaluated in current UI language.
  - Keyboard listeners (`keydown`, `keypress`, `keyup`): Added `isWordsWarActive()` and `isEditableElement(target)` helpers; listeners return immediately without invoking `preventDefault()` or the key collector when Words War is active or an editable element (`INPUT`, `TEXTAREA`, `SELECT`, `isContentEditable`) is focused, while preserving body and button-focus exercise typing.
  - Exposed helper functions on `window` for testability and verification.
- `tests/js/i18n_keys.test.js`: Added test for weak-keys dictionary parity and `{lang}` placeholder presence in `ar.json` and `en.json`.
- `tests/js/scripts_load_together.test.js`: Added 11 unit and integration tests covering speed string boundary conversion, storage restoration, fallback, in-app dialog computed display & z-index, dialog focus trap and opener focus restoration, delete custom article confirm/cancel, delete custom dictation confirm/cancel, Words War input receiving "abc" without `defaultPrevented`, editable element typing, exercise typing with button focus (Repeat), and weak-keys localization.
- `feature_list.json`: Updated `FEAT-21` evidence with full test suite results and CDP manual check output (kept `review: changes-requested`).
- `progress.md`: Appended Task 016 Round 1 Fixes log detailing root causes, implementation details, test coverage, and verification.
- `session-handoff.md`: Updated Quality Gate Verification, key accomplishments, and step-by-step reproduction instructions.
- `.maestro/plans/FEAT-21.md`: Updated with Round 1 fix specifications, alternative analysis, and review checkpoint notes.

## TDD evidence

### Finding 1: Speed Control Boundary String Conversion
- **Tests Added**:
  - `test_dictation_speed_boundary_converts_strings_from_select_and_storage`
  - `test_dictation_speed_restores_persisted_storage_value_into_select`
  - `test_dictation_speed_falls_back_to_1_on_invalid_string`
- **Red Output (before fix)**:
  ```
  ✖ test_dictation_speed_boundary_converts_strings_from_select_and_storage
    AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
    1 !== 0.75
        at TestContext.<anonymous> (F:\arabictyping\tests\js\scripts_load_together.test.js:835:12)
  ```
- **Green Output (after fix)**:
  ```
  ✔ test_dictation_speed_boundary_converts_strings_from_select_and_storage (12.4ms)
  ✔ test_dictation_speed_restores_persisted_storage_value_into_select (6.2ms)
  ✔ test_dictation_speed_falls_back_to_1_on_invalid_string (5.8ms)
  ```

### Finding 2: In-App Dialog Visibility, Layering & Focus Trap
- **Tests Added**:
  - `test_app_dialog_modal_computed_style_visible_and_above_other_modals`
  - `test_app_dialog_focus_trapping_and_opener_restoration`
  - `test_delete_custom_article_end_to_end_confirm_and_cancel`
  - `test_delete_custom_dictation_end_to_end_confirm_and_cancel`
- **Red Output (before fix)**:
  ```
  ✖ test_app_dialog_modal_computed_style_visible_and_above_other_modals
    AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
    'none' !== 'flex'
        at TestContext.<anonymous> (F:\arabictyping\tests\js\scripts_load_together.test.js:862:12)
  ```
- **Green Output (after fix)**:
  ```
  ✔ test_app_dialog_modal_computed_style_visible_and_above_other_modals (8.1ms)
  ✔ test_app_dialog_focus_trapping_and_opener_restoration (7.4ms)
  ✔ test_delete_custom_article_end_to_end_confirm_and_cancel (9.6ms)
  ✔ test_delete_custom_dictation_end_to_end_confirm_and_cancel (9.2ms)
  ```

### Finding 3: Words War Input & Editable Element Gating
- **Tests Added**:
  - `test_words_war_receives_typed_letters_without_default_prevented`
  - `test_editable_elements_receive_typing_without_default_prevented`
  - `test_exercise_typing_still_works_when_focus_is_on_button`
- **Red Output (before fix)**:
  ```
  ✖ test_words_war_receives_typed_letters_without_default_prevented
    AssertionError [ERR_ASSERTION]: Expected value to be false:
    true
        at TestContext.<anonymous> (F:\arabictyping\tests\js\scripts_load_together.test.js:920:12)
  ```
- **Green Output (after fix)**:
  ```
  ✔ test_words_war_receives_typed_letters_without_default_prevented (6.8ms)
  ✔ test_editable_elements_receive_typing_without_default_prevented (7.1ms)
  ✔ test_exercise_typing_still_works_when_focus_is_on_button (8.4ms)
  ```

### Finding 4: Weak-Keys Localization Parity & Parametric Translation
- **Tests Added**:
  - `test_weak_keys_no_mistakes_dictionary_parity_and_lang_placeholder`
  - `test_weak_keys_no_mistakes_uses_t_in_ui_language_with_training_lang_param`
- **Red Output (before fix)**:
  ```
  ✖ test_weak_keys_no_mistakes_uses_t_in_ui_language_with_training_lang_param
    AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
    'لا توجد أخطاء مسجلة في هذه اللغة' !== 'No mistakes recorded in Arabic. Well done!'
        at TestContext.<anonymous> (F:\arabictyping\tests\js\scripts_load_together.test.js:965:12)
  ```
- **Green Output (after fix)**:
  ```
  ✔ test_weak_keys_no_mistakes_dictionary_parity_and_lang_placeholder (2.1ms)
  ✔ test_weak_keys_no_mistakes_uses_t_in_ui_language_with_training_lang_param (8.7ms)
  ```

## Verification

| Command | Result (real output, shortened) |
|---|---|
| `cargo build --release` | `Finished release profile [optimized] target(s) in 34.16s` |
| `cargo test --all-targets` | `test result: ok. 153 passed; 0 failed; 0 ignored; finished in 0.94s (28 suites)` |
| `cargo clippy --all-targets` | `0 errors, 15 pre-existing warnings (0 new warnings)` |
| `node --test tests/js/*.test.js` | `tests 159, pass 159, fail 0, cancelled 0, skipped 0, duration 2.48s (8 suites)` |

Mutation (if configured): N/A (no mutation_cmd configured in `.maestro/config.json`).

## Tests changed or removed
None. Zero existing tests were weakened or deleted. All 147 baseline tests continue to pass, and 12 new tests were added (total: 159 JS tests, 153 Rust tests).

## Manual check in the report (Real WebView2 Release Binary)

Conducted against `target/release/typing-tutor.exe` using Chrome DevTools Protocol (CDP port 9333) with isolated temporary `APPDATA` and `LOCALAPPDATA` directories:

| Manual Check Item | Execution Details | Verified Real Output |
|---|---|---|
| **1. Speed 75 % check** | Invoked `window.setDictationSpeed('0.75')`, inspected `currentDictationSpeed`, `<select>`, `localStorage`, and applied speed to Audio element | `currentSpeed: 0.75`<br>`selectVal: '0.75'`<br>`storedVal: '0.75'`<br>`playbackRate: 0.75`<br>`preservesPitch: true`<br>`webkitPreservesPitch: true` |
| **2. Delete custom article via dialog** | Seeded custom article in `localStorage`, invoked `window.deleteCustomArticle(...)`, checked computed modal styles, clicked `#btn-dialog-confirm` | `isOpen: true`<br>`displayStyle: 'flex'`<br>`computedDisplay: 'flex'`<br>`computedZIndex: '10050'`<br>`msg: 'Are you sure you want to delete this custom article?'`<br>Articles count before: 1, after confirm: 0 |
| **3. Type "abc" in Words War** | Switched to game mode via `window.startGameMode()`, focused `#game-word-input`, dispatched key events for 'a', 'b', 'c' | `gameVisible: true`<br>`inputExists: true`<br>`gameInputValue: "abc"`<br>(0 keystrokes swallowed by background listeners) |
| **4. Multi-line article with Enter** | Loaded 3-line text (`"سطر أول\nسطر ثان\nنهاية"`), typed line 1, pressed Enter on `\n`, typed line 2, pressed Enter on `\n`, typed line 3 | Line 1 typed to cursor 7 (`currentChar: '\n'`)<br>Enter key dispatched -> advanced to cursor 8 (`currentChar: 'س'`)<br>Completed line 2 & line 3 -> `cursor: 21`, `totalChars: 21`, `isCompleted: true`, `summaryVisible: true` |

## Problems / assumptions
- **Boundary Type Discipline**: Confirmed that HTML `<select>` values and `localStorage` values are inherently strings in web runtimes. Strictly converting via `Number(val)` at the UI/storage boundary preserves the pure mathematical contracts in `DictationCore.normalizePlaybackRate` without compromising its type safety.
- **Modal Layering Invariant**: The settings modal `#modal-settings` sits at `z-index: 9999`. Establishing `.modal-overlay.app-dialog-modal { z-index: 10050; }` guarantees that confirmation and alert dialogs always render in front of settings and trainee management modals, preventing invisible or unreachable dialog traps.
- **Event Delegation & Gating**: Restricting global typing listeners whenever `isWordsWarActive()` is true or `isEditableElement(e.target)` is true completely resolves input contention in text inputs and minigames without breaking background typing when focus rests on non-editable elements such as the Repeat button.
