# Plan: FEAT-19 (Task 011) — Bilingual UI Part 1: i18n Core, UI-Language Setting, Direction, Main Screen and Menus

## 1. Approach & Rejected Alternative

### Chosen Approach
1. **i18n Core Module (`assets/ui/i18n-core.js`)**:
   - Create a pure, zero-dependency i18n core wrapped in a strict IIFE exporting `window.I18nCore` (and `module.exports` for Node.js test runners), leaking zero identifiers into global scope.
   - Implement `I18nCore.createTranslator(primaryDict, fallbackDict)`:
     - Returns a translator function `t(key, params)` adhering to the fallback rule: `primaryDict[key]`, then `fallbackDict[key]`, then `key` itself.
     - Performs `{placeholder}` interpolation: replaces `{name}` tokens with values from `params[name]` (null/undefined/omitted placeholders are preserved as `{name}`).
   - Implement `I18nCore.detectDefaultLanguage(navigatorLanguages)`:
     - Inspects `navigatorLanguages` array: returns `'ar'` if the first element starts with `"ar"` (case-insensitive, e.g. `'ar'`, `'ar-SA'`, `'AR-EG'`), otherwise returns `'en'`.
     - Handles empty array, null, undefined, or non-array inputs safely with `'en'`.

2. **Dictionaries (`assets/ui/i18n/ar.json` and `assets/ui/i18n/en.json`)**:
   - Flat JSON objects mapping `"key": "text"`.
   - Strictly enforced key parity: `ar.json` and `en.json` share the exact same key set with zero empty or whitespace-only values.
   - Stored under `assets/ui/i18n/` so they are embedded directly into release builds via `rust-embed` and served over wry custom protocol (`app://localhost/i18n/ar.json`) and loopback browser server with relative URLs.
   - Comprehensive dictionary coverage:
     - Titlebar, header buttons, profile dropdown, navigation tabs, exercise instruction.
     - Controls (font selector label, font size buttons, sound toggle, training language toggle tooltip, theme toggle, settings button).
     - Stats bar labels (time, accuracy, net WPM, gross WPM, correct, errors, rating), WPM units, and rating descriptions.
     - Interactive pace racer labels (target tag, measuring badge, ahead/behind delta tags).
     - Action buttons (repeat, summary/certificate, next) in header and inline completed banner.
     - Dropdown menus: lessons (search placeholder, weak keys button), tests (duration label and 5 timer pills: open, 1m, 2m, 3m, 5m), articles (category names, custom header and custom badge), dictations (empty state prompt, add button, track prefix).
     - Settings modal: title ribbon, subtitle, 4 tabs (trainees, articles, dictations, preferences), form labels, and Preferences tab UI language selector.
     - Curriculum catalog names: all 14 lessons, 4 stages, and 6 tests for **both** training languages (`curriculum.arabic.*` and `curriculum.english.*`) translated into both Arabic and English dictionaries.

3. **UI-Language Setting & Direction (`assets/ui/app.js` & `assets/ui/index.html`)**:
   - Add "Interface language / لغة الواجهة" (`#select-ui-language`) to Settings → Preferences tab with options `ar` («العربية») and `en` («English»).
   - Persist UI language choice in `localStorage.getItem('ui_language')` / `setItem('ui_language', val)` wrapped in `try/catch`.
   - On first launch with no saved preference, initialize UI language via `I18nCore.detectDefaultLanguage(navigator.languages)`.
   - Implement `setUiLanguage(lang)` applying immediate UI update without page reload:
     - Updates `document.documentElement.lang = lang`.
     - Updates `document.documentElement.dir = (lang === 'ar') ? 'rtl' : 'ltr'`.
     - Re-renders all elements with `data-i18n`, `data-i18n-title`, `data-i18n-placeholder`, and `data-i18n-aria-label`.
     - Rebuilds dropdown menus, updates nav labels, stats bar labels, and training language tooltip.
     - Invariant: Keyboard (`#keyboard-view`) and hands dock (`.guide-section`) remain strictly LTR (`dir="ltr"`).
     - Invariant: Exercise text stream (`#text-display`) direction strictly follows the **training** language (`arabic` → RTL, `english` → LTR).

