# Review: FEAT-19, round 2 of 2

- Task: task-013 (fixes for round-1 findings 1–3)
- Depth: quick-plus with held-out tests and a real-app check.
- Reviewer: Claude (Maestro)

## Checks run
| Check | Result |
|---|---|
| Branch | `feature/FEAT-19` (`c4f1d19`), main untouched |
| Verify (re-run) | build OK; `cargo test --all-targets` 147 passed; testdiff none |
| Held-out FEAT-19 / 18 / 16 / 15 | all PASS (FEAT-19 index.html rule: no unkeyed Arabic outside keyboard/exercise text) |
| Real WebView2 via CDP (isolated APPDATA) | UI = en: only visible Arabic on the main screen and with Settings open is the key letter in "Pinky (ك)" — training-language keyboard content, correct. Nav and lesson menu English. UI = ar + training English → menus unchanged (independence). Display rounding: "52 ك/د", "100%". No script error (only 404 favicon). |

## Findings
| # | Severity | Where | Finding | Required change |
|---|---|---|---|---|
| 1 | note → FEAT-22 | layout | Layout does not mirror in LTR; English UI uses Arabic fonts; trainee menu layout (user feedback with screenshot). | Already in FEAT-22 brief (task-014). |
| 2 | note → FEAT-22 | window | Title-bar icon is the generic one; `favicon.ico` 404 (user asked for a keyboard icon). | Add to FEAT-22. |

## Verdict
accepted
