# FEAT-25: Startup Profile Selector, Progress Resume Card, and Lesson Completion Tracking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Provide a clean, seamless learner onboarding and progress resumption experience by eliminating legacy static text, adding a multi-user startup profile selector ("من سيتدرب الآن؟"), persisting per-user preferences, unifying beginner pass criteria (accuracy >= 95%) across the certificate engine and lesson list, and presenting a progress-driven "تابع من حيث وصلت" resume card.

**Architecture:** 
1. **Core Pass Criteria & Aggregation**: Unified single source of truth in `certificate-core.js` (`isPassingSession` and `computeAchievements`) recognizing curriculum goals (`accuracy >= 95%` for beginner lessons without speed gate). Single-pass $O(N)$ progress aggregator (`buildLessonProgressMap`) and next-lesson resolver (`resolveNextRecommendedLesson`). All lessons use actual catalog IDs **`0..19`** (total 20 beginner lessons per language).
2. **Data Model & IPC**: Extend Rust `UserProfile` and `IpcRequest` with backward-compatible `preferences: Option<UserPreferences>` (defaulting to Cairo, 24px, mechanical sound, enabled) and explicit `target_user` scoping on session writes to prevent cross-user desync. Add `ProfileStore::record_user_session` in Rust.
3. **UI Layer**: Accessible Fluent startup selector modal (`#modal-profile-selector`) shown when `profiles.length > 1` (zero friction for single-user installations), compact auto-dismissing resume card (`#resume-card`) above exercise text, and visual badges (`✓`, `○`, `التالي`) in lesson dropdown with unit counters. Support both synchronous desktop WebView2 and asynchronous Universal Browser mode.

**Tech Stack:** Rust (Edition 2024, Serde, Wry/Tao), JavaScript (Node.js test runner, vanilla DOM, CSS variables Fluent design), Inno Setup 6.

**Spec:** User requirements discussion (2026-11-08) & Architectural Audits (`egm-design`, `egm-zoom-out`, `egm-implementation-readiness`).

## Global Constraints
- 100% UTF-8, zero Mojibake, strictly preserve Arabic cursive shaping and RTL direction.
- Zero breaking changes to existing `profiles.json` files; all additions must deserialize cleanly with `#[serde(default)]`.
- Single source of truth for passing criteria: certificates and lesson badges must agree 100%.
- Single-user zero-friction rule: if `profileStore.profiles.length <= 1`, do not block startup with a modal.
- Clean state rule: no hardcoded exercise texts in JavaScript variables.
- Lesson index domain: beginner lessons are IDs **`0..19`** (total 20 beginner lessons per language). All truthiness checks must use `typeof currentLessonId === 'number' && currentLessonId >= 0` to never drop Lesson 0.
- Verification command: `cargo test --all-targets && node --test tests/js/*.test.js`.

## Review Focus
1. **Lesson 0 preservation**: Lesson 0 (`ar-beginner-00` / `en-beginner-00`) must never be dropped by `currentLessonId || null` or `exNum <= 0`.
2. **Pass rule split-brain**: Beginner with 96% accuracy and 15 WPM must show as passed in both lesson badges AND certificates via `computeAchievements`.
3. **State desynchronization on user switch**: Session results must include `target_user: profile.name` in payload, and Rust must record to that named user via `record_user_session`.
4. **Keystroke leakage**: Keystrokes in the startup profile modal must never leak into the typing engine or trigger audio clicks.
5. **All lessons completed edge case**: When a trainee finishes all 20 lessons (0..19), the resume card must not crash or try to load lesson 20; it should celebrate and suggest speed tests.
6. **No history / Lesson 0 edge case**: For fresh users, "Repeat previous" button must be safely disabled (`disabled` attribute) and next lesson defaults to 0 (or 1 if 0 is passed).

---

### Task 1: Pass Criteria & Progress Aggregation Alignment (Single Source of Truth)

**Files:**
- Modify: `assets/ui/certificate-core.js`
- Test: `tests/js/certificate_core.test.js`
- Create: `tests/js/progress_aggregation.test.js`

