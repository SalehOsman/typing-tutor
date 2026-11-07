# Review: FEAT-15, round 2 of 2

- Task: task-006 (fixes for round-1 findings 1–12)
- Depth: full, because it fixes an XSS and stored-data safety.
- Reviewer: Claude (Maestro)

## Checks run
| Check | Result |
|---|---|
| Verify command (re-run) | build OK; `cargo test --all-targets` 125 passed, 0 failed |
| Diff scope | src/dictations.rs, src/ui/window.rs, assets/ui/*, tests, state files |
| `maestro testdiff` | same 2 removed built-in-dictation assertions as round 1 (reason in progress.md) |
| Round-1 findings 1–12 | all addressed in code: no raw user strings or interpolated onclick left (only numeric built-in lesson/test ids), escapeHtml + XSS tests, read-only store, id/file_name validation, index-before-file delete, ISO created_at, json! errors, CORS removed |
| Held-out tests | FEAT-15, FEAT-14, FEAT-13 PASS |
| How to try it (real WebView2 via CDP, isolated APPDATA) | fonts/styles load under the CSP; 32 menu items; empty-state button opens settings (display:flex). **But** the console shows `Fetch API cannot load app://localhost/api/dictations. URL scheme "app" is not supported.` (5×) and one 404. A relative `fetch('/api/dictations')` from the same page returns `200 application/json`. Microphone recording not exercised (executor states it could not, no device). |

## Findings
| # | Severity | Where | Finding | Required change |
|---|---|---|---|---|
| 1 | blocking | assets/ui/app.js:2143, 2192, 2288, 2335, 2658, 2673, 2725 | All dictation API calls use the absolute `app://localhost/...`, which WebView2's fetch rejects (wry serves the custom protocol under an http(s) origin on Windows). In the real app the list, upload, delete, playback and the localStorage migration all fail; unit/route tests did not catch it because they never run in WebView2. | Use relative URLs (`/api/dictations…`). Add a static test that forbids `app://` in fetch/audio URLs in assets/ui/*.js. |
| 2 | note | runtime | One unidentified 404 resource at startup. | Identify (likely a missing asset/favicon) and fix or ignore with reason. |
| 3 | note | CSP | `'unsafe-inline'` kept in script-src (agreed); follow-up recorded for the bilingual-UI feature. | — |

## Escalation outcome
The user chose to have Claude fix finding 1 directly (no third executor round).

**Fix made by Claude (reviewer), not by the executor:**
- `assets/ui/app.js`: 7 dictation API / audio URLs changed from `app://localhost/api/…` to `/api/…`.
- New `tests/ui_api_urls_tests.rs`: forbids `app://` in `assets/ui/*.js|html` and requires the relative
  `/api/dictations` call. Red on the unfixed app.js (2 failures listing lines 2143/2192/2288), green after.

**Re-verification:**
- `cargo test --all-targets`: 127 passed, 0 failed; held-out FEAT-15/14/13 PASS.
- Real WebView2 via CDP, isolated APPDATA, release build (built into a separate target dir because the
  user's own instance was running from `target/release`): no `app://` errors; POST → 201, list → 1 entry
  with ISO `created_at` (`2026-11-07T10:27:11Z`), audio → `200 audio/wav`, menu shows the entry after
  `refreshDictationsList()`; `dictations/` holds the .wav + index.json. Only remaining console error:
  404 `favicon.ico` (harmless; add an icon in the release feature).
- Not verified: real microphone recording (no device available to executor or reviewer) — the user
  will try it before the merge.

## Verdict
accepted (code). Merge waits for the user's microphone check.
