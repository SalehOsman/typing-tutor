# FEAT-29 Implementation Plan: Curriculum Pedagogy Milestone 1 (Lessons 5..10)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement pure isolated new_keys lead-in drills (>= 70 characters) for Arabic and English Lessons 05 through 10 (Home Row completion & Top Row), enforce automated Rule 9 validation up to `maxOrder: 10`, synchronize the static in-memory bundle, and verify zero regressions.

**Architecture:** Pure pedagogical upgrade of curriculum content conforming to `docs/curriculum-spec.md` (§3.2, §5.1, §5.2). Scope is strictly fenced to the `introduce` stage of the 12 lesson files (`beginner-05.json` .. `beginner-10.json` in Arabic and English), Rule 9 validator expansion in `curriculum-checker.js`, parity loop bound update in `curriculum_bundle_parity.test.js`, and static bundle generation via `scripts/sync_curriculum_bundle.js`. Stages other than `introduce` remain untouched.

**Tech Stack:** Node.js, JSON, JavaScript (ES6), Rust (`AssetRegistry`), Cargo, AgentShield.

**Spec:** `docs/curriculum-spec.md`

## Global Constraints
- **STAGE_BOUNDS.introduce**: Must be within `[60, 180]` characters. Exact target lengths for all 12 lessons are between 117 and 136 characters.
- **Rule 1 (Cumulative Key Legality)**: Strictly zero characters outside `{new_keys} ∪ {all prior taught keys}`. Preserved existing words and phrases from validated curriculum.
- **Rule 9 (Pure Lead-in)**: For lessons with order >= 1 and order <= 10, the `introduce` stage text must start with at least 70 characters containing only `new_keys` and spaces.
- **Arabic Lesson 05 Escaping & Codepoints**: ASCII double-quote `"` must be escaped as `\"` in JSON; Arabic comma must strictly be `،` (`\u060C`), never ASCII comma `,` (`\u002C`); curly quotes (`“`, `”`) strictly forbidden. Total lead-in prefix is 77 characters (77 >= 70).
- **Arabic Lesson 10 Diacritics**: Plain unvocalized letters only (`ج`, `د`, `ذ`); zero Tashkeel, Harakat, or Shaddah.
- **Delimiter Invariant (FEAT-28)**: Lesson 05 joins stages with `' '` (zero `\n`); lessons 06..10 join with `\n`. All stage texts must be single-line strings without embedded newlines.
- **Static In-Memory Bundle Parity**: `CURRICULUM_DATA_STATIC` in `assets/ui/app.js` must be generated strictly via `scripts/sync_curriculum_bundle.js` and match disk JSONs 1:1.

## Review Focus
1. ASCII double-quote serialization and parsing without syntax error or bundle parity failure.
2. Exact Arabic comma `U+060C` preventing accidental ASCII comma `U+002C` failures in Rule 1.
3. Absence of combining diacritics in Arabic Lesson 10 that would break isolated DOM `<span>` rendering.
4. Total stage character length strictly respecting `[60, 180]` for `introduce` (verified 117–136 chars across all 12 lessons).
5. Parity loop bound in `curriculum_bundle_parity.test.js` locked to `order <= 10`.

---

### Task 1: Red Validation Test Setup & Rule 9 Expansion

- [ ] **Step 1: Expand checkRule9 default parameter in curriculum-checker.js**
  - File: `assets/ui/curriculum-checker.js`
  - Change `function checkRule9(lessons, lang, maxOrder = 4)` to `function checkRule9(lessons, lang, maxOrder = 10)`.

- [ ] **Step 2: Update explicit argument in curriculum_checker.test.js**
  - File: `tests/js/curriculum_checker.test.js`
  - Update lines 322 and 324: pass `10` instead of `4` (`checker.checkRule9(arLessons, 'arabic', 10)` and `checker.checkRule9(enLessons, 'english', 10)`).

- [ ] **Step 3: Run curriculum checker test to confirm Red state on unupgraded lessons 5..10**
  - Command: `node --test tests/js/curriculum_checker.test.js`
  - Verify: Test fails with `ERR_LEAD_IN_TOO_SHORT` on Lesson 5.

- [ ] **Step 4: Commit test harness expansion**
  - Command: `git commit -am "test(curriculum): expand checkRule9 validation to maxOrder 10 (Red state)"`

---

### Task 2: Arabic Lessons 5..10 Pedagogical Upgrade

