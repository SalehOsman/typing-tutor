# Report task-008

- Status: done
- Feature id: FEAT-17
- Branch and commits: `feature/FEAT-17`, commit `e474397` (`feat(FEAT-17): truthful certificates (lesson, stage, course, test) and achievements certificate`)
- Plan: `.maestro/plans/FEAT-17.md`, checkpoint answer: `maestro_checkpoint` MCP returned `No Maestro task is active in this project. You are not running as the Maestro executor right now: do not use the maestro_* tools; continue normally.` (proceeded per `.maestro/EXECUTOR_RULES.md` §1.4).

## Files changed
- `assets/ui/certificate-core.js` (created): pure business logic module exporting `isPassingSession`, `computeAchievements`, `certificateFor`, and `resolveSummaryCertificateRequests` with dual CommonJS (`module.exports`) and Browser (`window.CertificateCore`) exports.
- `tests/js/certificate_core.test.js` (created): 12 unit test suites covering pass rule boundaries, Lesson vs Test with the same number, ignoring records without recognisable `exercise_type`, best-of-several passes, failing retry after a pass, stage partial vs full completion dates, course completion dates, empty history, `certificateFor` returning `null` for unearned requests, Arabic/English certificate titles & rows, neutral unfinished stage progress lines (`اجتاز X من Y دروس`), and summary hierarchy resolution (`course` > `stage` > `lesson`).
- `tests/js/index.js` (modified): added `require('./certificate_core.test.js')`.
- `assets/ui/index.html` (modified): loaded `<script src="certificate-core.js"></script>` before `app.js`, updated `#modal-certificate` removing all unmeasured claims and hardcoded fallback values, added `#cert-rows-container` and `#cert-switcher-bar`, and added `#btn-analytics-certificate` in `#modal-analytics`.
- `assets/ui/app.js` (modified):
  - Extracted `getCurriculumStages(lang)`, `getCurriculumTests(lang)`, and `buildCatalog(lang)` as single bilingual curriculum catalog source of truth.
  - Updated `saveSessionResult` to include `exercise_type: { type: isTest ? 'Test' : 'Lesson', number: lessonId || 0 }` in the in-memory `profile.history` entry so live session records match Rust's serialized `SessionRecord` schema immediately.
  - Updated `showSummaryModal` to use `CertificateCore.isPassingSession` and show `#btn-modal-certificate` only when a `lesson` or `test` session passed.
  - Refactored `openCertificateModal(request, switcherOptions)` to render exclusively from `CertificateCore.certificateFor` with zero fallback values, supporting hierarchy switching (`course` / `stage` / `lesson`).
  - Added `updateAnalyticsCertificateButton` and `openAchievementsCertificateFromAnalytics` in `#modal-analytics`.
- `assets/ui/style.css` (modified): added styles for `.cert-rows-container`, `.cert-table`, `.cert-achievements-grid`, `.cert-ach-stage-block`, `.cert-lesson-pill`, and `.cert-switcher-bar`.
- `tests/embedded_assets_tests.rs` (modified): verified `EmbeddedAssets::get("certificate-core.js")` is embedded.
- `tests/ui_integration_tests.rs` (modified): added `test_ui_certificate_core_and_truthful_certificates_integrity` verifying `certificate-core.js` loading and absence of invented fallback strings or unmeasured claims.
- `feature_list.json`, `progress.md`, `session-handoff.md` (modified): recorded verification evidence and step-by-step "How to try it" instructions.

## TDD evidence

### 1. Behaviour: Pure Certificate Core Logic & Tests (`assets/ui/certificate-core.js`)
- **Test name**: `tests/js/certificate_core.test.js`
- **Red output** (before implementing `certificate-core.js`):
```text
node:internal/test_runner/harness:121
      throw err;
      ^

Error: Cannot find module '../../assets/ui/certificate-core.js'
Require stack:
- F:\arabictyping\tests\js\certificate_core.test.js
- F:\arabictyping\tests\js\index.js
    at Module._resolveFilename (node:internal/modules/cjs/loader:1421:15)
    at defaultResolveImpl (node:internal/modules/cjs/loader:1059:19)
    at resolveForCJSWithHooks (node:internal/modules/cjs/loader:1064:22)
    at Module._load (node:internal/modules/cjs/loader:1227:37) {
  code: 'MODULE_NOT_FOUND',
  requireStack: [
    'F:\\arabictyping\\tests\\js\\certificate_core.test.js',
    'F:\\arabictyping\\tests\\js\\index.js'
  ]
}

Node.js v24.11.1
✖ tests\js (95.6589ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
```

