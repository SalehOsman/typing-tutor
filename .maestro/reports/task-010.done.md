# Report task-010

- Status: done
- Feature id: FEAT-18
- Branch and commits: `feature/FEAT-18` (commit `ae72625`)
- Plan: `.maestro/plans/FEAT-18.md`, checkpoint answer: APPROVED (depth: full)

## Files changed
- `assets/ui/typing-core.js`: Wrapped in strict IIFE exporting `window.TypingCore` / `module.exports`. Added `createKeyEventCollector()` stateful collector and made `collectKeyEventsToKeystrokes` delegate to it. Preserved unrounded `grossWpm` and `netWpm` in `calculateTypingMetrics`.
- `assets/ui/dictation-core.js`: Wrapped in strict IIFE exporting `window.DictationCore` / `module.exports`.
- `assets/ui/certificate-core.js`: Wrapped in strict IIFE exporting `window.CertificateCore` / `module.exports`. Removed dead duplicate `netWpm`/`accuracy` fallbacks.
- `assets/ui/app.js`: Removed duplicate top-level constants (`KEY_LABELS_ENGLISH`, `KEY_LABELS_ARABIC`, `resolveInputKeyForExercise`) and delegated to `TypingCore.*`. Stripped `#t=` token fragment via `window.history.replaceState`. Driven `TypingCore.createKeyEventCollector()` in `setupKeyboardListener` without short timers or state machine duplication. Handled unified `{ ok: false, error }` shape in `sendIpc` and `checkBackendSaveStatus`. Preserved unrounded metrics for pass comparisons and removed dead fallbacks.
- `src/ui/ipc.rs`: Added `pub fn format_save_status_json(last_error: Option<&str>) -> String` producing `{ "ok": bool, "error": Option<String> }`.
- `src/ui/browser_server.rs`: Added `constant_time_eq`, `generate_browser_token_with`, fail-closed `generate_browser_token() -> Result<String, String>`, unified error responses using `format_save_status_json`, and fail-closed check in `run_browser_fallback`.
- `src/ui/window.rs`: Used `format_save_status_json` for `/api/save-status` and handled fail-closed browser token generation when entering browser fallback.
- `tests/js/scripts_load_together.test.js`: Added single-context script loader executing all `<script src>` files from `index.html` in order, testing DOMContentLoaded, hash stripping, Rust error JSON fixture banner display, live 100ms-delayed Lam-Alef event handling, and dead fallback absence.
- `tests/js/typing_core.test.js`: Added tests for `createKeyEventCollector` sequences, stray keypresses, and unrounded `29.5` WPM metric retention.
- `tests/js/certificate_core.test.js`: Added tests for unrounded `net_wpm: 29.5` failing target `30` in `isPassingSession`.
- `tests/browser_server_tests.rs`: Added tests for `constant_time_eq`, fail-closed `generate_browser_token_with`, unified JSON output on `/api/save-status` and `/api/ipc`, and socket-level TCP tests.
- `tests/ui_integration_tests.rs`: Updated assertions to verify `typing-core.js` implements `createKeyEventCollector`, `shouldCollectKeypressForKeydown`, and `combineCollectedKeypressChars` while `app.js` drives `createKeyEventCollector`.
- `feature_list.json`: Updated verification evidence for FEAT-18.
- `progress.md`: Appended comprehensive execution log and test change rationale.
- `session-handoff.md`: Updated verification section and manual check instructions.

## TDD evidence
- **Behavior 1: Single-Context Combined Script Loading (Finding 1, Blocking)**
  - Test: `test_all_index_html_scripts_load_in_single_vm_context_without_collision` in `tests/js/scripts_load_together.test.js`.
  - Red: `SyntaxError: Identifier 'KEY_LABELS_ENGLISH' has already been declared` thrown when loading `app.js` after `typing-core.js`.
  - Green: All 4 scripts load and execute in order in one VM context with DOMContentLoaded triggered; `TypingCore`, `DictationCore`, `CertificateCore`, `handleKeystroke`, `resetExerciseState`, and `cursor` exist and initialize to 0 without errors.
- **Behavior 2: Unified Save-Status & IPC Error Shape (Finding 2, Should-Fix)**
  - Tests: `test_save_status_and_ipc_error_produce_unified_json_shape` in `tests/browser_server_tests.rs` & `test_save_error_banner_appears_on_rust_save_status_and_ipc_error_fixture` in `tests/js/scripts_load_together.test.js`.
  - Red: Compiler error `unresolved import format_save_status_json`; banner in `app.js` checked `status.ok === false && status.error` while servers returned `{ last_error }`.
  - Green: Rust produces exact JSON `{"error":null,"ok":true}` and `{"error":"...","ok":false}`; JS feeds exact Rust fixture and `#save-error-banner` displays with text matching the disk write failure.
