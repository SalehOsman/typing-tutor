# Review: FEAT-14, round 1 of 2

- Task: task-003
- Depth: full, because it changes how stored user data is written, recovered and served.
- Reviewer: Claude (Maestro)

## Checks run
| Check | Result |
|---|---|
| Verify command (re-run) | build OK; `cargo test --all-targets` 71 passed, 0 failed |
| Diff scope | 10 files, all within the brief's scope |
| `maestro testdiff` | none (exit 0) |
| Requirement → test mapping | gaps listed in findings 5–6 |
| Mutation score | not available (cargo-mutants not installed) |
| Held-out tests | PASS (2 files: 4 Rust behaviour tests + JS payload check) |
| Fresh-context code review | done; findings 1 and 3 re-verified by Claude (profile.rs:270, app.js:1548) |
| Security review | resolve_asset verified: percent-decoded traversal, backslashes, drive letters rejected; release = embedded only |
| How to try it | isolated APPDATA: corrupt profiles.json + valid .bak + rogue `assets/ui/index.html` in cwd → app starts, corrupt file quarantined with original 8 bytes, .bak kept, real profile hash unchanged |

## Findings
| # | Severity | Where | Finding | Required change |
|---|---|---|---|---|
| 1 | blocking | src/model/profile.rs:270 | Quarantine `fs::rename` result ignored; status still `Corrupted`, saves stay enabled → if the rename fails (file locked without delete sharing), the first save overwrites the corrupt original. | Check the rename; on failure return a save-blocking status (e.g. `QuarantineFailed`), recover from .bak in memory only; window.rs blocks saves for it. Test it. |
| 2 | should-fix (fix now) | src/model/profile.rs:237 | profiles.json missing but valid .bak → default returned; the 2nd save then overwrites the good .bak with the default. | In the NotFound branch try the .bak first (status e.g. `RecoveredFromBakOnly`). Test. |
| 3 | should-fix (fix now) | assets/ui/app.js:1548 | `isTest` falls back to "tests tab active"; a weak-keys drill started from a test's summary is saved as `Test{n}`. | `isTest` only from `currentExerciseType === 'test'`. |
| 4 | note (fix now, trivial) | assets/ui/app.js:2344, 2358 | Dead `selectDictation` / `selectArticle` don't set `currentExerciseType`. | Delete them if unused, else set the type. |
| 5 | should-fix (fix now) | tests/profile_store_tests.rs `test_save_atomic_failure_leaves_target_intact_and_cleans_temp` | Failing save targets a different path from the one whose bytes are compared; would pass with the old delete-first code. | Make the replace onto the same path fail (e.g. after a valid save, hold the file open without delete sharing via `std::os::windows::fs::OpenOptionsExt::share_mode(0)`, or replace target with a non-empty dir) and assert old bytes + no temp. |
| 6 | should-fix (fix now) | tests | Missing: TransientIoError with valid .bak; save after Corrupted+.bak rewrites profiles.json; no `.bak.tmp` left after backup failure; `load_or_create` test is shallow; release-mode asset test doesn't separate cwd lookups from embedded files. | Add those tests (use a temp cwd or injectable roots for asset tests). |
| 7 | note | src/model/profile.rs save_atomic | Crash-left `.profiles.json.tmp.*` never swept. | Sweep stale `.profiles.json.tmp.*` / `.profiles.json.bak.tmp.*` at load (cheap). |
| 8 | note | src/model/profile.rs legacy `profile.json` branch | Pre-existing: writes at startup, ignores save result, then renames legacy anyway. | Only rename legacy `profile.json` to `.bak` if the save succeeded. |

## Verdict
changes-requested
