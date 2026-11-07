# Plan: FEAT-22 (Task 014) — Bilingual UI Part 2: Mirrored Layout, English Fonts, Trainee Menu, Remaining Dialogs & App Icon

## 1. Approach & Rejected Alternative

### Chosen Approach
1. **Mirrored Layout (Requirement A)**:
   - **Logical CSS Properties**:
     - Replace physical direction properties in `assets/ui/style.css` (`left`, `right`, `margin-left/right`, `padding-left/right`, `border-left/right`, `text-align: left/right`) with CSS logical properties (`inset-inline-start/end`, `margin-inline-start/end`, `padding-inline-*`, `border-inline-*`, `text-align: start/end`, `inset: 0`).
     - Align dropdowns/popovers to stay within the viewport in both directions:
       - `.user-dropdown`: `inset-inline-end: 0;` (aligns with the end of `.fluent-titlebar`, opening towards the inline-start, staying inside the window in both RTL and LTR).
       - `.nav-dropdown`: `inset-inline-start: 0;` (aligns with the start of `.fluent-nav .nav-tabs`, opening towards the inline-end, staying inside the window in both RTL and LTR).
     - Directional icons:
       - Directional arrows and chevrons flip in LTR (`[dir="ltr"] .directional-flip { transform: scaleX(-1); }`, applied to `#btn-modal-next svg`, etc.).
   - **Strict Allow-List & Static Scanner**:
     - Allow-list for `style.css` physical direction rules with explicit documented reasons:
       1. `.key .key-sub { left: 4px; }`: physical keyboard keys remain strictly LTR hardware arrangement (FEAT-09/19).
       2. `#keyboard-view`, `.keyboard-card`, `.guide-section` LTR rules: hardware guide layout invariance.
       3. `#text-display` direction/alignment: follows active training language text stream.
       4. `.cert-watermark { left: 50%; transform: translate(-50%, -50%); }`: coordinate centering for watermark.
       5. `.fluent-slider:before { left: 3px; }`: toggle switch thumb coordinate.
     - Static test `tests/js/layout_mirror.test.js`:
       - Scans `assets/ui/style.css` for any physical `left|right` direction properties and fails if any non-allow-listed rule exists.

2. **UI & Exercise Fonts (Requirement B)**:
   - **UI Font**:
     - In `assets/ui/style.css`:
       - `html[lang="ar"], html[dir="rtl"] { --font-ui: 'Cairo', 'Almarai', Tahoma, sans-serif; }`
       - `html[lang="en"], html[dir="ltr"] { --font-ui: "Segoe UI Variable", "Segoe UI", system-ui, sans-serif; }`
       - `body { font-family: var(--font-ui); }`
     - Uses Windows built-in system fonts for English UI without bundling new font files.
   - **Exercise Text Font**:
     - Follows the active **training** language:
       - Arabic training: lists Arabic fonts (Cairo, Amiri, Almarai, Tajawal).
       - English training: lists English fonts (Segoe UI Variable, Segoe UI, Consolas).
     - Separate persistence:
       - Arabic choice saved in `localStorage.setItem('font_ar', val)` (default: "Cairo").
       - English choice saved in `localStorage.setItem('font_en', val)` (default: "Segoe UI Variable").
       - Both wrapped in `try/catch`.
     - Settings Preferences tab includes the exercise font selector (`#select-exercise-font`), bidirectionally synchronized with the header font selector (`#font-family-select`).
     - Dynamically repopulated and restored on training language switch or UI change.