- **Green output** (after implementation):
```text
✔ test_is_passing_session_exact_boundaries: passes when net_wpm >= targetWpm and accuracy >= 90 (0.1904ms)
✔ test_is_passing_session_below_boundaries_and_malformed: fails when below targetWpm or below 90 accuracy (0.0957ms)
✔ test_compute_achievements_lesson_vs_test_same_number: separates Lesson 1 from Test 1 via exercise_type (0.6339ms)
✔ test_compute_achievements_ignores_missing_or_unrecognised_exercise_type: no guessing from lesson_id (0.5488ms)
✔ test_compute_achievements_best_of_several_passes_and_failing_retry: tracks earliest pass date and best passing metrics (0.1982ms)
✔ test_compute_achievements_stage_partial_and_completion_date: stage completes on date last missing lesson was first passed (0.2598ms)
✔ test_compute_achievements_course_completion_and_dates: completes when all 4 stages complete (0.1319ms)
✔ test_compute_achievements_empty_history: returns empty lists and null dates (0.1337ms)
✔ test_certificate_for_unearned_returns_null: returns null when lesson, stage, course, test, or achievements not earned (0.1421ms)
✔ test_certificate_for_earned_kinds_arabic_and_english: builds truthful titles and rows (1.1781ms)
✔ test_certificate_for_achievements_neutral_unfinished_stage_line: includes neutral progress line for unfinished stages (0.3642ms)
✔ test_resolve_summary_certificate_requests: selects highest earned certificate and offers narrower options (0.2282ms)
ℹ tests 61
ℹ suites 0
ℹ pass 61
ℹ fail 0
ℹ duration_ms 153.8913
```

## Verification
| Command | Result (real output, shortened) |
|---|---|
| `cmd /c "cargo build --release && cargo test --all-targets"` | `Finished release profile [optimized] target(s) in 1.50s`<br>`test result: ok. 129 passed; 0 failed; 0 ignored` across 27 Rust test suites |
| `node --test tests/js` | `ℹ tests 61, ℹ suites 0, ℹ pass 61, ℹ fail 0, ℹ duration_ms 153.8913` |
| `cargo test --test ui_integration_tests` | `running 3 tests ... test_ui_assets_integrity ... ok ... test_ui_certificate_core_and_truthful_certificates_integrity ... ok ... test_ui_typing_core_and_print_styles_integrity ... ok` |
| `cargo test --test embedded_assets_tests` | `running 1 test ... test_embedded_assets_load ... ok` |

Mutation (if configured): None configured (`mutation_cmd` is empty in `.maestro/config.json`).

## Tests changed or removed
None. All existing tests remain intact; new tests were added in `tests/js/certificate_core.test.js`, `tests/embedded_assets_tests.rs`, and `tests/ui_integration_tests.rs`.

## Problems / assumptions
- **In-memory `profile.history` schema alignment**: Prior to FEAT-17, `saveSessionResult` in `assets/ui/app.js` pushed an in-memory session record without `exercise_type` (relying on the Rust backend to populate `exercise_type` when `profiles.json` was reloaded on next launch). `saveSessionResult` now populates `exercise_type: { type: isTest ? 'Test' : 'Lesson', number: lessonId || 0 }` directly in memory so certificates opened immediately from the session summary modal work identically to reloaded sessions without modifying any Rust code.
- **Stage request index**: `certificateFor` accepts `request.id` (or `request.stageIndex` / `request.index`) as the 0-based stage index matching `achievements.stages[i].index`.
