# Implementation Plan: FEAT-41 Lesson 01 Concise Standard Track & Post-Completion Intensive Mode Prototype

## Context & Objectives
Trainee feedback revealed that 700+ characters for beginner drills is cognitively exhausting and creates high-stakes failure frustration under the 95% accuracy gate.
Per user consensus, we implement a two-tier pacing prototype on **Lesson 01** (`ar-beginner-01`):
1. **Default Standard Track**: Automatically and directly loads a concise ~211-character drill (introducing `ن ي` with anchor keys `ب ت` and core vocabulary) for swift 1.5–2 min mastery.
2. **Post-Completion Intensive Drill**: Upon passing Lesson 1 ($\ge 95\%$), the summary modal surfaces an optional button: `[🎯 خوض التمرين المكثف]`.
3. Clicking it loads the comprehensive 709-character drill with an explicit badge indicator (`الدرس 1: تمرين مكثف 🎯`), rewarding trainees who wish to cement deeper repetition without obstructing curriculum progression.

---

## Technical Specifications

### 1. `TypingCore.composeLessonText(lessonData, lessonNum, mode)`
- In `assets/ui/typing-core.js`:
  - Signature: `composeLessonText(lessonData, lessonNum, mode = 'standard')`.
  - For Lesson 1 (`ar-beginner-01`):
    - When `mode === 'intensive'`: joins all 4 stages (`introduce`, `reinforce`, `words`, `sentences`) yielding the full 709-character text.
    - When `mode !== 'intensive'` (default): returns a curated, pedagogically complete ~211-character text combining stage 0 (`introduce`) and real vocabulary (`بيت بنت تين نبت بني تبين يبني`), preserving the 76-char pure lead-in and zero unlearned characters.
  - For other lessons: continues returning joined stage texts until general rollout.

### 2. DOM & Localization
- `assets/ui/index.html`:
  - In `#modal-summary` `.modal-actions`, add `#btn-modal-intensive` with `display: none;` and `data-i18n="summary.btn_intensive_drill"`.
- `assets/ui/i18n/ar.json` & `en.json`:
  - Add `summary.btn_intensive_drill` ("🎯 خوض التمرين المكثف" / "🎯 Take Intensive Drill").
  - Add `lesson.badge_intensive` ("تمرين مكثف 🎯" / "Intensive Drill 🎯").

### 3. Application State & Orchestration (`assets/ui/app.js`)
- Module variable: `let currentLessonMode = 'standard';`.
- In `loadLesson(num, mode = 'standard')`:
  - Updates `currentLessonMode`.
  - Calls `TypingCore.composeLessonText(lessonData, lessonNum, currentLessonMode)`.
  - Appends badge to `title` when in intensive mode.
- In `showSummaryModal`:
  - If `currentExerciseType === 'lesson' && currentLessonId === 1 && passed && currentLessonMode !== 'intensive'`:
    Display `#btn-modal-intensive`.
  - Otherwise, hide `#btn-modal-intensive`.
- Bind click handler on `btn-modal-intensive`:
  - Closes summary modal and calls `loadLesson(1, 'intensive')`.
- In `repeatCurrentLesson`:
  - Retains `currentLessonMode`.
- In `goToNextLesson`:
  - Resets `currentLessonMode = 'standard'`.

---

## Verification
- Unit test: `tests/js/lesson_01_concise_intensive_prototype.test.js`.
- All JS tests: `node --test tests/js/*.test.js`.
- Rust backend: `cargo test --all-targets`.
- Security: `npx --yes ecc-agentshield scan --path .`.
- Binary: `cargo build --release` and updated `typing-tutor.exe`.
