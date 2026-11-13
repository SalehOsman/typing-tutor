# Session Handoff — FEAT-24 (Round 2: Beginner Curriculum Rewrite, Checker Rules & Standard Track)

## Branch & Implementation Status
- **Git Branch**: `feature/FEAT-24-r2`
- **Feature ID**: `FEAT-24`
- **Methodology**: Standard (Maestro)
- **Status**: Complete & Passing (all 12 checker rules passing, all 295 JS tests passing, all 32 Rust suites passing, 0 clippy errors).
- **Base Commit**: `c6c0f6b` on `main`.

---

## Summary of Delivered Work

### 1. C7 Curriculum Checker Rules & Broken Fixtures (`assets/ui/curriculum-checker.js`)
- **Rule 10 (Stage Distinctness)**: Rejects lessons where any two stages have identical text or where one stage is a subset prefix copy of another.
- **Rule 11 (No 4-Word Repetition Runs)**: Rejects any stage containing a run of 4 consecutive words/tokens that repeats inside that stage.
- **Rule 12 (Cross-Lesson Isolation)**: Rejects any stage whose text is identical to the corresponding stage of the preceding lesson, and rejects 6-consecutive-word cross-lesson runs (exempting comprehensive review Lesson 19).
- **Rule 5 Update**: Reduced `introduce` upper character bound from 180 to 150 characters.
- **TDD Broken Fixtures**: Added 9 red broken fixtures in `tests/js/curriculum_checker.test.js` validating all error paths.

### 2. Complete Beginner Curriculum Rewrite (40 Lessons)
- **Arabic Track (`assets/curriculum/arabic/beginner-00..19.json`)**:
  - Rewrote all 20 lessons with 100% original, pedagogically sound Arabic text.
  - Pure lead-in $\ge 70$ keystrokes for all introduce stages.
  - Zero unlearned characters across all stages.
  - Addressed C3/C4/C5: removed untaught letters («امان» replaced), corrected grammatical forms («غالٍ» / «ثمين», «قال الإمام»), natural punctuation and phrase structures without tashkeel.
- **English Track (`assets/curriculum/english/beginner-00..19.json`)**:
  - Rewrote all 20 lessons with 100% original English text.
  - Pure lead-in $\ge 70$ keystrokes for all introduce stages.
  - Meaningful vocabulary (20–35 distinct real words per words stage).
  - Addressed C9: eliminated tired drill clichés ("a sad lad; ask dad") in favor of natural phrasing.
- **Zero Repetition Violations**:
  - Passed all 12 spec rules in `curriculum-checker.js` with 0 errors across all 40 lessons.

### 3. C6 Standard Track Composition (`assets/ui/typing-core.js`)
- Refactored `TypingCore.composeLessonText(lessonData, 'standard')` to:
  - Eliminate word duplication from `introduce` stages.
  - Safely incorporate sentence structures from stage 3.
  - Maintain standard track character length strictly between 350 and 600 characters for multi-stage lessons.
- Preserved post-completion intensive drill mode for comprehensive practice.

### 4. FEAT-47 Review Finding 1 Fix (`assets/ui/app.js`)
- Decoupled onboarding guide from startup profile selector using `isStartupProfileConfirmed`.
- Added `event.stopPropagation()` on Enter key in the profile selector to prevent dismiss cascade.
- Ensured onboarding guide displays only after the trainee profile is confirmed and Lesson 0 actually begins.

### 5. C8 Lesson Title Symmetry & Script Independence (`assets/ui/i18n/`)
- Aligned lesson titles across `ar.json` and `en.json` to follow a consistent naming pattern.
- Maintained zero Arabic Unicode characters `[\u0600-\u06FF]` in `en.json` to guarantee English UI script independence.

### 6. Static In-Memory Bundle Parity
- Re-synchronized `CURRICULUM_DATA_STATIC` in `assets/ui/app.js` using `scripts/sync_curriculum_bundle.js`.
- Verified 100% parity across all 40 lessons via `tests/js/curriculum_bundle_parity.test.js`.

---

## Verification Table

