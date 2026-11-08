# Session Handoff - مدرب الطباعة (Arabic Typing Tutor)

## Quality Gate Verification (FEAT-24: New curriculum part 1 — format, beginner lessons, content checker, Arabic symbol map)
- **Branch**: `feature/FEAT-24` (active; never merged to main)
- **Node.js Test Suite**: 178/178 tests passing (100% green) across all test suites in `tests/js/` (14 new tests added in `curriculum_checker.test.js` and `curriculum_wiring.test.js`).
- **Rust Test Suite**: 158/158 tests passing (100% green) across all 29 test suites (`cargo test --all-targets`).
- **Release Binary**: Standalone optimized executable built cleanly at `target/rel/release/typing-tutor.exe`.
- **Clippy**: 0 errors, 15 pre-existing warnings (0 new warnings) on `cargo clippy`.
- **Real App Verification**: Real WebView2 manual launch with temp APPDATA/LOCALAPPDATA verified.

### How to Try It
```powershell
# 1. Run all Node.js unit and curriculum checker tests
node --test tests/js/*.test.js

# 2. Run all Rust unit and integration tests
cargo test --all-targets

# 3. Test CLI headless runner with Arabic Lesson 1
cargo run --bin cli -- --lesson 1 --level beginner --lang arabic --dry-run

# 4. Test CLI headless runner with English Lesson 1
cargo run --bin cli -- --lesson 1 --level beginner --lang english --dry-run

# 5. Launch release binary with isolated clean AppData
$env:APPDATA = "$env:TEMP\TypingTutor_Curriculum_AppData"
$env:LOCALAPPDATA = "$env:TEMP\TypingTutor_Curriculum_LocalAppData"
.\target\rel\release\typing-tutor.exe
```

In the GUI:
1. **Curriculum Menu Exploration**:
   - Click "الدروس" (Lessons) in the top nav bar: 20 Arabic beginner lessons are grouped into 7 distinct units (`intro`, `home-row`, `top-row`, `bottom-row`, `shift-symbols`, `numbers`, `review`).
   - Switch training language to English: 20 English beginner lessons are grouped into the identical 7 units.
2. **Keyboard Special Keys & Digit Row**:
   - With UI = English, observe that on-screen special keys display English labels ("Backspace", "Tab", "Caps", "Enter", "Shift", "Space") while letter keys follow the training language.
   - With UI = Arabic, special keys display Arabic labels ("مسح", "مفتاح المسافة", etc.).
   - Arabic digit row displays Latin digits `1 2 3 4 5 6 7 8 9 0` matching Spec §11 Decision 1.
3. **Lesson 1 & Level Test Progression**:
   - Type Lesson 1 to completion. Stages advance seamlessly with Enter (`\n`).
   - Open Tests dropdown and start Beginner Level Test. Complete the test to view the results.

---

## Quality Gate Verification (FEAT-23: Header Font Picker Readable in Dark Mode)
- **Branch**: `feature/FEAT-23` (active; never merged to main)
- **Node.js Test Suite**: 164/164 tests passing (100% green) across all 9 suites in `tests/js/` (5 new tests in `font_picker_theme.test.js`).
- **Rust Test Suite**: 158/158 tests passing (100% green) across all 29 test suites (`cargo test --all-targets`).
- **Release Binary**: Standalone optimized executable built cleanly at `target/release/typing-tutor.exe`.
- **Clippy**: 0 errors, 15 pre-existing warnings (0 new warnings) on `cargo clippy --all-targets`.
- **Real App Verification**: Real WebView2 CDP manual verification with temp APPDATA/LOCALAPPDATA:
  1. Font option background in light mode: `rgba(255, 255, 255, 0.85)` / text: `rgb(31, 31, 31)`
  2. Font option background in dark mode: `rgba(32, 32, 32, 0.9)` / text: `rgb(240, 240, 240)`
  3. Closed control in header remains transparent: `rgba(0, 0, 0, 0)`
  4. Native `color-scheme` correctly set per `[data-theme]`: `light` and `dark`
  5. Other selects (`.pref-select`, `.dictation-speed-select`, `.form-group select`), inputs, and scrollbars retain their appearance in light mode with 0 regressions.
  6. Screenshot captured in dark mode at `C:\Users\saleh\.gemini\antigravity\brain\a841424f-2696-4bbf-a763-a0602144cbb0\font-picker-dark-mode.png`.

### How to Try It
```powershell
# 1. Run all Node.js unit and integration tests
node --test tests/js/*.test.js

# 2. Run all Rust unit and integration tests
cargo test --all-targets

# 3. Launch release binary with isolated clean AppData
$env:APPDATA = "$env:TEMP\TypingTutor_Test_AppData"
$env:LOCALAPPDATA = "$env:TEMP\TypingTutor_Test_LocalAppData"
.\target\release\typing-tutor.exe
```

In the GUI:
1. **Dark Mode Font Picker Popup**:
   - Click the Moon icon in the header (or Settings -> Preferences) to switch to Dark Mode.
   - Click the Font Picker dropdown (`#font-family-select`) in the header (labelled "الخط:" / "Font:").
   - Notice the dropdown options list now displays on a dark themed background (`rgba(32, 32, 32, 0.9)`) with clear, legible white text (`#f0f0f0`), completely eliminating the white-on-white invisible text issue.
   - The closed font picker in the header continues to display with its seamless transparent background.
2. **Light Mode Verification**:
   - Toggle back to Light Mode (Sun icon).
   - Click the Font Picker dropdown: options display on a crisp light background (`rgba(255, 255, 255, 0.85)`) with dark text (`#1f1f1f`).
   - Notice all other dropdowns (such as the 6 `.pref-select` controls in Settings) and text inputs continue to display with their expected light styling.

---

## Quality Gate Verification (FEAT-21: Task 016 Round 1 Fixes — Speed Control, Visible Dialogs, Game Input)
- **Branch**: `feature/FEAT-21` (active; never merged to main)
- **Node.js Test Suite**: 159/159 tests passing (100% green) across all 8 suites in `tests/js/` (12 new tests added for Task 016).
- **Rust Test Suite**: 153/153 tests passing (100% green) across all 28 test suites (`cargo test --all-targets`).
- **Release Binary**: Standalone optimized executable built cleanly at `target/release/typing-tutor.exe`.
- **Clippy**: 0 errors, 15 pre-existing warnings (0 new warnings) on `cargo clippy --all-targets`.
- **Real App Verification**: Real WebView2 CDP manual verification with temp APPDATA/LOCALAPPDATA:
  1. Dictation speed 0.75: stored value `'0.75'`, select value `'0.75'`, audio `playbackRate: 0.75`, `preservesPitch: true`.
  2. In-app dialog: opened with `display: 'flex'`, `computedZIndex: '10050'`, deleted custom article from storage upon confirmation.
  3. Words War input: typed "abc" successfully into `#game-word-input` (`value === "abc"`).
  4. Multi-line article: typed line 1, pressed Enter on `\n`, typed line 2, pressed Enter on `\n`, typed line 3, completed exercise with `summaryVisible: true`.
