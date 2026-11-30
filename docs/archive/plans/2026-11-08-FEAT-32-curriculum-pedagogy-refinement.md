# Implementation Plan - FEAT-32: Curriculum Pedagogy Refinement for Foundation & Review Lessons (L00, L01, L02, L19)

- **Feature ID**: `FEAT-32`
- **Branch**: `feature/FEAT-32`
- **Objective**: Refactor Foundation lessons (L00, L01, L02) and Review lessons (L19) in Arabic and English so that they strictly provide pure isolated key lead-in drills of $\ge 75-80$ characters (filling 2 visual lines) before introducing words, while maintaining stage length bounds $[60, 180]$, zero unlearned keys (Rule 1), and static bundle parity.

---

## Proposed Changes

### 1. Test Suite (TDD)
- **File**: `tests/js/foundation_review_pedagogy.test.js`
- Create a focused test suite asserting:
  - `ar-beginner-00` and `en-beginner-00`: `introduce` stage length $\ge 80$ characters, consisting strictly of anchor keys (`ب ت` in AR, `f j` in EN) and spaces.
  - `ar-beginner-01`: pure non-word lead-in of $\ge 75$ characters of `ب ت ن ي` before first word.
  - `ar-beginner-02`: pure non-word lead-in of $\ge 80$ characters of `م س ك ش` before first word.
  - `ar-beginner-19` and `en-beginner-19`: `introduce` stage length within $[60, 180]$ characters with rhythmic review structure.
  - Zero unlearned keys across all stages (Rule 1).

### 2. Curriculum Data Refactoring
- **File**: `assets/curriculum/arabic/beginner-00.json`
  - Extend anchor drill (`ب`, `ت`) to 88-95 characters.
- **File**: `assets/curriculum/english/beginner-00.json`
  - Extend anchor drill (`f`, `j`) to 88-95 characters.
- **File**: `assets/curriculum/arabic/beginner-01.json`
  - Expand pure non-word syllables (`ب ت ن ي`, `بت نب ين تي بن تب نت يت...`) to ~80 chars before words (`بني`, `بيت`, `بنت`).
- **File**: `assets/curriculum/arabic/beginner-02.json`
  - Expand pure non-word syllables (`م س ك ش`, `مس كم شك شم سم مك كش مش...`) to ~95 chars before words (`شمس`, `كشك`, `مشمش`).
- **File**: `assets/curriculum/arabic/beginner-19.json`
  - Refactor `introduce` text into rhythmic home row and alphabet anchors within $[60, 180]$ bounds.
- **File**: `assets/curriculum/english/beginner-19.json`
  - Refactor `introduce` text into rhythmic alphabet and numbers anchors within $[60, 180]$ bounds.

### 3. Curriculum Checker Rule 9 Enhancement
- **File**: `assets/ui/curriculum-checker.js`
  - Update `checkRule9` to check `order === 0` against `introAnchorKeys` with minimum length 70.

### 4. Static In-Memory Bundle Sync & Parity
- Run `node scripts/sync_curriculum_bundle.js` to regenerate `CURRICULUM_DATA_STATIC` inside `assets/ui/app.js`.
- Verify `tests/js/curriculum_bundle_parity.test.js` passes.

### 5. Verification Commands
- `node --test tests/js/foundation_review_pedagogy.test.js`
- `node --test tests/js/curriculum_checker.test.js`
- `node --test tests/js/curriculum_bundle_parity.test.js`
- `node --test tests/js/*.test.js`
- `cargo test --all-targets`
- `npx --yes ecc-agentshield scan --path .`
- `cargo build --release && copy /y target\release\typing-tutor.exe typing-tutor.exe`

---

## Verification Plan

### Automated Tests
1. Red Test: `node --test tests/js/foundation_review_pedagogy.test.js` must fail prior to curriculum modifications.
2. Green Test: After updating curriculum files, `node --test tests/js/foundation_review_pedagogy.test.js` must pass.
3. Regression: All 213+ JS tests and 29 Rust suites pass.
4. Security: AgentShield score 100/100 (Grade A).
5. Build: Standalone `typing-tutor.exe` compiles and runs cleanly.
