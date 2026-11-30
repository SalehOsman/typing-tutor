# FEAT-35 Implementation Plan: Curriculum Pedagogy Realignment (Lesson 01 Middle Fingers ن ي & Anchor Keys ب ت)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Realign Arabic curriculum foundation by dedicating Lesson 00 to index finger anchor keys (`ب ت`) with `new_keys: ["ب", "ت"]` and dedicating Lesson 01 to middle fingers with `new_keys: ["ن", "ي"]`. Structure Lesson 01's introduce stage with a pure 2-line lead-in ($\ge 70$ characters of pure `ن` and `ي`) followed by combinations with previously learned anchor keys (`ب ت`) and cumulative multi-letter vocabulary (`بيت`, `بنت`, `تين`...). Update curriculum files, i18n dictionaries, bundle sync, and verify all curriculum checker rules (1..9) and static bundle parity.

---

## Global Constraints & Pedagogical Invariants

1. **Lesson 00 (السبابتان والنتوءان):**
   - `assets/curriculum/arabic/beginner-00.json`: `new_keys: ["ب", "ت"]`.
   - `key_tips`: `{"ب": "key.ar.ب", "ت": "key.ar.ت"}`.
   - Text remains $\ge 90$ characters of pure rhythmic drills on `ب` and `ت` with connected syllables.
2. **Lesson 01 (الوسطيان ودمجهما مع السبابتين):**
   - `assets/curriculum/arabic/beginner-01.json`: `new_keys: ["ن", "ي"]`.
   - `key_tips`: `{"ن": "key.ar.ن", "ي": "key.ar.ي"}`.
   - **Line 1 (Pure Lead-in):** $\ge 70$ characters composed exclusively of `ن` and `ي` and space:
     `ن ن ن ي ي ي ين ين ني ني ين ني نن يي ين ني ن ن ي ي ين ني ين ين ني ني ن ن ي ي` (82 chars).
   - **Line 2 (Integration with prior anchor keys):**
     `بن بن نب نب تب ين تي نب بين تين بت ني بني تين نبت بني بين بت ين`
   - **Line 3 (Vocabulary):**
     `بيت بنت تين بين نبت يبني تبني بني بيتي بنتي`
   - Total stage length within $[60, 180]$ bounds (Rule 5).
3. **i18n Dictionaries Parity:**
   - `ar.json`:
     - `"lesson.ar-beginner-00.title": "الدرس التمهيدي: مرتكز السبابتين — ب ت"`
     - `"lesson.ar-beginner-01.title": "الدرس 1: إصبعا الوسطى — ن ي (مع مرتكز ب ت)"`
     - `"lesson.ar-beginner-01.summary": "تعلّم موضعي حرفي النون والياء بإصبعي الوسطى ودمجهما مع سبابتي الارتكاز (ب ت)."`
   - `en.json`:
     - `"lesson.ar-beginner-00.title": "Introductory Lesson: Index anchors — ب ت"`
     - `"lesson.ar-beginner-01.title": "Lesson 1: Middle fingers — ن ي (with anchors ب ت)"`
     - `"lesson.ar-beginner-01.summary": "Learn the home position of letters Noon and Yaa with middle fingers and integrate them with anchor keys."`
4. **Bundle Parity:**
   - Run `node scripts/sync_curriculum_bundle.js` to synchronize `CURRICULUM_DATA_STATIC` in `assets/ui/app.js`.
5. **Zero Remote Origins:** Preserve strict CSP in `index.html`.

---

### Task 1: Author TDD Unit Test Suite

**Files:**
- Create: `tests/js/lesson_01_middle_fingers_pedagogy.test.js`

- [ ] **Step 1: Write unit test asserting the new pedagogical contract**
  - Verify `beginner-00.json` has `new_keys: ["ب", "ت"]`.
  - Verify `beginner-01.json` has `new_keys: ["ن", "ي"]`.
  - Verify `beginner-01.json` introduce text begins with $\ge 70$ characters of pure `ن` and `ي`.
  - Verify combinations with `ب` and `ت` follow the pure lead-in.
  - Verify total stage length is within $[60, 180]$.
  - Verify `ar.json` and `en.json` have matching titles for `ar-beginner-00` and `ar-beginner-01`.
  - **Terminal command:** `node --test tests/js/lesson_01_middle_fingers_pedagogy.test.js` (observe failing tests before implementation).

---

### Task 2: Update Curriculum Data Files

**Files:**
- Modify: `assets/curriculum/arabic/beginner-00.json`
- Modify: `assets/curriculum/arabic/beginner-01.json`
- Modify: `docs/curriculum-spec.md`

- [ ] **Step 1: Update `assets/curriculum/arabic/beginner-00.json`**
  - Set `new_keys: ["ب", "ت"]`.
  - Add `key_tips: { "ب": "key.ar.ب", "ت": "key.ar.ت" }`.

- [ ] **Step 2: Update `assets/curriculum/arabic/beginner-01.json`**
  - Set `new_keys: ["ن", "ي"]`.
  - Update `key_tips: { "ن": "key.ar.ن", "ي": "key.ar.ي" }`.
  - Update `stages[0].text` with $\ge 70$ characters pure `ن`/`ي` lead-in, followed by `ب`/`ت` integration and vocabulary.

- [ ] **Step 3: Update `docs/curriculum-spec.md`**
  - Update Section 5.1 table to document L00 as `ب ت` and L01 as `ن ي`.
  - **Terminal command:** `node --test tests/js/lesson_01_middle_fingers_pedagogy.test.js` (verify passing).

---

### Task 3: Update i18n Dictionaries & Synchronize In-Memory Static Bundle

**Files:**
- Modify: `assets/ui/i18n/ar.json`
- Modify: `assets/ui/i18n/en.json`
- Modify: `assets/ui/app.js` (via sync script)

- [ ] **Step 1: Update `assets/ui/i18n/ar.json` and `assets/ui/i18n/en.json`**
  - Update `lesson.ar-beginner-00.title` and `lesson.ar-beginner-01.title` / `summary`.

- [ ] **Step 2: Run bundle sync script**
  - **Terminal command:** `node scripts/sync_curriculum_bundle.js`

- [ ] **Step 3: Verify curriculum checker and bundle parity tests**
  - **Terminal command:** `node --test tests/js/curriculum_checker.test.js`
  - **Terminal command:** `node --test tests/js/curriculum_bundle_parity.test.js`

---

### Task 4: Complete Verification, Security Gate & Release Binary Build

**Files:**
- Modify: `feature_list.json`
- Modify: `progress.md`
- Modify: `session-handoff.md`

- [ ] **Step 1: Run complete test suite**
  - **Terminal command:** `node --test tests/js/lesson_01_middle_fingers_pedagogy.test.js`
  - **Terminal command:** `node --test tests/js/*.test.js` (all 226 tests passing)
  - **Terminal command:** `cargo test --all-targets` (all 29 suites passing)
- [ ] **Step 2: Run AgentShield Security Gate**
  - **Terminal command:** `npx --yes ecc-agentshield scan --path .` (Confirm 100/100 Grade A)
- [ ] **Step 3: Build release executable and update records**
  - **Terminal command:** `cargo build --release --target-dir target_build`
  - **Terminal command:** Copy `target_build\release\typing-tutor.exe` to `typing-tutor.exe` and clean `target_build`.
  - Update `feature_list.json` marking `FEAT-35` as `passing` with concrete evidence.
  - Update `progress.md` and `session-handoff.md`.
