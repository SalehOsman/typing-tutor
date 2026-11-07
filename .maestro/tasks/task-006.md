# Task 006: FEAT-15 fix round 1: XSS, store safety, recorder lifecycle

- Feature id: `FEAT-15`
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: fix (review round 1)
- Branch: continue on `feature/FEAT-15` (tip `a25a204`).
- Findings with places and required changes: `.maestro/reviews/FEAT-15-round-1.md` (numbers below
  match that file). Fix every item 1–12.

## Behaviour
A new user can reach "add dictation" from the empty menu; no user-typed text can run as script;
the dictation index can never be lost to a transient read error; the microphone is always
released. Everything else in FEAT-15 was accepted (held-out tests pass; isolated launch OK).

## Acceptance criteria
- [ ] **1 (blocking)** Empty-state button opens the settings dictations tab
      (`openSettingsModal('dictations')`). A test fails if the handler name does not exist in app.js.
- [ ] **2 (blocking)** Every user-controlled string (trainee names, custom article titles/categories,
      dictation titles, anything from localStorage or the store) is escaped or set via
      `textContent` — including the pre-existing places listed in finding 2. No user string is
      built into an `onclick="…"` attribute: use `data-*` + `addEventListener` (or event
      delegation). Put `escapeHtml` in a pure module and test it (`<`, `>`, `&`, `"`, `'`). Add a
      Content-Security-Policy `<meta>` that allows only the app's own origin for scripts, styles,
      fonts, media and `connect-src` (inline handlers must no longer be needed for user data; if you
      keep `'unsafe-inline'` for existing static markup, say why in the report). Verify the app
      still works with the CSP (lessons, tests, articles, settings, dictation playback/recording).
- [ ] **3 (blocking)** `DictationStore::open`: NotFound → empty, writable. Other read I/O errors →
      **no** quarantine; store opens empty and **read-only** (add/delete return an error mapped to a
      500 JSON with a clear message) for the session. Parse error → quarantine; if the quarantine
      rename fails, also read-only. Tests for all three (Windows share-mode lock like FEAT-14).
- [ ] **4–7** as in the review file (file_name/id validation on load; index-before-file delete
      order; ISO 8601 `created_at`; `serde_json::json!` errors, no CORS headers/OPTIONS branch).
- [ ] **8** Microphone: stream tracks stopped on every exit path (stop, cancel/record again,
      recorder error, constructor/MIME failure, settings modal closed mid-recording, 10-minute
      auto-stop); distinct message when recording is unsupported vs. permission denied vs. no
      device; preview blob URLs revoked on reset, new recording and after save.
- [ ] **9–10** Migration notice for permanently rejected entries (4xx), retry only on network/5xx;
      `atob` decode path tested (incl. malformed data URL kept); legacy-id dedup branch tested;
      validator returns codes mapped to text in app.js; training-language select preset to the
      current training language when the tab opens.
- [ ] **11–12** Preview player style; `tests/js_tests.rs` uses `CARGO_MANIFEST_DIR`.
- [ ] Red before green for each item in the report.
- [ ] **Manual check (must be in the report):** with temp `APPDATA`/`LOCALAPPDATA`, record a short
      clip from the microphone, save it, play it back from the dictation menu, upload a file, delete
      one; say whether the WebView2 microphone permission prompt appeared. If you cannot use a
      microphone in your environment, say so explicitly — do not claim it was tested.
- [ ] Verify command passes: `cargo build --release && cargo test --all-targets`

## Constraints
- In scope: `src/dictations.rs`, `src/ui/window.rs`, `assets/ui/*`, `tests/**`, state files.
- Out of scope: FEAT-16 items (ligature, render performance, keystroke sound), localisation.
  Do not set the `review` field. Do NOT run git commands that merge, rebase or push.

## Review depth
full, because it fixes an XSS and stored-data safety.

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-006.done.md` (template `.maestro/report-template.md`), written LAST.
