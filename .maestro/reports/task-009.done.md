# Report 009

- Status: done
- Feature id: FEAT-18
- Branch and commits: `feature/FEAT-18` (`403034c` — `feat(FEAT-18): review fixes for certificate truthfulness, session language, browser security, and Arabic 101 KeyB ligatures`)
- Plan: `.maestro/plans/FEAT-18.md`, checkpoint `task-009-q1` answer: `APPROVED` with Notes A, B, C and Requirement 12 applied.

## Files changed
- `Cargo.toml` & `Cargo.lock` — Added `getrandom = "0.3"` for 128-bit OS CSPRNG browser launch tokens.
- `src/model/profile.rs` — Added `#[serde(default)] pub language: Option<String>` to `SessionRecord` and `RawRecord` custom deserializer.
- `src/ui/ipc.rs` — Added `#[serde(default)] language: Option<String>` to `IpcRequest::SaveSessionResult`; added `append_log_entry` writing to `<data dir>/typing-tutor.log`; updated `ProfilePersistenceWorker` with 15ms coalescing window, `save_count`, and `last_save_error` tracking.
- `src/ui/browser_server.rs` — Implemented pure `check_request_allowed(method, path, headers, token, port) -> Result<(), u16>`, `generate_browser_token()`, `should_exit_browser_server(state, startup_secs)`, 64-header and 8 KiB header-line caps (`431`), `/api/bye` with configurable grace period (`bye_grace_duration`, default 10s) cancelled by any subsequent request, 30-minute (`1800`s) idle timeout, `/api/save-status`, HTTP 500 JSON error and `typing-tutor.log` append on `POST /api/ipc` save failure, and `/index.html#t=<token>` launch URL.
- `src/ui/window.rs` — Wired `BrowserServerState::new(...)` with `generate_browser_token()`, added `/api/save-status` to the WebView `app://localhost` custom protocol handler, and logged blocked-save warnings to `typing-tutor.log`.
- `assets/ui/certificate-core.js` — Updated `computeAchievements(history, targetWpm, catalog, language)` to keep a single real passing session `best: { net_wpm, accuracy, date_iso }` (highest `net_wpm`, tie -> higher `accuracy`, tie -> earlier `date_iso`) plus `firstPassDate`, filter by `language` (matching legacy records without `language` strictly by exact catalog `lesson_title`), enforce default target WPM `30` and unrounded `accuracy >= 90`, and include `targetText` (`"الهدف: X ك/د"` / `"Target: X WPM"`) on all certificates.
- `assets/ui/typing-core.js` — Removed dead `waveform`, `frequency`, `duration`, `envelope` fields from `getKeySoundProfile` and removed `createAppendedSpanIndices`; kept `accuracy` unrounded in `applyKeystrokeStats` and `calculateTypingMetrics`; exported pure `resolveInputKeyForExercise`, `isControlOrModifierKey`, `shouldCollectKeypressForKeydown`, `combineCollectedKeypressChars`, and `collectKeyEventsToKeystrokes`.
- `assets/ui/app.js` — Replaced `currentChars.length !== currentText.length` check with `currentTextVersion` / `syncCurrentChars`; read `#t=<token>` into `browserLaunchToken` (cached in `sessionStorage` across reloads) and sent `X-TT-Token` on all `/api` fetches; wired `pagehide` `navigator.sendBeacon('/api/bye?t=...')`; surfaced save failures via non-blocking `#save-error-banner`; unified default target WPM to `30`; stored unrounded `accuracy` and `language` in `saveSessionResult`; updated `openCertificateModal` to render single-session `best.*`, `firstPassDate`, and `#cert-target-wpm`; wired `keydown`/`keypress`/`keyup` collection for Windows Arabic 101 `Unidentified` `KeyB` Lam-Alef ligatures; bound `#btn-analytics-certificate` via `addEventListener`.
- `assets/ui/index.html` — Updated default target WPM to `30`, added `#cert-target-wpm`, and removed inline `onclick` from `#btn-analytics-certificate`.
- `assets/ui/sounds/README.md` — Documented all 7 `.wav` sound files and stated they are provided by the project owner.
- `tests/js/certificate_core.test.js`, `tests/js/typing_core.test.js`, `tests/ui_integration_tests.rs`, `tests/ipc_profile_tests.rs`, `tests/browser_server_tests.rs`, `tests/user_ipc_tests.rs`, `tests/profile_tests.rs`, `tests/profile_store_tests.rs` — Added unit and integration tests for all FEAT-18 requirements.
- `feature_list.json`, `progress.md`, `session-handoff.md`, `.maestro/plans/FEAT-18.md` — Updated project tracking and handoff documentation.