- **Key Accomplishments in Task 016 Round 1 Fixes**:
  1. **Speed Control Boundary Conversion (Finding 1 - Blocking)**:
     - Converted string inputs from `<select>` and `localStorage` using `Number(speed)` at the boundary in `setDictationSpeed(speed)` and `initDictationSpeed()`, keeping `DictationCore.normalizePlaybackRate` strictly typed for numbers.
     - Playback rate (0.75, 0.8, 0.9, 1.0) sets `audio.playbackRate`, enforces `preservesPitch = true` and `webkitPreservesPitch = true`, persists in `localStorage['dictation_speed']`, survives track load, replay, restart, and pause/resume, and reflects in `#select-dictation-speed`.
  2. **In-App Dialog Visibility, Layering & Focus Trap (Finding 2 - Blocking)**:
     - Added `.modal-overlay.app-dialog-modal { z-index: 10050; }` and `.modal-overlay.app-dialog-modal.active, .modal-overlay.active { display: flex; }` in `style.css` so `#modal-app-dialog` renders above other modals (`z-index: 9999`) and cannot be hidden by inline style collisions.
     - Added explicit `modal.style.display = 'flex'` / `'none'` in `showAppDialog` / `closeAppDialog`, Tab focus trap between `#btn-dialog-confirm` and `#btn-dialog-cancel`, Esc key cancellation, Enter key confirmation, and focus restoration to the previous active element on close.
     - Verified with VM computed style tests and end-to-end tests for deleting custom articles and custom dictations.
  3. **Words War Input & Editable Element Keyboard Gating (Finding 3 - Blocking)**:
     - Added `isWordsWarActive()` and `isEditableElement(target)` helpers. Gated global `keydown`, `keypress`, and `keyup` listeners so they return immediately and never invoke `preventDefault()` or the collector when Words War is active or when an `<input>`, `<textarea>`, `<select>`, or contenteditable element is focused.
     - Words War input receives "abc", settings inputs and textareas receive typing, while exercise typing (including Lam-Alef ligatures and Enter line breaks) continues to function seamlessly, even when focus rests on non-editable buttons (such as the Repeat button).
  4. **Weak-Keys Localization Parity & Parametric Translation (Finding 4 - Should-Fix)**:
     - Replaced hardcoded Arabic and English alert sentences in `startWeakKeysDrill` with `t('weak_keys.no_mistakes', { lang: langName })` in the current UI language.
     - Added `common.language_arabic` and `common.language_english` to `ar.json` and `en.json`, and added `weak_keys.no_mistakes` with `{lang}` placeholder in both dictionaries.

### How to Try It
```powershell
# 1. Run all Node.js unit and integration tests
node --test tests/js/*.test.js

# 2. Run all Rust unit and integration tests
cargo test --all-targets

# 3. Launch release binary with isolated clean AppData
$env:APPDATA = "$env:TEMP\TypingTutor_Test_AppData"
$env:LOCALAPPDATA = "$env:TEMP\TypingTutor_Test_LocalAppData"
.\target\release\typing-tutor.exe
```

In the GUI:
1. **Speed 75% Verification**:
   - Open any dictation track (sample or custom).
   - In the player bar, change the speed dropdown from 100% to 75%.
   - Click Play or Replay: notice the audio plays at 0.75x speed with natural voice pitch preserved (no robotic chipmunk/demon artifact).
   - Pause and resume or replay: speed stays at 75%. Restart the app: the dropdown restores 75%.
2. **In-App Dialog Visibility & Deletion**:
   - Open Settings gear -> "Articles" tab -> Add a custom article.
   - Click the "حذف" (Delete) button on the custom article.
   - The `#modal-app-dialog` appears clearly visible *above* the Settings modal (with z-index 10050).
   - Press Cancel or Escape: the article is preserved. Click Delete again and press Confirm or Enter: the article is deleted, and focus returns to the articles container.
3. **Words War Typing ("abc")**:
   - Click "الألعاب" (Games) in the top navigation bar.
   - Start the Words War game.
   - Type "abc" in the word input field: letters are typed immediately into the input box without being swallowed or intercepted by the exercise typing listener.
4. **Multi-line Article with Enter Progression**:
   - Load an article with multiple paragraphs/lines.
   - Type through line 1 until the cursor reaches the newline character (indicated by a red "↵" marker).
   - Press Enter: the cursor advances cleanly to line 2.
   - Complete line 2, press Enter, complete the final line: the exercise completion summary modal appears cleanly.

---


- **Branch**: `feature/FEAT-22` (active; never merged to main)
- **Node.js Test Suite**: 127/127 tests passing (100% green) across all 7 suites in `tests/js/`.
- **Rust Test Suite**: 152/152 tests passing (100% green) across all 28 test suites (`cargo test --all-targets`).
- **Release Binary**: Standalone optimized executable built cleanly at `target/release/typing-tutor.exe`.
- **Clippy**: 0 errors, 15 pre-existing warnings (0 new warnings) on `cargo clippy --all-targets`.
- **Manual WebView2 CDP Verification**: 0 CSP violations, 0 console errors when exercising lesson click, test click, duration chip click, weak-keys drill, and dictation empty-state button.
- **Key Accomplishments in Task 015 Fix Round 1**:
  1. **Runtime Inline Event Handlers Elimination (Finding 1 - Blocking)**:
     - Removed all 11 dynamically injected inline `onclick=` and `oninput=` attributes in `assets/ui/app.js` (`populateLessonsDropdown`, `populateTestsDropdown`, `populateDictationDropdown`, `showMigrationNotice`).
     - Wired persistent container-level event delegation in `setupEventListeners()` on `#dropdown-lessons`, `#dropdown-tests`, and `#dropdown-dictation`.
     - Static DOM scanner in `tests/js/i18n_keys.test.js` enforces 0 `on[a-z]+=` attributes across all JS files under `assets/ui/`.
     - Added comprehensive VM delegation test in `tests/js/scripts_load_together.test.js`.
  2. **Default Trainee Name Localization & Avatar (Finding 2)**:
     - Built-in default trainee name displayed via `t('users.default_name')` everywhere (header, trainee dropdown header & rows, certificate, settings card list).
     - In English UI: displays "Trainee" with avatar initial "T". In Arabic UI: displays "المتدرب" with avatar initial "ا".
     - User-entered names are never translated. Underlying profile records and identifiers remain untouched.
  3. **Migration Notice Banner Localized Close Label (Finding 3)**:
     - Close button uses `t('common.close')` key with explicit `addEventListener('click')`.
  4. **High-Contrast Simplified Small Icon Variant (Finding 4)**:
     - `generate_icon.ps1` renders a simplified high-contrast keyboard silhouette on a vibrant blue base tile for 16, 20, and 24 px sizes, providing crisp readability in the Windows title bar.
     - Added `tests/window_icon_tests.rs` with 5 integration tests validating icon sizes, PNG streams, and Tao window icon binding.
  5. **Print-Certificate Test Assertion Rationale (Finding 5)**:
     - Updated `progress.md` with explicit justification for replacing the inline `onclick` test assertion with the CSP-compliant `id="btn-print-certificate"` element check.

