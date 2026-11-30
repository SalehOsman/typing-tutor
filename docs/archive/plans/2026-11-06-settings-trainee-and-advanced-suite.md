# Comprehensive Settings, Trainee Management & Content Suite Implementation Plan (Audited & Revised)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a production-grade Settings & Content Management Suite including Trainee Deletion, Custom Article & Audio Dictation creators, Weak-Keys Adaptive Drills, Timed Tests (1-5 min), Pace Ghost Indicator, Printable Achievement Certificate, and Symbols/Code drills.

**Architecture:** Frontend Fluent UI modal architecture with tabbed settings, bidirectional IPC synchronization (`{ action: "...", payload: { ... } }`) with Rust's `ProfileStore`, audio file handling with size limits and Audio/DataURL playback, adaptive mistake tracking state machine targeting `targetChar`, and print-ready CSS certificate rendering.

**Tech Stack:** Rust 2021, Tao, Wry (WebView2), HTML5, CSS3 Fluent Design, JavaScript ES6+, Web Audio API.

**Spec:** User requirements for Settings, Trainee Management & Deletion, Custom Articles, Custom Dictations, Weak Keys Practice, Timed Tests, Pace Ghost, Achievement Certificate, and Symbols Drills.

## Global Constraints

- Complete Rebranding: Zero occurrences of "صخر" or "Sakhr" in UI, code, or comments.
- Physical Layout: Left hand on screen left, Right hand on screen right, Keyboard in middle (LTR physical dock).
- Trainee Safety: Deleting the active user must automatically select the first remaining user; deleting the last user is strictly blocked.
- IPC Protocol: All IPC calls from JS must strictly follow Rust `IpcRequest` Serde schema: `{ action: "<ActionName>", payload: { ... } }`.
- Storage Persistence: Custom articles and audio dictations stored with strict file-size limits (audio files capped at 1.5 MB with format validation: `audio/mpeg`, `audio/wav`, `audio/ogg`).
- Input Isolation: Global keyboard listener must check if `#modal-settings` or `#modal-certificate` are visible and bypass typing engine processing (except for `Escape`).
- Quality Gate: All test suites must pass 100% (`cargo test`) and AgentShield security scan must pass with Grade A.

## Review Focus

1. Deletion of the active trainee: App must immediately re-render active stats, navbar user pill, and history table with the newly active trainee without crash or blank state.
2. Custom audio file handling: Audio files selected by user must enforce `< 1.5MB` size limit to prevent `localStorage` `QuotaExceededError`.
3. Timed test text looping: During a timed test (1, 2, 3, 5 min), when `cursor >= currentText.length` before time reaches 00:00, the text buffer must seamlessly loop to ensure continuous typing.
4. Input listener isolation: Typing inside article textareas or title inputs in `#modal-settings` must never trigger typing engine keystrokes, typo sounds, or stats corruption.
5. Visual Guide for Symbols: Every symbol in Lessons 13 and 14 must have explicit keycode, hand, finger, and Shift mappings in `ARABIC_MAPPINGS` and `ENGLISH_MAPPINGS`.

---

### Task 1: Settings Modal Skeleton & Trainee Management Engine

**Files:**
- Modify: `F:\arabictyping\assets\ui\index.html`
- Modify: `F:\arabictyping\assets\ui\app.js`
- Modify: `F:\arabictyping\assets\ui\style.css`
- Test: `tests/profile_store_tests.rs`

**Steps:**
- [ ] Add `#btn-settings` icon button with gear SVG to `.nav-controls` in `index.html`.
- [ ] Add `#modal-settings` modal skeleton to `index.html` with tabs navigation header:
  - `tab-btn-trainees` -> `#tab-settings-trainees`
  - `tab-btn-articles` -> `#tab-settings-articles`
  - `tab-btn-dictations` -> `#tab-settings-dictations`
  - `tab-btn-preferences` -> `#tab-settings-preferences`
