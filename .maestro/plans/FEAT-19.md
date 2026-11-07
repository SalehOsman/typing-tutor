# Plan: FEAT-19 (Task 013) — Bilingual UI Fix Round 1: Complete Main-Screen and index.html Translation

## 1. Approach & Rejected Alternative

### Chosen Approach
1. **Complete Main Screen Translation (Finding 1 & Acceptance Criteria 1 & 3)**:
   - **Titlebar & Document Title**:
     - `en.json`: `"app.title": "Typing Tutor"`, `"titlebar.title": "Typing Tutor"`, `"settings.preferences.ui_language_title": "Interface language:"`.
     - `ar.json`: `"app.title": "مدرب الطباعة"`, `"titlebar.title": "مدرب الطباعة"`, `"settings.preferences.ui_language_title": "لغة الواجهة:"`.
     - Update `assets/ui/index.html`: `<span data-i18n="titlebar.title">مدرب الطباعة</span>`.
   - **Default Exercise Title & Instruction**:
     - Add `data-i18n="curriculum.default_exercise_title"` to `#exercise-title`.
     - Key in `ar.json`: `"الدرس 1: تمرين تفاعلي"` (or catalog title).
     - Key in `en.json`: `"Lesson 1: Interactive Exercise"` (or catalog title).
     - Implement `updateExerciseHeader()` in `assets/ui/app.js` and call it in `setUiLanguage()` so the current exercise title and instruction always render in the active UI language.
   - **Hand Guide Section**:
     - In `assets/ui/index.html`:
       - Left card header: `data-i18n="guide.hand_left"` («اليد اليسرى» / "Left Hand"), `data-i18n="guide.tag_left"` («(L) يسار» / "(L) Left").
       - Right card header: `data-i18n="guide.hand_right"` («اليد اليمنى» / "Right Hand"), `data-i18n="guide.tag_right"` («(R) يمين» / "(R) Right").
       - Dock finger column labels: `data-i18n="guide.pinky"` («خنصر» / "Pinky"), `data-i18n="guide.ring"` («بنصر» / "Ring"), `data-i18n="guide.middle"` («وسطى» / "Middle"), `data-i18n="guide.index"` («سبابة» / "Index"), `data-i18n="guide.thumb"` («إبهام» / "Thumb").
       - Dock column hover titles: `data-i18n-title="guide.l_pinky_title"` .. `data-i18n-title="guide.r_pinky_title"`.
       - Initial badges: `badge-left-finger` starts with `"-"`, `badge-right-finger` has `data-i18n="guide.initial_badge_right"` («خنصر أيمن» / "Right Pinky").
     - In `assets/ui/app.js`:
       - Update `updateVisualGuide()` to translate active finger name (`t('guide.finger_' + info.finger)`: «الخنصر» / "Pinky", etc.) and space symbol (`t('guide.space')`: «مسافة» / "Space").
       - Call `updateVisualGuide()` inside `setUiLanguage()`.
   - **Level Names**:
     - Dictionaries: `level.beginner` («مبتدئ» / "Beginner"), `level.intermediate` («متوسط» / "Intermediate"), `level.advanced` («متقدم» / "Advanced").
     - Implement pure `formatLevel(level)` helper in `assets/ui/app.js` mapping Arabic/English levels to active UI language via `t('level.' + key)`.
     - Apply to `#user-display-level` (with `data-i18n="level.beginner"`), `#users-list-container` (dropdown), and trainee management cards.
     - Trainee's own name is user data and is not translated; default built-in trainee name uses `data-i18n="users.default_name"` («المتدرب» / "Trainee").
   - **Stats Bar & Pace Racer**:
     - Key `stats.rating_ready`, `stats.default_wpm` («0 ك/د» / "0 WPM"), `pace.target_default`, `pace.measuring` («جاري القياس...» / "Measuring..."), updating immediately when `setUiLanguage` runs.

2. **Full `index.html` Static i18n & Rebuild Cleanup (Finding 2 & Acceptance Criteria 2)**:
   - Delete stale static markup that JS dynamically rebuilds:
     - `#dropdown-lessons`: remove static 14 lesson items.
     - `#dropdown-tests`: remove static 6 test items.
     - `#dropdown-articles`: remove static 7 article items.
   - Add matching `data-i18n`, `data-i18n-title`, `data-i18n-placeholder`, and `data-i18n-aria-label` attributes to every remaining static Arabic text node and attribute across `assets/ui/index.html` (including modal dialogs: summary, certificate, analytics, settings, add user, words war).
   - Ensure 100% dictionary key parity between `assets/ui/i18n/ar.json` and `assets/ui/i18n/en.json` with zero empty values.

3. **Exact Rule Checker & Independence Tests**:
   - In `tests/js/i18n_keys.test.js`: parse `assets/ui/index.html` and assert that outside `#keyboard-view` and `#text-display`, zero unkeyed Arabic text nodes or attributes exist, failing with a detailed list of offenders.
   - In `tests/js/i18n_independence.test.js`: execute VM sandbox with UI = en; verify that after init, zero Arabic characters remain in header, nav, stats bar, guide section, and exercise header.

### Rejected Alternative
- **Imperatively translating main screen elements with string replacements inside `setUiLanguage` without adding `data-i18n*` attributes to `index.html`**:
  - *Reason rejected*: Fails acceptance criterion 2, creates redundant code paths, and causes layout flash before scripts execute. Declarative `data-i18n*` keys ensure clean decoupling and pass the static HTML audit.

---

## 2. Files to Create or Change

1. `assets/ui/index.html`:
   - Delete stale static lesson, test, and article dropdown items.
   - Add `data-i18n*` attributes to all remaining static Arabic text nodes, titles, and placeholders.
