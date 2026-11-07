# Plan: FEAT-18 — Review fixes: truthful certificate numbers, session language, browser-mode security

## 1. Approach & Rejected Alternative

### Chosen Approach
1. **Single Real Session per Certificate Line (`assets/ui/certificate-core.js`, `assets/ui/app.js`)**:
   - In `computeAchievements(history, targetWpm, catalog, language)`, track for each passed lesson and test:
     - `best`: `{ net_wpm, accuracy, date_iso }` representing the single passing session with the highest `net_wpm` (ties broken by higher `accuracy`, then earlier `date_iso` via `compareDateStrings`).
     - `firstPassDate`: earliest `date_iso` among passing sessions for that lesson/test.
   - Remove the independent `bestNetWpm` and `bestAccuracy` maxima from `computeAchievements` and `certificateFor`.
   - Update `certificateFor` and `openCertificateModal` so every certificate (`lesson`, `stage`, `course`, `test`, `achievements`) prints `best.net_wpm`, `best.accuracy`, and `best.date_iso` from that same session, and additionally shows `firstPassDate` ("first passed on <firstPassDate>" / "تاريخ أول اجتياز: <firstPassDate>").
   - Update `tests/js/certificate_core.test.js:159-211` (recording the reason in `progress.md`) and add a dedicated test where highest speed and highest accuracy come from different passing sessions.

2. **Session Training Language (`src/model/profile.rs`, `src/ui/ipc.rs`, `assets/ui/app.js`, `assets/ui/certificate-core.js`)**:
   - Add `#[serde(default)] pub language: Option<String>` to `IpcRequest::SaveSessionResult` and `SessionRecord` (preserving backward-compatible deserialization in `RawRecord`).
   - Update `saveSessionResult` in `assets/ui/app.js` to include `language: currentLanguage || 'arabic'` in both the in-memory `profile.history` record and the `SaveSessionResult` IPC payload. Also set `#exercise-title` in `loadLesson` and `loadTest` from the curriculum catalog titles.
   - Update `computeAchievements(history, targetWpm, catalog, language)` to accept `language` (`'arabic'` or `'english'`, defaulting to catalog language if omitted):
     - Records with `record.language` set count only when `record.language.toLowerCase() === language`.
     - Legacy records without `record.language` count only when `record.lesson_title` (trimmed) equals a lesson/test title in that language's `catalog`; otherwise they are ignored for certificates while remaining in `profile.history`.
   - Pass `currentLanguage` in all callers (`showSummaryModal`, `openCertificateModal`, `updateAnalyticsCertificateButton`).

3. **Browser-Mode Server Security (`Cargo.toml`, `src/ui/browser_server.rs`, `assets/ui/app.js`)**:
   - Add `getrandom = "0.3"` to `Cargo.toml` (locks to cached `0.3.4` in `Cargo.lock`) and generate a 128-bit (16-byte, 32-hex-char) random token per launch from the OS RNG.
   - Implement pure `pub fn check_request_allowed(method: &str, path: &str, headers: &[(&str, &str)], token: &str, port: u16) -> Result<(), u16>` in `src/ui/browser_server.rs`:
     - Case-insensitive header lookup.
     - `Host` must equal `127.0.0.1:<port>` or `localhost:<port>` for every path, else `Err(403)`.
     - `Origin`, if present, must equal `http://127.0.0.1:<port>` or `http://localhost:<port>`, else `Err(403)`.
     - Every `/api/*` path requires header `X-TT-Token` equal to `token` (with `/api/bye` additionally accepting query `?t=<token>` for `navigator.sendBeacon`), else `Err(403)`.
     - `POST /api/ipc` requires `Content-Type` media type `application/json` (parameters such as `; charset=utf-8` allowed), else `Err(415)`.
   - Harden `serve_connection`: read request/header lines with an 8 KiB per-line cap and 64-header count cap (returning HTTP `431 Request Header Fields Too Large` with JSON error and closing the connection when exceeded), call `check_request_allowed` before routing, and reply to rejected requests with a JSON error body (`{"error": ...}`).
   - Pass `#t=<token>` in the browser launch URL fragment (`/index.html#t=<token>`, omitted from stderr logs). In `assets/ui/app.js`, read the fragment token into `browserLaunchToken` on load and send `X-TT-Token` on all `/api/*` fetches.

