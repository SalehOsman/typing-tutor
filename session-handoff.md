# Session Handoff — FEAT-38: Floating 2-Row Progress Card & Small-Screen Focus Mode

## Branch & Isolation Status
- **Git Branch**: `feature/FEAT-38` (Independent branch for user trial and feedback, as requested by the user: *"اريد تجربة ذلك على فرع مستقل حتى ان ظهر بشكل غير جيد نلغى هذا الفرع"*).
- **Merge Status**: Staged and committed on `feature/FEAT-38`. NOT merged to `main` pending user review.

## Summary of Completed Work
1. **2-Row Curriculum Progress Resume Card**:
   - Restructured `#resume-card` in `assets/ui/index.html` into two semantic rows (`.resume-card-row-top`, `.resume-card-row-bottom`).
   - **Row 1**: Displays trainee greeting (`#resume-greeting`), overall completed lessons tally badge (`#resume-tally-badge`, e.g. `<bdi>5 من 20</bdi> درساً <bdi>(25%)</bdi>`), and last passed session summary (`#resume-summary`, e.g. `الدرس التمهيدي (بسرعة 53 ك/د · دقة 100%) ✓`).
   - **Row 2**: Displays next recommended lesson (`#resume-next-info`, e.g. `التالي: الدرس 5: علامات الترقيم...`), previous attempt badge if attempted (`🎯 محاولة سابقة 94.7%`), explicit passing criteria badge (`#resume-goal-badge`, `📋 شرط الاجتياز المنهجي: دقة ≥ 95%`), and the 3 action buttons (`[تابع ⏎]`, `[أعد السابق]`, `[اختر درساً آخر]`).
   - Applied `<bdi>` Unicode isolation to prevent BiDi number and slash flipping in Arabic RTL.
2. **Floating Small-Screen Focus Mode & Zero CLS (`@media (max-height: 820px)`)**:
   - On screens with viewport height $\le 820\text{px}$ (including 1080p laptops at 125% and 150% scaling, and 1366x768 screens), `#resume-card` floats as an absolute overlay (`position: absolute; top: 10px; inset-inline: 16px; z-index: 20; backdrop-filter: blur(25px)`).
   - Because it is taken out of flow on small screens, hiding it produces **Zero Cumulative Layout Shift (CLS = 0)**: the exercise text and keyboard remain completely stationary.
   - On first keystroke (`cursor > 0`), `.is-typing` is added to `#main-workspace`, triggering a smooth slide up and fade out (`opacity: 0; transform: translateY(-16px); pointer-events: none`).
   - On exercise completion or reset, `.is-typing` is removed, smoothly restoring the card with updated metrics.
   - Hover peek support: hovering near the top while typing gently reveals the floating card (`opacity: 0.96; pointer-events: auto`).
3. **Small-Screen Ergonomic Padding & Heights**:
   - Compacted vertical paddings for `.main-workspace`, `.stats-bar`, `.exercise-card`, `.hand-card`, and keyboard keys (`.key` height `34px`) under `@media (max-height: 820px)` and `@media (max-height: 720px)` so that the text box and full virtual keyboard fit on screen without vertical scrolling.
4. **Non-Lesson Mode Safety**:
   - Guarded `updateResumeCard` and `hideResumeCard` so that curriculum progress card only renders for lessons (`currentExerciseType === 'lesson'`), preventing leakage into articles or audio dictation.

## Verification & Health
- **JS Unit Tests**: `node --test tests/js/resume_card_2row_focus.test.js` (4/4 passing).
- **All JS Tests**: `node --test tests/js/*.test.js` (241/241 passing).
- **Rust Backend**: `cargo test --all-targets` (29/29 test suites passing).
- **Security Gate**: `npx --yes ecc-agentshield scan --path .` (Grade A 100/100).
- **Release Executable**: Built and updated at `typing-tutor.exe` (5,438,976 bytes).

## Next Steps for User Review
1. Launch `typing-tutor.exe` or test in browser.
2. Observe the 2-row layout in the resume card above the exercise.
3. Type the first character to verify the floating card smoothly disappears upwards without any layout shift.
4. Complete or reset the lesson to verify the card re-appears with fresh stats.
5. If the user approves, merge `feature/FEAT-38` into `main`. If not, we can adjust or discard the branch cleanly!