- [ ] Add "إدارة وحذف المتدربين..." action item to `#dropdown-users` in `index.html` that triggers `openSettingsModal('trainees')`.
- [ ] Implement `openSettingsModal(tabName)`, `closeSettingsModal()`, and `switchSettingsTab(tabName)` in `app.js`.
- [ ] Update `setupKeyboardListener()` in `app.js` so that when `#modal-settings` is visible:
  - If `e.key === 'Escape'`, close settings modal.
  - Return early (`return;`) to allow native text input inside input and textarea elements without tutor interference.
- [ ] Implement `renderTraineesManagementList()` in `app.js` to render trainee cards with Avatar, Name, Level, Target WPM, and a red "حذف" (Delete) button.
- [ ] Implement `confirmDeleteTrainee(name)` with a confirmation dialog:
  - Prevent deleting if `profiles.length <= 1` with toast: `"يجب أن يبقى متدرب واحد على الأقل في النظام"`.
  - Send strictly formatted IPC: `sendIpc({ action: "DeleteUser", payload: { name: traineeName } })`.
  - Update `profileStore.profiles` synchronously, switch active trainee if deleted, re-render UI, and refresh trainee list.
- [ ] Style `#modal-settings` and trainee management list in `style.css`.
- [ ] Run `cargo test --test profile_store_tests` to verify backend delete invariants.

---

### Task 2: Custom Articles Creator & Manager

**Files:**
- Modify: `F:\arabictyping\assets\ui\index.html`
- Modify: `F:\arabictyping\assets\ui\app.js`
- Modify: `F:\arabictyping\assets\ui\style.css`

**Steps:**
- [ ] In `#tab-settings-articles`, create article creation form:
  - Category `<select>` (تاريخ، أدب، علوم، تكنولوجيا، رياضة، عام).
  - Title `<input type="text">`.
  - Content `<textarea rows="6">`.
  - Save button: `btn-save-custom-article`.
  - Custom articles list container: `#custom-articles-list`.
- [ ] In `app.js`, implement `saveCustomArticle()`:
  - Validate non-empty title and content (>20 characters).
  - Create record: `{ id: 'custom_' + Date.now(), category, title, text, language: currentLanguage, createdAt: new Date().toISOString() }`.
  - Load and prepend to `localStorage['custom_articles']`.
  - Call `populateArticlesDropdown()` so custom articles appear immediately in `#dropdown-articles` with a badge `"✨ [مخصص]"`.
  - Render list of custom articles with "حذف المقال" button.
- [ ] Implement `deleteCustomArticle(id)` to remove custom article from `localStorage` and refresh dropdown.
- [ ] Update `loadArticle()` to handle custom article IDs seamlessly.

---

### Task 3: Custom Audio Dictation Creator with File Size Guard

**Files:**
- Modify: `F:\arabictyping\assets\ui\index.html`
- Modify: `F:\arabictyping\assets\ui\app.js`
- Modify: `F:\arabictyping\assets\ui\style.css`

**Steps:**
- [ ] In `#tab-settings-dictations`, create dictation creation form:
  - Title `<input type="text">`.
  - Audio file picker: `<input type="file" id="custom-dictation-file" accept="audio/mpeg,audio/wav,audio/ogg">`.
  - Accompanying text `<textarea rows="6">`.
  - File info hint: "الحد الأقصى لحجم الملف الصوتي 1.5 ميجابايت (MP3, WAV, OGG)".
  - Save button: `btn-save-custom-dictation`.
  - Custom dictations list container: `#custom-dictations-list`.
- [ ] In `app.js`, implement `saveCustomDictation()`:
  - Check `file.size <= 1.5 * 1024 * 1024` (reject with error if exceeded: `"حجم الملف الصوتي كبير جداً (الحد الأقصى 1.5 ميجابايت)"`).
  - Read file via `FileReader.readAsDataURL(file)`.
  - Schema: `{ id: 'cdict_' + Date.now(), title, audioDataUrl, text, createdAt: new Date().toISOString() }`.
  - Save in `localStorage['custom_dictations']`.
  - Call `populateDictationsDropdown()` to show in `#dropdown-dictation` with `"✨ [مخصص]"`.
- [ ] Implement `deleteCustomDictation(id)` to remove from storage and refresh.
- [ ] Update `loadDictation(id)` to play custom `audioDataUrl` through `#dictation-audio` and `#dictation-player-bar`.