4. **Browser Mode Lifetime, Save Error Surfacing & Coalescing (`src/ui/browser_server.rs`, `src/ui/ipc.rs`, `src/ui/window.rs`, `assets/ui/app.js`)**:
   - Increase browser server idle timeout after client connection to 30 minutes (`1800` seconds).
   - Add `/api/bye` endpoint scheduling a shutdown deadline after a grace period (e.g., 10 seconds, configurable in tests) that any subsequent request cancels (so pressing F5 / reloading the page does not kill the server), and register a `pagehide` listener in `assets/ui/app.js` calling `navigator.sendBeacon('/api/bye?t=' + encodeURIComponent(browserLaunchToken))`.
   - In `ProfilePersistenceWorker` and `browser_server.rs`, append any save failure to `<data dir>/typing-tutor.log` and record the latest error in shared state (`last_save_error`).
   - Surface save errors to the UI:
     - In browser mode, `POST /api/ipc` returns HTTP 500 JSON `{ "status": "Error", "error": ... }` when `save_atomic` fails or saving is blocked.
     - Expose `GET /api/save-status` in both WebView custom protocol (`window.rs`) and `browser_server.rs` returning `{ "ok": bool, "error": Option<String> }`.
     - In `app.js`, check `/api/ipc` responses and `/api/save-status` after IPC mutations and display a visible, non-blocking error banner (`#save-error-banner`) when a save or `/api/ipc` call fails.
   - Add a short coalesce window (15ms) and atomic `save_count` counter in `ProfilePersistenceWorker` so rapid sequential `enqueue_save` calls coalesce into a single disk write, and update `test_background_persistence_worker_saves_and_coalesces` to assert `worker.save_count() < enqueued_count` (which deterministically fails if saves are synchronous).

5. **Sound Assets Documentation & Dead Code Removal (`assets/ui/sounds/README.md`, `assets/ui/typing-core.js`, `tests/js/typing_core.test.js`)**:
   - Create `assets/ui/sounds/README.md` listing all 7 `.wav` files in `assets/ui/sounds/` and stating they are "provided by the project owner".
   - Remove unused `waveform`, `frequency`, `duration`, and `envelope` fields from `getKeySoundProfile` and remove unused `createAppendedSpanIndices` from `assets/ui/typing-core.js`.
   - Update sound tests in `tests/js/typing_core.test.js` to test what playback actually uses (`sampleUrl`, `spaceSampleUrl`, `gain`, `mute` returning `null`, and existence of sample files on disk).

6. **Consistent Scoring Rules, Text Version Counter & Event Listeners (`assets/ui/typing-core.js`, `assets/ui/certificate-core.js`, `assets/ui/app.js`, `assets/ui/index.html`)**:
   - Keep Net WPM = `max(0, gross_wpm - errors_per_min)`.
   - Unify default `target_wpm` fallback to **30** everywhere in JS, HTML, and Rust.
   - Keep `accuracy` unrounded in `calculateTypingMetrics`, `applyKeystrokeStats`, and stored `SessionRecord` (never store rounded accuracy in the session record) so `isPassingSession` compares unrounded accuracy (`>= 90`, so `89.5%` fails), rounding only at the display/certificate layer.
   - State the target speed on all certificates (`"الهدف: X ك/د"` in Arabic, `"Target: X WPM"` in English).
   - Replace `currentChars.length !== currentText.length` with a `currentTextVersion` counter in `assets/ui/app.js`.
   - Extract `resolveInputKeyForExercise` into `assets/ui/typing-core.js` with unit tests in `tests/js/typing_core.test.js`, and replace the inline `onclick` on `#btn-analytics-certificate` in `assets/ui/index.html` with `addEventListener` in `assets/ui/app.js`.

