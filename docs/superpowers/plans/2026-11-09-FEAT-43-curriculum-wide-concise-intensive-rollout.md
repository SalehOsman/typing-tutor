# Implementation Plan: FEAT-43 Curriculum-Wide Concise Standard Track & Post-Completion Intensive Drills Rollout

## Context & Objectives
User request:
*"اريد الان تطبيق الدرس والدروس المكثفة على كافة الدروس"*
(Now I want to apply the concise standard drill and intensive drills across ALL lessons).

Following the successful prototype on Lesson 01 (FEAT-41 & FEAT-42), we generalize the two-tier lesson pacing architecture to **all 20 lessons (Lessons 0 to 19)** for both Arabic and English:
1. **Default Standard Track**: Automatically and directly serves a concise ~200–210 character drill (~1.5–2 minutes) across all multi-stage lessons to eliminate cognitive fatigue and high-stakes 95% accuracy failure frustration.
2. **Post-Completion Intensive Drill**: Upon passing ANY lesson ($\ge 95\%$), both `#modal-summary` and `#exercise-completed-bar` display `[🎯 خوض التمرين المكثف]`.
3. **Execution & Navigation**:
   - Clicking `[🎯 خوض التمرين المكثف]` loads the comprehensive ~680–710 character deep drill with badge indicator `(تمرين مكثف 🎯)`.
   - Repeating the lesson (`repeatCurrentLesson()`) retains the active mode (standard or intensive).
   - Advancing to the next lesson (`goToNextLesson()`) automatically resets to `standard` mode for that next lesson.
   - Lessons with <= 250 total characters (e.g., Lesson 00) naturally run full text without an intensive button.

---

## Technical Specifications

### 1. Curriculum Composition Logic (`assets/ui/typing-core.js`)
- Update `composeLessonText(lessonData, lessonNum, mode = 'standard')`:
  - Calculate `fullJoined = stageTexts.join(separator)`.
  - If `mode === 'intensive'` or `stageTexts.length <= 1` or `fullJoined.length <= 250`:
    Return `fullJoined` (trimmed with double spaces collapsed).
  - Standard mode (`mode !== 'intensive'`):
    - Take `stageTexts[0]` (`introduce`), which establishes the pure lead-in and initial key pairings.
    - If `stageTexts[0].length >= 200`: return `stageTexts[0]`.
    - Otherwise, select vocabulary pool from `stageTexts[2]` (`words`) or `stageTexts[1]` (`reinforce`).
    - Split vocabulary pool by whitespace and append whole words until total text length reaches ~200–210 characters.
    - Join `stageTexts[0]` and appended words using `separator` (' ' for order <= 5, '\n' for order > 5).
    - Guarantees:
      - Length is consistently ~200–215 characters for every multi-stage lesson across Arabic and English.
      - Preserves pure lead-in >= 70 characters.
      - Zero unlearned characters (words stage only uses letters learned up to that lesson).
      - Respects `\n` vs `' '` stage separation rules.

### 2. UI State & Button Orchestration (`assets/ui/app.js`)
- Helper function `hasIntensiveDrill(lessonNum, lessonData)`:
  - Returns `true` if `lessonData` has multiple stages and total characters > 250 (i.e. Lessons 1 to 19).
- In `showSummaryModal`:
  - Show `#btn-modal-intensive` if:
    `currentExerciseType === 'lesson' && passed && currentLessonMode !== 'intensive' && hasIntensiveDrill(currentLessonId, currentLessonData)`.
- In `setExerciseCompletedUi`:
  - Show `#btn-inline-intensive` if:
    `isExerciseCompleted && currentExerciseType === 'lesson' && Boolean(lastExercisePassed) && currentLessonMode !== 'intensive' && hasIntensiveDrill(currentLessonId, currentLessonData)`.
- In `loadLesson(num, mode)`:
  - Displays ` (تمرين مكثف 🎯)` or ` (Intensive Drill 🎯)` on any lesson when `mode === 'intensive'`.
- In `bindClick('btn-modal-intensive', ...)` and `bindClick('btn-inline-intensive', ...)`:
  - Calls `loadLesson(currentLessonId || 1, 'intensive')`.
- In `goToNextLesson()`:
  - Resets `currentLessonMode = 'standard'`.

---

## Verification Plan
1. Unit tests in `tests/js/curriculum_wide_concise_intensive.test.js`:
   - Validates that `composeLessonText` in standard mode produces ~200–215 characters for all Lessons 1..19 in Arabic and English.
   - Validates that `composeLessonText` in intensive mode produces >= 600 characters for all Lessons 1..19.
   - Validates that Lesson 0 produces its full text.
   - Validates that pure lead-in and character sets are 100% compliant with curriculum specs.
   - Validates `#btn-modal-intensive` and `#btn-inline-intensive` display across different lessons (e.g. Lesson 2, Lesson 5, Lesson 10).
2. Full regression suites: `node --test tests/js/*.test.js` and `cargo test --all-targets`.
3. AgentShield security scan: `npx --yes ecc-agentshield scan --path .`.
4. Standalone release binary compilation and test.
