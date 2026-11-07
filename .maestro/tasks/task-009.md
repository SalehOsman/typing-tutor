# Task 009: Review fixes: truthful certificate numbers, session language, browser-mode security

- Feature id: `FEAT-18`
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: fix (review of commits `2445381..475238b`)
- Base: `main` at `57435fd`. Work on branch `feature/FEAT-18`. **Never commit to `main`, never merge.**
- Findings with places: `.maestro/reviews/MAIN-2445381-to-475238b-review.md` (numbers below match it).

## Behaviour
Certificates state only numbers that one real session produced, and only for the language the
trainee actually trained in. Browser mode cannot be driven or read by other websites. Scoring rules
are one consistent definition.

## Acceptance criteria
### 1. One real session per certificate line (blocking)
- [ ] In `computeAchievements`, each passed lesson/test keeps `best`: the passing session with the
      highest `net_wpm` (tie → higher `accuracy`, then the earlier date) as one object
      `{ net_wpm, accuracy, date_iso }`, plus `firstPassDate` (date of the first passing session).
      Remove the independent `bestNetWpm` / `bestAccuracy` maxima; certificates print `best.*`
      together (speed, accuracy and the date of that same session) and may additionally show
      "first passed on <firstPassDate>". Fix `tests/js/certificate_core.test.js:159-211` (reason in
      progress.md) and add a test where the best speed and the best accuracy come from different
      sessions.

### 2. Session language (blocking)
- [ ] `SaveSessionResult` payload and `SessionRecord` get `language: Option<String>`
      (`#[serde(default)]`, values `arabic` / `english`); app.js sends the training language of the
      session.
- [ ] `computeAchievements(history, targetWpm, catalog, language)` counts only records of that
      language. Old records without `language` count only when their `lesson_title` equals a title
      in that language's catalog; otherwise they are ignored for certificates (they stay in history).
      Callers pass the current training language. Tests (Rust round-trip + JS filtering, including
      an English pass that must not complete an Arabic stage).

### 3. Browser-mode server security (blocking)
- [ ] New pure function in `src/ui/browser_server.rs`:
      `pub fn check_request_allowed(method: &str, path: &str, headers: &[(&str, &str)], token: &str, port: u16) -> Result<(), u16>`
      (header names case-insensitive):
  - `Host` must be `127.0.0.1:<port>` or `localhost:<port>` for every path, else `Err(403)`;
  - an `Origin` header, if present, must be `http://127.0.0.1:<port>` or `http://localhost:<port>`,
    else `Err(403)`;
  - every `/api/*` path needs header `X-TT-Token` equal to `token`, else `Err(403)`;
  - `POST /api/ipc` needs `Content-Type: application/json` (parameters allowed), else `Err(415)`.
- [ ] `serve_connection` keeps the request headers (cap: 64 headers, 8 KiB per line → `431`/close),
      calls `check_request_allowed` first, and answers rejected requests with a JSON error.
- [ ] Token: ≥128 random bits per launch from the OS RNG. Adding the `getrandom` crate (latest 0.3.x,
      exact version recorded in Cargo.lock) is allowed for this; no other new dependency. Passed to the
      page in the launch URL (`/index.html#t=<token>`, fragment so it is not sent in requests or
      logs); app.js keeps it in a variable and sends `X-TT-Token` on every `/api` fetch in browser
      mode. Tests for every rejection and the accept path.

### 4–5. Browser mode lifetime and save errors (should-fix)
- [ ] Idle shutdown no earlier than 30 minutes without requests, plus a `navigator.sendBeacon`
      on `pagehide` to `/api/bye` (token in the URL query for the beacon only) that ends the server.
      A failed `/api/ipc` or profile save shows a visible, non-blocking message in the UI.
- [ ] `ProfilePersistenceWorker`: save failures reach the UI (WebView: via an evaluated script or a
      status the page polls; browser mode: the `/api/ipc` response) and are also appended to
      `<data dir>/typing-tutor.log`. The coalescing test must fail if saves were synchronous.

### 6. Sounds
- [ ] Keep `assets/ui/sounds/*.wav` (added by the project owner). Add `assets/ui/sounds/README.md`
      listing each file and "provided by the project owner". No other change to them.

### 7. Dead code (should-fix)
- [ ] Remove the unused `waveform/frequency/envelope` fields and `createAppendedSpanIndices` (or
      use them); sound tests must test what playback really uses (sample file per type, gain, mute).

### 8. Scoring rules (decided by the user)
- [ ] Keep net WPM = gross WPM − errors per minute (as in `src/engine/metrics.rs`), floored at 0.
- [ ] One default target: **30** everywhere (JS fallback and Rust default).
- [ ] Pass rule compares the **unrounded** accuracy (`>= 90`), rounding only for display.
- [ ] Certificates state the target they used ("الهدف: X ك/د").

### 9–11. Notes to fix
- [ ] Replace the `currentChars.length !== currentText.length` check with a text version counter.
- [ ] Tests for `resolveInputKeyForExercise` (keyboard-layout remapping); replace the inline
      `onclick` on `#btn-analytics-certificate` with `addEventListener`.

### Verification
- [ ] Red before green for each item in the report.
- [ ] Verify command passes: `cargo build --release && cargo test --all-targets`, and
      `cargo clippy --all-targets` adds no new warnings.

## Constraints
- In scope: `assets/ui/*.js|html|css`, `assets/ui/sounds/README.md`, `src/ui/browser_server.rs`,
  `src/ui/ipc.rs`, `src/ui/window.rs`, `src/model/profile.rs` (language field, default target),
  `src/engine/metrics.rs` only if needed for the formula, `tests/**`, state files.
- Out of scope: UI localisation (next feature), installer, README. Do not set the `review` field.
- Try the app only with `APPDATA` and `LOCALAPPDATA` pointed at a temp folder.
- Do NOT run git commands that merge, rebase or push, and never commit on `main`.

## Review depth
full, because it changes a local network server, stored session data and the pass rules.

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-009.done.md` (template `.maestro/report-template.md`), written LAST.
