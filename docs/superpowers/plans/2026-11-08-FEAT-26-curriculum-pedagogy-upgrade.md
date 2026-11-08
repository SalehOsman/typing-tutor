# Curriculum Pedagogy Upgrade (Lessons 0..4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade curriculum pedagogy for Arabic and English beginner lessons 0..4 (Home Row unit) with pure 70-90 character isolated key lead-ins, classical home-row benchmark drills (`كمنت شسيب` / `asdf jkl;`), semantically rich and authentic vocabulary/sentences, strict single-source parity in `CURRICULUM_DATA_STATIC`, and an automated Rule 9 validator in `curriculum-checker.js`.

**Architecture:** 
1. Expand validator bounds in `assets/ui/curriculum-checker.js` (`STAGE_BOUNDS.introduce.max: 180`) and add `checkRule9` enforcing >= 70 pure `new_keys` lead-in characters for lessons with order 1..4.
2. Refactor Arabic beginner lessons 0..4 JSON files with pure lead-ins, home-row benchmark drills (`كمنت شسيب`, `تنمك بيسش` starting at L2 where all 8 home keys are unlocked), and rich vocabulary.
3. Refactor English beginner lessons 0..4 JSON files with pure lead-ins, cluster drills in L2-L3 (`dfjk`, `sdf jkl`), home-row benchmark drills in L4 (`asdf jkl;`, `fdsa ;lkj` where all 8 keys are unlocked), and authentic words/sentences in L4.
4. Synchronize `CURRICULUM_DATA_STATIC` in `assets/ui/app.js` and add parity test `tests/js/curriculum_bundle_parity.test.js`.
5. Run full test suites (all 197+ JS tests and Rust tests), execute AgentShield security scan, and build release installer.

**Tech Stack:** JavaScript (Node.js test runner), Rust (Cargo), HTML5/CSS, AgentShield, Inno Setup compiler.

**Spec:** `docs/curriculum-spec.md` §3.2, §7; User specification in FEAT-26.

## Global Constraints

- Pure key isolation lead-in: Every lesson with `new_keys` (orders 1..4) must begin its `introduce` stage with >= 70 characters (including spaces) composed exclusively of its `new_keys` and spaces.
- Cumulative key discipline (Rule 1): Characters outside `new_keys` and previously introduced keys are strictly prohibited (`ERR_UNALLOWED_CHAR`).
- Classic home-row drills: Must include standard benchmark drills (`كمنت شسيب`, `تنمك بيسش` in Arabic starting at Lesson 2; `asdf jkl;`, `fdsa ;lkj` in English starting at Lesson 4).
- Length boundaries (Rule 5): `introduce: 60-180`, `reinforce: 150-300`, `words: 150-300`, `sentences: 150-350`.
- In-memory bundle lockstep: `CURRICULUM_DATA_STATIC` in `assets/ui/app.js` must exactly equal the disk JSONs.
- No hardcoded `\n` in introduce lead-ins (prevents premature unlearned Enter key strikes).

## Review Focus

1. **Premature Key Contamination in Lead-ins:** An earlier or later key slipping into the first 70 characters of `introduce` — prevented by Rule 9 automated test.
2. **Unlearned Key Violation in Drills (Rule 1):** Inserting `asdf jkl;` before Lesson 4 in English or `كمنت شسيب` before Lesson 2 in Arabic — prevented by Rule 1 test.
3. **Stage Length Boundary Overflow (Rule 5):** The expanded introduce stage exceeding 180 characters or reinforce falling below 150 — prevented by Rule 5 test.
4. **Static In-Memory Bundle Drift:** Updating disk JSONs while leaving `CURRICULUM_DATA_STATIC` in `app.js` stale — prevented by new `curriculum_bundle_parity.test.js`.
5. **Non-Arabic / Non-English Glyph Corruptions (Mojibake):** File encoding issues damaging Arabic letters — prevented by UTF-8 validation and checker suite.

---

### Task 1: Validator Update & Scoped Rule 9 Implementation

**Files:**
- Modify: `assets/ui/curriculum-checker.js:25-30,370-388`
- Modify: `tests/js/curriculum_checker.test.js:90-110,240-254`