- [ ] **Step 1: Write failing tests for beginner pass rule, Lesson 0 support, and progress aggregation**
  - In `tests/js/progress_aggregation.test.js`:
    - `isPassingSession` with beginner goal `{ accuracy: 95, wpm: null }`: passes with accuracy 95.0% and WPM 12.0. Fails with accuracy 94.9%.
    - `isPassingSession` backward-compatibility: defaults to targetWpm (30) and accuracy 90% when goal is omitted.
    - Lesson 0 support: `computeAchievements` preserves Lesson 0 (`lesson_id: 0`) and awards completion when passed.
    - `computeAchievements` passes lesson goal (`catInfo.goal || { accuracy: 95, wpm: null }`) into `isPassingSession`.
    - `buildLessonProgressMap(history, language, catalog)`:
      - Accepts `history`, `language`, and optional `catalog` (defaults to 20 beginner lessons with IDs `0..19`).
      - Returns a plain Object mapping `lessonId` to `{ status: 'passed' | 'attempted' | 'unstarted' | 'next', best: { net_wpm: number, accuracy: number, date_iso: string } | null, attempts: number, firstPassDate: string | null }`.
      - Single authentic session rule: `best.net_wpm` and `best.accuracy` must come from the same single best passing session (highest accuracy, then highest net_wpm).
    - `resolveNextRecommendedLesson(progressMap, language, catalog)`:
      - Scans IDs `0..19`. Returns earliest lesson ID with `status !== 'passed'`.
      - If all 20 lessons (0..19) are passed, returns `null`.
- [ ] **Step 2: Run test to confirm failure**
  - Run: `node --test tests/js/progress_aggregation.test.js` (Must fail).
- [ ] **Step 3: Implement beginner pass rule and Lesson 0 support in `certificate-core.js`**
  - In `assets/ui/certificate-core.js`:
    - Update `isPassingSession(session, targetWpm, goal)`:
      - If `goal && goal.accuracy && (goal.wpm === null || goal.wpm === undefined)`: return `accuracy >= goal.accuracy`.
      - Else if `goal && goal.accuracy && typeof goal.wpm === 'number'`: return `netWpm >= goal.wpm && accuracy >= goal.accuracy`.
      - Else: return `netWpm >= target && accuracy >= 90`.
    - Update `computeAchievements`:
      - Allow `exNum >= 0` at lines 131 and 168 (do not drop `exNum === 0`).
      - When checking session records, extract `goal` from catalog (`catInfo.goal || { accuracy: 95, wpm: null }`) and pass to `isPassingSession(record, effectiveTarget, catInfo.goal)`.
- [ ] **Step 4: Implement `buildLessonProgressMap` and `resolveNextRecommendedLesson`**
  - In `assets/ui/certificate-core.js`:
    - Implement `buildLessonProgressMap(history, language, catalog)`.
    - Implement `resolveNextRecommendedLesson(progressMap, language, catalog)`.
    - Export both under `window.CertificateCore` and `module.exports`.
- [ ] **Step 5: Run tests and confirm green**
  - Run: `node --test tests/js/certificate_core.test.js tests/js/progress_aggregation.test.js`.
- [ ] **Step 6: Commit changes**
  - Commit message: `feat(core): align beginner pass criteria, support lesson 0, and add progress aggregator`

---

### Task 2: Eliminate Obsolete Hardcoded Text & Clean Bootstrapping

**Files:**
- Modify: `assets/ui/app.js:4-8`
- Modify: `assets/ui/app.js:2648, 2754`
- Create: `tests/js/startup_clean_state.test.js`

- [ ] **Step 1: Write failing test verifying no hardcoded legacy strings in app.js**
  - Test in `tests/js/startup_clean_state.test.js`:
    - Read `assets/ui/app.js` and assert `currentText` is initialized to empty string `""`.
    - Assert `currentTextOriginal` is `""`.
    - Assert no legacy text like `"كمنت شسيب"` exists as default fallback in variable declarations.
    - Assert `currentLessonId` checks in `app.js` support `0` (e.g. `typeof currentLessonId === 'number' && currentLessonId >= 0`).
- [ ] **Step 2: Run test to confirm failure**
  - Run: `node --test tests/js/startup_clean_state.test.js` (Must fail).