| Suite / Command | Scope | Result | Status |
|---|---|---|---|
| `node --test tests/js/*.test.js` | 21 JS test files | 295 passed, 0 failed (3.6s) | PASS |
| `cargo test --all-targets` | 32 Rust suites | 172 passed, 0 failed (8.2s) | PASS |
| `cargo clippy --all-targets` | Rust codebase | 0 errors, 0 new warnings | PASS |
| `cargo build --release` | Desktop executable | Built cleanly in 0.66s | PASS |
| Checker Validation | All 40 lessons | 0 errors across Rules 1–12 | PASS |

---

## Files Changed

- `assets/ui/curriculum-checker.js`: Implemented Rules 10, 11, 12, and introduce max bound 150.
- `assets/ui/typing-core.js`: Refactored `composeLessonText` standard mode (350–600 chars, no dupes, sentences included).
- `assets/ui/app.js`: FEAT-47 finding 1 fix (onboarding modal decoupling) and regenerated `CURRICULUM_DATA_STATIC`.
- `assets/ui/i18n/ar.json`: Symmetric lesson titles for all 20 lessons.
- `assets/ui/i18n/en.json`: Symmetric lesson titles with pure English script independence.
- `assets/curriculum/arabic/beginner-00.json` .. `beginner-19.json`: All 20 lessons completely rewritten.
- `assets/curriculum/english/beginner-00.json` .. `beginner-19.json`: All 20 lessons completely rewritten.
- `tests/js/curriculum_checker.test.js`: Added 9 broken fixtures and unit tests for Rules 10, 11, 12.
- `tests/js/lesson_text_composition.test.js`: Added standard track composition bounds and deduplication tests.
- `tests/js/intro_onboarding_guide.test.js`: Verified onboarding guide decoupling and startup sequence.
- `tests/js/curriculum_wide_concise_intensive.test.js`: Updated standard track length assertions to [350, 600].
- `tests/js/lesson_01_concise_intensive_prototype.test.js`: Updated standard track length assertions to [350, 600].
- `feature_list.json`: Updated `FEAT-24` evidence with full verification outputs.
- `progress.md`: Appended FEAT-24 (round 2) completion entry.

---

## How to try it

1. **Run the Full Automated Test Suite**:
   ```powershell
   node --test tests/js/*.test.js
   cargo test --all-targets
   ```
   Both commands must pass completely with 0 failures (295 JS tests, 172 Rust tests).

2. **Verify Curriculum Checker Rules**:
   ```powershell
   node -e "const { validateLesson } = require('./assets/ui/curriculum-checker.js'); const fs = require('fs'); const ar01 = JSON.parse(fs.readFileSync('./assets/curriculum/arabic/beginner-01.json', 'utf8')); console.log(validateLesson(ar01, { catalog: 'arabic', previousLesson: JSON.parse(fs.readFileSync('./assets/curriculum/arabic/beginner-00.json', 'utf8')) }));"
   ```
   Output: `{ valid: true, errors: [] }`.

3. **Verify Standard Track Text Composition**:
   ```powershell
   node -e "const { TypingCore } = require('./assets/ui/typing-core.js'); const fs = require('fs'); const ar01 = JSON.parse(fs.readFileSync('./assets/curriculum/arabic/beginner-01.json', 'utf8')); const text = TypingCore.composeLessonText(ar01, 'standard'); console.log('Length:', text.length, '\nText:\n', text);"
   ```
   Notice:
   - Text length is between 350 and 600 characters.
   - Stage 0 lead-in is preserved at the start.
   - Stage 3 sentences are included at the end.
   - No word from `introduce` is repeated in the subsequent sections.

4. **Launch and Inspect the Desktop Application**:
   ```powershell
   $env:APPDATA = "$env:TEMP\TypingTutorManualTest\AppData\Roaming"
   $env:LOCALAPPDATA = "$env:TEMP\TypingTutorManualTest\AppData\Local"
   New-Item -ItemType Directory -Force -Path $env:APPDATA | Out-Null
   .\target\release\typing-tutor.exe
   ```
   - On startup, the profile selector appears.
   - Press <kbd>Enter</kbd> to confirm the profile: the onboarding guide opens cleanly for Lesson 00 without prematurely closing.
   - Press <kbd>Enter</kbd> or <kbd>Space</kbd> on the guide to begin typing.