4. **Complete Separation of Interface Text from Training Language (`assets/ui/app.js`)**:
   - Eliminate all ~105 `isEn = (currentLanguage === 'english')` branches in interface text paths.
   - `updateNavLabels`: driven strictly by `t()` and UI language.
   - `getCurriculumStages` and `getCurriculumTests`: map stage/lesson/test IDs to `t('curriculum.' + trainingLang + '...')` using UI language translator.
   - `populateLessonsDropdown`: stage headers, lesson titles, search box placeholder, weak keys button use `t()`.
   - `populateTestsDropdown`: duration header, chips, and test titles use `t()`.
   - `populateArticlesDropdown`: category headers mapped via `t('category.' + catKey)`, custom articles header/badge via `t()`, article titles remain in article's own language.
   - `populateDictationDropdown`: empty state message, add button, track prefix use `t()`.
   - Tooltip for `#btn-toggle-lang`: set via `t('tooltip.switch_training_to_en')` or `t('tooltip.switch_training_to_ar')` depending on active training language, formatted in current UI language.
   - Stats bar units and ratings: `stats.wpm_unit`, `stats.rating_*` rendered in UI language.
   - Pace racer: labels and badges rendered in UI language.

### Rejected Alternative
- **Asynchronous fetch of JSON dictionaries on each language switch without bundling default dictionaries**:
- **Duplicating dictionary strings by hand into a JS file**:
  - *Reason rejected*: Per Reviewer Note 1, `i18n/ar.json` and `i18n/en.json` must be the single source of truth. We load them before DOMContentLoaded/init via relative URLs (`fetch('i18n/ar.json')` and `fetch('i18n/en.json')`), caching the parsed dictionaries in memory. In Node.js / test environments where `fetch` is mocked, tests either provide the dictionaries or read the JSON files directly.

---

## 1.5. Requirement E: Display Formatting of Speed & Accuracy (FEAT-18 Unrounded Float Display Regression Fix)

- **Root Cause**: In FEAT-18, `calculateTypingMetrics` and stored session metrics were switched to raw unrounded numbers to ensure mathematical precision and strict pass threshold comparisons (`net_wpm >= target && accuracy >= 90`). At display sites, raw floating-point numbers (e.g. `16.400277970813065 ك/د` or `28.908964558721333 ك/د`) were rendered directly into the DOM instead of formatted integers.
- **Unified Formatting Helpers in `assets/ui/typing-core.js`**:
  - `TypingCore.formatWpm(x)`: returns a rounded integer (`Math.round(Number(x))`), returning `0` if `x` is null, undefined, NaN, or non-numeric.
  - `TypingCore.formatAccuracy(x)`: returns a rounded integer (`Math.round(Number(x))`), returning `0` if `x` is null, undefined, NaN, or non-numeric.
- **Exhaustive Display Sites in `assets/ui/app.js`**:
  - Stats bar: `#val-net-wpm` and `#val-gross-wpm` (using `formatWpm`), `#val-acc` (using `formatAccuracy`).
  - Summary modal: `#summary-net-wpm`, `#summary-gross-wpm` (using `formatWpm`), `#summary-acc` (using `formatAccuracy`).
  - Trainee profile header & cards: `#user-display-level` / `best_net_wpm` (using `formatWpm`).
  - Analytics modal: Best Net WPM, Average Net WPM, Best Accuracy, Average Accuracy, and all history table rows.
  - Interactive pace racer: `#pace-user-marker-val` and delta badge ahead/behind values.
  - Certificate modal & printable views: Net WPM and Accuracy display rows.
- **Pass Rule Invariant**:
  - `CertificateCore.isPassingSession` continues to compare exact unrounded values (`session.net_wpm >= targetWpm && session.accuracy >= 90`). No math logic is changed.

---

## 2. Files to Create or Change

- `assets/ui/i18n-core.js` *(new)*: Pure i18n core IIFE module providing `createTranslator` and `detectDefaultLanguage`.
- `assets/ui/i18n/ar.json` *(new)*: Flat Arabic UI dictionary (all static text, nav, menus, curriculum names, categories).
- `assets/ui/i18n/en.json` *(new)*: Flat English UI dictionary (identical key set to `ar.json`, no empty values).
- `assets/ui/index.html`:
  - Add `<script src="i18n-core.js"></script>` before `app.js`.
  - Add `data-i18n`, `data-i18n-title`, `data-i18n-placeholder`, `data-i18n-aria-label` to all interface elements.
  - Add "Interface language / لغة الواجهة" selector in Settings -> Preferences (`#select-ui-language`).
- `assets/ui/typing-core.js`:
  - Export `formatWpm(x)` and `formatAccuracy(x)` display helpers in `TypingCore`.