- [ ] **Step 3: Update `app.js` initialization and Lesson 0 truthiness**
  - In `assets/ui/app.js`:
    - Set `let currentText = "";` and `let currentTextOriginal = "";`.
    - At line 2648, replace `currentLessonId || null` with `(typeof currentLessonId === 'number' && currentLessonId >= 0) ? currentLessonId : null`.
    - At line 2754, replace `currentLessonId > 0` with `currentLessonId >= 0`.
    - In `DOMContentLoaded`, do not call `renderExerciseText()` with dummy text before active user's lesson is resolved.
- [ ] **Step 4: Run test to confirm green**
  - Run: `node --test tests/js/startup_clean_state.test.js`.
- [ ] **Step 5: Commit changes**
  - Commit message: `fix(ui): eliminate obsolete hardcoded currentText and fix lesson 0 truthiness checks`

---

### Task 3: Per-User Preferences Data Model in Rust & Scoped IPC

**Files:**
- Modify: `src/model/profile.rs`
- Modify: `src/ui/ipc.rs`
- Modify: `assets/ui/app.js`
- Modify: `tests/profile_tests.rs`
- Modify: `tests/user_ipc_tests.rs`

- [ ] **Step 1: Write failing Rust unit tests for `UserPreferences` and `record_user_session`**
  - In `tests/profile_tests.rs`:
    - Test deserialization of legacy `UserProfile` without preferences (verifies defaults are populated: `Cairo`, `24`, `mechanical`, `true`, `arabic`).
    - Test serialization and deserialization of `UserProfile` with `preferences: Some(UserPreferences { ... })`.
    - Test `ProfileStore::record_user_session`: providing `target_user: Some("سالم")` writes session directly to "سالم" even if `active_user` is "المتدرب". Providing `target_user: None` writes to `active_user`.
  - In `tests/user_ipc_tests.rs`:
    - Test `IpcRequest::UpdatePreferences { username, preferences }`.
    - Test `SaveSessionResult` with explicit `target_user`.
- [ ] **Step 2: Run cargo test to confirm failure**
  - Run: `cargo test --test profile_tests --test user_ipc_tests` (Must fail).
- [ ] **Step 3: Implement `UserPreferences` and `record_user_session` in `src/model/profile.rs`**
  - In `src/model/profile.rs`:
    - Define `UserPreferences`:
      ```rust
      #[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
      pub struct UserPreferences {
          #[serde(default = "default_pref_training_language")]
          pub training_language: String,
          #[serde(default = "default_pref_font_family")]
          pub font_family: String,
          #[serde(default = "default_pref_font_size")]
          pub font_size: u32,
          #[serde(default = "default_pref_sound_theme")]
          pub sound_theme: String,
          #[serde(default = "default_pref_sound_enabled")]
          pub sound_enabled: bool,
      }
      ```
    - Implement `Default` for `UserPreferences` returning `"arabic"`, `"Cairo"`, `24`, `"mechanical"`, `true`.
    - Add `#[serde(default)] pub preferences: Option<UserPreferences>` to `UserProfile`.
    - Add `pub fn record_user_session(&mut self, target_user: Option<&str>, record: SessionRecord)` to `ProfileStore`.
- [ ] **Step 4: Update IPC handling in `src/ui/ipc.rs` and frontend wiring in `app.js`**
  - In `src/ui/ipc.rs`:
    - Add `IpcRequest::UpdatePreferences { username: String, preferences: UserPreferences }`.
    - Add `#[serde(default)] pub target_user: Option<String>` to `SaveSessionResult`.
    - In `handle_ipc_message`, handle `UpdatePreferences` by finding profile with matching username and updating `profile.preferences`.
    - In `SaveSessionResult`, call `store.record_user_session(target_user.as_deref(), session_record)`.
  - In `assets/ui/app.js`:
    - In `saveSessionResult()`, pass `target_user: profileStore.active_user` in the `SaveSessionResult` payload.
    - Add `persistUserPreferences(prefs)` calling `sendIpc({ action: "UpdatePreferences", payload: { username: profileStore.active_user, preferences: prefs } })`.
- [ ] **Step 5: Run cargo tests to confirm green**
  - Run: `cargo test --test profile_tests --test user_ipc_tests`.
