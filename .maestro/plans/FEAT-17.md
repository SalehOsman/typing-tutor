# Plan: FEAT-17 — Truthful Certificates (Lesson, Stage, Course, Test) and Achievements Certificate

## Context & Objectives
Task 008 (`FEAT-17`) replaces the generic, static certificate ("شهادة إتقان واجتياز دورة الطباعة باللمس") and its unmeasured claims / hardcoded fallback values (`45 ك/د`, `98%`, `"ممتاز مع مرتبة الشرف"`) with truthful, evidence-backed certificates built exclusively from real trainee session records.

Key deliverables:
1. **Single Pass Rule (`isPassingSession`)**: A session passes iff `session.net_wpm >= targetWpm` and `session.accuracy >= 90`.
2. **Pure Achievement & Certificate Engine (`assets/ui/certificate-core.js`)**:
   - `isPassingSession(session, targetWpm)` -> `boolean`
   - `computeAchievements(history, targetWpm, catalog)` -> `{ lessons, stages, tests, courseCompleted, courseCompletedDate, firstSessionDate, lastSessionDate }`
   - `certificateFor(achievements, request, catalog)` -> `{ kind, title, rows, ... }` or `null` when not earned.
3. **Summary Modal Integration**:
   - Certificate button (`#btn-modal-certificate`) is visible after a session only when the session passed (`isPassingSession`) **and** was a `lesson` or a `test` (never for articles, dictations, weak-keys drills, free practice, or games).
   - Opening the certificate from the summary modal displays the **highest** certificate earned that the completed session belongs to (`course` > `stage` > `lesson`, or `test` for speed tests) and provides a switcher bar in `#modal-certificate` allowing the trainee to switch to narrower certificates earned in that hierarchy (e.g., between `course`, `stage`, and `lesson`).
4. **Trainee Profile / Analytics Integration (`#modal-analytics`)**:
   - New button `#btn-analytics-achievements-cert` («إصدار شهادة الإنجازات» / "Issue Achievements Certificate") in `#modal-analytics`.
   - When the trainee has zero passed lessons and zero passed tests, the button is `disabled` and displays «لم تُسجَّل إنجازات بعد» ("No achievements recorded yet").
   - When enabled, clicking it opens `#modal-certificate` with `{ kind: 'achievements' }` displaying completed stages (`✔` with completion date), passed lessons grouped under their stage (best passing speed, accuracy, first-pass date), passed speed tests with best result, training period (`firstSessionDate → lastSessionDate`), and neutral progress lines («اجتاز X من Y دروس» / "Passed X of Y lessons") for unfinished stages.
5. **Truthful Text & Bilingual Support**:
   - Removes all unmeasured claims ("تحكماً تاماً في موضع الأصابع… دون النظر إلى لوحة المفاتيح" and generic "اجتاز اختبار السرعة والدقة المعتمد" when no test was passed) and removes all invented fallback values.
   - Full Arabic and English rendering matching `currentLanguage`, preserving FEAT-16's isolated A4 landscape `@media print` behavior and certificate serial number.

---

## Approach & Rejected Alternative

### Chosen Approach
- **Pure Module (`assets/ui/certificate-core.js`)**:
  - Follows the dual CommonJS (`module.exports`) and Browser (`window.CertificateCore`) pattern used in `dictation-core.js` and `typing-core.js`.
  - Accepts `catalog` from the caller (`app.js`) without hardcoding curriculum titles inside `certificate-core.js`.
  - Inspects `record.exercise_type` strictly (`{ type: 'Lesson' | 'Test', number: N }` where `N > 0` and `N` exists in `catalog`). Records without a valid `exercise_type` (or with `number: 0` used by articles/dictations/weak-keys, or `Article`/`Dictation`/`WordsWarGame`) never count toward lessons or tests.
