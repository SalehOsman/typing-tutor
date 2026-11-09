# Session Handoff — FEAT-38 & FEAT-39: Floating Progress Card, Differentiated Feedback & Real-Time Invalidation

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
  - On screens with viewport height $\le 820\text{px}$ (including 1080p laptops at 125% and 150% scaling, and 1366x768 screens), `#resume-card` floats as an absolute overlay (`position: absolute; top: 10px; inset-inline: 16px; z-index: 20; backdrop-filter: blur(25px)`).
  - Because it is taken out of flow on small screens, hiding it produces **Zero Cumulative Layout Shift (CLS = 0)**: the exercise text and keyboard remain completely stationary.
  - On first keystroke (`cursor > 0`), `.is-typing` is added to `#main-workspace`, triggering a smooth slide up and fade out (`opacity: 0; transform: translateY(-16px); pointer-events: none`).
  - On exercise completion or reset, `.is-typing` is removed, smoothly restoring the card with updated metrics.
  - Hover peek support: hovering near the top while typing gently reveals the floating card (`opacity: 0.96; pointer-events: auto`).
- **Small-Screen Ergonomic Padding & Heights**:
  - Compacted vertical paddings for `.main-workspace`, `.stats-bar`, `.exercise-card`, `.hand-card`, and keyboard keys (`.key` height `34px`) under `@media (max-height: 820px)` and `@media (max-height: 720px)` so that the text box and full virtual keyboard fit on screen without vertical scrolling.

### 2. FEAT-39: Differentiated Completion Feedback & Pedagogical Passing Criteria Transparency
- **Passing Criteria Transparency across 4 Touchpoints**:
  1. `modal-add-user`: Added contextual hint explaining that target speed is a personal goal tested in official speed tests, while lessons require $\ge 95\%$ accuracy to cement muscle memory without speed pressure.
  2. `modal-intro-guide`: Golden Rule 2 explicitly states that accuracy $\ge 95\%$ is required to pass lessons.
  3. `modal-summary`: Added dynamic `#summary-status-banner` above the stats grid. On pass ($\ge 95\%$), displays green celebratory banner. On retry ($< 95\%$), displays high-contrast amber retry banner, demotes `btn-modal-next` to outline, promotes `btn-modal-repeat` to primary, focuses it, and maps `Enter` to repeat the lesson safely instead of skipping ahead.
  4. `#completed-bar`: Dynamically displays retry message with orange accent when accuracy $< 95\%$.
- **Safe Accuracy Display**: Accuracy in the range $[94.5\%, 95.0\%)$ displays with 1 decimal place (e.g. `94.7%`) to eliminate the visual rounding contradiction where `Math.round(94.7)` showed `95%` on a failed attempt.
- **Real-Time Dropdown & Card Invalidation**: Invokes `populateLessonsDropdown` and `updateResumeCard` immediately in `saveSessionResult` and `setExerciseCompletedUi`, updating checkmarks, stage counters, percentages, and next lesson indicators in real time without requiring an app restart.

## Verification & Health
- **JS Unit Tests**:
  - `node --test tests/js/resume_card_2row_focus.test.js` (4/4 passing).
  - `node --test tests/js/completion_feedback_criteria.test.js` (6/6 passing).
  - `node --test tests/js/*.test.js` (247/247 passing).
- **Rust Backend**: `cargo test --all-targets` (29/29 test suites passing).
- **Security Gate**: `npx --yes ecc-agentshield scan --path .` (Grade A 100/100).
- **Release Executable**: Built and updated at `typing-tutor.exe` (5,448,192 bytes).

## Next Steps for User Review
1. Close any running instances of the app and run `typing-tutor.exe`.
2. Observe the 2-row layout in the floating resume card above the exercise.
3. Start typing in a lesson: notice the floating card smoothly disappears upwards without shifting the exercise text or keyboard.
4. Finish a lesson with $\ge 95\%$ accuracy: observe the green pass banner in the summary modal with `Enter` mapped to Next.
5. Finish a lesson with $< 95\%$ accuracy: observe the amber retry banner with `Enter` safely mapped to Repeat.
6. Notice that the dropdown checkmarks and next lesson indicators update immediately upon completion without restarting the application!
