# Review: FEAT-15, round 1 of 2

- Task: task-005
- Depth: full, because it stores user-provided files, parses untrusted bodies/ids, and migrates user data.
- Reviewer: Claude (Maestro)

## Checks run
| Check | Result |
|---|---|
| Verify command (re-run) | build OK; `cargo test --all-targets` 114 passed, 0 failed (incl. `node --test tests/js` 12/12) |
| Diff scope | 23 files, within the brief's scope |
| `maestro testdiff` | 2 removed assertions in `tests/asset_loader_tests.rs` (built-in dictations test) — reason recorded in progress.md, accepted |
| Requirement → test mapping | Rust store + routes well covered; JS gaps in findings 9–10 |
| Mutation score | not available (cargo-mutants not installed) |
| Held-out tests | FEAT-15 PASS (after fixing an escape bug in Claude's own held-out file); FEAT-13/14 regression PASS |
| Fresh-context code review | done for JS/UI; blocking findings 1–2 re-verified by Claude (app.js:1057, 1066, 2178) |
| Security review | XSS via user titles (finding 2); unescaped JSON errors; CORS `*` on /api |
| How to try it | isolated APPDATA: app starts, `dictations/` created, no profiles.json written at startup, exe 27.2 MB → 2.7 MB. Microphone recording NOT verified (executor report does not say it was tried; Claude cannot drive the mic) — needs a manual check by the user before merge |

## Findings
| # | Severity | Where | Finding | Required change |
|---|---|---|---|---|
| 1 | blocking | assets/ui/app.js:1057 | Empty-state button calls undefined `openSettings`; the only entry point for a new user throws. | Call `openSettingsModal('dictations')`; JS/static test. |
| 2 | blocking | assets/ui/app.js:1066, 2178 (+ pre-existing 143, 216, 227, 1027, 1036, 1827) | User-controlled titles/names inserted via `innerHTML` and into `onclick` strings → script injection (can drive IPC and DELETE routes). | One `escapeHtml` helper (in a pure module, tested) or DOM/textContent for every user string; ids/names passed via `data-*` + `addEventListener`, not string-built `onclick`. Add a CSP meta (`default-src 'self' app:; script-src 'self'` adjusted to what the page needs, no remote origins). |
| 3 | blocking | src/dictations.rs `open` | Any read error (e.g. index locked by AV) quarantines a valid index; if the rename also fails the store opens empty and the next `add` overwrites the real index → all titles/texts lost. Same class as FEAT-14 F1. | NotFound → empty; other read I/O errors → open read-only/empty with a flag that refuses `add`/`delete` (500 JSON) for the session, no quarantine; parse errors → quarantine, and if the quarantine rename fails, also refuse writes. Tests. |
| 4 | should-fix | src/dictations.rs `open` | `file_name` from index.json is joined unchecked; a tampered index could make `audio_path`/`delete` read or delete files outside the folder. | On load, drop (and log) entries whose `file_name` is not `^[a-z0-9_]+\.(wav|mp3|ogg|webm)$` or whose id is not `[a-z0-9_]+`. Test. |
| 5 | should-fix | src/dictations.rs `delete` | Audio file removed before the index save; if the save fails the entry is restored but its audio is gone. | Save the index first, then remove the file. Test with a failing index save. |
| 6 | should-fix | src/dictations.rs `current_iso_time` | `created_at` is `"<unix>Z"`, not ISO 8601. | Real ISO 8601 UTC (reuse the ipc.rs helper or move it to a shared place). |
| 7 | should-fix | src/ui/window.rs error JSON; CORS | Errors built with `format!` → invalid JSON on quotes/backslashes; `Access-Control-Allow-*: *` on /api is unnecessary. | `serde_json::json!` for every error; drop the CORS headers and the OPTIONS branch (same-origin app://). Client maps status codes to Arabic text. |
| 8 | should-fix | assets/ui/app.js 1912-1993, 245 | Mic stream not stopped when MediaRecorder construction fails, on recorder error, or when the settings modal closes mid-recording; wrong message for a constructor/MIME failure; preview blob URLs never revoked. | Keep the stream; stop tracks on every exit path incl. `closeSettingsModal`; `onerror` handler; separate message; revoke URLs on reset/new record/save. |
| 9 | should-fix | migration | Permanently rejected legacy entries are retried silently forever; `atob` path untested; JS dedup branch untested. | After a 4xx (permanent) keep the entry but show a non-blocking notice listing the titles not migrated (retry only on network/5xx); test `atob` branch (no Buffer) incl. malformed URL; test `removeMigratedDictation` legacy branch. |
| 10 | should-fix | dictation-core.js:20-43; index.html:715 | Pure validator returns user-facing strings; training-language select not preset to the current language. | Return error codes, map in app.js; preset the select when the tab opens. Tests. |
| 11 | note | index.html:757 | Duplicate `display` in inline style shows an empty preview player. | Fix the style. |
| 12 | note | tests/js_tests.rs | Relative `tests/js` path. | Use `CARGO_MANIFEST_DIR` + `current_dir`. |

## Verdict
changes-requested
