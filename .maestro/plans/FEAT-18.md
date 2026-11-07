# Plan: FEAT-18 (Fix Round 1 — Task 010)

## 1. Approach & Rejected Alternative

### Chosen Approach
1. **Finding 1 (Blocking) — Isolate Core Scripts in IIFEs & Verify Combined Load (`assets/ui/typing-core.js`, `assets/ui/dictation-core.js`, `assets/ui/certificate-core.js`, `assets/ui/app.js`, `tests/js/scripts_load_together.test.js`)**:
   - Wrap `typing-core.js`, `dictation-core.js`, and `certificate-core.js` in strict IIFEs `(function (root) { 'use strict'; ... })(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));` that expose ONLY `window.TypingCore` / `window.DictationCore` / `window.CertificateCore` (and `module.exports` when in CommonJS), leaking zero top-level `const`/`let`/`var`/`function` bindings into the global lexical scope.
   - Remove the duplicate top-level `KEY_LABELS_ENGLISH`, `KEY_LABELS_ARABIC`, and `resolveInputKeyForExercise` implementation in `assets/ui/app.js`; have `app.js` reference `window.TypingCore.KEY_LABELS_ENGLISH`, `window.TypingCore.KEY_LABELS_ARABIC`, and `window.TypingCore.resolveInputKeyForExercise(e, currentChars, cursor, currentLanguage)`.
   - Add `tests/js/scripts_load_together.test.js`: parse `assets/ui/index.html` for all `<script src="...">` tags in document order, run every script file in that exact order inside a single `vm.createContext(...)` with a minimal DOM/window stub, and assert:
     - No exception is thrown when loading all scripts together.
     - `window.TypingCore`, `window.DictationCore`, and `window.CertificateCore` exist with their expected APIs.
     - `app.js` globals (`handleKeystroke`, `resetExerciseState`, `renderExerciseText`, `updateVisualGuide`, `checkBackendSaveStatus`, `sendIpc`, `cursor`) exist and are callable/defined.
   - Record the Red failure on `403034c` (`SyntaxError: Identifier 'KEY_LABELS_ENGLISH' has already been declared`) before applying the IIFE fix, then record the Green pass after.

2. **Finding 2 — Unified Save-Status & IPC Error Response Shape (`src/ui/ipc.rs`, `src/ui/window.rs`, `src/ui/browser_server.rs`, `assets/ui/app.js`)**:
   - Define a single canonical JSON shape `{ "ok": bool, "error": Option<String> }` via `format_save_status_json(last_error: Option<&str>) -> String` in `src/ui/ipc.rs` (producing `{"ok":true,"error":null}` on success and `{"ok":false,"error":"<msg>"}` on error).
   - Use this exact helper in:
     - `src/ui/window.rs` (`GET /api/save-status`),
     - `src/ui/browser_server.rs` (`GET /api/save-status` and `POST /api/ipc` error responses when `save_atomic` fails, saving is blocked, or `handle_ipc_message` returns `IpcResponse::Error`).
   - For `IpcResponse` in `src/ui/ipc.rs` / `POST /api/ipc` in `src/ui/browser_server.rs`: serialize IPC responses with `"ok": true, "error": null` on `Ok` and `"ok": false, "error": "<msg>"` on `Error`, so `app.js` checks a single shape (`resData && resData.ok === false && resData.error`) across both `checkBackendSaveStatus()` and `sendIpc()`.
   - In a Rust test, assert that the Rust handler produces the exact JSON `{"ok":false,"error":"..."}` on save failure; in the JS test, pass that exact JSON fixture into `checkBackendSaveStatus` and `sendIpc` in the shared VM context and assert `#save-error-banner` is created, visible (`style.display === 'block'`), and displays the error message.