7. **Requirement 12: Windows Arabic 101 Lam-Alef (`Unidentified` keydown + `keypress` sequence) (`assets/ui/typing-core.js`, `assets/ui/app.js`, `tests/js/typing_core.test.js`)**:
   - Add pure functions `shouldCollectKeypressForKeydown`, `combineCollectedKeypressChars`, and `collectKeyEventsToKeystrokes` in `assets/ui/typing-core.js`:
     - When a `keydown` has `key === "Unidentified"` (or any non-single-char value that is not a control/modifier key and not already a Lam-Alef ligature), collect the characters of subsequent `keypress` events belonging to that `keydown` (same `code`, before the next `keydown`/`keyup`).
     - If the collected string is one of `لا` / `لآ` / `لإ` / `لأ`, feed it to `matchKeystroke` as ONE ligature keystroke (advancing 2 chars, stats +2 correct / +2 total, or 1 error on mismatch).
     - Otherwise feed each collected char as its own keystroke.
     - Keep the existing path for `keydown` events that already carry a printable key, and ignore their subsequent `keypress` events so normal keys are never double-counted.
     - Keep visual keyboard guide highlighting `KeyB` (`data-key="لا"`) for all Lam-Alef forms (`لا`, `لآ`, `لإ`, `لأ`).

### Rejected Alternative
- **Embedding the launch token into `index.html` on the server or passing it as a query string `/index.html?t=<token>`**:
  - *Reason rejected*: A query parameter is sent over HTTP in the initial GET request, appears in `Referer` headers or server logs, and mutating `index.html` breaks static asset caching/hashing. Passing `/index.html#t=<token>` via URL fragment keeps the token purely client-side in browser memory and satisfies the requirement that it is never sent in URL requests or logs.

---

## 2. Files to Create or Change

- `Cargo.toml` & `Cargo.lock`: Add `getrandom = "0.3"` (resolving to `0.3.4`).
- `assets/ui/sounds/README.md` *(new)*: Document the 7 `.wav` files as provided by the project owner.
- `assets/ui/certificate-core.js`:
  - Default `targetWpm` fallback `30` in `isPassingSession`.
  - Track `best: { net_wpm, accuracy, date_iso }` and `firstPassDate` per passed lesson/test in `computeAchievements(history, targetWpm, catalog, language)`.
  - Filter records by `language` (and by exact catalog `lesson_title` match for legacy records without `language`).
  - Include `targetWpm` and `best.*` on certificate models in `certificateFor`.
- `assets/ui/typing-core.js`:
  - Remove dead `waveform`, `frequency`, `duration`, `envelope` from `getKeySoundProfile` and remove `createAppendedSpanIndices`.
  - Keep `accuracy` unrounded in `calculateTypingMetrics` and `applyKeystrokeStats` (with `displayAccuracy` / display rounding in UI).
  - Export pure `resolveInputKeyForExercise` for keyboard-layout remapping.
- `assets/ui/app.js`:
  - Parse `#t=<token>` fragment into `browserLaunchToken` and send `X-TT-Token` on all `/api/*` requests.
  - Register `pagehide` listener sending `navigator.sendBeacon('/api/bye?t=...')`.
  - Surface `/api/ipc` and background save errors via non-blocking `#save-error-banner`.
  - Send `language: currentLanguage || 'arabic'` in `SaveSessionResult` and pass `currentLanguage` to `computeAchievements`.
  - Unify default `target_wpm` fallback to `30`, display `best.*` + `firstPassDate` + `"الهدف: X ك/د"` on certificates, round accuracy only for display, replace `currentChars.length !== currentText.length` with `currentTextVersion`, wire `TypingCore.resolveInputKeyForExercise`, and attach `addEventListener` to `#btn-analytics-certificate`.
- `assets/ui/index.html`:
  - Change default `#input-target-wpm` value and `#analytics-target-badge` text from `40` to `30`.
  - Remove inline `onclick` from `#btn-analytics-certificate`.
- `src/model/profile.rs`:
  - Add `#[serde(default)] pub language: Option<String>` to `SessionRecord` (and `RawRecord` in custom `Deserialize`).
- `src/ui/ipc.rs`:
  - Add `#[serde(default)] language: Option<String>` to `IpcRequest::SaveSessionResult` and pass it into `SessionRecord`.
  - Update `ProfilePersistenceWorker` with 15ms coalescing window, `save_count`, `last_save_error`, and logging of save failures to `<data dir>/typing-tutor.log`.
