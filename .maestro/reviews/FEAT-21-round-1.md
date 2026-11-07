# Review: FEAT-21, round 1 of 2

- Task: task-012 (sample dictations, playback speed, Enter, Repeat, in-app dialogs, single exercise start)
- Depth: quick-plus with held-out tests and real-app checks.
- Reviewer: Claude (Maestro)

## Checks run
| Check | Result |
|---|---|
| Branch / scope | `feature/FEAT-21` (`66c8943`), main untouched |
| Verify (re-run) | build OK; `cargo test --all-targets` 154 passed; testdiff none |
| Held-out FEAT-21 / 22 / 19 / 18 / 16 | all PASS (FEAT-16 held-out updated by the reviewer: its "Enter is ignored" case was superseded by this feature's Enter rule) |
| Real WebView2 via CDP (isolated APPDATA, release build) | **OK:** user's two-cursor path (open duration → type 20 → 60 s chip → cursor 0, 0 correct spans, 1 current; typing continues normally); Repeat after test→article and dictation→article reloads the article (same text, type `article`); sample dictations listed with the "sample" badge per training language; audio plays with `preservesPitch = true`; no CSP message, no exception. **Broken:** speed control, app dialog, Words War input (below). Enter on a real multi-line text not yet exercised (reviewer script error) — re-check in round 2. |

## Findings
| # | Severity | Where | Finding | Required change |
|---|---|---|---|---|
| 1 | blocking | app.js:4074 `setDictationSpeed` + dictation-core.js:70 | The select (and `localStorage`) give strings ("0.75"); `normalizePlaybackRate` returns 1 for any non-number, so choosing 90/80/75 % snaps back to 100 % and playback stays at rate 1; the saved value is always "1". | Parse once at the boundary (`Number(value)`), keep the pure helper strict; test with string input from the real select and from storage; real-app check that `audio.playbackRate` becomes 0.75 and survives replay and restart. |
| 2 | blocking | app.js:766-830 `showAppDialog`, index.html:977, style.css | The dialog is shown by adding class `active`, but the element keeps `style="display: none"` and no CSS rule shows `.modal-overlay.active` → every alert/confirm is invisible; confirm Promises never resolve, so deleting a trainee/article/dictation silently does nothing. | Show/hide it the same way as the other modals (or add the CSS rule), and add a vm/DOM test that the dialog is visible (computed display ≠ none) and that Confirm/Cancel/Esc/Enter resolve the Promise; real-app check: delete a custom article end-to-end. |
| 3 | blocking (regression from FEAT-18, user report) | app.js setupKeyboardListener — global `keypress`/`keyup` listeners | Words War input receives nothing: every keypress has `defaultPrevented = true` (confirmed via CDP: typed "abc", value ""). The keydown listener skips the game, the keypress/keyup listeners do not. | All listeners skip when the game is active or focus is in an editable field (INPUT, TEXTAREA, SELECT, contenteditable). vm test + real-app check: game input accepts "abc"; settings text fields, dictation textarea and lesson search accept typing. |
| 4 | should-fix (fix now) | app.js:2821-2823 | Weak-keys "no mistakes" message is still hard-coded and chosen by the **training** language; `weak_keys.no_mistakes` exists in ar.json but is unused. | Use `t('weak_keys.no_mistakes', { lang: … })` (UI language for the sentence, training language name as a parameter); same key in en.json. |
| 5 | note | Enter | Confirmed by the user on a real multi-line text with the FEAT-21 build (2026-11-07, "Enter يعمل الان"). | Keep the manual check in the round-2 report. |

## Verdict
changes-requested