- [ ] **Step 6: Commit changes**
  - Commit message: `feat(profile): persist per-user preferences and add scoped IPC update handler`

---

### Task 4: Startup Profile Selector Modal ("من سيتدرب الآن؟")

**Files:**
- Modify: `assets/ui/index.html`
- Modify: `assets/ui/style.css`
- Modify: `assets/ui/app.js`
- Create: `tests/js/profile_selector_modal.test.js`

- [ ] **Step 1: Write failing JS tests for profile selector gate**
  - In `tests/js/profile_selector_modal.test.js`:
    - Modal HTML element `#modal-profile-selector` exists with `role="dialog"` and `aria-modal="true"`.
    - Single-user rule: If `profiles.length <= 1`, modal remains hidden (`display: none`).
    - Multi-user rule: If `profiles.length > 1`, modal displays profile cards with avatar initials (via `TypingCore.getInitials`), level badge, and last active summary.
    - Active user card is focused/selected by default; pressing `Enter` confirms selection and closes modal.
    - Arrow keys (Left/Right/Up/Down) navigate between trainee cards.
    - Keystrokes inside modal are trapped and do not dispatch typing keystrokes.
    - Applying user preferences: selecting a trainee calls `changeFont(prefs.font_family, false)`, `applyExerciseFont(...)`, sets `currentFontSize = prefs.font_size`, `setUiLanguage(...)`, `changeSoundType(...)`.
- [ ] **Step 2: Run test to confirm failure**
  - Run: `node --test tests/js/profile_selector_modal.test.js` (Must fail).
- [ ] **Step 3: Add HTML markup & CSS styles**
  - Add `#modal-profile-selector` modal card in `assets/ui/index.html`.
  - Add styles in `assets/ui/style.css` (Fluent design, avatar circle, active ring, keyboard focus styles).
- [ ] **Step 4: Implement logic in `assets/ui/app.js`**
  - Implement `checkAndShowProfileSelector()`:
    - If `profileStore.profiles.length > 1`, render cards and open `#modal-profile-selector`.
    - If `<= 1`, skip modal and call `applyActiveUserPreferences()`.
    - Invoke on `DOMContentLoaded` (desktop WebView2) and in `.then(data => ...)` of `/api/profile` (Universal Browser mode).
  - Implement keyboard navigation in `setupProfileSelectorKeyboardNav()`.
  - Integrate modal check in `setupKeyboardListener` to prevent keystroke leakage to typing engine.
  - Implement `applyActiveUserPreferences(profile)` invoking font, font size, sound, and language setters.
- [ ] **Step 5: Run tests and confirm green**
  - Run: `node --test tests/js/profile_selector_modal.test.js`.
- [ ] **Step 6: Commit changes**
  - Commit message: `feat(ui): add accessible startup profile selector modal with zero-friction single-user rule`

---

### Task 5: "تابع من حيث وصلت" (Progress-Driven Resume Card)

**Files:**
- Modify: `assets/ui/index.html`
- Modify: `assets/ui/style.css`
- Modify: `assets/ui/app.js`
- Create: `tests/js/resume_card.test.js`

- [ ] **Step 1: Write failing JS tests for resume card**
  - In `tests/js/resume_card.test.js`:
    - Element `#resume-card` exists above the text stream area.
    - Card renders greeting `أهلاً [الاسم] 👋`, last pass summary (or "لم تبدأ بعد"), and next suggested lesson.
    - Next lesson resolved from `CertificateCore.resolveNextRecommendedLesson` (earliest uncompleted in IDs `0..19`).
    - Actions: `#btn-resume-next`, `#btn-resume-repeat`, `#btn-resume-browse`.
    - `previousLessonId` derivation: highest passed lesson number (`id < nextLessonId`), or `null` if `nextLessonId === 0` (or no passes yet).
    - `#btn-resume-repeat` is disabled (`disabled` attribute) when `previousLessonId === null`.
    - When all 20 lessons (0..19) are passed, card displays a congratulatory message and suggests speed tests.
    - Card hides automatically when user navigates away to articles, tests, dictations, or begins typing (`cursor > 0`).
- [ ] **Step 2: Run test to confirm failure**
  - Run: `node --test tests/js/resume_card.test.js` (Must fail).