- [ ] **Step 1: Upgrade ar-beginner-05.json (Home-Row Symbols: ، : \")**
  - File: `assets/curriculum/arabic/beginner-05.json`
  - New Keys: `،`, `:`, `"`
  - Exact `introduce.text` (77 chars lead-in + 58 chars words = 136 chars total):
    `، ، ، : : : \" \" \" ، ، : : \" \" ،: \" :، \"، : ،، :: \"\" \" : \" : ، ، ، : : : \" \" \" كمال: \"أنا طالب، أنت كاتب\" سليم: \"أنا كاتب، أنت طالب\" سلام`
  - JSON escaped value:
    `"text": "، ، ، : : : \\\" \\\" \\\" ، ، : : \\\" \\\" ،: \\\" :، \\\"، : ،، :: \\\"\\\" \\\" : \\\" : ، ، ، : : : \\\" \\\" \\\" كمال: \\\"أنا طالب، أنت كاتب\\\" سليم: \\\"أنا كاتب، أنت طالب\\\" سلام"`

- [ ] **Step 2: Upgrade ar-beginner-06.json (Top-Row: ع ق)**
  - File: `assets/curriculum/arabic/beginner-06.json`
  - New Keys: `ع`, `ق`
  - Exact `introduce.text` (73 chars lead-in + 47 chars words = 121 chars total):
    `"text": "ع ع ق ق عق قع ع ع ق ق عق قع عع قق عق قع ع ع ق ق عع قق عق قع ع ع ق ق عق قع عقل قلم قال علم عمل عالم عين قلب قط عسل عنب قطع"`

- [ ] **Step 3: Upgrade ar-beginner-07.json (Top-Row: ه ث)**
  - File: `assets/curriculum/arabic/beginner-07.json`
  - New Keys: `ه`, `ث`
  - Exact `introduce.text` (73 chars lead-in + 43 chars words = 117 chars total):
    `"text": "ه ه ث ث هث ثه ه ه ث ث هث ثه هه ثث هث ثه ه ه ث ث هه ثث هث ثه ه ه ث ث هث ثه هنا هناك سهم مهم ثلاث ثابت نبه ثمن شهب هبت"`

- [ ] **Step 4: Upgrade ar-beginner-08.json (Top-Row: خ ص)**
  - File: `assets/curriculum/arabic/beginner-08.json`
  - New Keys: `خ`, `ص`
  - Exact `introduce.text` (73 chars lead-in + 48 chars words = 122 chars total):
    `"text": "خ خ ص ص خص صخ خ خ ص ص خص صخ خخ صص خص صخ خ خ ص ص خخ صص خص صخ خ خ ص ص خص صخ خال صان صامت خاص مخلص خط نخل خمس قص صبي خلص صانع"`

- [ ] **Step 5: Upgrade ar-beginner-09.json (Top-Row: ح ض)**
  - File: `assets/curriculum/arabic/beginner-09.json`
  - New Keys: `ح`, `ض`
  - Exact `introduce.text` (73 chars lead-in + 50 chars words = 124 chars total):
    `"text": "ح ح ض ض حض ضح ح ح ض ض حض ضح حح ضض حض ضح ح ح ض ض حح ضض حض ضح ح ح ض ض حض ضح حكم حق حليم صالح صحن ضحك ضابط بيض حلب حمل صباح لحم"`

- [ ] **Step 6: Upgrade ar-beginner-10.json (Top-Row: ج د ذ)**
  - File: `assets/curriculum/arabic/beginner-10.json`
  - New Keys: `ج`, `د`, `ذ`
  - Exact `introduce.text` (78 chars lead-in + 42 chars words = 121 chars total):
    `"text": "ج ج د د ذ ذ جد دج ذج جذ دذ ذد ج د ذ ج د ذ جد دج ذج جذ ج ج د د ذ ذ جد دج ذج جذ جديد جميل جبل دليل دعا هذا ذلك ذكي ذهب جمل"`

- [ ] **Step 7: Verify Arabic curriculum passes Rule 1..9**
  - Command: `node --test tests/js/curriculum_checker.test.js`

- [ ] **Step 8: Commit Arabic lessons upgrade**
  - Command: `git commit -am "feat(curriculum): upgrade Arabic lessons 05..10 with pure lead-ins"`

---

### Task 3: English Lessons 5..10 Pedagogical Upgrade

- [ ] **Step 1: Upgrade en-beginner-05.json (Home-Row Center: g h)**
  - File: `assets/curriculum/english/beginner-05.json`
  - New Keys: `g`, `h`
  - Exact `introduce.text` (73 chars lead-in + 59 chars words = 133 chars total):
    `"text": "g g h h gh hg g g h h gh hg gg hh gh hg g g h h gg hh gh hg g g h h gh hg glad half shall flag dash flash hash hall glass gas had has"`

- [ ] **Step 2: Upgrade en-beginner-06.json (Top-Row Center: t y)**
  - File: `assets/curriculum/english/beginner-06.json`
  - New Keys: `t`, `y`
  - Exact `introduce.text` (73 chars lead-in + 59 chars words = 133 chars total):
    `"text": "t t y y ty yt t t y y ty yt tt yy ty yt t t y y tt yy ty yt t t y y ty yt that stay day fast task tall hat hay say lay flat last lady"`

- [ ] **Step 3: Upgrade en-beginner-07.json (Top-Row Index: r u)**
  - File: `assets/curriculum/english/beginner-07.json`
  - New Keys: `r`, `u`
  - Exact `introduce.text` (73 chars lead-in + 60 chars words = 134 chars total):
    `"text": "r r u u ru ur r r u u ru ur rr uu ru ur r r u u rr uu ru ur r r u u ru ur art star hard yard hurt dust trust rush start dark shut rust"`

- [ ] **Step 4: Upgrade en-beginner-08.json (Top-Row Middle: e i)**
  - File: `assets/curriculum/english/beginner-08.json`
  - New Keys: `e`, `i`
  - Exact `introduce.text` (73 chars lead-in + 59 chars words = 133 chars total):
    `"text": "e e i i ei ie e e i i ei ie ee ii ei ie e e i i ee ii ei ie e e i i ei ie life like fire safe desk tree feel hear here real rest sure"`

- [ ] **Step 5: Upgrade en-beginner-09.json (Top-Row Ring: w o)**
  - File: `assets/curriculum/english/beginner-09.json`
  - New Keys: `w`, `o`
  - Exact `introduce.text` (73 chars lead-in + 60 chars words = 134 chars total):
    `"text": "w w o o wo ow w w o o wo ow ww oo wo ow w w o o ww oo wo ow w w o o wo ow word work flow show slow grow look good wood food door floor"`

- [ ] **Step 6: Upgrade en-beginner-10.json (Top-Row Pinky: q p)**
  - File: `assets/curriculum/english/beginner-10.json`
  - New Keys: `q`, `p`
  - Exact `introduce.text` (73 chars lead-in + 61 chars words = 135 chars total):
    `"text": "q q p p qp pq q q p p qp pq qq pp qp pq q q p p qq pp qp pq q q p p qp pq quit quiet quote help part play drop keep step stop post path"`

- [ ] **Step 7: Verify all curriculum rules pass across Arabic and English**
  - Command: `node --test tests/js/curriculum_checker.test.js`
  - Verify: Green (all 13 tests passing, Rules 1..9 fully satisfied).

- [ ] **Step 8: Commit English lessons upgrade**
  - Command: `git commit -am "feat(curriculum): upgrade English lessons 05..10 with pure lead-ins"`

---

### Task 4: In-Memory Static Bundle Sync & Parity Lock

- [ ] **Step 1: Execute bundle synchronization script**
  - Command: `node scripts/sync_curriculum_bundle.js`
  - Verify: `CURRICULUM_DATA_STATIC` in `assets/ui/app.js` is automatically regenerated with exact disk JSON copies.

- [ ] **Step 2: Expand parity test coverage to order <= 10**
  - File: `tests/js/curriculum_bundle_parity.test.js`
  - Update line 28: `for (let order = 0; order <= 10; order++)`.

- [ ] **Step 3: Run parity test to verify 100% deep-equal matching**
  - Command: `node --test tests/js/curriculum_bundle_parity.test.js`
  - Verify: Test passes.

- [ ] **Step 4: Commit bundle parity synchronization**
  - Command: `git commit -am "chore(curriculum): sync CURRICULUM_DATA_STATIC and extend parity test to order 10"`

---

### Task 5: Full Regression Verification, Standalone Release Compilation, and Gate Validation

- [ ] **Step 1: Run all JavaScript test suites**
  - Command: `node --test tests/js/*.test.js`
  - Verify: All 209+ tests pass (0 failures).

- [ ] **Step 2: Run all Rust backend tests**
  - Command: `cargo test --all-targets`
  - Verify: All 29 test suites pass (100% green).

- [ ] **Step 3: Compile standalone release binary**
  - Command: `cargo build --release --target-dir target_build && powershell -Command "Copy-Item target_build\release\typing-tutor.exe .\typing-tutor.exe -Force"`
  - Verify: `typing-tutor.exe` is updated and valid.

- [ ] **Step 4: Run AgentShield security scan**
  - Command: `npx --yes ecc-agentshield scan --path .`
  - Verify: Grade A (100/100), 0 vulnerabilities, 0 hardcoded secrets.

- [ ] **Step 5: Harness State Transition & Session Documentation**
  - Update `feature_list.json`: Mark `FEAT-29` as `"passing"` with verifiable test output attached.
  - Update `progress.md` and `session-handoff.md`.
  - Commit final state.
