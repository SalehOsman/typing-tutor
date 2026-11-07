# Review: FEAT-22, round 1 of 2

- Task: task-014 (bilingual UI part 2)
- Depth: quick-plus with held-out tests and a real-app check in both directions.
- Reviewer: Claude (Maestro)

## Checks run
| Check | Result |
|---|---|
| Branch / scope | `feature/FEAT-22` (`39435df`), main untouched; 25 files |
| Verify (re-run) | build OK; `cargo test --all-targets` 147 passed; clippy 17 (no new) |
| `maestro testdiff --base main` | 1 assertion replaced (`onclick="printCertificate()"` → button id + JS binding): equivalent, but no reason in progress.md |
| Held-out FEAT-22 / 19 / 18 / 16 / 15 | all PASS |
| Real WebView2 via CDP (isolated APPDATA) | **CSP blocks 28 inline handlers generated at runtime by app.js** (console: "Executing inline event handler violates … script-src 'self'"), so those controls do nothing. Mirroring OK: lessons dropdown LTR 16–399 px / RTL 874–1224 px of 1240; trainee menu aligned to its pill inside the window in both directions. Fonts OK: UI en "Segoe UI Variable…", UI ar "Cairo, Almarai…"; exercise text follows training language (Cairo / Segoe UI Variable). Dialogs with UI = en: only "Pinky (ك)" (key letter) plus the default trainee name "المتدرب" and its avatar "ا". Title-bar icon: the new keyboard icon is shown (window icon loaded). |

## Findings
| # | Severity | Where | Finding | Required change |
|---|---|---|---|---|
| 1 | blocking | assets/ui/app.js:1628, 1638, 1651, 1668-1672, 1684, 1762, 3181 (11 template strings) | Dynamic markup still uses `onclick=` / `oninput=`; with `script-src 'self'` the browser refuses them: lesson items, test items, test-duration chips, lesson search, weak-keys drill, dictation empty-state button and the error-banner close button do nothing. The static scan only covered index.html. | Event delegation (`data-action` / `data-id` + one listener per container). Add a test that no `on[a-z]+=` appears in any HTML built by JS (scan app.js/*-core.js template literals and `innerHTML` strings) and a vm test that clicking a generated lesson item calls `loadLesson`. |
| 2 | should-fix | default trainee | The built-in default trainee is stored as "المتدرب", shown translated in the header but raw in the trainee list, and its avatar is computed from the stored Arabic ("ا") in the English UI. | Mark the built-in default (e.g. `is_default_name` or compare to the known default) and display `t('users.default_name')` + initials of the displayed name; real user-entered names unchanged. |
| 3 | should-fix | app.js:3181 | Error banner close label "إغلاق" hard-coded. | `t()` key. |
| 4 | should-fix | assets/ui/app.ico (16 px) | At 16×16 the title-bar icon reads as a dark square (keys not distinguishable). | Simplified small variant for 16/20/24 px: fewer, larger keys and higher contrast (e.g. light keyboard silhouette on the blue tile), same design language. Screenshot of the title bar at 100 % in the report. |
| 5 | note | progress.md | Reason for the replaced print-certificate assertion missing. | Add it. |

## Verdict
changes-requested
