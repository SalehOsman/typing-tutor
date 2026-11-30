# FEAT-30 Implementation Plan: Curriculum Pedagogy Milestone 2 (Lessons 11..18)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement pure isolated `new_keys` lead-in drills (`>= 70` characters) for Arabic and English Lessons 11 through 18 (Bottom Row, Symbols, and Numbers), enforce automated Rule 9 validation up to `maxOrder: 18`, synchronize the static in-memory bundle, and verify zero regressions.

**Architecture:** Pedagogical upgrade of curriculum content conforming to `docs/curriculum-spec.md` (§3.2, §5.1, §5.2). Scope is strictly fenced to the `introduce` stage of the 16 lesson files (`beginner-11.json` .. `beginner-18.json` in Arabic and English), Rule 9 validator expansion in `curriculum-checker.js`, parity loop bound update in `curriculum_bundle_parity.test.js`, and static bundle generation via `scripts/sync_curriculum_bundle.js`. Stages other than `introduce` remain untouched.

**Tech Stack:** Node.js, JSON, JavaScript (ES6), Rust (`AssetRegistry`), Cargo, AgentShield.

**Spec:** `docs/curriculum-spec.md`

## Global Constraints
- **STAGE_BOUNDS.introduce**: Must be within `[60, 180]` characters. Verified target lengths across all 16 lessons are strictly between 114 and 137 characters.
- **Rule 1 (Cumulative Key Legality)**: Strictly zero characters outside `{new_keys} ∪ {all prior taught keys}`. Preserved existing words and phrases from validated curriculum.
- **Rule 9 (Pure Lead-in)**: For lessons with order >= 1 and order <= 18, the `introduce` stage text must start with at least 70 characters containing only `new_keys` and spaces.
- **Arabic Lesson 16 & 17 Codepoints**:
  - Arabic question mark must strictly be `؟` (`\u061F`), never ASCII `?` (`\u003F`). Full stop is ASCII `.` (`\u002E`).
  - Arabic semicolon must strictly be `؛` (`\u061B`), never ASCII `;` (`\u003B`).
  - Ligatures (`لا`, `لأ`, `لإ`, `لآ`) must remain complete units in exercises.
- **English Lesson 16 & 17 Escaping & Case**:
  - L16: First 70+ characters must consist strictly of uppercase letters and apostrophe drills before any lowercase words appear.
  - L17: ASCII double-quote `"` must be escaped as `\"` in JSON strings. Lead-in must consist strictly of punctuation keys (`?`, `!`, `:`, `"`, `-`) for >= 70 characters.
- **Lesson 18 Numeral System**:
  - Both Arabic and English L18 strictly use Western Arabic numerals `0123456789` per `docs/curriculum-spec.md §11 Decision 1`.
- **Delimiter Invariant (FEAT-28)**:
  - Lessons 11..18 join stages with `\n`. All stage texts are single-line strings without embedded newlines.
- **Static In-Memory Bundle Parity**:
  - `CURRICULUM_DATA_STATIC` in `assets/ui/app.js` must be generated strictly via `scripts/sync_curriculum_bundle.js` and match disk JSONs 1:1.

## Review Focus
1. Pure lead-in length `>= 70` for all 16 lessons (verified 72 to 134 chars).
2. Total introduce stage character length strictly respecting `[60, 180]` (verified 114 to 137 chars).
3. Exact Unicode codepoints for Arabic punctuation (`؟` `\u061F`, `؛` `\u061B`).
4. English L16 uppercase lead-in isolation (108 chars) preventing premature lowercase termination.
5. English L17 valid JSON quote escaping (`\"`) in disk files.
6. Rule 9 automated test coverage in `curriculum_checker.test.js` updated to `maxOrder: 18`.
7. Parity test loop in `curriculum_bundle_parity.test.js` extended to `order <= 18`.

---

### Task 1: Red Validation Test Setup & Rule 9 Expansion

- [x] **Step 1: Expand checkRule9 default parameter in curriculum-checker.js**
  - File: `assets/ui/curriculum-checker.js`
  - Change `function checkRule9(lessons, lang, maxOrder = 10)` to `function checkRule9(lessons, lang, maxOrder = 18)`.