3. **Findings 3 & 4 — Single Stateful Lam-Alef Key-Event Collector Without Short Timers (`assets/ui/typing-core.js`, `assets/ui/app.js`, `tests/js/typing_core.test.js`, `tests/js/scripts_load_together.test.js`)**:
   - Implement `createKeyEventCollector()` in `assets/ui/typing-core.js` as the single stateful key-event state machine (with methods `keydown(ev)`, `keypress(ev)`, `keyup(ev)`, `flush()`, `reset()`):
     - No timer (`setTimeout`) is ever used; the collector stays open after an `Unidentified` (or non-single-char, non-control) `keydown` until:
       1. A 2-character Lam-Alef sequence (`لا`, `لآ`, `لإ`, `لأ`) is completed in `keypress` (which flushes immediately as one ligature stroke and suppresses any trailing `keypress` until `keyup`/next `keydown`), or
       2. The matching `keyup` event arrives, or
       3. The next `keydown` event arrives.
     - Normal printable `keydown` (e.g. `'ب'` on `KeyF`) emits once on `keydown` and sets `suppressKeypressForCode` so its subsequent `keypress` is ignored (never double-counted).
     - Stray single-char `keypress` (when no collector is open and the preceding `keydown` was not handled) emits that character once.
     - `Unidentified` `keydown` followed by one non-Lam character (`keypress`) and then `keyup` (or next `keydown`) flushes and emits that character once.
   - Refactor `collectKeyEventsToKeystrokes(events)` in `typing-core.js` to drive `createKeyEventCollector()`.
   - Refactor `setupKeyboardListener()` in `assets/ui/app.js` to instantiate and drive `window.TypingCore.createKeyEventCollector()` directly (eliminating `pendingKeypressCollector`, the 25ms `setTimeout`, and `lastHandledKeydownCode` from `app.js`).
   - Test both `createKeyEventCollector` and the live `app.js` window listeners against all required sequences, including an async test with a real 100 ms delay between `keydown Unidentified (KeyB)`, `keypress 'ل'`, and `keypress 'ا'`.

4. **Finding 5 — Fail-Closed CSPRNG Token Generation (`src/ui/browser_server.rs`, `src/ui/window.rs`, `tests/browser_server_tests.rs`)**:
   - Remove the `SystemTime` / `std::process::id()` fallback from `generate_browser_token` in `src/ui/browser_server.rs`.
   - Implement `generate_browser_token_with<F>(fill_fn: F) -> Result<String, String>` and `generate_browser_token() -> Result<String, String>` using `getrandom::fill`.
   - In `run_browser_fallback` and `window.rs`, if token generation fails (or if `state.token` is not a valid 32-hex-char token), refuse to start Universal Browser Mode and return a clear `Err` message (`"Refusing to start Universal Browser Mode: OS RNG failed to generate a secure launch token"`).

5. **Finding 6 — Comprehensive Socket-Level Security Tests (`tests/browser_server_tests.rs`)**:
   - Extend the TCP socket-level tests against `start_browser_server_background` / `serve_connection` to verify over real `TcpStream` connections:
     - `GET /index.html` with foreign `Host: evil.example:80` → HTTP `403 Forbidden`.
     - `GET /api/dictations` with valid `Host` and `X-TT-Token`, but foreign `Origin: https://evil.example` → HTTP `403 Forbidden`.
     - `POST /api/ipc` with valid `Host` and `X-TT-Token`, but `Content-Type: text/plain` → HTTP `415 Unsupported Media Type`.
     - Valid requests (`GET /index.html`, `GET /api/dictations`, `POST /api/ipc` with `application/json`) → HTTP `200 OK`.

6. **Findings 7, 8, 9, 10 — URL Hash Stripping, Constant-Time Token Check, Unrounded Net WPM Pass Rule, and Dead Fallback Removal (`assets/ui/app.js`, `src/ui/browser_server.rs`, `assets/ui/typing-core.js`, `assets/ui/certificate-core.js`)**:
   - **Finding 7**: In `initBrowserLaunchToken()` (`assets/ui/app.js`), after reading `#t=<token>`, call `window.history.replaceState(null, '', (window.location.pathname || '/index.html') + (window.location.search || ''))` so the token does not remain in the URL bar or history.
   - **Finding 8**: Implement `constant_time_eq(a: &str, b: &str) -> bool` in `src/ui/browser_server.rs` (XOR-accumulating byte comparison without early exit on content mismatch) and use it for both `X-TT-Token` header comparison and `/api/bye?t=` query token comparison.
   - **Finding 9**: In `calculateTypingMetrics` (`assets/ui/typing-core.js`), return unrounded `netWpm` (`rawNet`) and unrounded `grossWpm` (`rawGross`) alongside unrounded `accuracy`. In `assets/ui/app.js`, store unrounded `net_wpm`, `gross_wpm`, and `accuracy` in the session record and pass unrounded values to `CertificateCore.isPassingSession` (so `29.5` WPM fails target `30`), rounding only when formatting text for DOM display (`updateStatsDisplay`, `showSummaryModal`, `updatePaceRacer`, `openCertificateModal`).
   - **Finding 10**: Remove dead legacy `r.netWpm || 0` / `r.accuracy || 0` / `r.date` fallbacks from `assets/ui/app.js` (lines 2433, 2473, 2556, 2576) and `assets/ui/certificate-core.js`.

