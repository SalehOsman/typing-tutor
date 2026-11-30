# Eliminate Enter Key in Intro and Home-Row Lessons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ensure that Intro and Home-Row lessons (Lessons 0..5) in Arabic and English never require the Enter key (`Enter` / `\n`), composing their stage texts seamlessly with spaces (`' '`) instead of `'\n'`, while reserving `\n` for subsequent units (starting from Lesson 6) where Enter is integrated as a taught key.

**Architecture:**
1. Implement pure helper `composeLessonText(lessonData, lessonNum)` in `assets/ui/typing-core.js` that joins stages with `' '` for `intro` and `home-row` units (or order <= 5), and `'\n'` for subsequent lessons.
2. Wire `composeLessonText` into `loadLesson` in `assets/ui/app.js`.
3. Add automated unit tests in `tests/js/lesson_text_composition.test.js` verifying that lessons 0..5 produce zero `\n` characters across Arabic and English, and lessons >= 6 use `\n`.
4. Run complete test suites (205+ JS tests and all Rust tests), run AgentShield security audit, and rebuild release binary.

**Tech Stack:** JavaScript (Node.js test runner), Rust (Cargo), HTML5/CSS, AgentShield.

**Spec:** User pedagogical requirement for FEAT-28: No Enter key in Intro or Home-Row lessons.

## Global Constraints

- Zero Enter in Lessons 0..5: Lessons with `unit === 'intro'`, `unit === 'home-row'`, or `order <= 5` must yield composed exercise text with exactly 0 occurrences of `\n`.
- Continuous typing flow: Stages in lessons 0..5 flow naturally separated by a space (`' '`), wrapping automatically in `#text-display`.
- Subsequent lessons parity: Lessons from unit `top-row` onwards (order >= 6) retain `'\n'` stage separation.
- Backward compatibility: All 205 existing JS tests must remain green without regressions.

## Review Focus

1. **Premature Enter in Intro / Home-Row:** Any `\n` character entering `currentChars` in lessons 0..5 — prevented by `test_lessons_0_to_5_contain_zero_newline`.
2. **Double Spaces Between Stages:** Ensuring stage joining with `' '` trims cleanly without producing multiple consecutive spaces — verified in `composeLessonText`.
3. **Empty or Generated Stages:** Ensuring review/generated stages without text are filtered out safely.
4. **Subsequent Unit Preservation:** Ensuring lessons 6..19 still use `\n` stage separation when intended — verified in test suite.
5. **Dynamic Language Switch & Loader Safety:** `loadLesson` correctly handles both Arabic and English caches seamlessly.

---

### Task 1: Write Automated Unit Tests for `composeLessonText`

**Files:**
- Create: `tests/js/lesson_text_composition.test.js`

- [ ] **Step 1: Write failing red tests**
  - Create `tests/js/lesson_text_composition.test.js` with:
    - `test_compose_lesson_text_intro_and_home_row_contain_zero_newline`: tests `TypingCore.composeLessonText` with mock intro and home-row lessons. Asserts result does not contain `\n`.
    - `test_compose_lesson_text_subsequent_lessons_use_newline`: tests `TypingCore.composeLessonText` with mock top-row lesson (order 6). Asserts result contains `\n`.
    - `test_real_curriculum_lessons_0_to_5_compose_with_zero_newline`: loads real Arabic and English curriculum files for lessons 0..5 and asserts that `TypingCore.composeLessonText(lesson, order).includes('\n') === false`.

- [ ] **Step 2: Run test to verify it fails (Red)**
  - Run `node --test tests/js/lesson_text_composition.test.js`.
  - Expect failure because `composeLessonText` does not exist on `TypingCore` yet.

---

### Task 2: Implement `composeLessonText` and Wire into `app.js`

**Files:**
- Modify: `assets/ui/typing-core.js:750-782`
- Modify: `assets/ui/app.js:2398-2406`

- [ ] **Step 1: Implement `composeLessonText` in `typing-core.js`**
  - Add `composeLessonText(lessonData, lessonNum)`:
    - Filters stages having valid `text` and not `generated`.
    - Checks `isIntroOrHomeRow = (lessonData.unit === 'intro' || lessonData.unit === 'home-row' || num <= 5)`.
    - Uses `' '` as separator if `isIntroOrHomeRow`, else `'\n'`.
    - Returns `stageTexts.join(separator).trim()`.
  - Export `composeLessonText` in `TypingCoreApi`.

- [ ] **Step 2: Wire `composeLessonText` into `app.js`**
  - In `loadLesson` in `assets/ui/app.js`:
    - Replace `text = stageTexts.join('\n');` with:
      `text = (window.TypingCore && window.TypingCore.composeLessonText) ? window.TypingCore.composeLessonText(lessonData, lessonNum) : stageTexts.join((lessonNum <= 5 || lessonData.unit === 'intro' || lessonData.unit === 'home-row') ? ' ' : '\n');`

- [ ] **Step 3: Run test to verify it passes (Green)**
  - Run `node --test tests/js/lesson_text_composition.test.js`.

- [ ] **Step 4: Commit changes**
  - `git commit -am "feat(curriculum): eliminate Enter key in Intro and Home-Row lessons via composeLessonText"`

---

### Task 3: Full Verification, Security Gate & Release Build

**Files:**
- Modify: `feature_list.json`
- Modify: `progress.md`
- Output: `typing-tutor.exe`

- [ ] **Step 1: Run complete test suites**
  - Run `node --test tests/js/*.test.js` (all JS tests).
  - Run `cargo test --all-targets` (all Rust tests).

- [ ] **Step 2: Execute AgentShield security audit**
  - Run `npx --yes ecc-agentshield scan --path .`.
  - Verify Grade A (100/100).

- [ ] **Step 3: Build release binary**
  - Run `cargo build --release --target-dir target_build`.
  - Copy `target_build\release\typing-tutor.exe` to `typing-tutor.exe`.

- [ ] **Step 4: Update Harness state & commit**
  - Mark `FEAT-28` as `"passing"` with evidence in `feature_list.json`.
  - Update `progress.md` and `session-handoff.md`.
  - Commit all changes.