- [ ] **Step 1: Write failing red tests for Rule 9 and expanded bounds**
  - In `tests/js/curriculum_checker.test.js`, add:
    - `test_rule_9_rejects_impure_lead_in_broken_fixture`: passes an `introduce` stage whose first 70 characters contain characters not in `new_keys`. Asserts `res.ok === false`, `res.rule === 9`, `res.code === 'ERR_IMPURE_LEAD_IN'`.
    - `test_rule_9_rejects_too_short_lead_in_broken_fixture`: passes an `introduce` stage where the pure lead-in has fewer than 70 characters before introducing older keys. Asserts `res.ok === false`, `res.rule === 9`, `res.code === 'ERR_SHORT_LEAD_IN'`.
    - `test_rule_9_accepts_valid_lead_in`: passes a lesson with >= 70 characters of pure new_keys and asserts `res.ok === true`.
    - `test_rule_5_allows_introduce_up_to_180`: asserts `STAGE_BOUNDS.introduce.max === 180`.

- [ ] **Step 2: Run tests to verify they fail (Red)**
  - Run `node --test tests/js/curriculum_checker.test.js`.
  - Expect failure on the new Rule 9 tests.

- [ ] **Step 3: Implement Rule 9 and update STAGE_BOUNDS in curriculum-checker.js (Green)**
  - In `assets/ui/curriculum-checker.js`:
    - Update `STAGE_BOUNDS.introduce.max = 180`.
    - Implement `checkRule9(lessons, lang, maxOrder = 4)`:
      - Loops through lessons with `order >= 1 && order <= maxOrder`.
      - If `lesson.new_keys` is non-empty, checks `introduce` stage text.
      - Finds the prefix of characters before any key outside `lesson.new_keys` (excluding `' '`).
      - Verifies that this prefix reaches at least 70 characters in total length.
      - Exports `checkRule9` in the module return object.
    - Wire `checkRule9` into the main validator or exports.

- [ ] **Step 4: Run tests to verify they pass (Green)**
  - Run `node --test tests/js/curriculum_checker.test.js`.

- [ ] **Step 5: Commit changes**
  - `git commit -am "feat(curriculum): implement Rule 9 pure lead-in validator and expand introduce max bound to 180"`

---

### Task 2: Arabic Lessons 0..4 Refactoring

**Files:**
- Modify: `assets/curriculum/arabic/beginner-00.json`
- Modify: `assets/curriculum/arabic/beginner-01.json`
- Modify: `assets/curriculum/arabic/beginner-02.json`
- Modify: `assets/curriculum/arabic/beginner-03.json`
- Modify: `assets/curriculum/arabic/beginner-04.json`

- [ ] **Step 1: Update `beginner-00.json`**
  - Orientation on `ب` and `ت` anchor positions.
  - Set `introduce.text`: `"ب ب ب ت ت ت ب ت ب ت ب ب ت ت ب ت ت ب ب ب ب ت ت ت ب ت ت ب ب ب ت ت"` (66 chars).

- [ ] **Step 2: Update `beginner-01.json` (`ب ت ن ي`)**
  - Pure lead-in (74 chars): `"ب ب ب ت ت ت ن ن ن ي ي ي بت بت نب نب ين ين تي تي بن بن بني بني تين تين "`
  - Followed by words (`بيت بنت تين بين نبت يبني تبني بني بيتي بنتي بنت تبني بيت بني يبني بيتي بنتي` -> total 148 chars).
  - Reinforce, words, and sentences verified for semantic quality and bounds.

- [ ] **Step 3: Update `beginner-02.json` (`م س ك ش`)**
  - Pure lead-in (84 chars): `"م م م س س س ك ك ك ش ش ش مس مس كم كم شك شك شم شم سم سم مك مك كش كش شمس شمس مشمش كشك "`
  - Followed by home-row unlock & drills (`كمنت شسيب كمنت شسيب تنمك بيسش تنمك بيسش سكت كتب مسك سمك يكتب تمشي` -> total 149 chars).
  - Reinforce: includes standard benchmark drills `كمنت شسيب تنمك بيسش` and vocabulary (175 chars).
  - Words: authentic vocabulary (`شمس`, `سكن`, `مسك`, `كتب`, `يكتب`, `سمك`, `سكب`, `سمسم`, `سمن`, `سكت`, `تمشي`, `شبك`, `كسب`, `مكتب`).
  - Sentences: coherent sentences (`تميم يكتب كتب شمس تسكن بيت بني بنتي تمشي بين بيت بني تميم كسب سمك...`).