### How to Try It
```powershell
# 1. Run Node.js test suites
node --test tests/js/*.test.js

# 2. Run Rust test suites
cargo test --all-targets

# 3. Build and launch release app
cargo build --release
.\target\release\typing-tutor.exe
```
In the GUI:
1. **Notice the Window Title Bar Icon**: Inspect the top-left title bar icon at 100% display scaling. The 16x16 icon features a high-contrast white keyboard chassis on a vibrant blue tile, clearly legible without pixel mud.
2. **Switch to English UI**: Click the Settings gear icon -> Preferences -> Interface language -> English.
   - Look at the top trainee header: it displays "Trainee" with avatar initial "T".
   - Open the trainee dropdown: header says "Trainee (Default)" with initial "T", and the active row shows "Trainee" with initial "T".
   - Open Certificate modal: recipient name displays "Trainee".
3. **Exercise Dropdowns under Strict CSP**:
   - Open the Lessons dropdown: click on Lesson 2, click the search bar, click the "Practice Weak Keys" drill.
   - Open the Tests dropdown: click the "2 min" duration chip, click on Test 1.
   - Open the Dictation dropdown: if no custom dictations, click "Manage Dictations".
   - All interactions respond immediately without any CSP violation or blocked inline script error.

---

## Quality Gate Verification (FEAT-22: Task 014 — Bilingual UI Part 2)
- **Branch**: `feature/FEAT-22` (active; never merged to main)
- **Node.js Test Suite**: 120/120 tests passing (100% green) across all 7 suites in `tests/js/`.
- **Rust Test Suite**: 147/147 tests passing (100% green) across all 27 test suites (`cargo test --all-targets`).
- **Release Binary**: Standalone optimized executable built cleanly at `target/release/typing-tutor.exe`.
- **Clippy**: 0 errors, 0 new warnings on `cargo clippy --all-targets`.
- **Playwright DOM Check**: Dropdowns within window bounds in RTL and LTR, UI fonts switch correctly, exercise fonts switch correctly, zero Arabic interface strings under UI=en.
- **Key Accomplishments in FEAT-22**:
  1. **Mirrored Layout & CSS Logical Properties**:
     - Converted physical properties to `inset-inline-start/end`, `margin-inline-start/end`, `padding-inline-start/end`, `border-inline-start/end`, `text-align: start`, `inset: 0`.
     - Directional icons flip via `html[dir="ltr"] .directional-flip, html[dir="ltr"] #btn-modal-next svg { transform: scaleX(-1); }`.
     - Dropdowns (`#dropdown-users`, `#dropdown-lessons`, etc.) stay completely within window boundaries in both RTL and LTR.
     - Static regression test in `tests/js/layout_mirror.test.js` enforces allow-list.
  2. **Fonts System**:
     - UI font follows UI language: Arabic uses `Cairo, Almarai`, English uses `"Segoe UI Variable", "Segoe UI", system-ui, sans-serif`.
     - Exercise font follows training language: Arabic exercises use Cairo/Amiri/Almarai/Tajawal; English exercises use Segoe UI Variable/Segoe UI/Consolas.
     - Saved separately in `localStorage` under `font_ar` and `font_en` with error fallback.
  3. **Trainee Menu Modernization**:
     - Profile header with circular initials avatar (`TypingCore.getInitials(name)`), full name with ellipsis, level chip, and "Target X WPM · Best Y WPM" (using "—" for 0 sessions).
     - Trainee list with initials avatar, level chip, speed column ("—" for 0), active row checkmark (`✓`).
     - 4 unclipped actions in exact order: Add trainee, Manage trainees, Performance log, Analytics.
     - Full keyboard navigation (Escape, ArrowUp/Down, Enter).
  4. **Strict CSP & Complete Dialog Localization**:
     - Dropped `'unsafe-inline'` from `script-src` in CSP meta tag.
     - Removed 100% of inline `on*="..."` event handler attributes across `assets/ui/index.html`. All actions wired via `addEventListener`.
     - Localized all remaining interface strings across Settings modal, Custom Article/Dictation modal, Analytics modal, Summary modal, and Certificate modal.
     - Extended held-out test `tests/js/i18n_independence.test.js` verified zero Arabic interface text outside user names and exercise previews under UI=en.
  5. **Modern Fluent App Icon**:
     - Fluent keyboard vector at `assets/icon/keyboard-icon.svg`.
     - Multi-resolution `assets/ui/app.ico` and `assets/ui/app.png` generated via `generate_icon.ps1`.
     - Bound Tao window icon from resource 1 (`tao::platform::windows::IconExtWindows::from_resource(1, None)`).
     - Favicon `<link rel="icon" href="app.png">` in `assets/ui/index.html`.

### How to Try It
```powershell
# 1. Run Node.js test suites
node --test tests/js/*.test.js

# 2. Run Rust test suites
cargo test --all-targets

# 3. Build and launch release app
cargo build --release
.\target\release\typing-tutor.exe
```

---