---

### Task 4: Smart Weak-Keys Adaptive Drill Generator

**Files:**
- Modify: `F:\arabictyping\assets\ui\index.html`
- Modify: `F:\arabictyping\assets\ui\app.js`
- Modify: `F:\arabictyping\assets\ui\style.css`

**Steps:**
- [ ] In `handleKeystroke(e)` in `app.js`:
  - When a mismatch occurs between `e.key` and `targetChar`, record the expected character:
    `activeUserMistakes[targetChar] = (activeUserMistakes[targetChar] || 0) + 1;`
  - Persist `activeUserMistakes` per user in `localStorage['mistakes_' + activeUser]`.
- [ ] Add "🎯 تمرين نقاط الضعف الذكي" button to `#dropdown-lessons` and to `#modal-summary`.
- [ ] Implement `startWeakKeysDrill()`:
  - Check if mistakes exist. If empty, alert/toast: `"لا توجد أخطاء مسجلة بعد - تدرب على الدروس أولاً وسيقوم النظام بتحليل نقاط ضعفك تلقائياً"`.
  - Sort mistakes descending, pick top 3 to 5 error characters (e.g., `['ث', 'غ', 'ظ']`).
  - Generate a 4-line drill focusing on these keys with spaces and combinations (e.g., `"ثغظ ثغظ ظغث ثظغ غثظ..."`).
  - Set `exerciseTitle.textContent = "تمرين نقاط الضعف: التركيز على (" + weakChars.join("، ") + ")"`.
  - Launch typing engine on this generated drill.

---

### Task 5: Timed Speed Tests with Seamless Buffer Looping

**Files:**
- Modify: `F:\arabictyping\assets\ui\index.html`
- Modify: `F:\arabictyping\assets\ui\app.js`
- Modify: `F:\arabictyping\assets\ui\style.css`

**Steps:**
- [ ] Add timed test duration selector pills to `#dropdown-tests`:
  - ⏱️ دقيقة واحدة (1 Minute - 60s)
  - ⏱️ دقيقتان (2 Minutes - 120s)
  - ⏱️ 3 دقائق (3 Minutes - 180s)
  - ⏱️ 5 دقائق (5 Minutes - 300s)
  - ♾️ اختبار مفتوح (Open-ended)
- [ ] In `app.js`, add `testTimeLimitSeconds` and countdown interval:
  - If a time limit is active, the stats timer displays the remaining countdown (`01:00`, `00:59`, etc.).
  - When timer reaches 0, trigger `finishTimedSession()`, calculate final Net/Gross WPM based on duration, and show `#modal-summary` with timed test badge.
  - In `checkCompletion()`: if a timed test is running and `cursor >= currentText.length` while time remains, loop the text buffer seamlessly (`currentText += " " + currentTextOriginal; renderTextStream();`) so the typist can continue typing until the timer expires.

---

### Task 6: Interactive Pace Ghost Racer

**Files:**
- Modify: `F:\arabictyping\assets\ui\index.html`
- Modify: `F:\arabictyping\assets\ui\app.js`
- Modify: `F:\arabictyping\assets\ui\style.css`

**Steps:**
- [ ] Add `#pace-racer-bar` above the exercise card in `index.html`.
  - Target Speed label (`الهدف: 40 ك/د`).
  - Live Net WPM label (`الحالي: 45 ك/د`).
  - Delta badge (`#pace-delta-badge`).
- [ ] In `updateLiveMetrics()`:
  - If `elapsedSecs < 3` or `startTime === null`, display `"جاري القياس..."`.
  - Once elapsed ≥ 3s, calculate `delta = Math.round(liveNetWpm - targetWpm)`.
  - If `delta >= 0`, display `"متقدم بـ +" + delta + " ك/د"` with green badge styling.
  - If `delta < 0`, display `"متأخر بـ " + delta + " ك/د"` with orange badge styling.
- [ ] Add toggle in Settings Tab 4 (تفضيلات) to show/hide the pace racer.

---

