# Review: FEAT-22, round 2 of 2

- Task: task-015 (fixes for round-1 findings 1–5)
- Depth: quick-plus with held-out tests and a real-app check in both directions.
- Reviewer: Claude (Maestro)

## Checks run
| Check | Result |
|---|---|
| Branch | `feature/FEAT-22` (`5a6ee72`), main untouched |
| Verify (re-run) | build OK; `cargo test --all-targets` 152 passed; testdiff vs 39435df none |
| Held-out FEAT-22 (incl. reviewer's JS inline-handler scanner, which caught 11 sites before) / 19 / 18 / 16 | all PASS |
| Real WebView2 via CDP (isolated APPDATA), UI = en and ar | **0 CSP messages, 0 exceptions**, 0 inline handler attributes in the DOM. Lesson item → lesson 3 loaded with the right title; lesson search "3" → 2 items; duration chip → 120 s; test item → test 2 loaded; dictation empty-state button → settings open; after toggling the training language the delegated clicks still work (lesson 2 loaded). |
| Icon | 16/20/24 px images changed (simplified, lighter keys and orange space bar visible when enlarged); window icon loads. Still small/dark at 100 % on a dark title bar — acceptable. |
| User screenshots (UI = en) | Weak-keys drill with no recorded mistakes shows a native `alert()` ("app.localhost says") with Arabic-only text. |

## Findings
| # | Severity | Where | Finding | Required change |
|---|---|---|---|---|
| 1 | should-fix → FEAT-21 | app.js:763, 2643, 4578 (`alert`), 769, 3069, 3568 (`confirm`) | Native browser dialogs ("app.localhost says"), and the weak-keys message is Arabic in the English UI. | In-app modal/toast with `t()` texts for all six; added to FEAT-21. |
| 2 | note | icon | Small sizes could be brighter. | Optional later. |

## Verdict
accepted
