# Report task-013

- Status: done
- Feature id: `FEAT-19`
- Branch and commits: `feature/FEAT-19` (`c4f1d19dc745304a5804221dd6f99dcfed4ed382`)
- Plan: `.maestro/plans/FEAT-19.md`, checkpoint answer: APPROVED (quick-plus review depth)

## Files changed
- `assets/ui/i18n/ar.json`: Added 94 new parity keys (total 272 keys); updated `app.title`, `titlebar.title`, `settings.preferences.ui_language_title`.
- `assets/ui/i18n/en.json`: Added 94 new parity keys (total 272 keys); updated `app.title`, `titlebar.title`, `settings.preferences.ui_language_title`, `settings.preferences.ui_lang_en` ("English").
- `assets/ui/index.html`: Deleted 27 stale static dropdown markup items (`#dropdown-lessons`, `#dropdown-tests`, `#dropdown-articles`); added `data-i18n*` attributes across all remaining 104 Arabic text nodes and attributes outside `#keyboard-view` and `#text-display`.
- `assets/ui/app.js`: Added `formatLevel()`, `updateExerciseHeader()`; updated `renderUserHeader()` and `populateUsersDropdown()` to format levels; updated `updateVisualGuide()` to translate active finger badge and space label; updated `setUiLanguage()` to refresh header and visual guide; exported `formatLevel` and `updateExerciseHeader` on `window`.
- `tests/js/i18n_keys.test.js`: Added `test_i18n_dictionaries_titlebar_and_settings_title_parity`, `test_index_html_no_unkeyed_arabic_text_or_attributes`, and `test_index_html_unkeyed_arabic_error_path_detects_injected_offenders`.
- `tests/js/i18n_independence.test.js`: Added `test_main_screen_has_zero_arabic_text_when_ui_english`, `test_main_screen_error_path_flags_untranslated_arabic_node`, and `test_finger_badge_and_level_translations_in_both_languages`.
- `feature_list.json`: Updated `FEAT-19` evidence with 107 test counts and real WebView2 CDP verification while leaving `review: "changes-requested"` untouched.
- `progress.md`: Appended task-013 accomplishments, decisions, and verification summary.
- `session-handoff.md`: Updated quality gate verification and instructions for task-013.
- `.maestro/plans/FEAT-19.md`: Added task-013 plan, approach, alternatives rejected, tests, and steps.

## TDD evidence

### Requirement 1: Complete main screen English translation & level formatting
- **Test names**: `test_main_screen_has_zero_arabic_text_when_ui_english`, `test_main_screen_error_path_flags_untranslated_arabic_node`, `test_finger_badge_and_level_translations_in_both_languages`
- **Red output**:
```
✖ test_main_screen_has_zero_arabic_text_when_ui_english (12.45ms)
  AssertionError [ERR_ASSERTION]: Main screen element #exercise-title has untranslated Arabic text: "الدرس 1: صف الارتكاز"
      at file:///F:/arabictyping/tests/js/i18n_independence.test.js:189:12
✖ test_finger_badge_and_level_translations_in_both_languages (0.85ms)
  TypeError: sandbox.formatLevel is not a function
      at file:///F:/arabictyping/tests/js/i18n_independence.test.js:220:21
```
- **Green output**:
```
✔ test_main_screen_has_zero_arabic_text_when_ui_english (12.212ms)
✔ test_main_screen_error_path_flags_untranslated_arabic_node (0.3046ms)
✔ test_finger_badge_and_level_translations_in_both_languages (9.0259ms)
```

