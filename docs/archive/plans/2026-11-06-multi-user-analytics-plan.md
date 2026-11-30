# Multi-User Management, Daily Analytics & UX Enhancements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement multi-user profiles, daily analytics with pure SVG charts, lesson navigation (Next/Repeat with Enter/Space shortcuts), fix bilingual language toggle (Arabic/English keyboards and lessons), and add Day/Night theme toggle.

**Architecture:** A unified `ProfileStore` in Rust manages user profiles and persists atomically to `%APPDATA%\ArabicTyping\profiles.json` using Windows-safe temp-file-and-replace semantics. Initial state is hydrated at startup via `with_initialization_script`. The frontend maintains optimistic in-memory state and notifies the backend via IPC. Redundant HTML titlebar buttons are removed in favor of native Windows 11 controls, a `#user-profile-pill`, a Day/Night theme toggle, and an enhanced summary modal with keyboard shortcuts.

**Tech Stack:** Rust 2024, Tao 0.37, Wry 0.57, Serde JSON, Vanilla JavaScript, HTML5, CSS3 Fluent Design.

**Spec:** `F:\arabictyping\docs\multi-user-analytics-design.md` (Note: Single `profiles.json` storage in `ProfileStore` supersedes the earlier multi-file proposal for crash-safety).

## Global Constraints
- Zero occurrences of "صخر" or "Sakhr" anywhere in the codebase.
- No third-party charting libraries (zero-dependency inline SVG only).
- Strict LTR orientation for physical keyboard and hands; RTL for Arabic UI copy.
- Metric sanitization: verify `is_finite()` and clamp accuracy to `0.0..=100.0`.
- All automated tests must pass; AgentShield security audit must score Grade A (100/100).

## Review Focus & Invariants
1. Windows-safe atomic file replacement: `save_atomic` must remove target before rename (`fs::remove_file(&path); fs::rename(&tmp_path, &path)`).
2. Active user deletion safety: Set `active_user = profiles[0].name` if deleted user was active; forbid deletion if only 1 user exists.
3. Summary modal shortcuts: `Enter` triggers next lesson, `Space` repeats lesson, `Esc` closes modal without typing into exercise.
4. Bilingual keyboard toggle: Switching to English updates keyboard key letters to QWERTY (`Q`, `W`, `E`...) and finger mapping to English.
5. Theme toggle: Persist `dark` / `light` in localStorage; apply smoothly via `document.documentElement.setAttribute('data-theme', theme)`.

---

### Task 1: Core ProfileStore & Windows-Safe Atomic Persistence

**Files:**
- Modify: `src/model/profile.rs`
- Test: `tests/profile_store_tests.rs`

- [ ] Step 1: Write failing test in `tests/profile_store_tests.rs` verifying `ProfileStore::load_or_create`, Windows-safe `save_atomic`, `add_user`, `switch_user`, `delete_user`, active user fallback, and `record_active_session`.
- [ ] Step 2: Run test to confirm it fails (`cargo test --test profile_store_tests`).
- [ ] Step 3: Implement `ProfileStore` struct in `src/model/profile.rs` with `active_user: String` and `profiles: Vec<UserProfile>`.
- [ ] Step 4: Implement `load_or_create` with legacy `profile.json` migration (renaming to `profile.json.bak` upon successful migration) and fresh default profile (`"المتدرب"`, `"مبتدئ"`, `30`, `"arabic"`).
- [ ] Step 5: Implement `save_atomic` using `.tmp` sibling file, `fs::remove_file(&path).ok()`, and `fs::rename(&tmp_path, &path)`.
- [ ] Step 6: Implement `add_user` (validation: 1..32 chars, no duplicates), `switch_user`, `delete_user` (safe fallback to `profiles[0]`), and `record_active_session` with metric sanitization.
- [ ] Step 7: Run `cargo test --test profile_store_tests` and ensure 100% pass.

---

### Task 2: IPC Request Handling & Startup Hydration

**Files:**
- Modify: `src/ui/ipc.rs`
- Modify: `src/ui/window.rs`
- Test: `tests/user_ipc_tests.rs`

- [ ] Step 1: Write failing test in `tests/user_ipc_tests.rs` verifying IPC message parsing and execution for `CreateUser`, `SwitchUser`, `DeleteUser`, `SaveSessionResult`, and `GetStore`.
- [ ] Step 2: Run test to confirm failure.
- [ ] Step 3: Extend `IpcRequest` in `src/ui/ipc.rs` to operate on `ProfileStore`.
- [ ] Step 4: In `src/ui/window.rs`, initialize `ProfileStore` and inject `window.__INITIAL_PROFILE_STORE__ = <json>` into the webview via `with_initialization_script`.
- [ ] Step 5: Update `with_ipc_handler` to dispatch requests to `handle_ipc_message(&mut store, req)` and call `store.save_atomic(&path)`.
- [ ] Step 6: Run `cargo test --test user_ipc_tests` and verify pass.

---

### Task 3: Clean Header, User Pill & Day/Night Theme Toggle

**Files:**
- Modify: `assets/ui/index.html`
- Modify: `assets/ui/style.css`
- Modify: `assets/ui/app.js`
- Test: `tests/ui_user_controls_tests.rs`

