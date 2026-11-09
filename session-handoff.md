# Session Handoff — FEAT-38, FEAT-39 & FEAT-40: Progress Card, Differentiated Feedback & Trainee Creation Isolation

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

## Verification & Health
- **JS Unit Tests**:
  - `node --test tests/js/trainee_creation_and_cert_parity.test.js` (5/5 passing).
  - `node --test tests/js/completion_feedback_criteria.test.js` (6/6 passing).
  - `node --test tests/js/resume_card_2row_focus.test.js` (4/4 passing).
  - All 252 tests pass in `tests/js/*.test.js`.
- **Rust Backend**: `cargo test --all-targets` (29/29 test suites passing).
- **Security Gate**: `npx --yes ecc-agentshield scan --path .` (Grade A 100/100).
- **Release Executable**: Built and updated at `typing-tutor.exe` (5,448,192 bytes).

## Instructions for User Review
1. Launch the updated application: [typing-tutor.exe](file:///f:/arabictyping/typing-tutor.exe).
2. Open Settings -> Trainees -> Click `+ إضافة متدرب جديد...`:
   - Notice the Add Trainee modal now appears immediately on top in the foreground.
   - Notice the hint text below target speed is clean plain text: `تحقيق دقة لا تقل عن 95% للاجتياز.` (no `<bdi>` code).
3. Create a new trainee (e.g. `متدرب تجريبي`):
   - Notice the dropdown immediately resets to an empty 0/20 state for the new trainee (no checkmarks or stats carried over from the previous user).
   - Notice the resume card resets to "بداية جديدة: مسار المبتدئين جاهز للتدريب" with Lesson 00 loaded.
4. View the certificate:
   - Notice the minimum accuracy requirement displays as `الحد الأدنى للدقة: 95%`.