- [ ] **Step 4: Update `beginner-03.json` (`ا ل`)**
  - Pure lead-in (85 chars): `"ا ا ا ل ل ل ال ال لا لا الل الل الا الا لال لال الا الا ال ال لا لا ال ال لال لال الا "`
  - Followed by words (`سلام كلام كمال سالم بلال الكتاب البيت البنت سليم المكان` -> total 140 chars).
  - Reinforce: includes benchmark drills and integration (178 chars).
  - Words: `سلام كلام كمال سالم بلال مال نال مكان امان لبن كل البيت البنت...`
  - Sentences: `سالم يسكن البيت سليم يكتب الكتاب كمال ينال اللبن بلال يسلم كلام سلام...`

- [ ] **Step 5: Update `beginner-04.json` (`أ ط`)**
  - Pure lead-in (83 chars): `"أ أ أ ط ط ط أط أط طأ طأ أطأ أطأ طأط طأط أأأ ططط أط أط طأ طأ أأط ططأ أطأ طأط أط طأ "`
  - Followed by words (`طالب طبيب طبل بلاط بط أنا أنت أمل أكل أمان أبطال طلب بطن بسط` -> total 142 chars).
  - Reinforce: `كمنت شسيب تنمك بيسش أنا طالب أسكن البيت أكتب بأمان طالب يطلب تين منال بنت كمال طبيب يسكن البيت...` (183 chars).
  - Words: `طالب طبل بلاط بط طبيب أنا أنت أمل أكل أمان أبطال بسط...`
  - Sentences: `أنا طالب أكتب الكتاب كمال طبيب يسكن البيت طالب يطلب اللبن...`

- [ ] **Step 6: Run validator on Arabic curriculum**
  - Run `node --test tests/js/curriculum_checker.test.js`.
  - Verify all rules (1 through 9) pass for Arabic lessons 0..4.

- [ ] **Step 7: Commit changes**
  - `git commit -am "feat(curriculum): upgrade Arabic lessons 0..4 with pure lead-ins, home-row benchmark drills, and authentic texts"`

---

### Task 3: English Lessons 0..4 Refactoring

**Files:**
- Modify: `assets/curriculum/english/beginner-00.json`
- Modify: `assets/curriculum/english/beginner-01.json`
- Modify: `assets/curriculum/english/beginner-02.json`
- Modify: `assets/curriculum/english/beginner-03.json`
- Modify: `assets/curriculum/english/beginner-04.json`

- [ ] **Step 1: Update `beginner-00.json`**
  - Orientation on `f` and `j` anchor positions (66 chars).

- [ ] **Step 2: Update `beginner-01.json` (`f j`)**
  - Pure lead-in (79 chars): `"f f f j j j ff jj fj jf fff jjj fjf jfj ff jj fj jf f f j j ff jj fj jf ff jj fj jf "`
  - Reinforce: rhythmic drills on `f` and `j` (160 chars).

- [ ] **Step 3: Update `beginner-02.json` (`d k`)**
  - Pure lead-in (79 chars): `"d d d k k k dd kk dk kd ddd kkk dkd kdk dd kk dk kd d d k k dd kk dk kd dd kk dk kd "`
  - Followed by `dfjk` cluster drills (`fd jk df kj kf jd fjdk kdfj dkfj jkdf fdjk kjfd dfjk kfjd df jk` -> total 139 chars).
  - Reinforce: `d k` drills and 4-finger cluster combos (`fjdk`, `kdfj`, `dfjk`, etc. -> 176 chars).