- **Catalog Construction per Language (`buildCatalog(lang)` in `app.js`)**:
  - Extract the existing Arabic and English stage/lesson and test definitions in `app.js` (currently inline inside `populateLessonsDropdown` and `populateTestsDropdown`) into reusable constants `CURRICULUM_STAGES` (`arabic` and `english`) and `CURRICULUM_TESTS` (`arabic` and `english`), and provide `buildCatalog(lang)` returning `{ stages: [{ title, lessons: [{ id, title }] }], tests: [{ id, title }] }`. Both the dropdowns and `CertificateCore` consume this single source of truth.
- **History Source (`profile.history`)**:
  - Read `getActiveProfile().history`, which is populated at startup from `window.__INITIAL_PROFILE_STORE__` (injected by the Rust backend from `ProfileStore`) and updated in-memory during the session by `saveSessionResult()`.
  - In `saveSessionResult()` (`assets/ui/app.js`), include `exercise_type: isTest ? { type: 'Test', number: lessonId || 0 } : { type: 'Lesson', number: lessonId || 0 }` on the in-memory `session` object pushed to `profile.history` so that in-memory records have the exact same schema as Rust's serialized `SessionRecord` in `src/ui/ipc.rs` without touching Rust files.

### Rejected Alternative
- **Storing Computed Certificates or Stage Completion Flags in `localStorage` or Modifying Rust `UserProfile` Schema**:
  - *Reason for Rejection*: `src/model/profile.rs` and `src/ui/ipc.rs` are explicitly out of scope, and duplicating achievement state in `localStorage` creates split-brain synchronization bugs when users are switched/deleted or when `target_wpm` changes. Computing achievements deterministically on demand from `profile.history`, `profile.target_wpm`, and `catalog` guarantees 100% consistency with zero storage drift.

---

## Sample `computeAchievements` Input and Output

### Sample Input
```js
const targetWpm = 35;

const catalog = {
  stages: [
    {
      title: "المرحلة الأولى: صف الارتكاز (الأساسيات)",
      lessons: [
        { id: 1, title: "الدرس 1: صف الارتكاز (أصابع اليدين)" },
        { id: 2, title: "الدرس 2: صف الارتكاز مضافاً لحرفي الألف واللام" }
      ]
    },
    {
      title: "المرحلة الثانية: الصفان العلوي والسفلي (توسيع النطاق)",
      lessons: [
        { id: 3, title: "الدرس 3: الصف العلوي (السبابة والوسطى)" }
      ]
    }
  ],
  tests: [
    { id: 1, title: "اختبار 1: الارتكاز والأساسيات" }
  ]
};

const history = [
  // Lesson 1: first pass on 2026-11-01, better pass on 2026-11-02, failing retry on 2026-11-03
  {
    exercise_type: { type: "Lesson", number: 1 },
    net_wpm: 36,
    accuracy: 92,
    date_iso: "2026-11-01T10:00:00Z"
  },
  {
    exercise_type: { type: "Lesson", number: 1 },
    net_wpm: 44,
    accuracy: 97,
    date_iso: "2026-11-02T10:00:00Z"
  },
  {
    exercise_type: { type: "Lesson", number: 1 },
    net_wpm: 28,
    accuracy: 85,
    date_iso: "2026-11-03T10:00:00Z"
  },
  // Lesson 2: passed on 2026-11-04 (completes Stage 0 on 2026-11-04T15:30:00Z)
  {
    exercise_type: { type: "Lesson", number: 2 },
    net_wpm: 38,
    accuracy: 94,
    date_iso: "2026-11-04T15:30:00Z"
  },
  // Record without valid exercise_type (or article/free drill with number: 0) -> ignored for certificates
  {
    exercise_type: { type: "Lesson", number: 0 },
    lesson_id: null,
    net_wpm: 60,
    accuracy: 99,
    date_iso: "2026-11-05T08:00:00Z"
  },
  // Speed Test 1: passed on 2026-11-05
  {
    exercise_type: { type: "Test", number: 1 },
    net_wpm: 41,
    accuracy: 95,
    date_iso: "2026-11-05T12:00:00Z"
  }
];
```

