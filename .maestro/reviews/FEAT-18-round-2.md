# Review: FEAT-18, round 2 of 2

- Task: task-010 (fixes for round-1 findings 1–10)
- Depth: full, because it fixes a dead UI, the local server's token and save-error reporting.
- Reviewer: Claude (Maestro)

## Checks run
| Check | Result |
|---|---|
| Branch | `feature/FEAT-18` (`ae72625`), `main` untouched |
| Verify command (re-run, separate target dir) | build OK; `cargo test --all-targets` 147 passed, 0 failed; clippy 17 (no new) |
| `maestro testdiff --base 403034c` | none |
| Held-out FEAT-18 (incl. reviewer's scripts-load-together test, which failed on 403034c and passes on main) / 16 / 15 / 14 / 13 | all PASS |
| Code spot checks | core files wrapped in IIFEs; unified `{ok, error}` via `format_save_status_json` used by both servers and read by app.js; no short timer in the Lam-Alef collector; `generate_browser_token` returns `Result`, no time/pid fallback; `constant_time_eq`; `history.replaceState` strips `#t=` |
| Real WebView2 via CDP (isolated APPDATA, release build) | no exception on load or reload. Replay of the user's recorded Windows sequence (rawKeyDown Unidentified/KeyB → char ل → char ا → keyUp): `س`+`لا` → cursor 3, 3/3/0; Shift+B `لآ` → correct; whole text 9/9 with 9/9/0 (accuracy ≤ 100 %); `لا` where the text has no Lam-Alef → one error (0/1/1); the same sequence with 120 ms gaps → still one `لا` (3/3/0). |

## Findings
| # | Severity | Where | Finding | Required change |
|---|---|---|---|---|
| 1 | note | — | A physical Lam-Alef keystroke on the user's keyboard is the last confirmation (CDP replays the recorded events, not the hardware). | User check before merge. |
| 2 | note | clippy | 17 pre-existing warnings. | Clean up in the release feature. |

## Verdict
accepted. FEAT-17's blocking findings (certificate numbers from one session; session language) are
resolved by this feature, so FEAT-17 is accepted together with it.