- [ ] **Step 4: Update `beginner-03.json` (`s l`)**
  - Pure lead-in (79 chars): `"s s s l l l ss ll sl ls sss lll sls lsl ss ll sl ls s s l l ss ll sl ls ss ll sl ls "`
  - Followed by 6-finger cluster drills (`fs jl sf lj ks ld sk dl sdf jkl lkj fds sfd jlk dsf kjl fds jkl` -> total 142 chars).
  - Reinforce: rhythmic drills with `sdf jkl` clusters (185 chars).

- [ ] **Step 5: Update `beginner-04.json` (`a ;`)**
  - Pure lead-in (79 chars): `"a a a ; ; ; aa ;; a; ;a aaa ;;; a;a ;a; aa ;; a; ;a a a ; ; aa ;; a; ;a aa ;; a; ;a "`
  - Followed by full home-row unlock & benchmark drills (`asdf jkl; fdsa ;lkj as ask all fall lad sad dad flask salad adds alas fall; ask;` -> total 159 chars).
  - Reinforce: classical benchmark drills `asdf jkl; fdsa ;lkj` combined with authentic sentences (184 chars).
  - Words: authentic words made from home-row letters (`dad`, `ask`, `fall`, `all`, `lad`, `sad`, `salad`, `flask`, `alas`, `adds` -> 186 chars).
  - Sentences: coherent sentences (`ask dad; fall as a lad; all sad lads; a flask; a salad; ask all lads; alas a sad fall; dad adds a flask;` -> 181 chars).

- [ ] **Step 6: Run validator on English curriculum**
  - Run `node --test tests/js/curriculum_checker.test.js`.
  - Verify all rules (1 through 9) pass for English lessons 0..4.

- [ ] **Step 7: Commit changes**
  - `git commit -am "feat(curriculum): upgrade English lessons 0..4 with pure lead-ins, cluster drills, benchmark drills, and real words"`

---

### Task 4: In-Memory Static Bundle Sync & Parity Enforcement Test

**Files:**
- Create: `tests/js/curriculum_bundle_parity.test.js`
- Modify: `assets/ui/app.js:1601`

- [ ] **Step 1: Write parity test `tests/js/curriculum_bundle_parity.test.js`**
  - Reads disk JSONs from `assets/curriculum/arabic/beginner-*.json` and `assets/curriculum/english/beginner-*.json`.
  - Reads `assets/ui/app.js` and extracts `CURRICULUM_DATA_STATIC`.
  - Asserts that for lessons 0..4 in both languages, `CURRICULUM_DATA_STATIC.lessons[lang][i]` strictly deep-equals the parsed disk JSON.
  - Run test and verify it fails (Red) because `app.js` has not yet been synchronized.

- [ ] **Step 2: Update `CURRICULUM_DATA_STATIC` in `assets/ui/app.js`**
  - Serialize the updated lessons into `CURRICULUM_DATA_STATIC` in `assets/ui/app.js`.
  - Verify `app.js` syntax with `node -c assets/ui/app.js`.

- [ ] **Step 3: Run parity test to verify it passes (Green)**
  - Run `node --test tests/js/curriculum_bundle_parity.test.js`.

- [ ] **Step 4: Commit changes**
  - `git commit -am "feat(curriculum): synchronize CURRICULUM_DATA_STATIC in app.js and enforce parity with automated test"`

---

### Task 5: Full Verification, Security Gate & Installer Build

**Files:**
- Modify: `feature_list.json`
- Modify: `progress.md`
- Output: `dist/TypingTutor-Setup.exe`

- [ ] **Step 1: Run complete test suites**
  - Run `node --test tests/js/*.test.js` (all JS tests).
  - Run `cargo test --all-targets` (all Rust tests).

- [ ] **Step 2: Execute AgentShield security audit**
  - Run `npx --yes ecc-agentshield scan --path .`.
  - Verify Grade A (100/100) with zero vulnerabilities.

- [ ] **Step 3: Build release binary & Inno Setup installer**
  - Run `cargo build --release`.
  - Run Inno Setup compiler: `& 'C:\Program Files (x86)\Inno Setup 6\ISCC.exe' installer\setup.iss`.
  - Verify `dist/TypingTutor-Setup.exe` is generated.

- [ ] **Step 4: Update Harness state & commit**
  - Update `feature_list.json` status to `"passing"` with verifiable evidence.
  - Update `progress.md`.
  - Commit all updates.