- [ ] Step 1: Write failing test in `tests/ui_user_controls_tests.rs` asserting removal of `#btn-minimize`, `#btn-maximize`, `#btn-close`, and presence of `#user-profile-pill`, `#dropdown-users`, and `#btn-toggle-theme`.
- [ ] Step 2: Run test to confirm failure.
- [ ] Step 3: Remove duplicate `#btn-minimize`, `#btn-maximize`, `#btn-close` from `index.html`.
- [ ] Step 4: Add `#user-profile-pill` in the titlebar/nav header and `#btn-toggle-theme` in the controls area.
- [ ] Step 5: In `style.css`, add CSS rules for `[data-theme="dark"]` (Fluent dark surface colors, dark keys, high contrast text) and style `#user-profile-pill` and `#dropdown-users`.
- [ ] Step 6: In `app.js`, implement `initTheme()`, `toggleTheme()`, `initProfileStore()`, and `renderUserHeader()`.
- [ ] Step 7: Run `cargo test --test ui_user_controls_tests` and verify pass.

---

### Task 4: Add User Modal, User Switcher & Empty State UX

**Files:**
- Modify: `assets/ui/index.html`
- Modify: `assets/ui/style.css`
- Modify: `assets/ui/app.js`
- Test: `tests/ui_modals_tests.rs`

- [ ] Step 1: Write failing test in `tests/ui_modals_tests.rs` asserting `#modal-add-user`, inputs (`#input-user-name`, `#select-user-level`, `#input-target-wpm`), and modal buttons.
- [ ] Step 2: Run test to confirm failure.
- [ ] Step 3: Add `#modal-add-user` dialog markup to `index.html`.
- [ ] Step 4: Add modal styling and backdrop in `style.css`.
- [ ] Step 5: Implement `openAddUserModal()`, `closeAddUserModal()`, `submitAddUser()`, and `switchUser(name)` in `app.js` with optimistic state update, IPC dispatch, and session reset.
- [ ] Step 6: Run `cargo test --test ui_modals_tests` and verify pass.

---

### Task 5: Daily Analytics Dashboard with Pure SVG Line Chart

**Files:**
- Modify: `assets/ui/index.html`
- Modify: `assets/ui/style.css`
- Modify: `assets/ui/app.js`
- Test: `tests/ui_analytics_tests.rs`

- [ ] Step 1: Write failing test in `tests/ui_analytics_tests.rs` asserting `#modal-analytics`, stat card containers, `#analytics-chart-container`, and `#analytics-history-table`.
- [ ] Step 2: Run test to confirm failure.
- [ ] Step 3: Add `#modal-analytics` dialog markup to `index.html`.
- [ ] Step 4: Style the analytics dashboard in `style.css` with responsive grid cards and scrollable history table.
- [ ] Step 5: In `app.js`, implement `openAnalyticsModal()`:
  - Aggregate sessions by date (`YYYY-MM-DD`).
  - If `history.length === 0`, render `<div class="chart-empty-msg">لا توجد جلسات تدريبية مسجلة بعد</div>`.
  - Otherwise, render pure inline `<svg>` plotting daily Net WPM and Accuracy with responsive points.
  - Populate recent sessions table.
- [ ] Step 6: Run `cargo test --test ui_analytics_tests` and verify pass.

---

### Task 6: Enhanced Summary Modal with Next/Repeat Shortcuts & Language Toggle Fix

**Files:**
- Modify: `assets/ui/index.html`
- Modify: `assets/ui/style.css`
- Modify: `assets/ui/app.js`
- Test: `tests/ui_summary_and_lang_tests.rs`

- [ ] Step 1: Write failing test in `tests/ui_summary_and_lang_tests.rs` verifying `#btn-modal-next`, `#btn-modal-repeat`, `#btn-modal-close`, English keyboard keys rendering when language is toggled, and shortcut keys handlers.
- [ ] Step 2: Run test to confirm failure.
- [ ] Step 3: In `index.html`, update `#summary-modal .modal-footer` with:
  - `<button class="fluent-btn btn-primary" id="btn-modal-next" onclick="nextLesson()">الانتقال للدرس التالي (Enter ↵)</button>`
  - `<button class="fluent-btn btn-secondary" id="btn-modal-repeat" onclick="repeatLesson()">إعادة الدرس (Space ␣)</button>`
  - `<button class="fluent-btn btn-outline" id="btn-modal-close" onclick="closeSummaryModal()">تم (Esc)</button>`
- [ ] Step 4: In `app.js`, add `nextLesson()` and `repeatLesson()`. Attach window keydown listener while modal is open: `Enter` -> `nextLesson()`, `Space` -> `repeatLesson()`, `Escape` -> `closeSummaryModal()`.
- [ ] Step 5: Fix `toggleLanguage()` in `app.js`:
  - Toggle `currentLanguage` between `"arabic"` and `"english"`.
  - Update keyboard keys dynamically to English QWERTY (`Q, W, E...`) or Arabic (`ض, ص, ث...`).
  - Load English curriculum lessons when `english` is selected.
  - Update finger guide mapping to `ENGLISH_MAPPINGS`.
- [ ] Step 6: Run `cargo test --test ui_summary_and_lang_tests` and verify pass.

---

### Task 7: Full Verification, Release Compilation & Security Scan

**Files:**
- Modify: `feature_list.json`
- Modify: `progress.md`
- Modify: `session-handoff.md`

- [ ] Step 1: Run all test suites across the repository (`cargo test --manifest-path F:\arabictyping\Cargo.toml`).
- [ ] Step 2: Run AgentShield security scan (`npx --yes ecc-agentshield scan --path F:\arabictyping`). Ensure Grade A (100/100).
- [ ] Step 3: Build release binary (`cargo build --release --manifest-path F:\arabictyping\Cargo.toml`).
- [ ] Step 4: Copy to `F:\arabictyping\arabictyping.exe`.
- [ ] Step 5: Update documentation and handoff tracking.
