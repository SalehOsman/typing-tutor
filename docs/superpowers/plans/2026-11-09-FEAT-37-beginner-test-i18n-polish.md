# Implementation Plan: FEAT-37 Beginner Level Test I18n Key Correction

## Feature Overview
- **Goal**: Resolve raw key `test.ar-beginner-test.title` displaying in the tests dropdown menu by adding complete translation entries to `ar.json` and `en.json`, and adding defensive fallback resolution in `getCurriculumTests`.
- **Target Files**:
  - `assets/ui/i18n/ar.json`
  - `assets/ui/i18n/en.json`
  - `assets/ui/app.js`
  - `tests/js/i18n_keys.test.js`

## Tasks Breakdown
1. **Task 1: Add Unit Tests for Test Key Localization (TDD Red)**
   - In `tests/js/i18n_keys.test.js`, add test asserting `test.ar-beginner-test.title` and `test.ar-beginner-test.summary` exist in both `ar.json` and `en.json`.
   - Assert `getCurriculumTests('arabic')` and `getCurriculumTests('english')` never return strings matching `/^test\./` or raw key format.

2. **Task 2: Update Translation Dictionaries**
   - In `assets/ui/i18n/ar.json`:
     - `"test.ar-beginner-test.title": "اختبار المستوى المبتدئ"`
     - `"test.ar-beginner-test.summary": "اختبار شامل للحروف والأرقام وعلامات الترقيم الأساسية للمستوى المبتدئ."`
   - In `assets/ui/i18n/en.json`:
     - `"test.ar-beginner-test.title": "Beginner Level Test (Arabic)"`
     - `"test.ar-beginner-test.summary": "Comprehensive assessment covering basic Arabic letters, numbers, and punctuation."`

3. **Task 3: Add Defensive Guard in `getCurriculumTests`**
   - In `assets/ui/app.js`:
     ```javascript
     const val = t(`test.${testId}.title`);
     const beginnerTitle = (val && val !== `test.${testId}.title`)
       ? val
       : (isTrainingEn ? "Beginner Level Test" : "اختبار المستوى المبتدئ");
     ```

4. **Task 4: Full Verification, Security Gate, and Release Rebuild**
   - Synchronize static bundle (`node scripts/sync_curriculum_bundle.js`).
   - Run JS tests (`node --test tests/js/*.test.js`).
   - Run Rust tests (`cargo test --all-targets`).
   - Security scan: `npx --yes ecc-agentshield scan --path .`.
   - Rebuild release binary `typing-tutor.exe`.
