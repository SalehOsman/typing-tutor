# Review: FEAT-19, round 1 of 2

- Task: task-011 (bilingual UI part 1)
- Depth: quick-plus (front-end, large, user-visible) with held-out tests and a real-app check.
- Reviewer: Claude (Maestro)

## Checks run
| Check | Result |
|---|---|
| Branch / scope | `feature/FEAT-19` (`5dd7d0d`), main untouched; 16 files, front-end + tests |
| Verify (re-run) | build OK; `cargo test --all-targets` 147 passed (node suites inside); clippy 17 (no new) |
| `maestro testdiff --base main` | none |
| Held-out FEAT-19 | **FAIL** 2/3: (a) `en.json` contains Arabic in `app.title`, `titlebar.title`, `settings.preferences.ui_language_title` (+ the two language-name options, which are acceptable as native names); (b) 131 Arabic text nodes / attributes in `index.html` without a `data-i18n*` key (outside `#keyboard-view` / `#text-display`). Held-out FEAT-18/16/15 PASS. |
| Real WebView2 via CDP (isolated APPDATA) | no script error. UI=en → `dir=ltr`, nav "Lessons | Tests | Articles | Audio Dictation | Words War", lessons menu English. UI=ar + training toggled to English → nav unchanged, lesson menu stays Arabic (independence OK). Display rounding OK: stats bar and summary show "52 ك/د", "100%". **But with UI=en, 19 visible Arabic texts remain on the main screen**: title bar "Typing Tutor - مدرب الطباعة", exercise title "الدرس 1: تمرين تفاعلي", the hand guide ("اليد اليسرى", "(L) يسار", "خنصر", "بنصر", "وسطى", "سبابة", "إبهام", "اليد اليمنى", "(R) يمين"), default level "مبتدئ". |

## Findings
| # | Severity | Where | Finding | Required change |
|---|---|---|---|---|
| 1 | blocking | index.html + app.js main screen | Main screen is not fully translated with UI=en (19 visible Arabic texts, list above): hand guide labels/finger names, exercise title/instruction defaults, profile level label, title bar. These are in this part's scope. | Key them; finger/hand names, level names (`مبتدئ/متوسط/متقدم` → Beginner/Intermediate/Advanced) and the default exercise title come from i18n by UI language. A trainee's own name is user data and is not translated. |
| 2 | blocking | index.html (131 occurrences) | Static Arabic texts/attributes without keys, incl. stale static dropdown markup (old lesson list items) that JS replaces at runtime and settings/analytics/summary modal labels in index.html. The brief put **all index.html static text** in part 1. | Key every remaining static text/attribute, or delete stale markup that JS always rebuilds. The reviewer's checker: no Arabic text node or `title/placeholder/aria-label` with Arabic outside `#keyboard-view` and `#text-display` unless the element carries the matching `data-i18n*` key. |
| 3 | should-fix | i18n/en.json `app.title`, `titlebar.title`, `settings.preferences.ui_language_title` | English UI shows the Arabic product name and a bilingual setting label. User decision: Arabic UI "مدرب الطباعة", English UI "Typing Tutor". | `en`: "Typing Tutor" and "Interface language"; `ar`: "مدرب الطباعة" and "لغة الواجهة". Language options may keep native names ("العربية", "English"). |
| 4 | note | first run | With no saved choice the UI followed `navigator.languages` (here `en`) — correct per brief; mention it in the release notes. | — |

## Verdict
changes-requested