3. **Professional Trainee Menu (Requirement C)**:
   - **Pure Initials Helper in `assets/ui/typing-core.js`**:
     - `TypingCore.getInitials(name)`:
       - Trims input and splits on whitespace (`\s+`).
       - Extracts the first Unicode code point (using `Array.from(word)[0]`) of each of the first two words.
       - Latin letters upper-cased (`c.toUpperCase()`).
       - One word -> returns its single initial character.
       - Empty, blank, null, undefined, or non-string -> returns `"?"`.
       - Fully handles Unicode Arabic and Latin ("Saleh Osman" -> "SO", "سارة أحمد علي" -> "سأ", "  maria  " -> "M", "" -> "?").
   - **Header Card**:
     - Round avatar with the active trainee's initials.
     - Full trainee name (truncated with ellipsis, full name in `title`).
     - Level chip (`formatLevel(p.level)`).
     - Stats subtitle: "Target X WPM · Best Y WPM" ("—" when 0 sessions).
   - **Trainees List**:
     - Round avatar with initials per trainee.
     - Name with ellipsis and full name in `title`.
     - Level chip.
     - Best speed in an aligned column ("—" when 0 sessions).
     - Active checkmark `✓` and `.active-user` highlight on active row.
   - **Menu Actions Section**:
     - Below a clean divider, four action items in consistent order with icons at inline-start and unclipped labels:
       1. Add trainee (`users.action_add`: "إضافة متدرب" / "Add trainee", `openAddUserModal()`)
       2. Manage trainees (`users.action_manage`: "إدارة المتدربين" / "Manage trainees", `openSettingsModal('trainees')`)
       3. Performance log (`users.action_performance`: "سجل الأداء" / "Performance log", opens analytics modal and focuses session history)
       4. Analytics (`users.action_analytics`: "التحليلات البيانية" / "Analytics", opens analytics modal)
   - **Accessibility & Alignment**:
     - Keyboard navigation: Escape closes dropdown, ArrowDown/ArrowUp moves focus, Enter triggers action/selection.
     - Closes cleanly when clicking outside.

4. **Dynamic String Translation & CSP Hardening (Requirement D)**:
   - **Complete i18n via `t()`**:
     - Route all dynamic interface strings across `app.js`, `certificate-core.js`, and `dictation-core.js` through `t()`:
       - Summary modal: pass/fail evaluations, rating titles, button labels.
       - Analytics: stat labels, empty history notice, chart axis titles.
       - Settings: validation notices, delete confirmation texts, success alerts.
       - Trainee management: cards rendered in `dictation-core.js` with localized action buttons ("تدرب الآن" / "Practice", "حذف" / "Delete", "المتدرب الحالي" / "Current Trainee").
       - Certificates: certificate titles, stage labels, achievement lines (certificate text follows the UI language).
       - Dictation errors: `ERR_TITLE_TOO_SHORT`, `ERR_TEXT_TOO_SHORT`, `ERR_INVALID_LANGUAGE`, `ERR_AUDIO_TOO_LARGE`, microphone failure alerts.
       - Game overlay: score, wave, out of lives, game over alert.
       - Confirmations: trainee/article/dictation delete prompt strings.
     - User-generated data (trainee names, custom article/dictation texts) and exercise text are untouched.
   - **CSP Hardening & Inline Handlers Removal**:
     - Remove all 55 inline event handlers (`onclick`, `onchange`, etc.) from `assets/ui/index.html`.
     - Bind all event handlers via `addEventListener` in `app.js` during initialization.
     - Drop `'unsafe-inline'` from `script-src` in `index.html` CSP meta:
       `<meta http-equiv="Content-Security-Policy" content="default-src 'self' app:; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' app:; img-src 'self' data:; media-src 'self' blob: app:; connect-src 'self' app:;">`
       (Document why `style-src` retains `'unsafe-inline'`: required for dynamic JavaScript styling such as `element.style.display` and `element.style.fontFamily`).
   - **Extended Held-Out Style Rule Test**:
     - In `tests/js/i18n_independence.test.js`: with UI = en, opens each modal (Settings all tabs, Analytics, Summary, Certificate, Add Trainee) and asserts zero Arabic characters exist in any interface element.

