# FEAT-36 Implementation Plan: Performance & Analytics Integration, Session Table Polish, and Truthful Portrait Stage-Based Certificate

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Consolidate trainee menu actions into a unified "Performance & Analytics" item; replace semi-transparent table header backgrounds with 100% solid/opaque styling to eliminate scroll bleed-through; format session history timestamps to display local date and time (`YYYY-MM-DD HH:MM`); propagate curriculum lesson goals into the catalog so beginner lessons are judged truthfully on accuracy ($\ge 95\%$) without artificially demanding 30 WPM; restructure the Achievements Certificate to display clean high-level stage/unit summaries across the 7 curriculum units without individual lesson pills; and update print styling to A4 portrait (`210mm × 297mm`) fitting the certificate on a single page. Note: Do NOT modify the highest rate / best record recording logic in `pickBestSession` (user explicitly instructed to keep it as is).

---

## Global Constraints & Pedagogical Invariants

1. **Trainee Menu Consolidation:**
   - In `assets/ui/index.html`: remove `#btn-user-action-performance` and keep `#btn-user-action-analytics`.
   - Update `data-i18n="users.action_analytics"` text:
     - `assets/ui/i18n/ar.json`: `"users.action_analytics": "سجل الأداء والتحليلات"`
     - `assets/ui/i18n/en.json`: `"users.action_analytics": "Performance & Analytics"`
     - Keep `"users.action_performance"` in dictionaries for backward compatibility with existing tests.
   - In `assets/ui/app.js`: remove dead listener for `btn-user-action-performance`.

2. **Session History Table Header Opaque Background:**
   - In `assets/ui/style.css`:
     - Define `--table-header-bg: #ffffff;` in `:root` and `--table-header-bg: #242424;` in `[data-theme="dark"]`.
     - Update `.fluent-table th, .history-table th`:
       - `background: var(--table-header-bg);`
       - `position: sticky; top: 0;`
       - `z-index: 10;`
       - `box-shadow: 0 1px 0 var(--card-border);`
       - `background-clip: padding-box;`
     - This guarantees 0% transparency and complete masking of scrolling rows.

3. **Session Table Timestamp Formatting:**
   - In `renderSessionsTable` in `assets/ui/app.js`:
     Implement `formatSessionDateTime(rawDate)` extracting local year, month, day, hour, and minute:
     `YYYY-MM-DD HH:MM` (e.g. `2026-11-09 01:45`).
     Fallback safely to `String(rawDate).split('T')[0]` if date is invalid.

4. **Curriculum Goal Propagation for Truthful Passing:**
   - In `getCurriculumStages(lang)` in `assets/ui/app.js`:
     Extract the lesson's goal:
     ```javascript
     const lessonData = (curriculumCache[langKey]?.lessons?.[order]) || (CURRICULUM_DATA_STATIC.lessons?.[langKey]?.[order]);
     const goal = (lessonData && lessonData.goal) ? lessonData.goal : { accuracy: 95, wpm: null };
     ```
     Attach `goal` to each lesson descriptor returned in `stage.lessons`.
   - In `isPassingSession` in `assets/ui/certificate-core.js`:
     When `goal.wpm === null || goal.wpm === undefined`, session passes when `accuracy >= goal.accuracy`.

5. **Stage-Based Achievements Certificate (7 Curriculum Units/Stages):**
   - In `certificate-core.js`:
     For each stage in `achievements.stages`:
     Calculate `avgNetWpm`: `s.passed > 0 ? Math.round(sumWpm / s.passed) : null`.
     Calculate `maxAccuracy`: `s.passed > 0 ? Math.round(maxAcc * 10) / 10 : null`.
     Preserve `s.statusText`, `s.completed`, `s.completedDate`, `s.passed`, `s.total`, and `s.lessons` to maintain 100% contract compatibility with existing tests (`tests/js/certificate_core.test.js` Test 11).
   - In `openCertificateModal` in `assets/ui/app.js`:
     For `cert.kind === 'achievements'`:
     Replace individual lesson pill lists with a clean, structured Stages/Units Summary Table:
     Columns:
     - `المرحلة التعليمية` / `Stage / Unit`
     - `الدروس المنجزة` / `Lessons Passed` (e.g. `5 / 5` or `3 / 6`)
     - `الحالة` / `Status` (Badge: `✔ مكتملة (تاريخ)` or `قيد الإنجاز`)
     - `متوسط السرعة` / `Average Speed` (e.g. `45 ك/د` or `—`)
     - `أعلى دقة` / `Best Accuracy` (e.g. `98.9%` or `—`)
     Include speed tests as an additional summary section or row if any tests were passed.

6. **A4 Portrait Print Layout:**
   - In `assets/ui/style.css`:
     - Line 3302: `@page { size: A4 portrait; margin: 0; }`
     - `@media print`:
       `html, body { width: 210mm !important; height: 297mm !important; margin: 0 !important; padding: 0 !important; }`
       `#modal-certificate { width: 210mm !important; height: 297mm !important; padding: 6mm !important; }`
       `.certificate-paper { max-width: 198mm !important; height: 285mm !important; padding: 6mm 10mm !important; }`
     - Compact table row heights (`padding: 4px 6px; font-size: 11px;`) ensuring all 7 units, seals, and signatures fit comfortably in a single page.
   - Update `tests/js/typing_core.test.js` line 397 (`test_print_css_page_landscape_setup` -> update to expect `A4 portrait` or accept portrait).