## TDD evidence
- **Certificate single-session `best`, language filtering, legacy title matching, default target 30, unrounded accuracy >= 90 (`tests/js/certificate_core.test.js`)**:
  - **Red**: `node --test tests/js` -> `✖ test_compute_achievements_best_of_several_passes_and_failing_retry` (`Expected values to be strictly deep-equal: + actual - expected: l1.best is undefined`), `✖ test_compute_achievements_split_best_speed_and_best_accuracy_keeps_one_real_session`, `✖ test_compute_achievements_filters_by_language_and_prevents_cross_language_stage_completion`, `✖ test_compute_achievements_legacy_records_without_language_match_by_catalog_title_only`, `✖ test_default_target_wpm_is_30_and_unrounded_89_point_5_fails`.
  - **Green**: `node --test tests/js` -> `ℹ tests 71 | ℹ pass 71 | ℹ fail 0`.
- **Dead code removal, unrounded accuracy in stats/metrics, `resolveInputKeyForExercise`, and Windows Arabic 101 `Unidentified` `KeyB` + `keypress` Lam-Alef ligature combining (`tests/js/typing_core.test.js`)**:
  - **Red**: `node --test tests/js` -> `✖ test_create_appended_span_indices_removed_dead_code`, `✖ test_get_key_sound_profile_mechanical`, `✖ test_unrounded_accuracy_89_point_5_is_preserved_in_metrics_and_stats`, `✖ test_resolve_input_key_for_exercise_remaps_arabic_and_english_layouts_and_digits` (`TypeError: TypingCore.resolveInputKeyForExercise is not a function`), `✖ test_unidentified_keyb_keypress_sequence_combines_lam_alef_ligatures_and_prevents_double_counting` (`TypeError: TypingCore.shouldCollectKeypressForKeydown is not a function`).
  - **Green**: `node --test tests/js` -> `ℹ tests 71 | ℹ pass 71 | ℹ fail 0`.
- **UI integration checks (`tests/ui_integration_tests.rs`)**:
  - **Red**: `cargo test --test ui_integration_tests` -> `thread 'test_ui_certificate_core_and_truthful_certificates_integrity' panicked: index.html must include #cert-target-wpm for displaying certificate target speed`.
  - **Green**: `cargo test --test ui_integration_tests --test ui_api_urls_tests` -> `running 3 tests ... test result: ok. 3 passed; 0 failed` and `running 2 tests ... test result: ok. 2 passed; 0 failed`.
- **Rust `SessionRecord.language`, `check_request_allowed` security, header caps (`431`), `/api/bye` reload grace period, save error logging, and `ProfilePersistenceWorker` coalescing (`tests/ipc_profile_tests.rs`, `tests/browser_server_tests.rs`, `tests/user_ipc_tests.rs`)**:
  - **Red**: `cargo test --test ipc_profile_tests --test user_ipc_tests --test browser_server_tests` -> `error[E0432]: unresolved imports check_request_allowed, generate_browser_token, should_exit_browser_server`, `error[E0559]: variant IpcRequest::SaveSessionResult has no field named language`, `error[E0599]: no method named save_count / last_save_error found for struct ProfilePersistenceWorker`.
  - **Green**: `cargo test --test ipc_profile_tests --test user_ipc_tests --test browser_server_tests` -> `ipc_profile_tests`: 5 passed; `user_ipc_tests`: 3 passed; `browser_server_tests`: 11 passed (0 failed).

## Verification
| Command | Result (real output, shortened) |
|---|---|
| `node --test tests/js` | `ℹ tests 71 \| ℹ pass 71 \| ℹ fail 0 \| ℹ duration_ms 154.1401` |
| `cargo clippy --all-targets` | `Finished dev profile [unoptimized + debuginfo] target(s) in 34.22s` (0 errors, 0 warnings in FEAT-18 files) |
| `cmd /c "cargo build --release && cargo test --all-targets"` | `Finished release profile [optimized] target(s) in 9.95s` + 27 test suites: **138 passed, 0 failed** |

## Tests changed or removed
- `tests/js/certificate_core.test.js:159-211` (`test_compute_achievements_best_of_several_passes_and_failing_retry`): Updated per task-009 item 1 because the old test asserted independent `bestNetWpm` (from session 2) and `bestAccuracy` (from session 1) stitched across two different sessions. Replaced with assertions for `best: { net_wpm: 45, accuracy: 92, date_iso: '2026-11-02T10:00:00Z' }` and `firstPassDate: '2026-11-01T10:00:00Z'`, plus added `test_compute_achievements_split_best_speed_and_best_accuracy_keeps_one_real_session`.
- `tests/js/typing_core.test.js` (`test_get_key_sound_profile_*` and `test_create_appended_span_indices_*`): Updated per task-009 item 7 after removing unused `waveform`/`frequency`/`duration`/`envelope` fields and `createAppendedSpanIndices` so tests verify the actual sample playback fields (`sampleUrl`, `spaceSampleUrl`, `gain`, `mute`) and confirm dead code removal.

## Problems / assumptions
- None. All blocking, should-fix, and Reviewer Notes (A, B, C, and Requirement 12) have been implemented and verified.
