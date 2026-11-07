# Review: FEAT-14, round 2 of 2

- Task: task-004 (fixes for round-1 findings 1–8)
- Depth: full, because it changes stored-data recovery.
- Reviewer: Claude (Maestro)

## Checks run
| Check | Result |
|---|---|
| Verify command (re-run) | build OK; `cargo test --all-targets` 79 passed, 0 failed |
| Diff scope | src/model/profile.rs, src/ui/window.rs, assets/ui/app.js (F3/F4 only), tests, state files |
| `maestro testdiff` | none (exit 0) |
| Requirement → test mapping | F1 QuarantineFailed (share_mode lock), F2 RecoveredFromBakOnly, F5 same-path replace failure, F6 extra cases, F7 sweep, F8 legacy rename-on-success — all tested |
| Mutation score | not available (cargo-mutants not installed) |
| Held-out tests | FEAT-14 PASS; FEAT-13 regression PASS |
| Fresh-context code review | round-1 findings re-checked by Claude against the fix diff; all resolved |
| Security review | resolve_asset now a root-injected core; release path never touches roots |
| How to try it | isolated APPDATA: corrupt profiles.json held open (share read only) + valid .bak → app starts, corrupt file left byte-identical (not overwritten, not quarantined), .bak kept; real profile hash unchanged |

## Findings
| # | Severity | Where | Finding | Required change |
|---|---|---|---|---|
| 1 | note | src/ui/window.rs | Blocked-save state is only on stderr; the trainee is not told progress isn't saved. | Carry into GAP-09/10 (user-visible errors). |
| 2 | note | release | Users must be told about `.corrupted.*` files in docs. | v1.0.0 README troubleshooting section. |

## Verdict
accepted