## Quality Gate Verification (FEAT-19 Fix Round 1: Task 013)
- **Branch**: `feature/FEAT-19`
- **Node.js Test Suite**: 107/107 tests passing (100% green) across all 6 suites in `tests/js/`.
- **Rust Test Suite**: 147/147 tests passing (100% green) across all 27 test suites (`cargo test --all-targets`).
- **Embedded Assets**: Verified in `tests/embedded_assets_tests.rs` (embedding `i18n-core.js`, `i18n/ar.json`, and `i18n/en.json`).
- **Release Binary**: Standalone optimized executable built cleanly at `target/release/typing-tutor.exe`.
- **Clippy**: 0 errors, 15 pre-existing warnings (0 new warnings) on `cargo clippy --all-targets`.
- **Key Accomplishments in Round 1 Fixes**:
  1. **Complete Main Screen English Translation (Finding 1)**:
     - Window title bar, default exercise title and instruction, hand guide names/tags/dock finger labels/titles/initial badges, and active finger badge translated dynamically in both directions.
     - Trainee user level helper `formatLevel(level)` maps `"مبتدئ"` <-> `"Beginner"`, `"متوسط"` <-> `"Intermediate"`, `"متقدم"` <-> `"Advanced"` in displayed UI while preserving underlying profile storage intact.
  2. **Elimination of Unkeyed Arabic in `index.html` (Finding 2)**:
     - Deleted 27 stale static dropdown markup entries in `#dropdown-lessons`, `#dropdown-tests`, and `#dropdown-articles`.
     - Keyed all remaining 104 Arabic text nodes and attributes with `data-i18n*` attributes outside `#keyboard-view` and `#text-display`.
     - Static DOM scanner in `tests/js/i18n_keys.test.js` enforces 0 unkeyed Arabic offenders.
  3. **Key Parity & Native Options (Finding 3)**:
     - Expanded `ar.json` and `en.json` to 272 keys total with strict 100% key parity and non-empty values.
     - Titlebar parity: `app.title` and `titlebar.title` = "Typing Tutor" (en) / "مدرب الطباعة" (ar).
     - Settings title parity: `settings.preferences.ui_language_title` = "Interface language:" (en) / "لغة الواجهة:" (ar).
     - Native UI selector options: "العربية" and "English".
  4. **Real WebView2 Manual CDP Verification**:
     - Connected via Chrome DevTools Protocol (CDP port 9333) with clean isolated temp `%APPDATA%` and `%LOCALAPPDATA%`.
     - Confirmed zero console errors and zero unexpected Arabic strings on main screen in UI=en.

### How to Try It
```powershell
# 1. Run Node.js test suites
node --test tests/js/*.test.js

# 2. Run Rust test suites
cargo test --all-targets

# 3. Build and launch release app
cargo build --release
.\target\release\typing-tutor.exe
```
In the GUI:
- Open Settings (gear icon) -> Preferences tab -> change Interface language to English. Notice instantaneous switch to LTR, all navigation tabs, menus, pace racer, stats labels, title bar, default exercise header, hand guide dock/finger badges, and trainee level badges switch to English.
- Notice keyboard view and hands stay strictly LTR.
- Toggle training language (globe icon). Notice training text switches to English while interface stays in English (or vice versa).
- Complete a lesson: notice Net WPM, Gross WPM, and Accuracy in the stats bar and summary modal are displayed as clean rounded integers with no decimal points.

---

## Summary of Accomplishments & Newly Implemented Features

### 1. Comprehensive Settings & Content Hub (شاشة الإعدادات الشاملة وإدارة المحتوى)
- **Dedicated Settings Screen (`#modal-settings`)**:
  - Accessible via the new gear icon button in the header navigation or the trainee dropdown.
  - Multi-tab Fluent interface:
    - **Tab 1: إدارة المتدربين (Trainees Manager)**: View all registered trainees, switch active trainee, and delete trainees with complete record removal and safety invariants (disallowing deletion of the last trainee).
    - **Tab 2: إضافة مقال مخصص (Custom Articles)**: Add custom articles with title, category, and text that instantly integrate into the Articles library with a `✨ [مخصص]` badge.
    - **Tab 3: إضافة إملاء صوتي (Custom Audio Dictation)**: Upload custom audio files (MP3, WAV, OGG) with a 1.5MB size guard and accompanying text, with instant playback in the audio player.
    - **Tab 4: التفضيلات والخيارات (Preferences)**: Keystroke sound selector (Mechanical, Classic Typewriter, Soft Pop, Mute), Pace Ghost Racer visibility toggle, and auto-advance toggle.

### 2. Trainee Complete Deletion & Safety Bounds
- Safe deletion wired via Rust IPC (`{ action: "DeleteUser", payload: { name } }`).
- Deletion removes the learner and all historical records from `%APPDATA%\ArabicTyping\profiles.json`.
- Automatic active user failover to the first remaining learner if the deleted user was currently active.

### 3. Smart Weak-Keys Adaptive Practice (وضع معالجة نقاط الضعف الذكي)
- Tracks mistake frequency for each expected character during typing.
- "🎯 تمرين نقاط الضعف الذكي" button in the Lessons menu and Result Summary modal.
- Analyzes the top 3-5 mistyped keys and dynamically generates an intensive 4-line drill targeting those exact fingers and keys.

### 4. Timed Speed Tests (اختبارات السرعة الموقوتة: 1، 2، 3، 5 دقائق)
- Duration selector pills in the Tests dropdown: `1 دقيقة`, `2 دقيقة`, `3 دقائق`, `5 دقائق`, `مفتوح`.
- Real-time countdown clock in the stats bar.
- Continuous buffer looping: if typist finishes the text before time expires, the text seamlessly loops to allow continuous typing until the timer reaches 00:00.

### 5. Interactive Pace Ghost Racer (سباق الشبح ومؤشر السرعة المستهدفة)
- Real-time pace track bar comparing live Net WPM against the trainee's target WPM.
- Dynamic delta badge: displays `متقدم بـ +X ك/د 🚀` in green or `متأخر بـ -X ك/د ⏱️` in orange.
- 3-second warm-up window to avoid initial 0-WPM negative delta flash.

### 6. Printable & Exportable Achievement Certificate (شهادة إنجاز معتمدة)
- Triggers when a test is passed with Net WPM ≥ Target WPM and Accuracy ≥ 90%.
- Executive ornate certificate design with gold border, watermarked keyboard emblem, verified date, WPM, accuracy, and official seal.
- Direct print action (`printCertificate()`) with `@media print` rules configured to print only the certificate on A4 landscape.

### 7. Programming Symbols & Math Operators Drills (الدروس 13 و 14)
- Added Lesson 13 (الأقواس ورموز البرمجة: `{ } [ ] ( ) < > = + - * /`) and Lesson 14 (الرموز الحسابية والترقيم: `@ # $ % & ~ _ | \ : ; " ' ?`).
- Fully mapped all symbols and English digits in `ARABIC_MAPPINGS` and `ENGLISH_MAPPINGS`, illuminating exact physical keys, fingers, and Shift states.

