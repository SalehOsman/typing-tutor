# Review: FEAT-18, round 1 of 2

- Task: task-009
- Depth: full, because it changes a local network server, stored session data and the pass rules.
- Reviewer: Claude (Maestro)

## Checks run
| Check | Result |
|---|---|
| Verify command (re-run, separate target dir) | build OK; `cargo test --all-targets` 143 passed, 0 failed; clippy 17 warnings (was 18) |
| Branch / diff scope | on `feature/FEAT-18`, `main` untouched; 24 files within scope; `getrandom 0.3.4` pinned |
| `maestro testdiff --base main` | 27 changed assertions: certificate / sound / dead-code ones have reasons in progress.md; `user_ipc_tests` change is a strengthening (5→10 saves + coalescing assertion) |
| Coalescing test stability | 8/8 runs pass |
| Held-out FEAT-18 / 16 / 15 / 14 / 13 | all PASS |
| Fresh-context code + security review | done (findings 2–10; Claude re-verified 2, 3, 5) |
| How to try it (real WebView2 via CDP, isolated APPDATA) | **app.js does not load**: `SyntaxError: Identifier 'KEY_LABELS_ENGLISH' has already been declared`; every global (`cursor`, `resetExerciseState`) is undefined. Replay of the user's recorded Lam-Alef sequence reaches the page in the right order (keydown Unidentified/KeyB → keypress ل → keypress ا) but cannot be evaluated because app.js is dead. |

## Findings
| # | Severity | Where | Finding | Required change |
|---|---|---|---|---|
| 1 | blocking | assets/ui/typing-core.js:10 (+ `KEY_LABELS_ARABIC`, `resolveInputKeyForExercise`) vs assets/ui/app.js:785 | Top-level `const` names declared in both classic scripts → the second script (app.js) throws on load; the whole UI is dead. Unit tests load each file alone, so nothing caught it. | Core modules must not leak top-level names: wrap each core file in an IIFE that exposes only its API object (`window.TypingCore`, …) / `module.exports`; app.js uses `TypingCore.X`. Add `tests/js/scripts_load_together.test.js`: load every `<script src>` of index.html in order into ONE `vm` context with a minimal DOM stub and assert no exception and that app.js globals exist. Must fail on today's code. |
| 2 | should-fix (fix now) | app.js:101-110 vs window.rs:535 / browser_server.rs:236 | Banner checks `status.ok === false && status.error`, servers send `{ last_error }` → the save-error banner can never appear. `/api/ipc` error shape `{status:"Error", data}` read as `data.error`. | One response shape; JS test against the real shape (fixture taken from the Rust handler's output). |
| 3 | should-fix (fix now) | app.js:3865-3870, 3884-3895 | 25 ms timer flushes the Lam-Alef collector; if the keypress events arrive later (busy renderer, IPC latency) both chars are lost, or only ل counts. Stray keypress with no collector is dropped. | Keep the collector open until keyup or the next keydown (no short timer); handle a stray single-char keypress as a keystroke once. |
| 4 | should-fix (fix now) | typing-core.js:110-182 vs app.js handlers | The tested `collectKeyEventsToKeystrokes` is not what app.js runs (app has its own copy of the state machine). | app.js drives one shared stateful helper from typing-core.js; tests feed it the exact sequences: Unidentified/KeyB + ل + ا → one لا; Shift+B → لآ; normal letter keydown+keypress → counted once; delayed keypress after 100 ms → still one لا. |
| 5 | should-fix (fix now) | browser_server.rs:22-29 | Token falls back to `nanos ^ pid` if `getrandom` fails (guessable). | Fail closed: refuse browser mode with a clear message; never fall back. |
| 6 | should-fix (fix now) | tests/browser_server_tests.rs:396-446 | Socket-level test covers only header caps + token on /api/profile. | Socket-level cases: `GET /index.html` foreign Host → 403; `/api/dictations` foreign Origin → 403; `POST /api/ipc` text/plain → 415; valid request → 200. |
| 7 | note (fix now, cheap) | app.js:31-52 | Token stays in the URL bar/history. | `history.replaceState` to strip the hash after reading it. |
| 8 | note | browser_server.rs:78, 83 | `==` token comparison. | Constant-time compare (cheap). |
| 9 | note → decided | typing-core.js:500 | Net WPM rounded before the pass check (29.5 passes target 30). | Compare unrounded net WPM too (same rule as accuracy; consistent with the user's decision); round only for display. |
| 10 | note | app.js:2433, 2473, 2556, 2576 | Dead fallbacks to legacy `netWpm`/`accuracy`. | Remove. |

## Verdict
changes-requested