- `src/ui/browser_server.rs`:
  - Add `token: String`, `port: u16`, `shutdown_requested: Arc<AtomicBool>`, and `last_save_error: Arc<Mutex<Option<String>>>` to `BrowserServerState`.
  - Implement `check_request_allowed(method, path, headers, token, port) -> Result<(), u16>`.
  - Enforce 64-header count cap and 8 KiB header line cap (`431` response) in `serve_connection`, call `check_request_allowed` first, and return JSON error responses on rejection.
  - Handle `/api/bye` shutdown, `/api/save-status`, `<data dir>/typing-tutor.log` error logging, 500 JSON error on `POST /api/ipc` save failure, 128-bit OS RNG token generation, `#t=<token>` launch URL, and 30-minute idle timeout.
- `src/ui/window.rs`:
  - Wire `/api/save-status` into the custom `"app"` protocol handler and initialize new `BrowserServerState` fields.
- `tests/js/certificate_core.test.js`:
  - Update `test_compute_achievements_best_of_several_passes_and_failing_retry` for `best: { net_wpm, accuracy, date_iso }` and add tests for split best speed vs best accuracy sessions, session language filtering, legacy title attribution, unrounded accuracy boundary (`89.5%`), default target `30`, and certificate target display.
- `tests/js/typing_core.test.js`:
  - Update sound profile tests for `sampleUrl`/`spaceSampleUrl`/`gain`/`mute`, remove dead `createAppendedSpanIndices` test, add unrounded accuracy test (`89.5%`), and add tests for `resolveInputKeyForExercise`.
- `tests/ipc_profile_tests.rs` & `tests/profile_tests.rs` & `tests/profile_store_tests.rs`:
  - Add Rust round-trip serialization/deserialization and IPC tests for `SessionRecord.language` (`Some("arabic")`, `Some("english")`, and legacy `None`).
- `tests/browser_server_tests.rs`:
  - Add unit and socket tests for `check_request_allowed` (missing/wrong `Host`, foreign `Origin`, missing/wrong `X-TT-Token`, wrong `Content-Type` on `POST /api/ipc`, valid requests, `/api/bye` query token, header count > 64 and header line > 8 KiB returning `431`, and `/api/ipc` save error surfacing + `typing-tutor.log`).
- `tests/user_ipc_tests.rs`:
  - Update `test_background_persistence_worker_saves_and_coalesces` to prove asynchronous coalescing (`save_count < enqueued`) and test save failure logging to `typing-tutor.log` and `last_save_error()`.
- `tests/ui_integration_tests.rs`:
  - Verify `#btn-analytics-certificate` has no inline `onclick` and `assets/ui/sounds/README.md` exists and documents all 7 `.wav` files.
- `feature_list.json`, `progress.md`, `session-handoff.md`: Update state, test change explanations, and "How to try it".

---

## 3. Named Tests to Write (TDD: Red → Green → Refactor)

1. **Certificate Single Best Session & Split Speed/Accuracy (`tests/js/certificate_core.test.js`)**:
   - `test_compute_achievements_best_of_several_passes_and_failing_retry` (updated): asserts `ach.lessons[0].best` equals `{ net_wpm: 48, accuracy: 97, date_iso: '2026-11-03T10:00:00Z' }` and `firstPassDate` equals `'2026-11-02T09:00:00Z'`.
   - `test_compute_achievements_split_best_speed_and_best_accuracy_keeps_one_real_session`: Session A has 50 WPM / 91% on day 1, Session B has 44 WPM / 99% on day 2, Session C has 50 WPM / 96% on day 3; asserts `best` is Session C (`{ net_wpm: 50, accuracy: 96, date_iso: day 3 }`), `firstPassDate` is day 1, and `certificateFor` prints Session C's speed, accuracy, and date together without mixing 99% from Session B.