### 8. Dropdown & Scrollbar Modernization
- Applied ultra-thin 6px Fluent scrollbars (`::-webkit-scrollbar` and `scrollbar-width: thin`) to all dropdowns and modals, eliminating legacy OS arrow scrollbars.

---

## Quality Gate Verification (FEAT-14 Round 1 Fixes)
- **Test Suite**: 23 test suites, 76/76 tests passing (100% green).
- **Binary**: Standalone release executable at `target/release/typing-tutor.exe` (27.2 MB).
- **Data Safety Fixes (FEAT-14 Round 1 / F1-F8)**:
  - F1: Quarantine `fs::rename` failure returns `LoadStatus::QuarantineFailed` and blocks session saves (with exact single-line stderr notice), preventing overwrite of un-quarantined corrupted data.
  - F2: Missing `profiles.json` with valid `profiles.json.bak` returns `LoadStatus::RecoveredFromBakOnly`; subsequent save writes `profiles.json` without overwriting `.bak`.
  - F3 & F4: `isTest` strictly tied to `currentExerciseType === 'test'` without DOM tab fallback; deleted dead `selectDictation` and `selectArticle`.
  - F5: Same-path destination lock test verifies target bytes survive replace failure and no `.tmp` files are left.
  - F6: Added comprehensive tests for TransientIoError with .bak recovery, save rewrite after quarantine, temp .bak cleanup on failure, meaningful disk `load_or_create`, and injected roots asset resolver isolation.
  - F7: Sweeps stale `.profiles.json.tmp.*` and `.profiles.json.bak.tmp.*` files upon load.
  - F8: Legacy same-folder `profile.json` renamed to `profile.json.bak` only if `save_atomic` succeeds.
- **Rebranding Compliance**: Zero occurrences of legacy brand names across all code, UI, installer, and launchers (except migration constants in `src/storage.rs`).

## Quality Gate Verification (FEAT-15 Round 1 Fixes: Task 006)
- **Test Suite**: 26 test suites, 122/122 tests passing (100% green).
- **Node.js Test Suite**: 17/17 unit tests in `tests/js/dictation_core.test.js` passing.
- **Binary**: Standalone release executable at `target/release/typing-tutor.exe` (2.88 MB).
- **FEAT-15 Round 1 Resolutions (Findings 1-12)**:
  - F1: Fixed empty-state button to call `openSettingsModal('dictations')`. Regression tested in `tests/ui_security_tests.rs`.
  - F2: Replaced all unescaped user string interpolations and dynamic inline `onclick` attributes with `escapeHtml` / `textContent` and `data-*` listeners. Added strict app-origin Content-Security-Policy meta tag in `index.html`.
  - F3: Non-quarantining read-only mode for `DictationStore` on transient read I/O errors; quarantine rename failures also set read-only. Read-only mutations return clear 500 JSON errors.
  - F4: Validated `id` (`^[a-z0-9_]+$`) and `file_name` (`^[a-z0-9_]+\.(wav|mp3|ogg|webm)$`) dropping tampered/traversal entries on load.
  - F5: Save index first before deleting audio file from disk; preserves audio file if index save fails.
  - F6: Formatted `created_at` as true ISO 8601 UTC (`YYYY-MM-DDTHH:MM:SSZ`) via shared `current_timestamp_iso`.
  - F7: Formatted all API route errors via `serde_json::json!`; removed redundant CORS headers and OPTIONS preflight branch.
  - F8: Stopped microphone tracks on all exit paths (modal close, stop, reset, auto-stop, constructor/runtime errors); distinguished mic error states; revoked blob preview URLs.
  - F9: Handled permanently rejected legacy migrations (4xx) with non-blocking UI notice and prevented infinite retries; tested `atob` fallback and `legacy_id` dedup.
  - F10: Updated validator to return programmatic error codes mapped in UI; preset training language selector on opening tab.
  - F11: Fixed duplicate display style in preview player container.
  - F12: Updated `tests/js_tests.rs` with `CARGO_MANIFEST_DIR`.

## Quality Gate Verification (FEAT-18 Fix Round 1: Task 010)
- **Test Suite**: 27 Rust test suites, 147/147 tests passing (100% green).
- **Node.js Test Suite**: 73/73 unit tests in `tests/js/` passing (0 failed).
- **Clippy**: 0 errors, 15 warnings (down from 17 in round 1; 0 new warnings).
- **Binary**: Standalone release executable at `target/release/typing-tutor.exe`.
- **Manual Verification (Real WebView2 via CDP with clean temp APPDATA/LOCALAPPDATA)**:
  - Zero console errors / script exceptions on load (`app.js` and all cores loaded together without namespace collision).
  - Globals `cursor`, `handleKeystroke`, `resetExerciseState`, `window.TypingCore`, `window.DictationCore`, and `window.CertificateCore` confirmed active.
  - Full lesson completed interactively; `#modal-summary` confirmed displayed.
- **Key Fixes Implemented**:
  - **Script IIFE Isolation & Combined Loading**: Wrapped `typing-core.js`, `dictation-core.js`, and `certificate-core.js` in strict IIFEs exporting only `window.<Core>` and `module.exports`. Removed duplicate top-level constants in `app.js`. Added `tests/js/scripts_load_together.test.js` verifying sequential execution of all `index.html` scripts in a single VM context.
  - **Unified Save Status & IPC Error Shape**: `format_save_status_json` produces `{ "ok": bool, "error": Option<String> }` shared across `window.rs`, `browser_server.rs`, and `app.js`. `#save-error-banner` reliably triggers on disk save failures.
  - **Stateful Lam-Alef Collector & Robust Keypress Handling**: Single `createKeyEventCollector()` in `typing-core.js` driven directly by `app.js`. No short timers; collector remains open until 2-character Lam-Alef ligature completes, `keyup`, or next `keydown`. Stray single-char `keypress` counts once.
  - **Fail-Closed Browser Token Generation**: Refuses browser fallback mode without guessing or falling back to time/pid if OS CSPRNG fails.
  - **Socket-Level TCP Security Tests**: Tested foreign Host (`403`), foreign Origin (`403`), non-JSON `POST /api/ipc` (`415`), and valid requests (`200`).
  - **Hash Token Stripping & Unrounded Net WPM**: `#t=` token hash stripped via `history.replaceState`. Token compared via `constant_time_eq`. `isPassingSession` evaluates unrounded net WPM (e.g., `29.5` WPM strictly fails target `30`). Removed dead fallbacks.