2. `assets/ui/app.js`:
   - Update `setUiLanguage` to call `updateExerciseHeader()` and `updateVisualGuide()`.
   - Update `updateVisualGuide()` to render active finger badges using `t()`.
   - Implement `formatLevel()` and wire into `renderUserHeader()` and `populateUsersDropdown()`.
3. `assets/ui/i18n/ar.json` & `assets/ui/i18n/en.json`:
   - Update `app.title`, `titlebar.title`, and `settings.preferences.ui_language_title` per acceptance criterion 3.
   - Add all missing parity keys for hand guide, finger names, level names, modal dialogs, and game overlay.
4. `tests/js/i18n_keys.test.js`:
   - Add `test_index_html_no_unkeyed_arabic_text_or_attributes` parsing `index.html` and listing any offenders outside `#keyboard-view` and `#text-display`.
   - Add error path test `test_index_html_unkeyed_arabic_error_path_detects_injected_offenders`.
   - Add dictionary parity tests for titlebar, settings title, hand guide, and level keys.
5. `tests/js/i18n_independence.test.js`:
   - Add `test_main_screen_has_zero_arabic_text_when_ui_english` testing header, nav, stats bar, guide section, and exercise header.
   - Add error path test `test_main_screen_error_path_flags_untranslated_arabic_node`.
   - Add `test_finger_badge_and_level_translations_in_both_languages`.
6. Documentation & State:
   - `feature_list.json`
   - `progress.md`
   - `session-handoff.md`
   - `.maestro/reports/task-013.done.md` (written as the very last step).

---

## 3. Tests to Write

### Requirement Tests
1. `test_index_html_no_unkeyed_arabic_text_or_attributes` (`tests/js/i18n_keys.test.js`):
   - Parses `assets/ui/index.html` via DOM/tokenizer.
   - Verifies zero unkeyed Arabic text nodes and zero unkeyed Arabic `title`, `placeholder`, or `aria-label` attributes exist outside `#keyboard-view` and `#text-display`.
2. `test_i18n_dictionaries_titlebar_and_settings_title_parity` (`tests/js/i18n_keys.test.js`):
   - Verifies exact values: `en.json` has `app.title: "Typing Tutor"`, `titlebar.title: "Typing Tutor"`, `settings.preferences.ui_language_title: "Interface language:"`; `ar.json` has `"مدرب الطباعة"` and `"لغة الواجهة:"`.
3. `test_main_screen_has_zero_arabic_text_when_ui_english` (`tests/js/i18n_independence.test.js`):
   - Initializes sandbox with UI = en.
   - Asserts zero Arabic characters (`/[\u0600-\u06FF]/`) in header, nav tabs, stats bar, hand guide cards, finger dock, and exercise header.
4. `test_finger_badge_and_level_translations_in_both_languages` (`tests/js/i18n_independence.test.js`):
   - Verifies `formatLevel` and finger badge update to English labels ("Beginner", "Pinky", "Space") under UI=en and Arabic labels ("مبتدئ", "الخنصر", "مسافة") under UI=ar.

### Error Path Tests
5. `test_index_html_unkeyed_arabic_error_path_detects_injected_offenders` (`tests/js/i18n_keys.test.js`):
   - Injects unkeyed Arabic text and attribute into HTML snippets and verifies scanner flags them as failures with exact line and tag.
6. `test_main_screen_error_path_flags_untranslated_arabic_node` (`tests/js/i18n_independence.test.js`):
   - Verifies that if an Arabic string remains in a container, the assertion helper properly detects and fails with the node ID and text.

---

## 4. Execution Steps

1. **Plan & Checkpoint**:
   - Submit plan via `maestro_checkpoint(kind: "plan", project: "F:\\arabictyping", task_id: "013")` and wait for `APPROVED`.
2. **Step 1 (Red)**:
   - Add new tests in `tests/js/i18n_keys.test.js` and `tests/js/i18n_independence.test.js`.
   - Run `node --test tests/js` and verify tests fail for current unkeyed nodes and main screen Arabic texts.
3. **Step 2 (Green - Dictionaries & HTML Markup)**:
   - Update `assets/ui/i18n/ar.json` and `assets/ui/i18n/en.json` with 100% key parity.
   - In `assets/ui/index.html`: remove stale static dropdown items and add `data-i18n*` attributes to all remaining static Arabic text/attributes.
4. **Step 3 (Green - Application Logic)**:
   - Update `assets/ui/app.js`: wire `updateExerciseHeader()`, update `updateVisualGuide()` finger badge translation, implement `formatLevel()`, and call them in `setUiLanguage()`.
   - Run `node --test tests/js` to confirm all tests turn green.
5. **Step 4 (Refactor & Full Verification)**:
   - Run `cargo test --all-targets` (verifying Rust suites + Node test suite).
   - Run `cargo build --release`.
   - Run `cargo clippy --all-targets` (confirm zero new warnings).
6. **Step 5 (Manual Verification in Real WebView2)**:
   - Launch `target/release/typing-tutor.exe` with isolated temp `APPDATA`/`LOCALAPPDATA`.
   - Inspect main screen with UI = en: confirm zero visible Arabic text outside user name, keyboard labels, and exercise stream.
7. **Step 6 (Documentation & State)**:
   - Update `feature_list.json` evidence.
   - Append execution log to `progress.md`.
   - Update "How to try it" in `session-handoff.md`.
8. **Step 7 (Final Report)**:
   - Write `.maestro/reports/task-013.done.md` following `.maestro/report-template.md` as the very last step.