2. **Session Language Filtering & Legacy Title Attribution (`tests/js/certificate_core.test.js` & `tests/ipc_profile_tests.rs`)**:
   - `test_ipc_save_session_result_round_trips_language_and_defaults_legacy_none` (Rust, `tests/ipc_profile_tests.rs`): verifies `SaveSessionResult` with `language: Some("english")` and legacy JSON without `language` round-trip through `SessionRecord` (`Some("english")` and `None`).
   - `test_compute_achievements_filters_by_language_and_prevents_cross_language_stage_completion` (JS): English pass on Lesson 2 does not complete Arabic Stage 1 (which has Arabic Lesson 1 passed), and vice versa.
   - `test_compute_achievements_legacy_records_without_language_match_by_catalog_title_only` (JS): legacy record without `language` counts when `lesson_title` matches a title in the active language's catalog, and is ignored when `lesson_title` is from the other language or unknown.
3. **Browser-Mode Server Security (`tests/browser_server_tests.rs`)**:
   - `test_check_request_allowed_rejects_bad_or_missing_host_with_403`: missing `Host`, wrong port, or foreign host returns `Err(403)`.
   - `test_check_request_allowed_rejects_foreign_origin_with_403`: `Origin: https://evil.example` or `Origin: null` returns `Err(403)`, while `http://127.0.0.1:<port>`, `http://localhost:<port>`, or absent `Origin` passes.
   - `test_check_request_allowed_requires_token_on_all_api_routes`: `/api/profile`, `/api/ipc`, `/api/dictations` without `X-TT-Token` or with wrong token return `Err(403)`; static `/index.html` without token succeeds when `Host` is valid; `/api/bye?t=<token>` succeeds only for `/api/bye`.
   - `test_check_request_allowed_requires_json_content_type_on_post_ipc_with_415`: `POST /api/ipc` with `text/plain` or missing `Content-Type` returns `Err(415)`, while `application/json` and `application/json; charset=utf-8` return `Ok(())`.
   - `test_serve_connection_enforces_header_caps_and_check_request_allowed`: TCP test verifying >64 headers or >8 KiB header line returns HTTP `431` JSON error, unauthorized request returns HTTP `403` JSON error, and valid `/api/bye?t=<token>` schedules grace-period shutdown.
   - `test_bye_grace_period_cancelled_by_request_and_exits_on_silence`: verifies that `/api/bye` followed by a request before the grace deadline cancels shutdown (server stays up), while `/api/bye` followed by silence past the grace deadline exits the server.
4. **Persistence Coalescing & Save Failure Surfacing (`tests/user_ipc_tests.rs` & `tests/browser_server_tests.rs`)**:
   - `test_background_persistence_worker_saves_and_coalesces` (Rust): enqueues 10 rapid updates and asserts `worker.save_count() < 10` (and `>= 1`), failing if saves were synchronous.
   - `test_background_persistence_worker_logs_and_reports_save_failure` (Rust): forces `save_atomic` failure (e.g. target path is a directory), verifies `worker.last_save_error().is_some()` and `<data dir>/typing-tutor.log` contains the error message.
   - `test_browser_server_post_ipc_surfaces_save_failure_and_writes_log` (Rust): when saving fails or is blocked, `POST /api/ipc` returns error status/payload and writes `<data dir>/typing-tutor.log`.
5. **Dead Code Removal & Real Sound Playback Profile Tests (`tests/js/typing_core.test.js`)**:
   - `test_get_key_sound_profile_returns_sample_urls_gain_and_no_dead_oscillator_fields`: verifies `mechanical`, `typewriter`, `soft`, `mute`, and unknown fallback return exact `.wav` sample URLs and gains, sample files exist on disk, `waveform`/`frequency`/`envelope` are undefined, and `createAppendedSpanIndices` is removed.
6. **Scoring Rules: Unrounded Accuracy >= 90, Default Target 30, Certificate Target Text (`tests/js/typing_core.test.js` & `tests/js/certificate_core.test.js`)**:
   - `test_unrounded_accuracy_89_point_5_fails_pass_rule`: 179/200 keystrokes gives `accuracy = 89.5` in `calculateTypingMetrics`, and `isPassingSession({ net_wpm: 45, accuracy: 89.5 }, 30)` returns `false`.
   - `test_default_target_wpm_is_30_and_certificates_state_target`: verifies `isPassingSession({ net_wpm: 30, accuracy: 90 })` defaults to target `30`, and `certificateFor` outputs `"الهدف: 30 ك/د"` / `"Target: 30 WPM"`.
