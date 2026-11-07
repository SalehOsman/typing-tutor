# Task 008: Truthful certificates (lesson, stage, course, test) and an achievements certificate

- Feature id: `FEAT-17`
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: feature
- Base: `main` after FEAT-16 (task-007) is merged. Work on branch `feature/FEAT-17`.

## Why (owner's feedback)
Today the certificate always reads «شهادة إتقان واجتياز دورة الطباعة باللمس», even when the trainee only
reached the target speed in one home-row lesson. Its text claims things nothing measured («تحكماً تاماً
في موضع الأصابع… دون النظر إلى لوحة المفاتيح»), and `openCertificateModal()` falls back to invented
values (45 ك/د, 98%, «ممتاز مع مرتبة الشرف») when there is no result. A certificate must state exactly
what the trainee really achieved.

## Behaviour
1. **Pass rule (one definition, used everywhere):** a session passes when `net_wpm >= target_wpm` of the
   active profile **and** `accuracy >= 90`. This is the rule the summary already uses to show the
   certificate button; move it into the new module and use it from there.
2. **Certificate kinds**, built only from real results:

   | Achieved | Title | Shows |
   |---|---|---|
   | One lesson | «شهادة اجتياز الدرس N: <عنوان الدرس> — <عنوان المرحلة>» | that session's speed, accuracy, date |
   | Every lesson of a stage | «شهادة إتمام <المرحلة> كاملة: <عنوان المرحلة>» | a table of the stage's lessons, each with its best passing speed and accuracy and the date of its first pass |
   | All four stages | «شهادة إتمام دورة الطباعة باللمس» | one line per stage with its completion date |
   | A speed test | «شهادة اجتياز اختبار السرعة N: <عنوان الاختبار>» | the test result |

   English UI: the same kinds with English titles from the existing English stage/lesson/test lists.
3. **From the summary** (after a session): the certificate button appears only when the session passed
   and was a lesson or a test. The modal shows the **highest** certificate the trainee now holds that
   this session belongs to (if the session completed its stage, the stage certificate; if it completed
   the course, the course certificate), and lets them switch to the narrower one (that lesson, or that
   stage).
4. **From the trainee profile** (the analytics modal, `modal-analytics`): a new button
   «إصدار شهادة الإنجازات» opens an **achievements certificate** listing, from the saved history only:
   - completed stages (✔ with completion date);
   - passed lessons grouped under their stage, each with best passing speed and accuracy and first-pass date;
   - passed speed tests with their best result;
   - the training period (first session date → last session date);
   - for an unfinished stage, one neutral line «اجتاز X من Y دروس» (never worded as an achievement).
   With no passes at all, the button is disabled and shows «لم تُسجَّل إنجازات بعد».
5. **Text:** every certificate states only what was measured: name, what was passed, speeds, accuracy,
   dates. Remove the unmeasured claims and the generic «اجتاز اختبار السرعة والدقة المعتمد» wording
   unless a test was actually passed. Remove every invented fallback value: without a real result there
   is no certificate.
6. Free practice, articles, weak-keys drills, dictations and games never produce a certificate or count
   toward one.

## Acceptance criteria
### A. Pure module `assets/ui/certificate-core.js`
Loaded by `index.html` before `app.js`, CommonJS guard for Node (same pattern as `dictation-core.js` and
`typing-core.js`). Held-out tests use exactly this API:
```js
isPassingSession(session, targetWpm)            // → boolean (rule 1)
computeAchievements(history, targetWpm, catalog) // → {
//   lessons: [{ id, stageIndex, bestNetWpm, bestAccuracy, firstPassDate }],
//   stages:  [{ index, total, passed, completed, completedDate }],
//   tests:   [{ id, bestNetWpm, bestAccuracy, firstPassDate }],
//   courseCompleted, courseCompletedDate, firstSessionDate, lastSessionDate }
certificateFor(achievements, request, catalog)   // request: { kind: 'lesson'|'stage'|'course'|'test'|'achievements', id? }
//   → { kind, title, rows: [...], ... } or null when that certificate is not earned
```
- `catalog` = `{ stages: [{ title, lessons: [{ id, title }] }], tests: [{ id, title }] }`. `app.js`
  builds it from the existing stage/test lists for the current UI language; the module hard-codes none.
- History records: use `exercise_type` (`{ type: 'Lesson'|'Test', number }`, as `app.js` already reads it
  around line 476). A record without a recognisable `exercise_type` never counts (no guessing from
  `lesson_id` alone, because lesson N and test N share numbers).
- A stage is completed on the date its **last** missing lesson was first passed. The course is completed
  when all stages are.
- Dates come from the records (`date_iso`), never from "today".
- [ ] Unit tests in `tests/js/certificate_core.test.js` (`node:test`), run by the existing
      `tests/js_tests.rs` harness: pass rule boundaries (exactly target, exactly 90), lesson vs test with
      the same number, a record without `exercise_type`, best-of-several passes, a failing retry after a
      pass, a stage with one lesson missing, stage and course completion dates, empty history, and
      `certificateFor` returning `null` for an unearned request.

### B. UI
- [ ] `openCertificateModal()` takes the request; no fallback values anywhere. The modal renders the
      title and rows from `certificateFor`. The serial stays.
- [ ] The summary button and the profile button follow Behaviour 3 and 4.
- [ ] Printing still prints only the certificate (keep FEAT-16's print fix).
- [ ] All user text in Arabic for the Arabic UI and in English for the English UI.

### C. Gates
- [ ] `cargo build --release && cargo test --all-targets` passes (includes the JS suite).
- [ ] How to try it in `session-handoff.md`: steps to see a lesson certificate, a stage certificate, and
      the achievements certificate with a fresh trainee.

## Constraints
- In scope: `assets/ui/certificate-core.js` (new), `assets/ui/app.js`, `assets/ui/index.html`,
  `assets/ui/style.css`, `tests/js/certificate_core.test.js` (new), the state files.
- Out of scope: the Rust profile model and IPC (`src/model/profile.rs`, `src/ui/ipc.rs`): read the
  history as it is today. If you find you cannot without changing them, stop and ask with `maestro_ask`.
- Do NOT run git commands that merge, rebase or push.

## Plan first
`.maestro/plans/FEAT-17.md`, including: how you build `catalog` per language, which history source you
read (the profile loaded from the backend), and one sample `computeAchievements` input and output.
Then `maestro_checkpoint` (kind `plan`) and wait for the verdict.

## Review depth
full, because it reads stored user data and changes what is printed for trainees.

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-008.done.md` (template `.maestro/report-template.md`), written LAST.