7. **Introductory Lesson (Lesson 0) Repeat Target Falsy-Zero Fix:**
   - In `assets/ui/app.js` (`repeatCurrentLesson`, line 4408 & 4435):
     Replace `id: currentLessonId || 1` and `loadLesson(target.id || 1)` with `typeof target.id === 'number' ? target.id : 1`.
     When the trainee is on Lesson 0 (`currentLessonId === 0`), `0 || 1` erroneously evaluates to `1`, forcing Lesson 1 instead of Lesson 0.
     Checking `typeof target.id === 'number'` preserves `0` and properly reloads Lesson 0.
   - Also fix in `assets/ui/app.js` lines 2309/2312 and line 331 where `currentLessonId || 1` caused similar 0-coercion.

---

### Task 1: Author TDD Unit Test Suite

**Files:**
- Create: `tests/js/performance_analytics_cert_polish.test.js`

- [ ] **Step 1: Write comprehensive unit test suite**
  - Verify `#btn-user-action-analytics` exists in `index.html` and `#btn-user-action-performance` is removed.
  - Verify dictionary keys for `users.action_analytics` match `"سجل الأداء والتحليلات"` in `ar.json` and `"Performance & Analytics"` in `en.json`.
  - Verify `.fluent-table th` and `.history-table th` have an opaque background and `z-index >= 3` in `style.css`.
  - Verify `formatSessionDateTime` produces `YYYY-MM-DD HH:MM` local time.
  - Verify `getCurriculumStages` attaches `goal` to lessons so beginner lessons pass when accuracy $\ge 95\%$.
  - Verify `cert.kind === 'achievements'` generates stage-level aggregates (`avgNetWpm`, `maxAccuracy`) without individual lesson pills in the DOM.
  - Verify `style.css` defines `@page` with `A4 portrait` and `@media print` dimensions `210mm` by `297mm`.
  - **Terminal command:** `node --test tests/js/performance_analytics_cert_polish.test.js` (confirm failures on unmodified files).

---

### Task 2: Trainee Menu Consolidation & Session Table Polish

**Files:**
- Modify: `assets/ui/index.html`
- Modify: `assets/ui/i18n/ar.json`
- Modify: `assets/ui/i18n/en.json`
- Modify: `assets/ui/style.css`
- Modify: `assets/ui/app.js`

- [ ] **Step 1: Update `index.html` & i18n dictionaries**
  - Consolidate trainee actions into single `#btn-user-action-analytics` with `data-i18n="users.action_analytics"`.
  - Update `ar.json` and `en.json`.

- [ ] **Step 2: Update Table Header styling in `style.css`**
  - Define `--table-header-bg: #ffffff;` in `:root` and `--table-header-bg: #242424;` in `[data-theme="dark"]`.
  - Set `background: var(--table-header-bg);` with `z-index: 10;`, `box-shadow: 0 1px 0 var(--card-border);`, `background-clip: padding-box;`.

- [ ] **Step 3: Update `renderSessionsTable` timestamp formatting in `app.js`**
  - Implement deterministic local timestamp formatting `YYYY-MM-DD HH:MM`.
  - Remove dead `bindClick('btn-user-action-performance', ...)` listener.

---

### Task 3: Truthful Lesson Goal Propagation & Stage-Based Certificate

**Files:**
- Modify: `assets/ui/certificate-core.js`
- Modify: `assets/ui/app.js`

- [ ] **Step 1: Attach `goal` in `getCurriculumStages` in `app.js`**
  - Extract lesson data from `curriculumCache` / `CURRICULUM_DATA_STATIC` and set `goal: (lessonData && lessonData.goal) ? lessonData.goal : { accuracy: 95, wpm: null }`.

- [ ] **Step 2: Enhance Stage Aggregates in `certificate-core.js`**
  - Compute `avgNetWpm` and `maxAccuracy` on each stage in `achievements.stages` while preserving all existing properties.

- [ ] **Step 3: Render Stage-Level Table in `openCertificateModal` in `app.js`**
  - Replace pill lists with clean Units Summary Table: Stage Title, Lessons Passed (`X / Y`), Status badge, Average Speed, Highest Accuracy.

---

### Task 4: A4 Portrait Print Layout & Test Assertions

**Files:**
- Modify: `assets/ui/style.css`
- Modify: `tests/js/typing_core.test.js`

- [ ] **Step 1: Update print geometry in `style.css`**
  - Update line 3302 root `@page { size: A4 portrait; margin: 0; }`.
  - Update `@media print` dimensions to `width: 210mm !important; height: 297mm !important;`.
  - Calibrate `.certificate-paper` for portrait single-page fit.

- [ ] **Step 2: Update `test_print_css_page_landscape_setup` in `tests/js/typing_core.test.js`**
  - Update test to expect `A4 portrait`.

- [ ] **Step 3: Verify TDD suite passes**
  - **Terminal command:** `node --test tests/js/performance_analytics_cert_polish.test.js`
  - **Terminal command:** `node --test tests/js/certificate_core.test.js`
  - **Terminal command:** `node --test tests/js/typing_core.test.js`

---

### Task 5: Verification, Security Gate & Release Binary Build

**Files:**
- Modify: `feature_list.json`
- Modify: `progress.md`
- Modify: `session-handoff.md`

- [ ] **Step 1: Run complete test suite**
  - **Terminal command:** `node --test tests/js/*.test.js` (all 230 tests pass)
  - **Terminal command:** `cargo test --all-targets` (all 29 suites pass)
- [ ] **Step 2: Run AgentShield Security Gate**
  - **Terminal command:** `npx --yes ecc-agentshield scan --path .` (Grade A / 100)
- [ ] **Step 3: Build release binary & deploy**
  - **Terminal command:** `cargo build --release --target-dir target_build`
  - Copy `target_build\release\typing-tutor.exe` to `typing-tutor.exe` and clean `target_build`.
  - Mark `FEAT-36` as `passing` in `feature_list.json`.
  - Update `progress.md` and `session-handoff.md`.
