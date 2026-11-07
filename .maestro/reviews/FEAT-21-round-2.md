# Review: FEAT-21, round 2 of 2

- Task: task-016 (fixes for round-1 findings 1–4)
- Depth: quick-plus with held-out tests and real-app checks.
- Reviewer: Claude (Maestro)

## Checks run
| Check | Result |
|---|---|
| Branch | `feature/FEAT-21` (`1c20209`), main untouched |
| Verify (re-run) | build OK; `cargo test --all-targets` 154 passed; testdiff vs 66c8943 none |
| Held-out FEAT-21 / 22 / 19 / 18 / 16 | all PASS |
| Real WebView2 via CDP (isolated APPDATA, release build, UI = en) | Speed 75 %: select "0.75", `playbackRate` 0.75, `preservesPitch` true, stored "0.75", still 0.75 after replay and after an app restart. Weak-keys dialog visible (display flex, z-index 10050) with the English UI text naming Arabic as the training language; Enter closes it. Custom article delete: dialog visible, Esc keeps the article, Enter deletes it. Words War input receives "abc"; a settings text field receives "xyz". Typing after clicking Repeat advances the exercise (cursor 3). No CSP message, no exception. |
| User check | Enter on a multi-line article works (user, 2026-11-07). |

## Findings
None blocking.

## Verdict
accepted