- **Behavior 3 & 4: Stateful Lam-Alef Collector & 100ms Delayed Keypress (Findings 3 & 4, Should-Fix)**
  - Tests: `test_stateful_key_event_collector_sequences_and_stray_keypress` in `tests/js/typing_core.test.js` & `test_stateful_key_event_collector_with_100ms_gap_and_live_app_listeners` in `tests/js/scripts_load_together.test.js`.
  - Red: `createKeyEventCollector` was undefined; 25ms timer dropped delayed keypress events.
  - Green: Handled `Unidentified/KeyB` + `keypress ل` + `keypress ا` -> one `لا` (+2/+2 stats), `Shift+B` -> `لآ`, normal letter keydown+keypress counted once, stray single-char keypress counted once, and live listeners with 100ms delay between events successfully completed ligature.
- **Behavior 5: Fail-Closed Browser Token Generation (Finding 5, Should-Fix)**
  - Test: `test_generate_browser_token_fails_closed_when_rng_fails` in `tests/browser_server_tests.rs`.
  - Red: Token fell back to `nanos ^ pid` on RNG failure; `generate_browser_token` returned bare `String`.
  - Green: `generate_browser_token_with` with failing closure returns `Err` explaining CSPRNG failure without fallback; `run_browser_fallback` returns `Err` when token length < 32.
- **Behavior 6: Socket-Level TCP Security Cases (Finding 6, Should-Fix)**
  - Test: `test_socket_level_host_origin_content_type_and_valid_requests` in `tests/browser_server_tests.rs`.
  - Red: Foreign Host / Origin / Content-Type raw socket checks were not covered in integration tests.
  - Green: Raw `TcpStream` verified: foreign Host on `/index.html` -> 403; foreign Origin on `/api/dictations` -> 403; `POST /api/ipc` with `text/plain` -> 415; valid requests -> 200.
- **Behavior 7–10: Token Hash Stripping, Constant-Time Compare, Unrounded WPM, Dead Fallbacks**
  - Tests: `test_init_browser_launch_token_strips_hash_with_history_replace_state`, `test_constant_time_eq_matches_and_mismatches`, `test_unrounded_net_wpm_29_point_5_is_preserved_in_metrics`, `test_default_target_wpm_is_30_and_unrounded_89_point_5_or_29_point_5_wpm_fails`, and `test_app_js_has_no_dead_netwpm_or_accuracy_fallbacks_and_no_second_collector_copy`.
  - Red: Token persisted in URL hash; token compared with `==`; net WPM rounded to integer before pass evaluation (29.5 passed 30); dead fallbacks present.
  - Green: `history.replaceState` strips `#t=`; `constant_time_eq` evaluates tokens; 29.5 strictly fails target 30; dead fallbacks removed.

## Verification
| Command | Result (real output, shortened) |
|---|---|
| `cargo build --release` | `Finished release profile [optimized] target(s) in 21.13s` (0 errors) |
| `cargo test --all-targets` | `147 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 14.89s` across 27 suites |
| `cargo clippy --all-targets` | `Finished dev profile [unoptimized + debuginfo] in 15.70s` (0 errors, 15 warnings, 0 new warnings) |
| `node --test tests/js` | `tests 73, pass 73, fail 0` |
| Manual Check: Real WebView2 via CDP with isolated temp `APPDATA`/`LOCALAPPDATA` | `target/release/typing-tutor.exe` launched; connected via CDP port 9333: `Console errors recorded count: 0`; globals `TypingCore`, `DictationCore`, `CertificateCore`, `handleKeystroke`, `resetExerciseState` confirmed healthy; typed all 95 characters of Lesson 1: `{ typedCount: 95, finalCursor: 95, textLength: 95, isCompleted: true, summaryModalVisible: true }` |

## Tests changed or removed
- `tests/ui_integration_tests.rs`: Updated assertions from checking duplicate `shouldCollectKeypressForKeydown` / `combineCollectedKeypressChars` in `app.js` to verifying that `typing-core.js` exports `createKeyEventCollector`, `shouldCollectKeypressForKeydown`, and `combineCollectedKeypressChars` while `app.js` drives `createKeyEventCollector` directly (recorded in `progress.md` per executor rules).

## Problems / assumptions
- None. All 10 findings from `.maestro/reviews/FEAT-18-round-1.md` are resolved, verified by automated unit/integration tests and verified in live WebView2.