- [ ] **Step 3: Add HTML markup & CSS styles**
  - In `assets/ui/index.html`, place `#resume-card` in the main exercise container.
  - In `assets/ui/style.css`, style `#resume-card` as a compact, unobtrusive Fluent banner with smooth transitions.
- [ ] **Step 4: Implement resume card controller in `assets/ui/app.js`**
  - Add `updateResumeCard(activeUser)` calling `CertificateCore.buildLessonProgressMap`.
  - Wire action buttons:
    - `#btn-resume-next`: calls `loadLesson(nextLessonId)` and focuses typing area.
    - `#btn-resume-repeat`: calls `loadLesson(previousLessonId)`.
    - `#btn-resume-browse`: opens `toggleDropdown('dropdown-lessons')`.
  - Auto-hide card on first keystroke (`cursor > 0`) or tab switch.
- [ ] **Step 5: Run tests and confirm green**
  - Run: `node --test tests/js/resume_card.test.js`.
- [ ] **Step 6: Commit changes**
  - Commit message: `feat(ui): implement progress-driven resume card with keyboard-first navigation`

---

### Task 6: Visual Badges & Unit Counters in Lessons Menu

**Files:**
- Modify: `assets/ui/app.js`
- Modify: `assets/ui/style.css`
- Create: `tests/js/lesson_badges.test.js`

- [ ] **Step 1: Write failing JS tests for lesson list badges**
  - In `tests/js/lesson_badges.test.js`:
    - Lessons that passed beginner criteria render with `.badge-passed` (`✓` + best speed & accuracy, e.g. "32 ك/د · 97%").
    - Lessons attempted but not passed render with `.badge-attempted` (`○`).
    - The next recommended uncompleted lesson renders with `.badge-next` ("التالي").
    - Unit header displays progress counter (e.g., "صف الارتكاز 3/5").
    - English and Arabic tracks remain 100% isolated.
    - Supports Lesson 0 cleanly without missing badges.
- [ ] **Step 2: Run test to confirm failure**
  - Run: `node --test tests/js/lesson_badges.test.js` (Must fail).
- [ ] **Step 3: Update `populateLessonsDropdown` in `assets/ui/app.js`**
  - Call `CertificateCore.buildLessonProgressMap(profile.history, currentLanguage)` once per dropdown render ($O(N)$ efficiency).
  - Inject badges and unit counters dynamically.
- [ ] **Step 4: Add CSS badge styling in `assets/ui/style.css`**
  - Add styles for `.badge-passed` (green), `.badge-attempted` (orange), `.badge-next` (accent chip).
- [ ] **Step 5: Run tests and confirm green**
  - Run: `node --test tests/js/lesson_badges.test.js`.
- [ ] **Step 6: Commit changes**
  - Commit message: `feat(ui): add visual completion badges and unit counters to lesson selector`

---

### Task 7: Full Verification, Security Gate, and Release Packaging

**Files:**
- Modify: `feature_list.json`
- Modify: `progress.md`
- Output: `dist/TypingTutor-Setup.exe`

- [ ] **Step 1: Run comprehensive test suites**
  - Run `cargo test --all-targets` (all Rust tests must pass).
  - Run `node --test tests/js/*.test.js` (all JS tests must pass).
- [ ] **Step 2: Run AgentShield Security Gate**
  - Run: `npx --yes ecc-agentshield scan --path .` (Zero security/permission vulnerabilities).
- [ ] **Step 3: Build updated release binary**
  - Run: `cargo build --release --bin typing-tutor`.
  - Copy `target/release/typing-tutor.exe` to `./typing-tutor.exe`.
- [ ] **Step 4: Compile Inno Setup installer**
  - Run: `& "C:\Users\saleh\AppData\Local\Programs\Inno Setup 6\ISCC.exe" installer.iss`.
  - Verify updated `dist/TypingTutor-Setup.exe`.
- [ ] **Step 5: Update project tracking records**
  - Update `feature_list.json` (mark `FEAT-25` as `passing` with verification evidence).
  - Update `progress.md` and create `session-handoff.md`.
- [ ] **Step 6: Final commit**
  - Commit message: `chore(release): complete FEAT-25 and build updated desktop installer`
