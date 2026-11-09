# Session Handoff — FEAT-38, FEAT-39, FEAT-40 & FEAT-41: Progress Card, Feedback, Isolation & Lesson 1 Intensive Prototype

## Branch & Isolation Status
- **Git Branch**: `feature/FEAT-38` (Independent branch for user trial and feedback, as requested by the user: *"اريد تجربة ذلك على فرع مستقل حتى ان ظهر بشكل غير جيد نلغى هذا الفرع"*).
- **Merge Status**: Staged and committed on `feature/FEAT-38`. NOT merged to `main` pending user review.

## Summary of Completed Work

### 1. FEAT-38: 2-Row Curriculum Progress Resume Card & Small-Screen Focus Mode
- Restructured `#resume-card` in `assets/ui/index.html` into two semantic rows (`.resume-card-row-top`, `.resume-card-row-bottom`).
  - **Row 1**: Displays trainee greeting (`#resume-greeting`), overall completed lessons tally badge (`#resume-tally-badge`, e.g. `<bdi>5 من 20</bdi> درساً <bdi>(25%)</bdi>`), and last passed session summary (`#resume-summary`, e.g. `الدرس التمهيدي (بسرعة 53 ك/د · دقة 100%) ✓`).
  - **Row 2**: Displays next recommended lesson (`#resume-next-info`, e.g. `التالي: الدرس 5: علامات الترقيم...`), previous attempt badge if attempted (`🎯 محاولة سابقة 94.7%`), explicit passing criteria badge (`#resume-goal-badge`, `📋 شرط الاجتياز المنهجي: دقة ≥ 95%`), and the 3 action buttons (`[تابع ⏎]`, `[أعد السابق]`, `[اختر درساً آخر]`).
  - Applied `<bdi>` Unicode isolation to prevent BiDi number and slash flipping in Arabic RTL.
- **Floating Small-Screen Focus Mode & Zero CLS (`@media (max-height: 820px)`)**:
  - Absolute floating overlay with backdrop blur (`backdrop-filter: blur(25px)`). Hides smoothly on typing and returns on completion/reset with Zero Layout Shift.

### 2. FEAT-39: Differentiated Completion Feedback & Passing Transparency
- **Passing Criteria Transparency**: Contextual hint in `modal-add-user`, Rule 2 in `modal-intro-guide`, dynamic pass/retry status banner in `modal-summary`, and safe decimal accuracy formatting (`94.7%` instead of rounding to `95%`).
- **Keyboard Enter Safety**: Enter repeats failed lesson on retry; advances on pass.
- **Real-Time Dropdown Refresh**: Dropdown checkmarks and resume card refresh immediately upon lesson completion without restarting the app.

### 3. FEAT-40: Trainee Creation Isolation, Modal Stacking & Certificate Accuracy Parity
- **Modal Stacking Fix**: Added `#modal-add-user { z-index: 10020; }` in `assets/ui/style.css` so that opening the Add Trainee dialog from inside `#modal-settings` (z-index 9999) displays cleanly in the foreground without requiring the user to close settings manually.
- **Plain Text Hint Sanitation**: Removed literal `<bdi>` and `</bdi>` tags from `users.target_wpm_hint` in `ar.json` and `en.json`, ensuring clean typography without exposed code.
- **Trainee Creation State Isolation**: Updated `submitAddNewUser()` in `assets/ui/app.js` to trigger full user re-initialization (`switchActiveUser(name)`), which immediately clears the lessons dropdown to 0/20, resets `#resume-card` to fresh start, and auto-loads introductory Lesson 00 for the newly created trainee.
- **Certificate Accuracy Parity**: Aligned certificate praise text templates in `assets/ui/app.js` across stage, course, and achievements certificates to truthful `95%` minimum accuracy requirement (`الحد الأدنى للدقة: 95%` / `Min Accuracy: 95%`).

### 4. FEAT-41: Lesson 01 Concise Standard Track & Post-Completion Intensive Mode Prototype
- **Pedagogical Pacing Rationale**: Trainees experienced fatigue and excessive pressure trying to maintain 95% accuracy over a 709-character text (~7–9 mins).
- **Default Standard Track**: Lesson 01 now automatically loads a concise ~211-character drill directly: introduces `ن ي` alongside anchor keys `ب ت` and core vocabulary (`بيت بنت تين نبت بني تبين يبني`), keeping pure lead-in >= 70 characters and taking ~1.5–2 minutes to complete.
- **Post-Completion Intensive Drill**: Upon passing Lesson 01 ($\ge 95\%$), the summary completion modal (`#modal-summary`) reveals the button `[🎯 خوض التمرين المكثف]`. Clicking it loads the comprehensive 709-character drill with the badge indicator `(تمرين مكثف 🎯)`.
- Advancing to the next lesson automatically resets mode to `standard`. Repeating the intensive drill via `[أعد الدرس]` maintains intensive mode.

## Verification & Health
- **JS Unit Tests**:
  - `node --test tests/js/lesson_01_concise_intensive_prototype.test.js` (5/5 passing).
  - `node --test tests/js/trainee_creation_and_cert_parity.test.js` (5/5 passing).
  - `node --test tests/js/completion_feedback_criteria.test.js` (6/6 passing).
  - `node --test tests/js/resume_card_2row_focus.test.js` (4/4 passing).
  - All 257 tests pass in `tests/js/*.test.js`.
- **Rust Backend**: `cargo test --all-targets` (29/29 test suites passing).
- **Security Gate**: `npx --yes ecc-agentshield scan --path .` (Grade A 100/100).
- **Release Executable**: Built and updated at `typing-tutor.exe` (5,450,752 bytes).

## Instructions for User Review
1. Launch the updated application: [typing-tutor.exe](file:///f:/arabictyping/typing-tutor.exe).
2. **Review Trainee Creation & Modals (FEAT-40)**:
   - Open Settings -> Trainees -> Click `+ إضافة متدرب جديد...`:
     - The Add Trainee modal appears immediately on top in the foreground.
     - The hint text below target speed is clean plain text: `تحقيق دقة لا تقل عن 95% للاجتياز.` (no raw `<bdi>` code).
   - Create a new trainee (e.g. `متدرب تجريبي`):
     - Notice the dropdown immediately resets to an empty 0/20 state for the new trainee.
     - Notice the resume card resets to "بداية جديدة: مسار المبتدئين جاهز للتدريب" with Lesson 00 loaded.
   - View the certificate:
     - Notice the minimum accuracy requirement displays as `الحد الأدنى للدقة: 95%`.
3. **Review Lesson 1 Concise Drill & Intensive Mode Prototype (FEAT-41)**:
   - Select **الدرس 1** (`إصبعا الوسطى — ن ي`):
     - Notice the text is concise (~211 characters), taking ~1.5 minutes to complete.
   - Complete the drill with $\ge 95\%$ accuracy:
     - In the completion summary modal, observe the new button: `[🎯 خوض التمرين المكثف]`.
   - Click `[🎯 خوض التمرين المكثف]`:
     - The modal closes and loads the comprehensive 709-character drill for Lesson 1 with the title indicator `الدرس 1: إصبعا الوسطى — ن ي (تمرين مكثف 🎯)`.
   - Complete or navigate to the next lesson:
     - Next lesson automatically loads its standard track.