## Quality Gate Verification (FEAT-18: Task 009)
- **Test Suite**: 27 Rust test suites, 138/138 tests passing (100% green).
- **Node.js Test Suite**: 71/71 unit tests in `tests/js/` passing (0 failed).
- **Binary**: Standalone release executable at `target/release/typing-tutor.exe`.
- **FEAT-18 Core Fixes Implemented**:
  - **Single-Session Certificate Truthfulness**: Each passed lesson/test records `best: { net_wpm, accuracy, date_iso }` from one real session (highest `net_wpm`, tie -> higher `accuracy`, tie -> earlier `date_iso`) plus `firstPassDate`, never mixing speed and accuracy from two different sessions.
  - **Session Language & Legacy Catalog Matching**: `SaveSessionResult` and `SessionRecord` persist `language` (`arabic` / `english`); `computeAchievements` filters by language and matches legacy records without `language` strictly by exact catalog `lesson_title`.
  - **Browser-Mode Loopback Security**: Pure `check_request_allowed` enforces `Host`, `Origin`, 128-bit CSPRNG `X-TT-Token` header (and `/api/bye?t=<token>` for `sendBeacon`), and `Content-Type: application/json` on `POST /api/ipc`, with 64-header and 8 KiB header-line caps (`431`) in `serve_connection`.
  - **Browser Mode Lifetime & Reload Grace Period**: 30-minute idle timeout (`1800`s) and 10-second `/api/bye` grace window cancelled by any subsequent request so F5 reload never kills the server.
  - **Save Error Surfacing & Worker Coalescing**: `ProfilePersistenceWorker` coalesces rapid bursts into fewer disk writes and logs failures to `<data dir>/typing-tutor.log` while surfacing non-blocking UI error banners (`#save-error-banner`).
  - **Unified Scoring & Windows Arabic 101 `KeyB` Ligature Support**: Default target WPM = `30` everywhere, unrounded accuracy `>= 90` pass comparison, target WPM printed on every certificate (`#cert-target-wpm`), and `Unidentified` `KeyB` + `keypress` (`"ل"` + `"ا"` / `"آ"` / `"إ"` / `"أ"`) combined into a single Lam-Alef ligature stroke.

## How to try it (FEAT-18: Truthful Certificates, Language Filtering, Browser Security & Lam-Alef)

> **IMPORTANT**: Always set `APPDATA` and `LOCALAPPDATA` to an isolated temp folder when running the desktop app to safeguard the real user profile.

1. **Run the Full Release Build & Test Suite**:
   ```powershell
   cmd /c "cargo build --release && cargo test --all-targets"
   node --test tests/js
   ```
   All 27 Rust test suites (138 tests) and all 71 Node.js unit tests will pass (100% green).

2. **Launch in Universal Browser Mode with an Isolated Temp Profile**:
   ```powershell
   $tempAppDir = Join-Path $env:TEMP ("TypingTutor_TryIt_" + [System.Guid]::NewGuid().ToString())
   New-Item -ItemType Directory -Force -Path $tempAppDir
   $env:APPDATA = $tempAppDir
   $env:LOCALAPPDATA = $tempAppDir
   .\target\release\typing-tutor.exe --browser
   ```
   - Notice the browser launches at `http://127.0.0.1:<port>/index.html#t=<32-hex-token>`.
   - Press **F5 (Reload)** in the browser: `pagehide` sends `/api/bye?t=<token>`, and the reloaded page immediately connects within the 10-second grace period, cancelling shutdown so the server stays up seamlessly.
   - Try requesting `http://127.0.0.1:<port>/api/profile` in another tab without `X-TT-Token`: the server rejects it with HTTP `403 Forbidden` JSON error.

3. **Verify Single-Session Certificate Numbers, Target WPM Line & Language Separation**:
   - Pass Lesson 1 in Arabic (`الدرس 1: صف الارتكاز (أصابع اليدين)`), then open the certificate (`🏆 إصدار شهادة الإنجاز`).
   - Verify the certificate displays `الهدف: 30 ك/د` (`#cert-target-wpm`) and shows `best.net_wpm`, `best.accuracy`, and `best.date_iso` from the same single session.
   - Switch training language to **English** via the top-bar language toggle and pass **Lesson 2** in English (`Lesson 2: Home Row Extension`).
   - Switch back to **Arabic** and open the Analytics / Achievements Certificate: verify that passing English Lesson 2 did **not** mark Arabic Stage 1 complete.

## Quality Gate Verification (FEAT-17: Task 008)
- **Test Suite**: 27 Rust test suites, 129/129 tests passing (100% green).
- **Node.js Test Suite**: 61/61 unit tests in `tests/js/` passing (including 12 new test suites in `tests/js/certificate_core.test.js`).
- **Binary**: Standalone release executable at `target/release/typing-tutor.exe`.
- **FEAT-17 Core Features Implemented**:
  - Pure `assets/ui/certificate-core.js` module (`isPassingSession`, `computeAchievements`, `certificateFor`, `resolveSummaryCertificateRequests`) with CommonJS & Browser exports.
  - Truthful certificates (`lesson`, `stage`, `course`, `test`, and `achievements`) built solely from real session records in `profile.history` without unmeasured claims or invented fallback values.
  - Summary modal shows the certificate button only when a lesson or speed test session passed (`net_wpm >= target_wpm && accuracy >= 90`), opening the highest earned certificate (`course` > `stage` > `lesson`) with a switcher bar to view narrower ones.
  - Trainee profile (`#modal-analytics`) includes «إصدار شهادة الإنجازات» (disabled with «لم تُسجَّل إنجازات بعد» when no passes exist).

## How to try it (FEAT-17: Lesson, Stage, and Achievements Certificates)

> **IMPORTANT**: Always set `APPDATA` and `LOCALAPPDATA` to an isolated temp folder when running the desktop app to safeguard the real user profile.

1. **Run the Full Test Suite & Verify Command**:
   ```powershell
   cmd /c "cargo build --release && cargo test --all-targets"
   node --test tests/js
   ```
   All 27 Rust test suites (129 tests) and all 61 Node.js unit tests will pass (100% green).

2. **Launch Desktop GUI with a Fresh Trainee in an Isolated Temp Profile**:
   ```powershell
   $tempAppDir = Join-Path $env:TEMP ("TypingTutor_TryIt_" + [System.Guid]::NewGuid().ToString())
   New-Item -ItemType Directory -Force -Path $tempAppDir
   $env:APPDATA = $tempAppDir
   $env:LOCALAPPDATA = $tempAppDir
   .\target\release\typing-tutor.exe
   ```

