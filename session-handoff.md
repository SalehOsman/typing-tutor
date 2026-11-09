# Session Handoff — FEAT-38 through FEAT-45 (Merged to Main)

## Branch & Isolation Status
- **Git Branch**: `main`
- **Merge Status**: `feature/FEAT-38` has been fully and cleanly merged into `main` via fast-forward merge and deleted.
- **Repository State**: Clean, all tests passing.

## Summary of Delivered Features

### 1. FEAT-38: 2-Row Curriculum Progress Resume Card & Focus Mode
- Restructured `#resume-card` in `assets/ui/index.html` into two semantic rows (`.resume-card-row-top`, `.resume-card-row-bottom`).
- Absolute floating overlay with backdrop blur (`backdrop-filter: blur(25px)`). Hides smoothly on typing and returns on completion/reset with Zero Layout Shift.

### 2. FEAT-39: Differentiated Completion Feedback & Passing Transparency
- Passing Criteria Transparency: Contextual hint in `modal-add-user`, Rule 2 in `modal-intro-guide`, dynamic pass/retry status banner in `modal-summary`, and safe decimal accuracy formatting (`94.7%` instead of rounding to `95%`).
- Keyboard Enter Safety & real-time dropdown refresh.

### 3. FEAT-40: Trainee Creation Isolation, Modal Stacking & Certificate Accuracy Parity
- Raised modal-add-user z-index to `10020` over settings modal `9999`.
- Sanitized `users.target_wpm_hint` to plain text.
- Trainee creation isolated by triggering `switchActiveUser(name)`.
- Certificate texts and fallback aligned to `95%` minimum accuracy.

### 4. FEAT-41 & FEAT-43: Curriculum Pacing Two-Tier (Concise Standard & Intensive Track)
- **Standard Track**: Every multi-stage lesson across all 20 lessons (Lessons 1 to 19) in Arabic and English now automatically serves a concise ~200-character drill (introductory pure lead-in + core vocabulary) taking ~1.5 minutes, eliminating cognitive fatigue and 95% accuracy failure frustration.
- **Intensive Drill**: Upon passing any lesson ($\ge 95\%$), both the summary modal (`#modal-summary`) and the inline completed bar (`#exercise-completed-bar`) display `[🎯 خوض التمرين المكثف]`, launching the full ~650–710 character deep drill with `(تمرين مكثف 🎯)` title badge.
- **Orientation Exemption**: Lesson 0 (introductory orientation drill) correctly remains full unclipped text (94 chars in Arabic, 252 chars in English) without intensive buttons.

### 5. FEAT-42: Fullscreen Window Launch, Topmost Focus, Inline Intensive Drill & Resume Card Badge Clarification
- Tao window launches maximized across the full screen and elevated to the foreground above open windows.
- Added inline `#btn-inline-intensive` action to `#exercise-completed-bar`.
- Removed misleading previous attempt badge from `#resume-next-info` in `#resume-card`.

### 6. FEAT-44: Words War Retro Minigame Engine — Adaptive Multi-Tier Engine & Exit Action
- **3 Adaptive Difficulty Tiers**: Beginner (2-3 chars, slow velocity, 5 hearts), Intermediate (4-5 chars, moderate velocity, 3 hearts), Pro (6-10 chars, fast velocity, 3 hearts).
- **Curriculum-Learned Vocabulary Toggle**: Optional toggle to constrain word drops strictly to vocabulary learned in passed lessons.
- **Dynamic Wave Acceleration**: Velocity scales smoothly per wave and combo streaks with strict safety cap at 1.8x.
- **Dedicated Exit Button**: Added `[🚪 إنهاء اللعبة والعودة]` button (`#btn-game-exit-summary`) to return directly to the main curriculum from the game-over/victory card.

### 7. FEAT-45: In-App Support / Donation Modal, Safe External Navigation & Single-Instance Mutex
- **Discreet Header Support Button**: `[☕ دعم المشروع] / [☕ Support]` added to the top navigation bar.
- **Pledge & Ko-fi Modal**: `#modal-support` displays permanent free software guarantee (`🕊️ هذا البرنامج مجاني 100% وسيبقى دائماً مجانياً للجميع`), transparent voluntary support message, and official Ko-fi link (`https://ko-fi.com/salehosman`).
- **Safe External Navigation**: Native `ShellExecuteW` on Windows routes external links to the OS default browser without navigating WebView2 or disrupting active typing buffers.
- **Local App Virtual Host Exemption (`is_local_app_url`)**: Exempted `http://app.localhost`, `https://app.localhost`, `app://`, `about:`, `data:`, `blob:` from external interception, eliminating startup black screens and unwanted browser popups.
- **Single-Instance Application Mutex (`SingleInstanceGuard`)**: Named Windows Mutex (`Local\TypingTutorAppMutex`) with `focus_existing_window` brings the active window to the front and terminates subsequent instances cleanly, preventing WebView2 data directory collisions and frozen windows.

## Verification & Health
- **JS Unit Tests**: 281/281 passed across all test suites in `tests/js/*.test.js`.
- **Rust Backend**: 32/32 test suites passed cleanly (`cargo test --all-targets`).
- **AgentShield Security Scan**: Grade **A (100/100)**, 0 vulnerabilities, 0 hardcoded secrets.
- **Executable**: Release binary compiled and updated at `.\typing-tutor.exe` (5,495,808 bytes).