7. **Keyboard Layout Remapping, Windows Lam-Alef (`Unidentified` + `keypress`) & No Inline Analytics Certificate Handler (`tests/js/typing_core.test.js` & `tests/ui_integration_tests.rs`)**:
   - `test_resolve_input_key_for_exercise_remaps_arabic_and_english_layouts_and_digits`: tests Arabic-to-English remapping, English-to-Arabic remapping (including Shift and Lam-Alef), Digit0..Digit9 numeral matching, and invalid/empty inputs.
   - `test_unidentified_keyb_keypress_sequence_combines_lam_alef_ligatures_and_prevents_double_counting`: tests the exact Windows Arabic 101 sequence (`keydown Unidentified KeyB` + `keypress 'ل'` + `keypress 'ا'` → one `'لا'` ligature keystroke advancing 2 with +2/+2 stats; `Shift+B` with `'ل'` + `'آ'` → `'لآ'`, `'ل'` + `'إ'` → `'لإ'`, `'ل'` + `'أ'` → `'لأ'`; non-ligature multi-keypress → individual keystrokes; and normal printable `keydown` followed by its `keypress` counting once).
   - `test_ui_certificate_core_and_truthful_certificates_integrity` (updated): asserts `#btn-analytics-certificate` has no inline `onclick`, `currentChars.length !== currentText.length` is absent from `app.js`, and `assets/ui/sounds/README.md` lists all 7 `.wav` files as provided by the project owner.

---

## 4. Execution Steps (in Order)

1. Submit this plan via `maestro_checkpoint` and wait for `APPROVED`.
2. Create and switch to branch `feature/FEAT-18` from `main` (`57435fd`).
3. **Item 1 & 8 (Certificates & Scoring Rules)**:
   - Write failing tests in `tests/js/certificate_core.test.js` and `tests/js/typing_core.test.js` (Red).
   - Update `assets/ui/certificate-core.js`, `assets/ui/typing-core.js`, `assets/ui/app.js`, and `assets/ui/index.html` for single-session `best`, default target `30`, unrounded accuracy comparison, and `"الهدف: X ك/د"` on certificates (Green).
4. **Item 2 (Session Language)**:
   - Write failing Rust tests in `tests/ipc_profile_tests.rs` and JS tests in `tests/js/certificate_core.test.js` (Red).
   - Add `language: Option<String>` to `SessionRecord` and `IpcRequest::SaveSessionResult`, update `app.js` and `computeAchievements` language filtering (Green).
5. **Item 3, 4 & 5 (Browser-Mode Security, Lifetime, Save Error Surfacing & Worker Coalescing)**:
   - Write failing tests in `tests/browser_server_tests.rs` and `tests/user_ipc_tests.rs` (Red).
   - Add `getrandom = "0.3"` to `Cargo.toml`, implement `check_request_allowed`, header caps (`431`), token fragment launch URL, 30-minute idle timeout, `/api/bye` beacon, `<data dir>/typing-tutor.log` logging, `/api/save-status`, worker coalescing window + `save_count`, and UI error banner in `app.js` (Green).
6. **Item 6, 7, 9, 10 (Sounds README, Dead Code Removal, Text Version Counter, Remapping Tests & Event Listener)**:
   - Write failing tests in `tests/js/typing_core.test.js` and `tests/ui_integration_tests.rs` (Red).
   - Create `assets/ui/sounds/README.md`, remove dead sound/span fields from `typing-core.js`, extract `resolveInputKeyForExercise`, replace `currentChars.length !== currentText.length` with `currentTextVersion`, and bind `#btn-analytics-certificate` via `addEventListener` (Green).
7. Run full verification: `node --test tests/js`, `cargo build --release && cargo test --all-targets`, and `cargo clippy --all-targets`.
8. Update `feature_list.json` (`status: "passing"` with evidence, without setting `review`), `progress.md` (including reasons for modified/removed tests), and `session-handoff.md` ("How to try it").
9. Commit changes on `feature/FEAT-18` and write `.maestro/reports/task-009.done.md` as the very last step.