- [x] **Step 2: Update explicit argument in curriculum_checker.test.js**
  - File: `tests/js/curriculum_checker.test.js`
  - Update line 321 comment from `(lessons 0..10)` to `(lessons 0..18)`.
  - Update lines 322 and 324: pass `18` instead of `10` (`checker.checkRule9(arLessons, 'arabic', 18)` and `checker.checkRule9(enLessons, 'english', 18)`).

- [x] **Step 3: Run curriculum checker test to confirm Red state on unupgraded lessons 11..18**
  - Command: `node --test tests/js/curriculum_checker.test.js`
  - Verify: Test fails with `ERR_SHORT_LEAD_IN` on Lesson 11.

- [x] **Step 4: Commit test harness expansion**
  - Command: `git commit -am "test(curriculum): expand checkRule9 validation to maxOrder 18 (Red state)"`

---

### Task 2: Arabic Lessons 11..18 Pedagogical Upgrade

- [x] **Step 1: Upgrade ar-beginner-11.json (Top-Row: غ ف إ)**
  - File: `assets/curriculum/arabic/beginner-11.json`
  - New Keys: `غ`, `ف`, `إ`
  - Exact `introduce.text` (88 chars lead-in + 49 chars words = 137 chars total):
    `"text": "غ غ ف ف إ إ غف فغ إغ إف غ غ ف ف إ إ غف فغ إغ إف غغ فف إإ غف فغ إغ إف غ غ ف ف إ إ غف فغ غالي غاب فصل فهم فتح فعل إن إمام إيمان إتقان إحسان"`

- [x] **Step 2: Upgrade ar-beginner-12.json (Bottom-Row: ة ر لا)**
  - File: `assets/curriculum/arabic/beginner-12.json`
  - New Keys: `ة`, `ر`, `لا`
  - Exact `introduce.text` (82 chars lead-in + 45 chars words = 127 chars total):
    `"text": "ة ة ر ر لا لا رة لار ة ة ر ر لا لا رة لار ةة رر لالا رة لار ة ة ر ر لا لا رة لار رسالة مدرسة رحمة رجل كبير صغير سار دار لا بلاد"`

- [x] **Step 3: Upgrade ar-beginner-13.json (Bottom-Row: و ؤ)**
  - File: `assets/curriculum/arabic/beginner-13.json`
  - New Keys: `و`, `ؤ`
  - Exact `introduce.text` (74 chars lead-in + 57 chars words = 131 chars total):
    `"text": "و و ؤ ؤ وؤ ؤو و و ؤ ؤ وؤ ؤو وو ؤؤ وؤ ؤو و و ؤ ؤ وو ؤؤ وؤ ؤو و و ؤ ؤ وؤ ؤو سؤال مؤمن مسؤول مؤتمر وعد ولد ورد وطن وقت نور قول يوم وصل"`

- [x] **Step 4: Upgrade ar-beginner-14.json (Bottom-Row: ز ء)**
  - File: `assets/curriculum/arabic/beginner-14.json`
  - New Keys: `ز`, `ء`
  - Exact `introduce.text` (75 chars lead-in + 54 chars words = 129 chars total):
    `"text": "ز ز ء ء زء ءز ز ز ء ء زء ءز زز ءء زء ءز ز ز ء ء زز ءء زء ءز ز ز ء ء زء ءز زمن زهور وزير فاز جزء سماء ماء هواء بناء رجاء دعاء جزاء"`

- [x] **Step 5: Upgrade ar-beginner-15.json (Bottom-Row: ظ ئ)**
  - File: `assets/curriculum/arabic/beginner-15.json`
  - New Keys: `ظ`, `ئ`
  - Exact `introduce.text` (75 chars lead-in + 54 chars words = 129 chars total):
    `"text": "ظ ظ ئ ئ ظئ ئظ ظ ظ ئ ئ ظئ ئظ ظظ ئئ ظئ ئظ ظ ظ ئ ئ ظظ ئئ ظئ ئظ ظ ظ ئ ئ ظئ ئظ ظل ظهر ظفر عظيم نظام محفوظ رئيس فئة قائم دائم بيئة شاطئ"`