- `assets/ui/app.js`:
  - Initialize `currentUiLanguage`, load i18n dictionaries, create active `t` translator.
  - Add `applyUiTranslations()` and `setUiLanguage(lang)`.
  - Decouple all interface text from `currentLanguage` in `updateNavLabels()`, `getCurriculumStages()`, `getCurriculumTests()`, `populateLessonsDropdown()`, `populateTestsDropdown()`, `populateArticlesDropdown()`, `populateDictationDropdown()`, `updateTrainingLangToggleTooltip()`, `updateStatsDisplay()`, and `updatePaceRacer()` to use `t()` and UI language.
  - Update `toggleLanguage()` so training language toggle does not mutate interface strings; use distinct `isTrainingEn` naming for branches that legitimately depend on training content.
  - Apply `formatWpm` and `formatAccuracy` across all display sites (stats bar, summary modal, user profile pill/list, analytics cards/history table, pace racer, certificate views).
- `tests/js/typing_core.test.js`:
  - Unit tests for `formatWpm` and `formatAccuracy` (16.4 → 16, 28.9 → 29, 29.5 → 30, NaN/null/undefined → 0).
- `tests/js/i18n_core.test.js` *(new)*: Unit tests for `I18nCore` (`createTranslator`, fallback chain, params interpolation, `detectDefaultLanguage`).
- `tests/js/i18n_keys.test.js` *(new)*: Key parity test between `ar.json` and `en.json`, non-empty checks, and static verification that all `data-i18n*` in `index.html` and `t('...')` literals in `app.js` exist in both dictionaries.
- `tests/js/i18n_independence.test.js` *(new)*: Integration test verifying that toggling training language preserves UI text intact, switching UI language updates text and HTML dir immediately, and keyboard/hands remain LTR while exercise text follows training language.
- `tests/js/scripts_load_together.test.js`: Update script list to include `i18n-core.js` and assert `window.I18nCore` is exported.
- `tests/embedded_assets_tests.rs`: Assert `i18n-core.js`, `i18n/ar.json`, and `i18n/en.json` are embedded in Rust binary.
- `feature_list.json`, `progress.md`, `session-handoff.md`: Update task status, evidence, and "How to try it" instructions.

---

## 3. Named Tests to Write (TDD: Red → Green → Refactor)

1. **i18n Core Unit Tests (`tests/js/i18n_core.test.js`)**:
   - `test_create_translator_primary_dict`: returns string from primary dictionary when key exists.
   - `test_create_translator_fallback_dict`: returns string from fallback dictionary when key is missing in primary.
   - `test_create_translator_missing_key_fallback_to_key`: returns the key itself when missing from both dictionaries.
   - `test_create_translator_placeholder_substitution`: replaces single and multiple `{name}` placeholders from params.
   - `test_create_translator_missing_placeholder_retained`: leaves `{missing}` untouched when param is omitted.
   - `test_detect_default_language_arabic_variants`: returns `'ar'` for `['ar']`, `['ar-SA']`, `['AR-EG']`.
   - `test_detect_default_language_english_and_other_variants`: returns `'en'` for `['en']`, `['en-US']`, `['fr-FR']`.
   - `test_detect_default_language_empty_and_invalid`: returns `'en'` for empty array `[]`, `null`, `undefined`, and numbers.

2. **Dictionary Parity & Key Reference Tests (`tests/js/i18n_keys.test.js`)**:
   - `test_i18n_dictionaries_key_parity`: `ar.json` and `en.json` have identical keys in identical count.
   - `test_i18n_dictionaries_no_empty_values`: all values in both dictionaries are non-empty strings.
   - `test_index_html_data_i18n_keys_exist_in_dictionaries`: all `data-i18n*` attributes in `index.html` exist in both dictionaries.
   - `test_app_js_t_calls_exist_in_dictionaries`: all `t('...')` literals extracted from `app.js` exist in both dictionaries.
   - `test_curriculum_keys_all_exist_in_dictionaries`: all 14 Arabic lessons, 4 Arabic stages, 6 Arabic tests, and 14 English lessons, 4 English stages, 6 English tests keys exist in both dictionaries.