### Rejected Alternative
- **Converting the frontend scripts to ES Modules (`<script type="module">`) instead of IIFEs**:
  - *Reason rejected*: ES modules defer execution, do not expose top-level functions (`loadLesson`, `openSettingsModal`, etc.) to `window` for HTML event handlers, and break `require(...)` in Node's CommonJS test suite unless dual-packaged or transpiled. Wrapping `typing-core.js`, `dictation-core.js`, and `certificate-core.js` in classic IIFEs that assign `window.<Core>` and `module.exports` eliminates all global identifier collisions immediately while keeping both browser classic scripts and Node.js CommonJS tests simple and fast.

---

## 2. Files to Create or Change

- `tests/js/scripts_load_together.test.js` *(new)*: Loads all `<script src>` files from `assets/ui/index.html` in order into one `vm` context, tests combined script execution, `#t=` token hash stripping via `history.replaceState`, save-error banner display against the exact Rust JSON fixture, and live `app.js` Lam-Alef event sequences (including 100 ms delayed `keypress`).
- `assets/ui/typing-core.js`:
  - Wrap entire file in an IIFE exposing only `window.TypingCore` and `module.exports`.
  - Add `createKeyEventCollector()` stateful helper (no short timer; open until 2-char Lam-Alef completion, `keyup`, or next `keydown`; handles stray single-char `keypress` once) and make `collectKeyEventsToKeystrokes` delegate to it.
  - Return unrounded `netWpm` and `grossWpm` in `calculateTypingMetrics`.
- `assets/ui/dictation-core.js`:
  - Wrap entire file in an IIFE exposing only `window.DictationCore` and `module.exports`.
- `assets/ui/certificate-core.js`:
  - Wrap entire file in an IIFE exposing only `window.CertificateCore` and `module.exports`.
  - Remove dead `netWpm` / `accuracy` / `date` duplicate properties from `certificateFor` rows (keeping canonical `best: { net_wpm, accuracy, date_iso }` and `firstPassDate`).
- `assets/ui/app.js`:
  - Remove duplicate `KEY_LABELS_ENGLISH`, `KEY_LABELS_ARABIC`, and duplicate `resolveInputKeyForExercise` body; use `window.TypingCore.*`.
  - Strip `#t=` hash with `window.history.replaceState` in `initBrowserLaunchToken()`.
  - Drive `window.TypingCore.createKeyEventCollector()` in `setupKeyboardListener()` with zero timer and zero state-machine duplication.
  - Use unified `{ ok, error }` response shape in `checkBackendSaveStatus()` and `sendIpc()`.
  - Keep `netWpm` and `grossWpm` unrounded in `checkCompletion` / `saveSessionResult` / `isPassingSession`, rounding only for DOM display strings.
  - Remove dead `r.netWpm` / `r.accuracy` fallbacks in `openCertificateModal`.
- `src/ui/ipc.rs`:
  - Add `format_save_status_json(last_error: Option<&str>) -> String` producing `{"ok":true,"error":null}` or `{"ok":false,"error":"..."}`.
- `src/ui/window.rs`:
  - Use `format_save_status_json` in `/api/save-status`.
  - Handle `generate_browser_token() -> Result<String, String>` fail-closed when entering browser fallback mode.
- `src/ui/browser_server.rs`:
  - Make `generate_browser_token() -> Result<String, String>` and `generate_browser_token_with` fail closed without any `SystemTime` / `pid` fallback; refuse to start in `run_browser_fallback` if token generation failed or token is invalid.
  - Use `constant_time_eq` for token comparisons in `check_request_allowed`.
  - Use `format_save_status_json` for `/api/save-status` and `/api/ipc` errors so all error responses share `{ "ok": false, "error": "<msg>" }`.
- `tests/js/typing_core.test.js`:
  - Add unit tests for `createKeyEventCollector` (Unidentified/KeyB -> ل + ا -> one `لا` with +2/+2; Shift+B -> ل + آ -> `لآ`; 100 ms delayed keypress events -> still one `لا`; normal letter keydown + keypress -> counted once; Unidentified keydown + one non-Lam char -> that char once; stray single-char keypress -> counted once) and unrounded `netWpm` (e.g. `29.5` WPM).