3. **Verify Disabled Achievements Button on Fresh Trainee (Zero Passes)**:
   - Click the chart/analytics icon in the top header to open `سجل أداء وتطور المتدرب` (`#modal-analytics`).
   - Observe at the bottom that `#btn-analytics-certificate` is **disabled** and displays `لم تُسجَّل إنجازات بعد`.
   - Close the analytics modal.

4. **See a Lesson Certificate (Lesson 1)**:
   - Optionally add a new trainee (via the user dropdown -> `+ إضافة متدرب جديد...`) with Target Speed (`الهدف المرجو`) set to `15` WPM for quick testing.
   - Complete **Lesson 1** (`الدرس 1: صف الارتكاز (أصابع اليدين)`) with `net_wpm >= target_wpm` and `accuracy >= 90%`.
   - In the Summary Modal, click `🏆 إصدار شهادة الإنجاز`.
   - Verify the certificate title reads:
     `شهادة اجتياز الدرس 1: صف الارتكاز (أصابع اليدين) — المرحلة الأولى: صف الارتكاز (الأساسيات)`
     and shows only the measured speed, accuracy, and date of that pass.

5. **See a Stage Certificate & Hierarchy Switcher (Complete Stage 1 by Passing Lesson 2)**:
   - Close the certificate and click `الدرس التالي (Enter)` to load **Lesson 2** (`الدرس 2: صف الارتكاز مضافاً لحرفي الألف واللام`), which is the second and final lesson of Stage 1.
   - Complete **Lesson 2** with `net_wpm >= target_wpm` and `accuracy >= 90%`.
   - In the Summary Modal, click `🏆 إصدار شهادة الإنجاز`.
   - Because passing Lesson 2 completed **Stage 1**, the modal automatically opens on the **highest** earned certificate:
     `شهادة إتمام المرحلة الأولى كاملة: صف الارتكاز (الأساسيات)`
     displaying a table of Lesson 1 and Lesson 2 with each lesson's best passing speed, best accuracy, and first-pass date.
   - In the bottom action bar, notice the switcher buttons (`شهادة المرحلة 1` and `شهادة الدرس 2`): click `شهادة الدرس 2` to switch to the narrower Lesson 2 certificate, and click `شهادة المرحلة 1` to switch back to the Stage 1 certificate.

6. **See the Achievements Certificate from the Trainee Profile**:
   - Close the certificate and summary modals, then open the Trainee Profile / Analytics modal (`#modal-analytics`) from the top header.
   - Notice the button at the bottom is now enabled and reads `🏆 إصدار شهادة الإنجازات`.
   - Click `🏆 إصدار شهادة الإنجازات`.
   - Verify it opens `شهادة الإنجازات التدريبية` showing:
     - The training period (`فترة التدريب: YYYY-MM-DD ← YYYY-MM-DD`).
     - Stage 1 marked `✔ مكتملة` with its completion date and passed lessons (Lesson 1 & Lesson 2).
     - Unfinished Stages 2, 3, and 4 showing the neutral progress line `اجتاز 0 من X دروس` (never worded as an achievement).

## Quality Gate Verification (FEAT-16: Task 007)
- **Test Suite**: 26 test suites, 123/123 tests passing (100% green).
- **Node.js Test Suite**: 49/49 unit tests in `tests/js/` passing.
- **Binary**: Standalone release executable at `target/release/typing-tutor.exe`.
- **FEAT-16 Core Features Implemented**:
  - Windows Arabic 101/102 Ligature support (`KeyB` -> `لا`, `Shift+KeyB` -> `لآ`, `Shift+KeyT` -> `لإ`, `Shift+KeyG` -> `لأ`) via pure `matchKeystroke`, advancing 2 characters and preserving single `ل` + `ا` sequential typing.
  - Accuracy metrics: pure `applyKeystrokeStats` accurately counts 2 correct characters for Lam-Alef without inflating accuracy beyond 100%.
  - O(1) DOM rendering: spans instantiated once; `computeSpanUpdates` toggles classes on $\le 4$ spans per stroke without full `innerHTML = ''` DOM rebuild; incremental appending for timed test buffer extensions.
  - Keystroke sound synthesizer: distinct profiles for `mechanical`, `typewriter`, and `soft` (plus `mute`), persisted in `localStorage['key_sound']` and bidirectionally synchronized with header toggle.
  - Isolated certificate printing: `@media print` and `@page { size: A4 landscape; margin: 0; }` hiding all non-certificate overlays and `.win-frame`.

## How to try it

> **IMPORTANT**: Always set `APPDATA` and `LOCALAPPDATA` to an isolated temp folder when running the desktop app to safeguard the real user profile.

1. **Run the Full Test Suite & Verify Command**:
   ```powershell
   cmd /c "cargo build --release && cargo test --all-targets"
   ```
   All 26 test suites and 123 tests (including all 49 Node.js tests) will pass (100% green).

2. **Verify JavaScript Core Unit Tests Directly**:
   ```powershell
   node --test tests/js
   ```
   All 49 unit tests covering `matchKeystroke`, `computeSpanUpdates`, `getKeySoundProfile`, `applyKeystrokeStats`, and print CSS rules will pass.

3. **Launch Desktop GUI with Isolated Temp Profile**:
   ```powershell
   $tempAppDir = Join-Path $env:TEMP ("TypingTutor_TryIt_" + [System.Guid]::NewGuid().ToString())
   New-Item -ItemType Directory -Force -Path $tempAppDir
   $env:APPDATA = $tempAppDir
   $env:LOCALAPPDATA = $tempAppDir
   .\target\release\typing-tutor.exe
   ```

4. **Test Lam-Alef Typing on Windows Arabic Keyboard**:
   - Open Lesson 1 (which contains `... شسيبلا طالب ...`).
   - When reaching `لا`, press the `B` key (which produces `لا` on an Arabic keyboard). Notice:
     - The visual guide highlights `KeyB` on screen.
     - The cursor cleanly advances by 2 characters past both `ل` and `ا`.
     - 2 characters are credited to correct strokes and total strokes (accuracy remains 100%).
   - You can also type `ل` then `ا` separately; both methods advance cleanly.

5. **Test O(1) Smooth Text Rendering**:
   - Open any 5-minute timed test or long text (3,000+ characters).
   - Type rapidly; notice there is zero frame lag or layout jitter because only the active character spans ($\le 4$) update classes without destroying or rebuilding the text container.
   - The active character stays smoothly centered and visible.