3. **UI vs Training Language Independence Tests (`tests/js/i18n_independence.test.js`)**:
   - `test_training_language_toggle_does_not_change_ui_strings_in_arabic_mode`: with UI = ar, toggling training language to English and back leaves all `data-i18n` elements, nav labels, and menu headers unchanged in Arabic.
   - `test_training_language_toggle_does_not_change_ui_strings_in_english_mode`: with UI = en, toggling training language to Arabic and back leaves all `data-i18n` elements, nav labels, and menu headers unchanged in English.
   - `test_switching_ui_language_updates_html_dir_and_ui_text_immediately`: switching UI language to `en` changes `dir="ltr"` and re-renders all UI texts in English immediately; switching back to `ar` sets `dir="rtl"` and Arabic text.
   - `test_keyboard_and_hands_remain_ltr_and_exercise_follows_training_language`: `#keyboard-view` and `.guide-section` retain `dir="ltr"` regardless of UI language, while `#text-display` direction matches training language.
   - `test_ui_language_persisted_in_localstorage`: `setUiLanguage` writes to `localStorage['ui_language']` safely with try/catch.

4. **Requirement E Formatting Tests (`tests/js/typing_core.test.js` & `tests/js/scripts_load_together.test.js`)**:
   - `test_format_wpm_rounds_and_handles_edge_cases`: verifies `TypingCore.formatWpm` maps `16.4002` → `16`, `28.9089` → `29`, `29.5` → `30`, `null`/`undefined`/`NaN` → `0`.
   - `test_format_accuracy_rounds_and_handles_edge_cases`: verifies `TypingCore.formatAccuracy` maps `98.6` → `99`, `89.4` → `89`, `NaN` → `0`.
   - `test_finished_exercise_stats_bar_and_summary_display_no_decimals_in_vm`: simulates exercise completion in VM and asserts `#val-net-wpm`, `#val-gross-wpm`, `#val-acc`, `#summary-net-wpm`, `#summary-gross-wpm`, and `#summary-acc` contain no decimal points.

5. **Integration & Script Loading Tests (`tests/js/scripts_load_together.test.js` & `tests/embedded_assets_tests.rs`)**:
   - `test_all_index_html_scripts_load_in_single_vm_context_without_collision`: updated to verify `i18n-core.js` is loaded and `window.I18nCore` exists.
   - `test_embedded_assets_load` (Rust): asserts `i18n-core.js`, `i18n/ar.json`, and `i18n/en.json` are embedded.

---

## 4. Steps in Order

1. **Step 1: TDD Red Phase — Tests**:
   - Write `tests/js/i18n_core.test.js` and `tests/js/i18n_keys.test.js`.
   - Run `node --test tests/js/i18n_core.test.js` and record failing Red output (module missing).
2. **Step 2: Implement i18n Core & Dictionaries**:
   - Implement `assets/ui/i18n-core.js` with `createTranslator` and `detectDefaultLanguage`.
   - Create `assets/ui/i18n/ar.json` and `assets/ui/i18n/en.json` with all required keys and identical key sets.
   - Run `node --test tests/js/i18n_core.test.js` and `node --test tests/js/i18n_keys.test.js` (Green).
3. **Step 3: HTML Static Keys & UI Language Setting**:
   - Add `<script src="i18n-core.js"></script>` to `assets/ui/index.html`.
   - Annotate all static text in `index.html` with `data-i18n*` attributes.
   - Add UI Language selector in Settings → Preferences.
4. **Step 4: Integrate i18n in `app.js`**:
   - Initialize `currentUiLanguage` and `t()`.
   - Implement `applyUiTranslations()` and `setUiLanguage()`.
   - Decouple `updateNavLabels()`, `getCurriculumStages()`, `getCurriculumTests()`, dropdowns, stats bar, pace racer, and toggle tooltip from training language.
5. **Step 5: TDD Independence Test**:
   - Write `tests/js/i18n_independence.test.js` and update `tests/js/scripts_load_together.test.js`.
   - Run all Node.js tests (`node --test tests/js`).
6. **Step 6: Rust Embedding & Verification**:
   - Update `tests/embedded_assets_tests.rs`.
   - Run `cargo build --release && cargo test --all-targets` and verify clippy.
7. **Step 7: Manual Verification**:
   - Launch release binary in real WebView2 with clean temporary APPDATA/LOCALAPPDATA.
   - Verify UI language switching to English (page LTR, menus English, training Arabic), switching training to English with UI Arabic (menus stay Arabic), and completing a lesson without errors.
8. **Step 8: Documentation & Report**:
   - Update `feature_list.json`, `progress.md`, `session-handoff.md`.
   - Write final report `.maestro/reports/task-011.done.md`.