- `tests/js/certificate_core.test.js`:
  - Add test verifying unrounded `net_wpm: 29.5` fails target `30` in `isPassingSession` and `computeAchievements`.
- `tests/browser_server_tests.rs`:
  - Add test for fail-closed `generate_browser_token_with` and `run_browser_fallback` refusing to start on RNG failure.
  - Add test for `constant_time_eq`.
  - Add test asserting the exact JSON output of `/api/save-status` and `/api/ipc` on save failure (`{"ok":false,"error":"..."}`).
  - Expand socket-level tests to cover: foreign `Host` on `GET /index.html` → 403; foreign `Origin` on `GET /api/dictations` → 403; `POST /api/ipc` with `Content-Type: text/plain` → 415; valid requests → 200.
- `feature_list.json`, `progress.md`, `session-handoff.md`: Update verification evidence, progress log, and manual verification notes.

---

## 3. Named Tests to Write (TDD: Red → Green → Refactor)

1. **Combined Script Loading in One VM Context (`tests/js/scripts_load_together.test.js`)**:
   - `test_all_index_html_scripts_load_in_single_vm_context_without_collision`: reads `<script src>` from `assets/ui/index.html`, loads all 4 scripts in order in one `vm` context, asserts no `SyntaxError` or runtime exception, and verifies `TypingCore`, `DictationCore`, `CertificateCore`, `handleKeystroke`, `resetExerciseState`, `updateVisualGuide`, and `cursor` exist.
2. **Unified Save-Status & IPC Error Banner (`tests/browser_server_tests.rs` & `tests/js/scripts_load_together.test.js`)**:
   - `test_save_status_and_ipc_error_produce_unified_json_shape` (Rust, `tests/browser_server_tests.rs`): asserts `GET /api/save-status` and `POST /api/ipc` on save failure produce exact JSON `{"ok":false,"error":"..."}` and `{"ok":true,"error":null}` when healthy.
   - `test_save_error_banner_appears_on_rust_save_status_and_ipc_error_fixture` (JS, `tests/js/scripts_load_together.test.js`): feeds the exact Rust JSON fixture `{"ok":false,"error":"Failed to save profile store atomically: Access is denied."}` to `checkBackendSaveStatus()` and `sendIpc()` and asserts `#save-error-banner` is visible (`display === 'block'`) with the error text.
3. **Stateful Lam-Alef Collector & Live App Key Listeners (`tests/js/typing_core.test.js` & `tests/js/scripts_load_together.test.js`)**:
   - `test_stateful_key_event_collector_sequences_and_stray_keypress` (`tests/js/typing_core.test.js`): tests `createKeyEventCollector` on:
     - `Unidentified/KeyB` → `keypress ل` → `keypress ا` → one `لا` (+2/+2 stats),
     - `Shift+KeyB` → `keypress ل` → `keypress آ` → one `لآ`,
     - normal letter `keydown` + `keypress` → counted once,
     - `Unidentified` `keydown` + one non-Lam char (`keypress 'ب'`) + `keyup` → `'ب'` once,
     - stray single-char `keypress` (no collector, `keydown` not handled) → counted once.
   - `test_stateful_key_event_collector_with_100ms_gap_and_live_app_listeners` (`tests/js/scripts_load_together.test.js`): async test with a real 100 ms delay between `keydown Unidentified (KeyB)`, `keypress 'ل'`, and `keypress 'ا'` dispatched to `app.js` window listeners on text `"لا"`, asserting cursor advances by 2 and stats are `correctKeystrokes === 2, totalKeystrokes === 2`.
4. **Fail-Closed Token Generation (`tests/browser_server_tests.rs`)**:
   - `test_generate_browser_token_fails_closed_when_rng_fails`: injects a failing RNG closure into `generate_browser_token_with` and passes an empty/failed token state to `run_browser_fallback`, asserting both return `Err` with a clear message and never fall back to time/pid.
5. **Socket-Level Security Cases (`tests/browser_server_tests.rs`)**:
   - `test_socket_level_host_origin_content_type_and_valid_requests`: sends raw HTTP requests over `TcpStream` to the running background server and asserts:
     - `GET /index.html` with `Host: evil.example` → `403`,
     - `GET /api/dictations` with `Origin: https://evil.example` → `403`,
     - `POST /api/ipc` with `Content-Type: text/plain` → `415`,
     - valid `GET /index.html` and `GET /api/dictations` and `POST /api/ipc` (`application/json`) → `200`.
