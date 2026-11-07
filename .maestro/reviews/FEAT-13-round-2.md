# Review: FEAT-13, round 2 of 2

- Task: task-002 (fix round for round-1 findings 1–6)
- Depth: full, because it changes stored-data handling (profile and WebView2 migration).
- Reviewer: Claude (Maestro)

## Checks run
| Check | Result |
|---|---|
| Verify command (re-run) | `cargo build --release` OK; `cargo test --all-targets` 55 passed, 0 failed |
| Diff scope (`git diff`) | src/storage.rs, src/ui/window.rs, src/model/profile.rs, tests, state files only |
| `maestro testdiff` (removed/weakened tests) | none (exit 0); changed case 3 of the compatibility test is required by F5 and explained in progress.md |
| Requirement → test mapping | F1 load_or_default + retry, F1b save gate, F2 publish (hard_link + create_new fallback, pre-existing target), F3 staged WebView2 copy success/failure, F4 candidate list, F5 missing-both / no synthesized timestamp, F7 stale temp cleanup — each has a test with red output in the report |
| Mutation score (full review) | not available: cargo-mutants not installed (needs user approval) |
| Held-out tests (full review) | PASS 5/5 (incl. new missing-date check) |
| Fresh-context code review (full review) | round 1 findings re-checked by Claude against the fix diff; all 6 resolved |
| Security review | no secrets/network/untrusted input; data-loss paths now covered |
| How to try it | isolated APPDATA/LOCALAPPDATA: run 1 with legacy profiles.json locked → app starts ("Typing Tutor"), no TypingTutor/profiles.json written; run 2 unlocked → profiles migrated byte-identical, WebView2 migrated from `%LOCALAPPDATA%\Programs\ArabicTyping\…` candidate, no `.migrating` left; real legacy file hash unchanged |

## Findings
| # | Severity | Where | Finding | Required change |
|---|---|---|---|---|
| 1 | should-fix | src/model/profile.rs `load_or_default` | Duplicates the body of `load_or_create`. | Next feature touching profile.rs: make `load_or_create` = `load_or_default` + save. |
| 2 | note | src/storage.rs stale cleanup | A second instance starting mid-copy deletes the first instance's temp file; first instance then fails safely (migration_failed, saves blocked, retry next start). | None. |
| 3 | note | src/ui/window.rs save gate | The "saving blocked" warning is logged on every IPC save, not once; also the user gets no visible notice that progress is not saved in that session. | Fold into GAP-09/GAP-10 work (user-visible error reporting). |
| 4 | note | process | A real `%APPDATA%\TypingTutor` was created at 02:48 during task-002 (executor or user ran the real app). Legacy data untouched; migration behaved as designed. | Executor rule for future tasks: run "How to try it" with APPDATA/LOCALAPPDATA pointed at a temp folder. |
| 5 | note | release | Old shortcuts break; old install not removed (new AppId). | v1.0.0 release notes. |

## Verdict
accepted