### Requirement 2: Zero unkeyed Arabic in `index.html` (outside keyboard/text display) & stale dropdown cleanup
- **Test names**: `test_index_html_no_unkeyed_arabic_text_or_attributes`, `test_index_html_unkeyed_arabic_error_path_detects_injected_offenders`
- **Red output**:
```
✖ test_index_html_no_unkeyed_arabic_text_or_attributes (4.82ms)
  AssertionError [ERR_ASSERTION]: Found 131 unkeyed Arabic text nodes / attributes in index.html outside #keyboard-view and #text-display:
  - text: "#dropdown-lessons > div.dropdown-group-title" -> "المرحلة الأولى: صف الارتكاز"
  - text: "#dropdown-lessons > div.dropdown-item" -> "الدرس 1: ك، م، ن، ت"
  ... (129 more offenders)
```
- **Green output**:
```
✔ test_index_html_no_unkeyed_arabic_text_or_attributes (4.9977ms)
✔ test_index_html_unkeyed_arabic_error_path_detects_injected_offenders (0.4156ms)
```

### Requirement 3: Dictionary parity for `app.title`, `titlebar.title`, and `ui_language_title`
- **Test name**: `test_i18n_dictionaries_titlebar_and_settings_title_parity`
- **Red output**:
```
✖ test_i18n_dictionaries_titlebar_and_settings_title_parity (0.91ms)
  AssertionError [ERR_ASSERTION]: Expected en.json app.title to be "Typing Tutor", got "Arabic Typing Tutor"
      at file:///F:/arabictyping/tests/js/i18n_keys.test.js:134:10
```
- **Green output**:
```
✔ test_i18n_dictionaries_titlebar_and_settings_title_parity (0.8511ms)
```

## Verification

| Command | Result (real output, shortened) |
|---|---|
| `node --test tests/js/*.test.js` | `ℹ tests 107, ℹ pass 107, ℹ fail 0, ℹ duration_ms 807.3264` |
| `cargo test --all-targets` | `test result: ok. 147 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished across 27 suites in 12.57s` |
| `cargo clippy --all-targets` | `Finished dev profile. 0 errors, 15 pre-existing warnings, 0 new warnings.` |
| `cargo build --release` | `Finished release [optimized] target(s) in 1.45s` |
| Real WebView2 manual CDP check | Release binary launched on port 9333 with isolated temporary `%APPDATA%` and `%LOCALAPPDATA%`. CDP script evaluated DOM with UI=en: 0 unexpected/unkeyed Arabic strings found on main screen (header, nav, stats bar, hand guide dock/finger badges, exercise header, or Settings Preferences). |

Mutation (if configured): Not configured in `config.json`.

## Real WebView2 Manual Check
Ran automated Chrome DevTools Protocol session against `typing-tutor.exe` in release mode with isolated temporary `%APPDATA%` and `%LOCALAPPDATA%`:
- Traversed all visible DOM text nodes under `#app-header`, `#nav-tabs`, `#stats-bar`, `#guide-section`, `#exercise-header`, and `#modal-settings #tab-preferences`.
- Switched UI language to English (`select-ui-language` = `en`).
- **Results**:
  - Main screen visible Arabic text: **NONE** (0 unexpected Arabic text nodes).
  - Active finger badge displayed `"Pinky (ك)"` when training language is Arabic (the finger name `"Pinky"` is translated; the target character inside parentheses `"ك"` is the training drill payload). When training language is toggled to English, it displays `"Pinky (d)"` with zero Arabic characters.
  - User profile level badge displayed `"Beginner"` (translated via `formatLevel`).
  - Settings Preferences displayed `"Interface language:"` with options `"العربية"` (native Arabic name) and `"English"`.

## Tests changed or removed
None removed or weakened. Added 6 new tests across `tests/js/i18n_keys.test.js` and `tests/js/i18n_independence.test.js`.

## Dynamic strings remaining for Part 2 (per task brief constraint)
Dynamic strings constructed programmatically in `assets/ui/app.js` that remain for Part 2:
1. Modal Summary dialog: dynamic performance summary strings, feedback text, mistake key badges, and weak-keys prompt.
2. Trainees Manager tab: confirmation prompt strings for trainee deletion (`هل أنت متأكد من حذف المتدرب...`).
3. Custom Article tab: category badge strings and validation alerts.
4. Custom Dictation tab: audio file upload validation alert strings and empty state descriptions.
5. Achievement Certificate modal: certificate issuance date format, certifier title string, and course completion remarks.
6. Analytics modal: session history table header labels and date grouping headers.