### Sample Output from `computeAchievements(history, targetWpm, catalog)`
```js
{
  lessons: [
    {
      id: 1,
      stageIndex: 0,
      bestNetWpm: 44,
      bestAccuracy: 97,
      firstPassDate: "2026-11-01T10:00:00Z"
    },
    {
      id: 2,
      stageIndex: 0,
      bestNetWpm: 38,
      bestAccuracy: 94,
      firstPassDate: "2026-11-04T15:30:00Z"
    }
  ],
  stages: [
    {
      index: 0,
      total: 2,
      passed: 2,
      completed: true,
      completedDate: "2026-11-04T15:30:00Z"
    },
    {
      index: 1,
      total: 1,
      passed: 0,
      completed: false,
      completedDate: null
    }
  ],
  tests: [
    {
      id: 1,
      bestNetWpm: 41,
      bestAccuracy: 95,
      firstPassDate: "2026-11-05T12:00:00Z"
    }
  ],
  courseCompleted: false,
  courseCompletedDate: null,
  firstSessionDate: "2026-11-01T10:00:00Z",
  lastSessionDate: "2026-11-05T12:00:00Z"
}
```

### Details of `certificateFor(achievements, request, catalog)`
- Language detection for titles/labels: inferred from `catalog` (whether stage/test titles contain Arabic characters, or optional `catalog.lang`), so `certificateFor(achievements, request, catalog)` works with just the 3 required arguments `(achievements, request, catalog)`.
- Supported `request` shapes:
  - `{ kind: 'lesson', id: N }`:
    - Looks up lesson `N` in `achievements.lessons` and `catalog.stages`. Returns `null` if not passed.
    - Title (AR): `شهادة اجتياز الدرس ${N}: ${cleanLessonTitle} — ${cleanStageTitle}`
    - Title (EN): `Certificate of Passing Lesson ${N}: ${cleanLessonTitle} — ${cleanStageTitle}`
    - `rows`: `[{ id: N, title, stageTitle, netWpm: lesson.bestNetWpm, accuracy: lesson.bestAccuracy, date: lesson.firstPassDate }]`
  - `{ kind: 'stage', id: stageIndex }` (also accepts `request.index` or `request.stageIndex`):
    - Looks up `achievements.stages[stageIndex]`. Returns `null` if `!stage || !stage.completed`.
    - Title (AR): `شهادة إتمام ${stageNamePart} كاملة: ${stageTopicPart}` (or `شهادة إتمام ${stage.title} كاملة` if no colon).
    - Title (EN): `Certificate of Completing ${stageNamePart}: ${stageTopicPart}`
    - `rows`: table of the stage's lessons in catalog order, each `{ id, title, bestNetWpm, bestAccuracy, firstPassDate }`, plus `completedDate: stage.completedDate`.
  - `{ kind: 'course' }`:
    - Returns `null` if `!achievements.courseCompleted`.
    - Title (AR): `شهادة إتمام دورة الطباعة باللمس`
    - Title (EN): `Touch Typing Course Completion Certificate`
    - `rows`: one row per stage (`{ index, title: stage.title, total: stage.total, passed: stage.passed, completedDate: stage.completedDate }`), plus `completedDate: achievements.courseCompletedDate`.
  - `{ kind: 'test', id: N }`:
    - Looks up test `N` in `achievements.tests` and `catalog.tests`. Returns `null` if not passed.
    - Title (AR): `شهادة اجتياز اختبار السرعة ${N}: ${cleanTestTitle}`
    - Title (EN): `Speed Test ${N} Pass Certificate: ${cleanTestTitle}`
    - `rows`: `[{ id: N, title, netWpm: test.bestNetWpm, accuracy: test.bestAccuracy, date: test.firstPassDate }]`
  - `{ kind: 'achievements' }`:
    - Returns `null` if `achievements.lessons.length === 0 && achievements.tests.length === 0`.
    - Title (AR): `شهادة الإنجازات التدريبية`
    - Title (EN): `Training Achievements Certificate`
    - `rows` & structured sections:
      - `stages`: for each stage in `catalog.stages`, `{ index, title, completed, completedDate, passed, total, statusText, lessons: [...] }` where unfinished stages have neutral `statusText`: `اجتاز ${passed} من ${total} دروس` (EN: `Passed ${passed} of ${total} lessons`), and completed stages have `✔` + `completedDate`.
      - `tests`: passed speed tests with `bestNetWpm`, `bestAccuracy`, `firstPassDate`.
      - `firstSessionDate`, `lastSessionDate`.

