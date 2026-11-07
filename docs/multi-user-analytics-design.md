# Multi-User Management & Daily Progress Analytics Design
## مدرب الطباعة (Arabic Typing Tutor)

- **Date**: 2026-11-06
- **Status**: Proposed
- **Author**: Antigravity & User

---

## 1. Problem Statement & Motivation
1. **Redundant Window Controls**: The application runs inside native Windows 11 window frames. The duplicate HTML titlebar buttons (`— ▢ ✕`) have no functionality and clutter the UI.
2. **Missing Multi-User Support**: Currently only a single static user profile exists. Users cannot add individual learner profiles, switch accounts, or measure day-by-day progress across multiple family members or students.
3. **Missing Historical Improvement Analytics**: Students need a clear, visual representation of their daily progress (Net WPM and Accuracy trends over time) to see tangible skill growth.

---

## 2. Architectural Design

```
+-------------------------------------------------------------------------+
|                              Windows 11 Native Frame                    |
+-------------------------------------------------------------------------+
| [Brand & Logo]              [Google Fonts & Zoom]   [👤 أحمد (مبتدئ) ▾] |
+-------------------------------------------------------------------------+
                                                               |
               +-----------------------------------------------+
               |
               v
    +---------------------------------------------------------------+
    | User Dropdown Menu                                            |
    | - Switch: [✓ أحمد (42 ك/د)] [سارة (55 ك/د)] [خالد (28 ك/د)]  |
    | - Action: [➕ إضافة متدرب جديد...]                           |
    | - Action: [📊 لوحة الإنجاز والتحسن اليومي...]                |
    +---------------------------------------------------------------+
```

### A. Rust Backend (`UserManager` in `src/model/profile.rs` & `src/ui/ipc.rs`)
- Store profiles in `%APPDATA%\ArabicTyping\profiles\<username>.json`.
- A metadata registry `manifest.json` tracks the `active_user` and list of known profiles.
- Automatic creation of a default profile `المتدرب` on first launch.
- IPC handlers:
  - `ListUsers` -> returns all user summaries and the active user name.
  - `SwitchUser { name }` -> switches active user and returns profile data.
  - `CreateUser { name, level, target_wpm, language }` -> creates, saves, and activates new user.
  - `DeleteUser { name }` -> removes user (unless it's the last remaining user).
  - `GetActiveUserProfile` -> returns full profile with session history.
  - `SaveSessionResult { ... }` -> records session into active user's history and updates disk.

### B. Clean Windows 11 Titlebar & Header Refactor
- Remove `#btn-minimize`, `#btn-maximize`, `#btn-close` from `index.html`.
- Place the `user-pill` on the top bar:
  - Displays user avatar icon, active name, and badge.
  - Clicking toggles the user dropdown.

### C. Daily Improvement Analytics Dashboard (Modal)
- **Summary Cards**:
  - أعلى سرعة (Best Net WPM)
  - متوسط السرعة (Average Net WPM)
  - متوسط الدقة (Overall Accuracy %)
  - عدد الجلسات ووقت التدريب الإجمالي
- **SVG Trend Chart (مخطط تطور السرعة يوماً بيوم)**:
  - Pure SVG vector line chart plotting daily average Net WPM over time.
  - Responsive, dark/light theme aware, zero external heavy chart dependencies.
- **Session History Table**:
  - Date & time, Exercise title/type, Net WPM, Accuracy %, Errors, Rating.

---

## 3. Verification & Acceptance Criteria
1. Unit tests in `tests/user_manager_tests.rs`:
   - Multiple user creation, switching, persistence, and isolation.
   - Session recording to specific active user without polluting others.
2. IPC tests in `tests/user_ipc_tests.rs`:
   - Handling `ListUsers`, `CreateUser`, `SwitchUser`, `SaveSessionResult`.
3. UI verification in `tests/ui_user_controls_tests.rs`:
   - Absence of duplicate window buttons in HTML.
   - Presence of user pill, user modal, and analytics dashboard.
4. AgentShield security scan passes Grade A (100/100).
