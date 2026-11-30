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

- [x] **Step 1: Write failing red tests for Rule 9 and expanded bounds**
- [x] **Step 2: Run tests to verify they fail (Red)**
- [x] **Step 3: Implement Rule 9 and update STAGE_BOUNDS in curriculum-checker.js (Green)**
- [x] **Step 4: Run tests to verify they pass (Green)**
- [x] **Step 5: Commit changes**

---

### Task 2: Arabic Lessons 0..4 Refactoring

**Files:**
- Modify: `assets/curriculum/arabic/beginner-00.json`
- Modify: `assets/curriculum/arabic/beginner-01.json`
- Modify: `assets/curriculum/arabic/beginner-02.json`
- Modify: `assets/curriculum/arabic/beginner-03.json`
- Modify: `assets/curriculum/arabic/beginner-04.json`

- [x] **Step 1: Update `beginner-00.json`**
- [x] **Step 2: Update `beginner-01.json` (`ب ت ن ي`)**
- [x] **Step 3: Update `beginner-02.json` (`م س ك ش`)**
- [x] **Step 4: Update `beginner-03.json` (`ا ل`)**
- [x] **Step 5: Update `beginner-04.json` (`أ ط`)**
- [x] **Step 6: Run validator on Arabic curriculum**
- [x] **Step 7: Commit changes**

---

### Task 3: English Lessons 0..4 Refactoring

**Files:**
- Modify: `assets/curriculum/english/beginner-00.json`
- Modify: `assets/curriculum/english/beginner-01.json`
- Modify: `assets/curriculum/english/beginner-02.json`
- Modify: `assets/curriculum/english/beginner-03.json`
- Modify: `assets/curriculum/english/beginner-04.json`

- [x] **Step 1: Update `beginner-00.json`**
- [x] **Step 2: Update `beginner-01.json` (`f j`)**
- [x] **Step 3: Update `beginner-02.json` (`d k`)**
- [x] **Step 4: Update `beginner-03.json` (`s l`)**
- [x] **Step 5: Update `beginner-04.json` (`a ;`)**
- [x] **Step 6: Run validator on English curriculum**
- [x] **Step 7: Commit changes**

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