---

## Files to Create or Change

1. `assets/ui/certificate-core.js` (NEW):
   - Pure functions: `isPassingSession`, `computeAchievements`, `certificateFor`, plus helper `resolveSummaryCertificateRequests(achievements, sessionContext)` to determine the highest earned certificate and available switcher options after a lesson/test session.
   - CommonJS export (`module.exports`) and Browser global (`window.CertificateCore`).
2. `tests/js/certificate_core.test.js` (NEW):
   - Unit tests (`node:test`) covering all acceptance criteria and edge/error cases.
3. `tests/js/index.js`:
   - Require `./certificate_core.test.js`.
4. `assets/ui/index.html`:
   - Load `<script src="certificate-core.js"></script>` before `app.js`.
   - Update `#modal-certificate` structure to include dynamic switcher bar (`#cert-kind-switcher`), truthful attestation header/subtitle, dynamic content/rows container (`#cert-dynamic-content`), and zero hardcoded fallback numbers or unmeasured claims.
   - Add `#btn-analytics-achievements-cert` button in `#modal-analytics` footer/header.
5. `assets/ui/app.js`:
   - Define `CURRICULUM_STAGES`, `CURRICULUM_TESTS`, and `buildCatalog(lang)`.
   - Update `saveSessionResult` to include `exercise_type: isTest ? { type: 'Test', number: lessonId || 0 } : { type: 'Lesson', number: lessonId || 0 }` in the in-memory `profile.history` entry.
   - Update `showSummaryModal` to use `CertificateCore.isPassingSession` and show `#btn-modal-certificate` only when passed **and** `currentExerciseType === 'lesson' || currentExerciseType === 'test'`.
   - Refactor `openCertificateModal(request)` to render exclusively from `CertificateCore.certificateFor(achievements, request, catalog)` with zero fallback values, and wire the certificate hierarchy switcher when opened from a session summary.
   - Update `openAnalyticsModal()` to compute achievements and enable/disable `#btn-analytics-achievements-cert` («إصدار شهادة الإنجازات» vs «لم تُسجَّل إنجازات بعد»).
   - Localize all certificate and button strings in Arabic and English.
6. `assets/ui/style.css`:
   - Styling for certificate tables/rows (`.cert-rows-table`, `.cert-stage-group`, `.cert-switcher-bar`) within the single-page A4 landscape layout, hiding `.cert-switcher-bar` in `@media print`.
7. `tests/embedded_assets_tests.rs` & `tests/ui_integration_tests.rs`:
   - Verify `certificate-core.js` is embedded and loaded before `app.js`, and verify no hardcoded fallback strings (`45 ك/د`, `ممتاز مع مرتبة الشرف`, `تحكماً تاماً في موضع الأصابع`) remain in `index.html` or `app.js`.
8. `feature_list.json`, `progress.md`, `session-handoff.md`:
   - Record verification evidence and "How to try it" instructions.

---

## Planned Tests (`tests/js/certificate_core.test.js`)

