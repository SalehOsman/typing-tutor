# Implementation Plan: FEAT-38 Floating 2-Row Progress Card & Responsive Small-Screen Focus Mode

## Feature Summary
- **Goal**:
  1. Restructure `#resume-card` into a 2-row layout:
     - Row 1: Trainee greeting, overall completed lessons tally badge (e.g. `5 / 20 درساً (25%)`), and last passed session summary with speed & accuracy.
     - Row 2: Next recommended lesson (with previous attempt score if attempted, e.g. `محاولة سابقة 94.7%`), explicit passing criteria goal statement (`شرط الاجتياز المنهجي: دقة ≥ 95%`), and the 3 action buttons ([تابع ⏎], [أعد السابق], [اختر درساً آخر]).
  2. Implement CSS-driven floating focus mode on screens with height <= 820px:
     - Uses absolute floating overlay (`position: absolute; top: 10px; z-index: 20;`) so that hiding it causes ZERO layout shift (CLS = 0) on the exercise text and keyboard below.
     - On first keystroke (`cursor > 0` or typing event), adds `.is-typing` to workspace, smoothly transitioning `#resume-card` out (`opacity: 0; transform: translateY(-12px); pointer-events: none;`).
     - On exercise completion or reset, removes `.is-typing`, smoothly restoring the card.
     - Optimizes compact paddings and keyboard sizing on `@media (max-height: 820px)` so text and full virtual keyboard fit on screen without vertical scroll.
- **Target Files**:
  - `assets/ui/index.html`
  - `assets/ui/style.css`
  - `assets/ui/app.js`
  - `assets/ui/i18n/ar.json`
  - `assets/ui/i18n/en.json`
  - `tests/js/resume_card_2row_focus.test.js`

## Tasks Breakdown
1. **Task 1: Authored TDD Unit Tests (`tests/js/resume_card_2row_focus.test.js`)**
   - Assert HTML contains 2-row structure with `.resume-card-row-top` and `.resume-card-row-bottom`.
   - Assert `#resume-tally-badge` and `#resume-goal-badge` exist.
   - Assert `app.js` computes total completed lessons tally against catalog total.
   - Assert `style.css` contains `@media (max-height: 820px)` rules for floating overlay and zero layout shift.
   - Assert `.is-typing` / focus mode transitions out `#resume-card`.

2. **Task 2: HTML & Localization Updates**
   - In `assets/ui/index.html`: Restructure `#resume-card` into two semantic rows (`resume-card-row-top`, `resume-card-row-bottom`).
   - In `assets/ui/i18n/ar.json` & `en.json`:
     - Add `resume.tally`: `"{passed} من {total} درساً ({pct}%)"` / `"{passed} of {total} lessons ({pct}%)"`
     - Add `resume.goal_statement`: `"شرط الاجتياز المنهجي: دقة ≥ 95%"` / `"Passing Requirement: Accuracy ≥ 95%"`
     - Add `resume.previous_attempt`: `"محاولة سابقة {accuracy}%"` / `"Previous attempt {accuracy}%"`

3. **Task 3: JavaScript Logic in `assets/ui/app.js`**
   - Update `updateResumeCard`:
     - Calculate `passedLessonsCount` and `totalLessonsCount` from `progressMap` and catalog.
     - Render `#resume-tally-badge`.
     - Render `#resume-goal-badge`.
     - If next recommended lesson was attempted (has `progressMap[nextLessonId].best`), append previous attempt badge.
   - In `handleKeystroke`: add `workspace.classList.add('is-typing')`.
   - In `resetExerciseState` and `setExerciseCompletedUi`: remove `workspace.classList.remove('is-typing')`.

4. **Task 4: CSS Responsive Small-Screen & Floating Focus Mode Styling**
   - In `assets/ui/style.css`:
     - Style `.resume-card-row-top` and `.resume-card-row-bottom`.
     - Add `@media (max-height: 820px)` rules for floating overlay with smooth transitions.
     - Add compact padding rules for `.main-workspace`, `.exercise-card`, `.hand-card`, and `.key` heights so the entire interface fits without scrolling on 768p and 125%/150% scaled screens.

5. **Task 5: Verification, Security Gate, and Release Build**
   - Run `node --test tests/js/resume_card_2row_focus.test.js`.
   - Run `node --test tests/js/*.test.js`.
   - Run `cargo test --all-targets`.
   - Run AgentShield: `npx --yes ecc-agentshield scan --path .`.
   - Rebuild release binary `typing-tutor.exe`.