- [x] **Step 6: Upgrade ar-beginner-16.json (Bottom-Row & Symbols: ى آ . ؟)**
  - File: `assets/curriculum/arabic/beginner-16.json`
  - New Keys: `ى`, `آ`, `.`, `؟`
  - Exact `introduce.text` (72 chars lead-in + 47 chars words = 119 chars total):
    `"text": "ى ى آ آ . . ؟ ؟ ى ى آ آ . . ؟ ؟ ىى آآ .. ؟؟ ىآ .؟ ى ى آ آ . . ؟ ؟ ىآ .؟ على إلى حتى مستشفى آمن آمال قرآن آيات آخر الآن."`

- [x] **Step 7: Upgrade ar-beginner-17.json (Ligatures & Semicolon: لأ لإ لآ ؛)**
  - File: `assets/curriculum/arabic/beginner-17.json`
  - New Keys: `لأ`, `لإ`, `لآ`, `؛`
  - Exact `introduce.text` (75 chars lead-in + 39 chars words = 114 chars total):
    `"text": "لأ لأ لإ لإ لآ لآ ؛ ؛ لأ لأ لإ لإ لآ لآ ؛ ؛ لألأ لإلإ لآلآ ؛؛ لأ لإ لآ ؛ لأن لأجل لإنجاز لإتقان لآلئ للآباء هؤلاء؛"`

- [x] **Step 8: Upgrade ar-beginner-18.json (Number Row: 0..9)**
  - File: `assets/curriculum/arabic/beginner-18.json`
  - New Keys: `0`, `1`, `2`, `3`, `4`, `5`, `6`, `7`, `8`, `9`
  - Exact `introduce.text` (131 chars lead-in + digits = 131 chars total):
    `"text": "1 2 3 4 5 6 7 8 9 0 0 9 8 7 6 5 4 3 2 1 12 34 56 78 90 09 87 65 43 21 1 2 3 4 5 6 7 8 9 0 10 20 30 50 100 2024 2026 1985 350 480 75"`

- [x] **Step 9: Verify Arabic curriculum passes Rule 1..9**
  - Command: `node --test tests/js/curriculum_checker.test.js`

- [x] **Step 10: Commit Arabic lessons upgrade**
  - Command: `git commit -am "feat(curriculum): upgrade Arabic lessons 11..18 with pure lead-ins"`

---

### Task 3: English Lessons 11..18 Pedagogical Upgrade

- [x] **Step 1: Upgrade en-beginner-11.json (Bottom-Row: v m)**
  - File: `assets/curriculum/english/beginner-11.json`
  - New Keys: `v`, `m`
  - Exact `introduce.text` (75 chars lead-in + 59 chars words = 134 chars total):
    `"text": "v v m m vm mv v v m m vm mv vv mm vm mv v v m m vv mm vm mv v v m m vm mv move view more make time home must seem same small team give"`

- [x] **Step 2: Upgrade en-beginner-12.json (Bottom-Row: c ,)**
  - File: `assets/curriculum/english/beginner-12.json`
  - New Keys: `c`, `,`
  - Exact `introduce.text` (75 chars lead-in + 56 chars words = 131 chars total):
    `"text": "c c , , c, ,c c c , , c, ,c cc ,, c, ,c c c , , cc ,, c, ,c c c , , c, ,c call city fact cool cold care clear close clock card case"`

- [x] **Step 3: Upgrade en-beginner-13.json (Bottom-Row: z n)**
  - File: `assets/curriculum/english/beginner-13.json`
  - New Keys: `z`, `n`
  - Exact `introduce.text` (75 chars lead-in + 57 chars words = 132 chars total):
    `"text": "z z n n zn nz z z n n zn nz zz nn zn nz z z n n zz nn zn nz z z n n zn nz zone size zero zen zinc and new open man sun run fine nine"`

- [x] **Step 4: Upgrade en-beginner-14.json (Bottom-Row: x b)**
  - File: `assets/curriculum/english/beginner-14.json`
  - New Keys: `x`, `b`
  - Exact `introduce.text` (74 chars lead-in + 60 chars words = 134 chars total):
    `"text": "x x b b xb bx x x b b xb bx xx bb xb bx x x b b xx bb xb bx x x b b xb bx text box exam next best boat back book busy baby fix mix six"`

- [x] **Step 5: Upgrade en-beginner-15.json (Bottom-Row: . /)**
  - File: `assets/curriculum/english/beginner-15.json`
  - New Keys: `.`, `/`
  - Exact `introduce.text` (74 chars lead-in + 62 chars words = 136 chars total):
    `"text": ". . / / ./ /. . . / / ./ /. .. // ./ /. . . / / .. // ./ /. . . / / ./ /. a/b c/d w/o and/or yes. no. good. fine. new. open. next. best."`