### Requirement Tests
1. `test_is_passing_session_exact_boundaries`: `net_wpm === targetWpm` and `accuracy === 90` returns `true`; above both returns `true`.
2. `test_is_passing_session_below_boundaries`: `net_wpm === targetWpm - 0.1` or `accuracy === 89.9` returns `false`.
3. `test_compute_achievements_lesson_vs_test_same_number`: Lesson 1 (`{ type: 'Lesson', number: 1 }`) and Test 1 (`{ type: 'Test', number: 1 }`) are tracked in `achievements.lessons` and `achievements.tests` respectively without cross-contamination.
4. `test_compute_achievements_best_of_several_passes_and_first_pass_date`: Multiple passes on the same lesson record the earliest pass `date_iso` as `firstPassDate` and the highest `net_wpm` / `accuracy` among passing sessions as `bestNetWpm` / `bestAccuracy`.
5. `test_compute_achievements_failing_retry_after_pass_ignored`: A failing session after a passing session does not revoke the pass and does not overwrite `firstPassDate`, `bestNetWpm` (even if a failed session had high WPM but <90% accuracy), or `bestAccuracy` (even if a failed session had 100% accuracy but <target WPM).
6. `test_compute_achievements_stage_completion_and_date`: A stage is marked `completed: true` only when all its lessons are passed, and `completedDate` equals the `firstPassDate` of the last missing lesson to be passed.
7. `test_compute_achievements_course_completion_and_date`: `courseCompleted` is `true` only when all 4 stages are `completed`, and `courseCompletedDate` equals the latest stage `completedDate`.
8. `test_certificate_for_lesson_stage_course_test_arabic_and_english`: Verifies exact titles and row contents for `lesson`, `stage`, `course`, and `test` in both Arabic and English catalogs.
9. `test_certificate_for_achievements_mixed_progress`: Verifies `achievements` certificate includes completed stages with `✔` and date, passed lessons grouped by stage, unfinished stages with neutral «اجتاز X من Y دروس» wording, passed tests, and `firstSessionDate` → `lastSessionDate`.

### Error & Edge Path Tests
10. `test_compute_achievements_ignores_missing_or_unrecognised_exercise_type`: Records without `exercise_type`, with `exercise_type: null`, `{ type: 'Article' }`, `{ type: 'Dictation' }`, `{ type: 'WordsWarGame' }`, or `{ type: 'Lesson', number: 0 }` never count as lessons or tests even if `lesson_id: 1` is present.
11. `test_compute_achievements_stage_with_one_lesson_missing`: Stage with `passed === total - 1` has `completed: false` and `completedDate: null`, and `courseCompleted: false`.
12. `test_compute_achievements_empty_history`: Empty `history` array (or null/undefined) returns empty `lessons: []`, `tests: []`, all stages `passed: 0, completed: false, completedDate: null`, `courseCompleted: false, courseCompletedDate: null, firstSessionDate: null, lastSessionDate: null`.
13. `test_certificate_for_unearned_requests_return_null`: `certificateFor` returns `null` for an unpassed lesson, an incomplete stage, an incomplete course, an unpassed test, an empty-achievements profile (`kind: 'achievements'`), or an unknown `kind`.
14. `test_is_passing_session_malformed_inputs`: Null/undefined session or NaN/missing metrics return `false`.

---

## Ordered Execution Steps

1. **Plan Checkpoint**:
   - Write `.maestro/plans/FEAT-17.md` and call `maestro_checkpoint` (`kind: "plan"`). Wait for `APPROVED`.
2. **Red Phase (TDD)**:
   - Create `tests/js/certificate_core.test.js` with all 14 tests and register it in `tests/js/index.js`.
   - Run `node --test tests/js` and capture the failing Red output.
3. **Green Phase — Pure Core (`assets/ui/certificate-core.js`)**:
   - Implement `isPassingSession`, `computeAchievements`, `certificateFor`, and summary hierarchy helpers in `assets/ui/certificate-core.js`.
   - Run `node --test tests/js` and verify all unit tests pass Green.
4. **Green Phase — UI & Integration (`assets/ui/index.html`, `assets/ui/app.js`, `assets/ui/style.css`)**:
   - Load `certificate-core.js` in `index.html`, update `#modal-certificate` and `#modal-analytics`, remove all unmeasured claims and fallback constants.
   - Wire `buildCatalog`, `saveSessionResult` (`exercise_type`), `showSummaryModal`, `openCertificateModal`, certificate switcher, and `openAnalyticsModal` achievements certificate button in `app.js`.
   - Add styling in `style.css` and integration assertions in `tests/embedded_assets_tests.rs` and `tests/ui_integration_tests.rs`.
5. **Verification & State Update**:
   - Run `cmd /c "cargo build --release && cargo test --all-targets"`.
   - Update `feature_list.json`, `progress.md`, and `session-handoff.md`.
6. **Completion Report**:
   - Write `.maestro/reports/task-008.done.md` last.