5. **App Icon & Window Title Bar (Requirement F)**:
   - Editable SVG icon created at `assets/icon/keyboard-icon.svg`: Fluent keyboard icon, clear at 16×16, legible on both light and dark backgrounds.
   - Update `generate_icon.ps1`:
     - Eliminate hardcoded `F:\` paths (resolve paths relative to `$PSScriptRoot`).
     - Generate multi-resolution `assets/ui/app.ico` with full icon directory containing 16, 20, 24, 32, 48, 64, and 256 sizes.
     - Generate `assets/ui/app.png` (256×256).
   - In `src/ui/window.rs`:
     - Set window icon on Tao `WindowBuilder` using `tao::platform::windows::IconExtWindows::from_resource(1, None)` on Windows, matching the winres resource ID.
   - In `assets/ui/index.html`:
     - Add `<link rel="icon" href="app.png">` in `<head>` to eliminate WebView2 404 on `favicon.ico`.

### Rejected Alternative
- **Alternative**: Translating dialogs and mirroring dropdowns by dynamically computing absolute pixel offsets in JavaScript on every window resize and language toggle.
- **Reason rejected**: JavaScript-driven layout flipping causes visual layout shift (CLS), jank, and depends on execution timing. CSS logical properties (`inset-inline-start/end`, `margin-inline-*`) provide immediate, native browser mirroring without JavaScript overhead or reflow penalties.

---

## 2. Files to Create or Change

1. `assets/icon/keyboard-icon.svg` (Create):
   - Editable vector SVG source for the modern Fluent keyboard icon.
2. `generate_icon.ps1` (Modify):
   - Update to use relative paths without hardcoded drive letters.
   - Generate multi-size `app.ico` (16, 20, 24, 32, 48, 64, 256) and `app.png` from the SVG/chassis.
3. `assets/ui/app.ico` and `assets/ui/app.png` (Regenerate):
   - Multi-resolution icon for Windows executable, titlebar, taskbar, and installer.
4. `src/ui/window.rs` (Modify):
   - Set window icon on Tao `WindowBuilder` via `IconExtWindows::from_resource(1, None)` on Windows.
5. `assets/ui/index.html` (Modify):
   - Add `<link rel="icon" href="app.png">`.
   - Update CSP meta to drop `'unsafe-inline'` from `script-src`.
   - Remove all inline `onclick`, `onchange`, and other event handler attributes.
   - Add exercise font selector in Settings Preferences tab.
   - Update trainee dropdown markup for the new header, list, and unclipped action items.
6. `assets/ui/style.css` (Modify):
   - Replace physical direction properties with logical properties (`inset-inline-*`, `margin-inline-*`, `padding-inline-*`, `border-inline-*`, `text-align: start/end`, `inset: 0`).
   - Define `--font-ui` per language (`Cairo` for `ar`, `"Segoe UI Variable", "Segoe UI", system-ui, sans-serif` for `en`).
   - Style the new trainee dropdown header, avatar, initials, and unclipped action items.
   - Add `.directional-flip` rules for icons in LTR.
7. `assets/ui/typing-core.js` (Modify):
   - Implement `TypingCore.getInitials(name)`.
8. `assets/ui/certificate-core.js` (Modify):
   - Update certificate titles and labels to accept and follow the active UI language translator `t`.
9. `assets/ui/dictation-core.js` (Modify):
   - Update `renderCustomDictationRowHtml`, `renderCustomArticleRowHtml`, and `renderTraineeCardHtml` to accept and use `t()` for all action buttons and labels.
10. `assets/ui/app.js` (Modify):
    - Bind all UI event listeners via `setupEventListeners()` using `addEventListener`.
    - Implement exercise font picker logic with separate `font_ar` and `font_en` persistence.
    - Implement the trainee menu rendering with initials avatars, "—" for 0 WPM, and unclipped actions.
    - Route all dynamic strings through `t()`.
11. `assets/ui/i18n/ar.json` & `assets/ui/i18n/en.json` (Modify):
    - Add matching parity keys for all new dynamic strings, trainee menu actions, font names, dialog messages, and confirmations.
12. `tests/js/layout_mirror.test.js` (Create):
    - Static CSS scanner asserting zero unapproved physical `left|right` direction properties in `style.css`.
    - Error path test verifying detection of injected physical direction property.
13. `tests/js/typing_core.test.js` (Modify):
    - Unit tests for `TypingCore.getInitials(name)` with all required examples and edge cases.
    - Error path test for invalid inputs (null, undefined, numbers, empty).
14. `tests/js/i18n_independence.test.js` (Modify):
    - Extended held-out dialog inspection: open each dialog in UI=en and verify zero Arabic interface text.
    - Tests for UI and exercise font selection and persistence (`font_ar`, `font_en`).
    - Error path tests for untranslated strings in opened dialogs.
15. `tests/window_icon_tests.rs` (Create or update Rust integration tests):
    - Verify window icon resource binding and `<link rel="icon" href="app.png">` in `index.html`.
16. Documentation & State:
    - `feature_list.json`
    - `progress.md`
    - `session-handoff.md`
    - `.maestro/reports/task-014.done.md` (written LAST).

---

## 3. Tests to Write

### Requirement Tests
1. `test_typing_core_get_initials_handles_arabic_latin_and_edge_cases` (`tests/js/typing_core.test.js`):
   - Verifies "Saleh Osman" -> "SO", "سارة أحمد علي" -> "سأ", "  maria  " -> "M", single word "Ali" -> "A", "أحمد" -> "أ".
2. `test_typing_core_get_initials_error_path_invalid_inputs` (`tests/js/typing_core.test.js`):
   - Verifies empty string `""`, whitespace only `"   "`, null, undefined, and non-string inputs return `"?"`.
3. `test_style_css_contains_no_unauthorized_physical_direction_rules` (`tests/js/layout_mirror.test.js`):
   - Parses `assets/ui/style.css` and asserts zero physical `left|right` properties outside the documented allow-list.
4. `test_layout_mirror_static_scanner_error_path_detects_injected_physical_rule` (`tests/js/layout_mirror.test.js`):
   - Injects unapproved physical property (e.g. `margin-left: 12px;`) and verifies scanner fails with selector and line.
5. `test_ui_font_follows_ui_language_and_exercise_font_follows_training_language` (`tests/js/i18n_independence.test.js`):
   - Verifies UI font uses Segoe UI Variable in English and Cairo in Arabic.
   - Verifies separate `localStorage` persistence for `font_ar` and `font_en`.
6. `test_trainee_menu_renders_initials_avatar_clean_ellipsis_and_unclipped_actions` (`tests/js/i18n_independence.test.js`):
   - Verifies trainee header contains avatar with initials, target/best stats ("—" when 0), active checkmark, and exact four actions in order.
7. `test_all_dialogs_have_zero_arabic_when_ui_english` (`tests/js/i18n_independence.test.js`):
   - Opens Settings (all tabs), Analytics, Summary, Certificate, and Add Trainee under UI=en and verifies zero Arabic interface text.
8. `test_index_html_has_zero_inline_event_handlers_and_csp_drops_unsafe_inline_script` (`tests/js/i18n_keys.test.js`):
   - Verifies `index.html` contains zero `on*=` inline handlers and CSP `script-src` contains `'self'` without `'unsafe-inline'`.
9. `test_app_icon_link_tag_and_window_icon_resource` (`tests/js/i18n_keys.test.js` & Rust test):
   - Verifies `<link rel="icon" href="app.png">` exists in `index.html` and Tao `WindowBuilder` binds icon resource.

### Error Path Tests
10. `test_dialog_scanner_error_path_flags_untranslated_arabic_in_modals` (`tests/js/i18n_independence.test.js`):
    - Injects Arabic string into a modal under UI=en and asserts scanner correctly detects and fails.
11. `test_exercise_font_storage_error_path_tolerates_corrupted_local_storage` (`tests/js/i18n_independence.test.js`):
    - Simulates throwing `localStorage` and asserts font manager falls back gracefully to defaults without crashing.

---

## 4. Steps in Order

1. **Plan Checkpoint**:
   - Submit `.maestro/plans/FEAT-22.md` via `maestro_checkpoint` and await reviewer verdict (`APPROVED`).
2. **Branch**:
   - Confirm branch `feature/FEAT-22` is active and clean.
3. **App Icon & Window Title Bar (Requirement F)**:
   - Create `assets/icon/keyboard-icon.svg`.
   - Update `generate_icon.ps1` to eliminate hardcoded paths and generate multi-resolution `app.ico` and `app.png`.
   - Execute `generate_icon.ps1` to regenerate `assets/ui/app.ico` and `assets/ui/app.png`.
   - Add `<link rel="icon" href="app.png">` in `assets/ui/index.html`.
   - In `src/ui/window.rs`, set window icon via `tao::platform::windows::IconExtWindows::from_resource(1, None)`.
   - Verify compilation and icon tests.
4. **Pure Initials Helper (Requirement C TDD)**:
   - Red: Write unit and error path tests for `TypingCore.getInitials(name)` in `tests/js/typing_core.test.js`.
   - Green: Implement `TypingCore.getInitials(name)` in `assets/ui/typing-core.js`.
   - Refactor: Clean up and ensure all tests pass.
5. **Mirrored Layout & Direction Rules (Requirement A TDD)**:
   - Red: Write static scanner test in `tests/js/layout_mirror.test.js`.
   - Green: Refactor `assets/ui/style.css` replacing physical direction properties with logical ones and documenting allow-list.
   - Refactor: Align `.user-dropdown` and `.nav-dropdown`, flip directional icons.
6. **Fonts (Requirement B TDD)**:
   - Red: Write font tests in `tests/js/i18n_independence.test.js`.
   - Green: Update `style.css` for `--font-ui` per language. Add exercise font selector in Settings and sync with header font picker in `app.js` with separate `font_ar` and `font_en` storage.
   - Refactor: Verify font updates on training language toggle.
7. **Trainee Menu Modernization (Requirement C TDD)**:
   - Red: Write DOM structure tests for the modernized trainee menu in `tests/js/i18n_independence.test.js`.
   - Green: Implement new trainee menu header, avatars with initials, aligned columns, "—" for 0 WPM, and 4 unclipped actions in `app.js`.
   - Refactor: Add keyboard navigation (Esc, Arrow keys, Enter).
8. **Remaining Translations & CSP Hardening (Requirement D TDD)**:
   - Red: Write extended dialog zero-Arabic tests and CSP tests.
   - Green: Remove all inline event handlers from `index.html` and bind via `addEventListener` in `app.js`.
   - Green: Drop `'unsafe-inline'` from `script-src` in `index.html` CSP.
   - Green: Wrap dynamic strings in `app.js`, `certificate-core.js`, and `dictation-core.js` with `t()`.
   - Green: Update `ar.json` and `en.json` dictionaries to maintain 100% key parity.
   - Refactor: Clean up event listener registration.
9. **Verification**:
   - Run `node --test tests/js/*.test.js`.
   - Run `cargo build --release && cargo test --all-targets`.
   - Run `cargo clippy --all-targets`.
   - Launch release binary with isolated temp profile, verify in WebView2, measure `getBoundingClientRect` for trainee menu and nav dropdowns in both languages, take screenshots.
10. **State & Final Report**:
    - Update `feature_list.json` with status passing and verification evidence (never set review).
    - Update `progress.md` with detailed accomplishments and decisions.
    - Update `session-handoff.md` with "How to try it".
    - Write `.maestro/reports/task-014.done.md` LAST.