- [x] **Step 6: Upgrade en-beginner-16.json (Shift Uppercase: A..Z ')**
  - File: `assets/curriculum/english/beginner-16.json`
  - New Keys: `A`..`Z`, `'`
  - Exact `introduce.text` (108 chars pure uppercase lead-in + 16 chars words = 124 chars total):
    `"text": "A B C D E F G H I J K L M N O P Q R S T U V W X Y Z ' A B C D E F G H I J K L M N O P Q R S T U V W X Y Z ' it's don't we're"`

- [x] **Step 7: Upgrade en-beginner-17.json (Symbols: ? ! : " -)**
  - File: `assets/curriculum/english/beginner-17.json`
  - New Keys: `?`, `!`, `:`, `"`, `-`
  - Exact JSON disk property (75 chars pure punctuation lead-in + 55 chars words = 130 chars total):
    `"text": "? ? ! ! : : \" \" - - ? ! : \" - ?? !! :: \"\" -- ? ? ! ! : : \" \" - - ? ! : \" - Why? Well! Note: \"Hello\" pre-test high-speed quick-fire"`
  - Note: Use standard JSON string escaping (`\"` for the double-quote characters). Do not insert literal `\\\"`.

- [x] **Step 8: Upgrade en-beginner-18.json (Number Row: 1..9 0)**
  - File: `assets/curriculum/english/beginner-18.json`
  - New Keys: `1`..`9`, `0`
  - Exact `introduce.text` (134 chars lead-in + digits = 134 chars total):
    `"text": "1 2 3 4 5 6 7 8 9 0 0 9 8 7 6 5 4 3 2 1 12 34 56 78 90 09 87 65 43 21 1 2 3 4 5 6 7 8 9 0 10 20 30 50 100 2024 2026 1985 350 480 75 99"`

- [x] **Step 9: Verify English curriculum passes Rule 1..9**
  - Command: `node --test tests/js/curriculum_checker.test.js`
  - Verify: Rule 1..9 passes on both Arabic and English curricula.

- [x] **Step 10: Commit English lessons upgrade**
  - Command: `git commit -am "feat(curriculum): upgrade English lessons 11..18 with pure lead-ins"`

---

### Task 4: Static Bundle Synchronization & Parity Test Expansion

- [x] **Step 1: Synchronize in-memory bundle in app.js**
  - Command: `node scripts/sync_curriculum_bundle.js`
  - Output: `Successfully synchronized CURRICULUM_DATA_STATIC in app.js`

- [x] **Step 2: Update parity test in curriculum_bundle_parity.test.js**
  - File: `tests/js/curriculum_bundle_parity.test.js`
  - Update test name and loop: change `for (let order = 0; order <= 10; order++)` to `for (let order = 0; order <= 18; order++)`.
  - Also update test name from `...0_to_10` to `...0_to_18`.

- [x] **Step 3: Run parity test**
  - Command: `node --test tests/js/curriculum_bundle_parity.test.js`
  - Verify: Passes with 0 mismatches for all orders 0..18 in both languages.

- [x] **Step 4: Commit bundle sync and parity test**
  - Command: `git commit -am "feat(curriculum): sync CURRICULUM_DATA_STATIC and extend parity assertions to lesson 18"`

---

### Task 5: Full Regression, Rust Build & Security Verification

- [x] **Step 1: Run all JavaScript tests**
  - Command: `node --test tests/js/*.test.js`
  - Verify: All 209+ tests pass.

- [x] **Step 2: Run all Rust tests**
  - Command: `cargo test --all-targets`
  - Verify: All 29 test suites pass.

- [x] **Step 3: Rebuild release executable**
  - Command: `cargo build --release --target-dir target_build`
  - Copy binary to root: `copy target_build\release\typing-tutor.exe .\typing-tutor.exe`

- [x] **Step 4: Execute AgentShield security scan**
  - Command: `npx --yes ecc-agentshield scan --path .`
  - Verify: Security Grade A (100/100), zero findings.

- [x] **Step 5: Update documentation and state**
  - Update `feature_list.json` status to `"passing"` with evidence.
  - Update `progress.md` and generate `session-handoff.md`.
  - Commit final release.