### Task 7: Printable & Exportable Certificate of Achievement

**Files:**
- Modify: `F:\arabictyping\assets\ui\index.html`
- Modify: `F:\arabictyping\assets\ui\app.js`
- Modify: `F:\arabictyping\assets\ui\style.css`

**Steps:**
- [ ] Create `#modal-certificate` modal with ornamental executive border, Arabic typography, emblem SVG, student name, test date, WPM, accuracy, and official completion seal.
- [ ] Update `setupKeyboardListener()`: if `#modal-certificate` is visible, allow `Escape` to close, bypass tutor typing.
- [ ] In `#modal-summary`, if Net WPM ≥ Target WPM and Accuracy ≥ 90%, display a prominent button: `"🏆 إصدار وتوثيق شهادة الإنجاز"`.
- [ ] Implement `openCertificateModal()` and `printCertificate()`:
  - Uses `window.print()`.
  - Include `@media print` CSS in `style.css`: hides `.win-frame > :not(#modal-certificate)`, `#modal-certificate .modal-footer`, and styles `#modal-certificate .certificate-card` for standard A4 landscape printing.
- [ ] Implement `closeCertificateModal()`.

---

### Task 8: Symbols & Code Practice Drills with Complete Key & Finger Mappings

**Files:**
- Modify: `F:\arabictyping\assets\ui\index.html`
- Modify: `F:\arabictyping\assets\ui\app.js`

**Steps:**
- [ ] Add Lesson 13 (رموز البرمجة والأقواس) and Lesson 14 (الرموز الحسابية والترقيم) to `#dropdown-lessons`.
- [ ] Add curriculum drill texts for Lesson 13 and Lesson 14 to `ARABIC_LESSONS` and `ENGLISH_LESSONS`.
- [ ] Update `ARABIC_MAPPINGS` and `ENGLISH_MAPPINGS` in `app.js` with explicit keycode, hand, finger, and Shift mappings for ALL symbols:
  - `{`, `}`, `[`, `]`, `(`, `)`, `<`, `>`, `=`, `+`, `-`, `*`, `/`, `%`, `&`, `|`, `^`, `!`, `?`, `:`, `;`, `"`, `'`, `@`, `#`, `$`, `~`, `_`, `\`.
  - Ensure `updateVisualGuide()` correctly illuminates the matching physical key and opposite Shift key on both hands.

---

### Task 9: Dropdown & Scrollbar Polish

**Files:**
- Modify: `F:\arabictyping\assets\ui\style.css`

**Steps:**
- [ ] Apply `scrollbar-width: thin; scrollbar-color: ...` and `::-webkit-scrollbar` directly to `.nav-dropdown`, `.modal-card`, `.history-table-scroll`, and all scrollable containers.
- [ ] Set `max-height: 480px; overflow-y: auto;` on dropdowns to prevent clipping.
- [ ] Ensure dropdowns have smooth shadow, 12px border radius, and comfortable click targets.

---

### Task 10: Verification Test Suite, Security Scan & Release Build

**Files:**
- Create: `F:\arabictyping\tests\ui_settings_and_features_tests.rs`
- Run: `cargo test`
- Run: `cargo build --release`
- Scan: `npx --yes ecc-agentshield scan --path .`

**Steps:**
- [ ] Write integration test `tests/ui_settings_and_features_tests.rs`:
  - Reads `assets/ui/index.html` and `assets/ui/app.js` via `std::fs::read_to_string`.
  - Asserts existence of `#modal-settings`, `#btn-settings`, `#tab-settings-trainees`, `#tab-settings-articles`, `#tab-settings-dictations`, `#pace-racer-bar`, `#modal-certificate`.
  - Asserts existence of `confirmDeleteTrainee`, `saveCustomArticle`, `saveCustomDictation`, `startWeakKeysDrill`, `printCertificate`.
  - Asserts zero occurrences of "صخر" or "Sakhr".
- [ ] Run `cargo test` and confirm all suites pass.
- [ ] Run `ecc-agentshield` scan to ensure 0 vulnerabilities.
- [ ] Build release binary and update `F:\arabictyping\arabictyping.exe`.