6. **Test Keystroke Sounds & Persistence**:
   - Open Settings -> Preferences tab (التفضيلات).
   - In "صوت نقرات المفاتيح", switch between "صوت ميكانيكي حديث", "آلة كاتبة كلاسيكية", and "نغمة ناعمة هادئة". Type a few keys to hear the distinctly different acoustic profiles.
   - Switch to "كتم الصوت تماماً (Mute)". Notice the header speaker icon dims and typing clicks are silenced.
   - Click the header speaker icon to unmute. Notice the settings dropdown automatically synchronizes back to active sound.
   - Close the app and relaunch with the same temp directory; notice the sound preference is preserved.

7. **Test Certificate Printing Isolation**:
   - Pass a test with Net WPM ≥ Target WPM and Accuracy ≥ 90% to trigger the summary modal.
   - Click "شهادة إنجاز معتمدة" to open the certificate over the summary modal.
   - Click "طباعة الشهادة أو حفظ كـ PDF (Ctrl+P)".
   - In the print preview, verify that ONLY the certificate appears on a single A4 landscape page, and the summary modal behind it is completely hidden.


2. **Verify Dictation Store Tests**:
   ```powershell
   cargo test --test dictation_store_tests
   ```
   All 26 tests (read I/O error read-only mode, quarantine failure, traversal validation, delete ordering, ISO 8601 format, and magic-byte detection) will pass.

3. **Verify Protocol Route Tests**:
   ```powershell
   cargo test --test dictation_route_tests
   ```
   All 18 GET/POST/DELETE/audio streaming, read-only 500 error, and CORS-free route tests will pass.

4. **Verify JavaScript Core Unit Tests**:
   ```powershell
   node --test tests/js
   cargo test --test js_tests
   ```
   All 17 Node.js unit tests (escapeHtml, validator error codes, atob fallback, legacy_id dedup, XSS escaping) and the Rust integration wrapper will pass.

5. **Verify UI Security Tests**:
   ```powershell
   cargo test --test ui_security_tests
   ```
   All 2 tests (openSettingsModal handler verification and CSP meta tag) will pass.

5. **Launch Desktop GUI with Isolated Temp Profile & Test Microphone Recording / Upload**:
   ```powershell
   $tempAppDir = Join-Path $env:TEMP ("TypingTutor_TryIt_" + [System.Guid]::NewGuid().ToString())
   New-Item -ItemType Directory -Force -Path $tempAppDir
   $env:APPDATA = $tempAppDir
   $env:LOCALAPPDATA = $tempAppDir
   .\target\release\typing-tutor.exe
   ```
   - **Check Dictations Dropdown**: Click on "الإملاء الصوتي" in the top navigation. Since no dictations exist yet, notice the clean empty placeholder message and the "+ إضافة إملاء صوتي" button.
   - **Add via Microphone Recording**:
     1. Click "+ إضافة إملاء صوتي" (opens Settings -> Dictations tab).
     2. Enter Title (e.g. "تسجيل تجريبي 1") and text (at least 10 characters).
     3. Click "تسجيل من الميكروفون", then click "بدء التسجيل".
     4. Note: On first access, Windows / WebView2 prompts for microphone permission; once granted, the live elapsed timer (`00:01 / 10:00`) starts with a pulsing red recording dot. (If no microphone is connected or permission is denied, an informative Arabic alert appears while keeping the "رفع ملف صوتي" button active).
     5. Click "إيقاف التسجيل". An audio player preview appears allowing instant playback or re-recording.
     6. Click "حفظ الإملاء الصوتي". The audio file is written directly to `$tempAppDir\TypingTutor\dictations\<id>.webm` and registered in `index.json`.
   - **Add via File Upload**:
     1. Switch mode to "رفع ملف صوتي".
     2. Select any MP3, WAV, OGG, or WebM file (up to 20MB), enter title and text, and click "حفظ الإملاء الصوتي".
   - **Practice Dictation**:
     1. Open the "الإملاء الصوتي" dropdown and select your newly saved dictation.
     2. The dictation loads into the typing area with the audio player bar displayed.
     3. Play, pause, and replay work with real-time timer tracking (`00:00 / 01:23`).
   - **Verify File Deletion**:
     1. In Settings -> Dictations tab, click "حذف" next to any entry and confirm.
     2. The item is deleted from the index and the physical audio file is permanently deleted from the disk.

3. **Verify Asset Resolver & Traversal Protection**:
   ```powershell
   cargo test --test asset_resolver_tests
   ```
   All 5 release isolation, percent-decoded traversal rejection, and debug/injected root tests will pass.

4. **Verify Real Session Records & IPC Tests**:
   ```powershell
   cargo test --test ipc_profile_tests
   ```
   All 4 IPC session record tests (real lesson id, test id, null id with number 0) will pass.

5. **Run the Desktop GUI with Isolated Temp Profile**:
   ```powershell
   $tempAppDir = Join-Path $env:TEMP "TypingTutor_TryIt"
   New-Item -ItemType Directory -Force -Path $tempAppDir
   $env:APPDATA = $tempAppDir
   $env:LOCALAPPDATA = $tempAppDir
   .\target\release\typing-tutor.exe
   ```
   - The application starts with an in-memory default profile without writing anything until practice completes.
   - Practicing a lesson saves real `lesson_id` and title to `%APPDATA%\TypingTutor\profiles.json`.
   - Subsequent saves atomically update `profiles.json` and create `profiles.json.bak`.
   - Practicing an article, dictation, or weak-keys drill records the session with its real title and `lesson_id: null` / `number: 0`, leaving lesson curriculum tracking unpolluted.
   - History table displays the real date and title for all exercises.

6. **Test Missing Profiles.json with .bak Fallback (F2)**:
   ```powershell
   # Remove profiles.json, leaving only profiles.json.bak:
   Remove-Item "$tempAppDir\TypingTutor\profiles.json"
   # Launch the app again:
   .\target\release\typing-tutor.exe
   # Notice profiles load seamlessly from .bak (RecoveredFromBakOnly) without overwriting .bak!
   ```

7. **Test Corrupted Profile Recovery (F1)**:
   ```powershell
   # In the temp APPDATA directory, simulate profile corruption:
   Set-Content -Path "$tempAppDir\TypingTutor\profiles.json" -Value "NOT_VALID_JSON"
   # Launch the app again:
   .\target\release\typing-tutor.exe
   # Inspect the directory:
   Get-ChildItem "$tempAppDir\TypingTutor"
   ```
   Notice that `profiles.json.corrupted.<timestamp>` contains the corrupted bytes intact, while the app safely recovers from `profiles.json.bak`!