6. **URL Hash Stripping, Constant-Time Compare, Unrounded Net WPM Pass Rule & No Dead Fallbacks (`tests/js/scripts_load_together.test.js`, `tests/js/typing_core.test.js`, `tests/js/certificate_core.test.js`, `tests/browser_server_tests.rs`)**:
   - `test_init_browser_launch_token_strips_hash_with_history_replace_state` (`tests/js/scripts_load_together.test.js`): verifies `window.history.replaceState` is called to strip `#t=<token>` after reading the token.
   - `test_constant_time_token_comparison` (`tests/browser_server_tests.rs`): verifies `constant_time_eq` matches identical tokens and rejects different lengths or single-bit differences.
   - `test_unrounded_net_wpm_29_point_5_fails_target_30` (`tests/js/typing_core.test.js` & `tests/js/certificate_core.test.js`): verifies `calculateTypingMetrics` returns unrounded `netWpm: 29.5` (e.g. 295 keystrokes in 120s with 0 errors, or 177 keystrokes in 60s with 5.9 penalty) and `isPassingSession({ net_wpm: 29.5, accuracy: 98 }, 30)` returns `false`.

---

## 4. Execution Steps (in Order)

1. Submit this plan via `maestro_checkpoint` (`kind: "plan"`, `task_id: "010"`) and wait for `APPROVED`.
2. Ensure working branch is `feature/FEAT-18` (tip `403034c`).
3. **Step 1 (Finding 1 — Scripts load together)**:
   - Create `tests/js/scripts_load_together.test.js` and run `node --test tests/js/scripts_load_together.test.js` on `403034c` to capture the Red `SyntaxError: Identifier 'KEY_LABELS_ENGLISH' has already been declared` output.
   - Wrap `typing-core.js`, `dictation-core.js`, and `certificate-core.js` in IIFEs and remove duplicate top-level declarations in `app.js`. Re-run to verify Green.
4. **Step 2 (Finding 2 — Unified save-status / ipc-error shape & banner)**:
   - Add failing Rust test `test_save_status_and_ipc_error_produce_unified_json_shape` and JS test `test_save_error_banner_appears_on_rust_save_status_and_ipc_error_fixture` (Red).
   - Implement `format_save_status_json` in `src/ui/ipc.rs`, wire into `window.rs`, `browser_server.rs`, and `app.js` (Green).
5. **Step 3 (Findings 3 & 4 — Stateful Lam-Alef collector without short timer)**:
   - Add failing tests for `createKeyEventCollector` (including 100 ms gap, stray single-char keypress, Unidentified + non-Lam char, normal letter keydown+keypress) in `tests/js/typing_core.test.js` and `tests/js/scripts_load_together.test.js` (Red).
   - Implement `createKeyEventCollector` in `typing-core.js` and wire `app.js` to use it directly (Green).
6. **Step 4 (Findings 5, 6, 8 — Fail-closed token, constant-time compare, socket-level tests)**:
   - Add failing Rust tests in `tests/browser_server_tests.rs` for fail-closed RNG error, `constant_time_eq`, and the 4 socket-level cases (Red).
   - Update `src/ui/browser_server.rs` and `src/ui/window.rs` (Green).
7. **Step 5 (Findings 7, 9, 10 — Strip `#t=` hash, unrounded net WPM pass check, remove dead fallbacks)**:
   - Add failing JS tests for `history.replaceState`, unrounded `netWpm` (`29.5` failing target `30`), and removal of dead fallbacks (Red).
   - Update `assets/ui/typing-core.js`, `assets/ui/certificate-core.js`, and `assets/ui/app.js` (Green).
8. **Step 6 (Full Verification & Manual Check)**:
   - Run `node --test tests/js`, `cargo build --release && cargo test --all-targets`, and `cargo clippy --all-targets`.
   - Run the release binary with isolated temp `APPDATA`/`LOCALAPPDATA`, verify the UI loads with zero script errors in console and that a lesson can be typed.
9. **Step 7 (State Files, Commit & Report)**:
   - Update `feature_list.json`, `progress.md`, and `session-handoff.md`.
   - Commit changes on `feature/FEAT-18`.
   - Write `.maestro/reports/task-010.done.md` as the very last step.
