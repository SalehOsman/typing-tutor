# Plan: FEAT-15 Round 1 Fixes — XSS, Store Safety, Recorder Lifecycle

## Context & Objectives
Task 006 resolves all 12 findings from `.maestro/reviews/FEAT-15-round-1.md` for feature `FEAT-15`.
Goals:
1. Prevent XSS: Eliminate unescaped user-controlled HTML string interpolations and dynamic `onclick` attributes; introduce tested pure `escapeHtml`; enforce strict Content-Security-Policy (CSP) meta tag with only app origin.
2. Store Safety: Handle `DictationStore::open` errors safely (read I/O error -> non-quarantining read-only mode; parse error -> quarantine or read-only fallback); validate `id` and `file_name` against traversal/tampering; save index before deleting audio file; format true ISO 8601 UTC timestamps.
3. Protocol Safety: Generate all route error responses via `serde_json::json!`; remove redundant CORS headers and OPTIONS preflight branch.
4. Microphone & Audio Lifecycle: Stop media stream tracks on all exit paths (close modal, reset, stop, constructor/runtime errors, auto-stop); provide granular error messages; revoke preview object URLs.
5. Migration & Core Logic: Non-blocking notice for permanently rejected legacy entries (4xx) without silent infinite retries; pure validator error codes mapped in UI; preset language select; fix inline style; robust JS test execution via `CARGO_MANIFEST_DIR`.

## Approach & Rejected Alternative

### Chosen Approach
- **Pure Escaping & Event Delegation**: Implement a lightweight, pure `escapeHtml` function in `assets/ui/dictation-core.js` escaping `&`, `<`, `>`, `"`, and `'`. Replace dynamic `onclick="func('${userStr}')"` across trainee names, custom articles, and dictations with `data-*` attributes (`data-id`, `data-name`, `data-cat-key`, `data-cat-idx`) and event listeners/delegation.
- **CSP Meta Tag**: Add `<meta http-equiv="Content-Security-Policy" content="default-src 'self' app:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' app:; media-src 'self' blob: app:; connect-src 'self' app:;">` to `assets/ui/index.html`. We retain `'unsafe-inline'` strictly for pre-existing static button handlers and inline styles in `index.html`, eliminating all inline handlers for user data.
- **DictationStore Read-Only State**: Add `read_only: bool` to `DictationStore`. In `open()`, distinction is strictly enforced: `NotFound` -> writable empty store; transient read I/O errors -> empty store with `read_only = true` (no quarantine); parse errors -> attempt quarantine, and if rename fails, set `read_only = true`. `add` and `delete` check `read_only` and return clear errors mapped to 500 JSON.
- **Safe Delete Order & Validation**: In `DictationStore::open()`, validate `id` (`^[a-z0-9_]+$`) and `file_name` (`^[a-z0-9_]+\.(wav|mp3|ogg|webm)$`), dropping and logging any invalid entries. In `DictationStore::delete()`, persist index change first; only after index save succeeds, remove the physical file.
- **True ISO 8601 UTC**: Use `current_timestamp_iso()` formatting `YYYY-MM-DDTHH:MM:SSZ` in `src/dictations.rs`.
- **JSON Error Safety**: In `src/ui/window.rs`, construct error responses using `serde_json::json!({ "error": ... })` and remove `Access-Control-Allow-*` headers and `OPTIONS` routing.
- **Mic Stream Lifecycle & URL Revocation**: Store `activeMicStream` and `currentPreviewUrl`. Stop tracks on close modal, cancel, reset, recorder error, and 10-minute timeout. Revoke blob URLs when resetting, re-recording, or saving. Map mic errors to specific Arabic messages.
- **Validator Error Codes & Migration Notice**: `validateDictationInput` returns `{ valid: false, code: 'ERR_...' }`. `migrateLegacyDictations` separates permanent 4xx failures, shows a non-blocking banner notice with failed titles, and retries only on 5xx/network errors.

### Rejected Alternative
- **External Sanitizer (DOMPurify) & CORS Middleware**:
  - *Reason for Rejection*: Adding heavy external npm packages or polyfills violates the offline, self-contained desktop philosophy and introduces unnecessary runtime overhead. Simple 5-character escaping combined with DOM `textContent` and `data-*` event binding completely neutralizes injection vectors. Furthermore, wry custom protocols (`app://localhost/`) have no cross-origin exposure, making CORS headers redundant overhead.

---

## Files to Create or Change

1. `assets/ui/dictation-core.js`:
   - Add and export `escapeHtml(str)`.
   - Update `validateDictationInput` to return error codes (`ERR_TITLE_TOO_SHORT`, `ERR_TEXT_TOO_SHORT`, `ERR_INVALID_LANGUAGE`, `ERR_AUDIO_TOO_LARGE`).
   - Harden `decodeDataUrlToUint8Array` to gracefully handle `atob` failures and malformed URLs.
2. `tests/js/dictation_core.test.js`:
   - Add tests for `escapeHtml` covering `<`, `>`, `&`, `"`, `'`, null, undefined, numbers.
   - Update `validateDictationInput` tests to assert specific error codes.
   - Add test for `atob` decoding path without `Buffer` including malformed base64 URL.
   - Add test for `removeMigratedDictation` matching on `legacy_id`.
3. `assets/ui/index.html`:
   - Add Content-Security-Policy `<meta>` tag in `<head>`.
   - Fix duplicate `display` style on `#dictation-record-preview-container` (Finding 11).
4. `assets/ui/app.js`:
   - Fix empty state button in `populateDictationDropdown`: call `openSettingsModal('dictations')` (Finding 1).
   - Eliminate dynamic interpolated `onclick` attributes across `renderTraineesManagementList`, `populateArticlesDropdown`, `renderCustomArticlesList`, `populateDictationDropdown`, and `renderCustomDictationsList`; bind via `data-*` attributes and event listeners / delegation (Finding 2).
   - Use `escapeHtml` / `textContent` for user-controlled strings (trainee names, article titles/categories, dictation titles, session history titles).
   - Presets `#select-custom-dictation-lang` to active training language when settings tab opens (Finding 10).
   - Implement complete microphone stream tracking (`activeMicStream`), stopping tracks on `closeSettingsModal`, `mediaRecorder.onerror`, constructor error, reset, and stop (Finding 8).
   - Provide distinct error messages for NotSupported, PermissionDenied, NotFound, and Constructor/MIME errors (Finding 8).
   - Revoke preview blob URLs on reset, re-record, and successful save (Finding 8).
   - Update `saveCustomDictation` to map validator error codes to bilingual user messages (Finding 10).
   - Update `migrateLegacyDictations` to avoid infinite retries on 4xx, retain items with non-blocking notice for permanent failures, and retry only on 5xx/network errors (Finding 9).
5. `src/storage.rs` or `src/time_utils.rs`:
   - Expose public `current_timestamp_iso() -> String` shared between IPC and dictation store (Finding 6).
6. `src/dictations.rs`:
   - Add `read_only: bool` to `DictationStore` and `is_read_only(&self) -> bool`.
   - Update `open()`: `NotFound` -> writable; read I/O error -> non-quarantine read-only; parse error -> quarantine, set read-only if rename fails (Finding 3).
   - In `open()`, validate `id` (`^[a-z0-9_]+$`) and `file_name` (`^[a-z0-9_]+\.(wav|mp3|ogg|webm)$`), dropping and logging invalid entries (Finding 4).
   - In `delete()`, save index atomically first; only delete audio file from disk after index save succeeds; restore entry if save fails (Finding 5).
   - In `add` / `add_with_legacy_id`, use `current_timestamp_iso()` producing true ISO 8601 UTC (Finding 6).
   - Return `DictationError::ReadOnly` on `add` and `io::Error(ErrorKind::PermissionDenied)` on `delete` when `read_only` is true (Finding 3).
7. `src/ui/window.rs`:
   - Replace all `format!` JSON error strings in `handle_dictation_route` with `serde_json::json!` (Finding 7).
   - Drop `Access-Control-Allow-*` headers from JSON and audio responses; remove `OPTIONS` branch (Finding 7).
   - Map `DictationError::ReadOnly` and read-only delete errors to 500 JSON with informative messages (Finding 3).
8. `tests/js_tests.rs`:
   - Use `env!("CARGO_MANIFEST_DIR")` with `.current_dir(manifest_dir)` (Finding 12).
9. `tests/dictation_store_tests.rs`:
   - Add test: `test_dictation_store_open_read_io_error_opens_read_only_without_quarantine`.
   - Add test: `test_dictation_store_open_parse_error_quarantine_failure_opens_read_only`.
   - Add test: `test_dictation_store_read_only_refuses_add_and_delete`.
   - Add test: `test_dictation_store_drops_invalid_id_and_file_name_on_load`.
   - Add test: `test_dictation_store_delete_failure_on_index_save_preserves_audio_file`.
   - Add test: `test_dictation_store_created_at_is_iso8601`.
10. `tests/dictation_route_tests.rs`:
    - Add test: `test_route_read_only_store_returns_500_json`.
    - Add test: `test_route_no_cors_headers_and_no_options_support`.
    - Add test: `test_route_errors_are_valid_json_with_special_chars`.
11. `tests/ui_security_tests.rs`:
    - Add static/integration test verifying `openSettingsModal` exists in `app.js` and no references to `openSettings('dictations')` remain.
    - Verify CSP meta tag exists in `index.html`.

---

## Test List (Requirement & Error Paths, Named)

### JS Core Tests (`tests/js/dictation_core.test.js`)
1. `test_escape_html_replaces_all_dangerous_characters`: verifies `<`, `>`, `&`, `"`, `'` are properly escaped.
2. `test_escape_html_handles_empty_null_numbers`: verifies non-string / null / undefined inputs are safely handled.
3. `test_validate_dictation_input_returns_error_codes`: verifies validator returns `{ valid: false, code: 'ERR_...' }` for short title, short text, bad language, oversize.
4. `test_decode_data_url_atob_fallback_without_buffer`: verifies base64 decoding works via `atob` when `Buffer` is disabled.
5. `test_decode_data_url_malformed_url_returns_empty_safely`: verifies malformed data URL does not throw uncaught error and returns empty array.
6. `test_remove_migrated_dictation_by_legacy_id`: verifies filtering out entry by `legacy_id` when `id` differs.

### Rust Dictation Store Tests (`tests/dictation_store_tests.rs`)
7. `test_dictation_store_open_read_io_error_opens_read_only_without_quarantine`: locks `index.json` with exclusive share mode 0, verifies store opens with `is_read_only() == true`, no quarantine file created.
8. `test_dictation_store_open_parse_error_quarantine_failure_opens_read_only`: corrupt `index.json` locked against rename with `FILE_SHARE_READ`, verifies store opens read-only.
9. `test_dictation_store_read_only_refuses_add_and_delete`: verifies calling `add` returns `DictationError::ReadOnly` and `delete` returns error when store is read-only.
10. `test_dictation_store_drops_invalid_id_and_file_name_on_load`: tampered `index.json` with `../outside.wav` and `invalid/id` entries drops them from `.list()` and `.audio_path()`.
11. `test_dictation_store_delete_failure_on_index_save_preserves_audio_file`: index replacement blocked by locked `index.json`, verifies audio file is not deleted and entry is restored in store.
12. `test_dictation_store_created_at_is_iso8601`: verifies `created_at` field adheres strictly to `YYYY-MM-DDTHH:MM:SSZ` regex.

### Rust Protocol Route Tests (`tests/dictation_route_tests.rs`)
13. `test_route_read_only_store_returns_500_json`: verifies POST/DELETE to a read-only store returns status 500 with clean JSON error.
14. `test_route_no_cors_headers_and_options_returns_405_or_not_found`: verifies responses lack `Access-Control-Allow-*` and OPTIONS is not allowed.
15. `test_route_errors_are_valid_json_with_special_chars`: verifies error messages with quotes or backslashes parse as valid JSON.

### UI & Security Tests (`tests/ui_security_tests.rs`)
16. `test_open_settings_modal_handler_exists_and_no_stale_open_settings`: asserts `app.js` defines `function openSettingsModal` and contains 0 calls to `openSettings(`.
17. `test_index_html_contains_strict_csp_meta_tag`: asserts `index.html` has CSP `<meta>` restricting origins to `'self'` and `app:`.

---

## Steps in Order (TDD Lifecycle)

1. **Phase 1: JS Core & Tests (Findings 1, 2, 9, 10, 11, 12)**:
   - Update `tests/js_tests.rs` to use `CARGO_MANIFEST_DIR`.
   - Write failing JS tests in `tests/js/dictation_core.test.js` (red).
   - Implement `escapeHtml`, error codes in `validateDictationInput`, robust `decodeDataUrlToUint8Array` in `assets/ui/dictation-core.js` (green).
   - Fix inline duplicate display in `assets/ui/index.html`.
   - Add CSP `<meta>` tag to `assets/ui/index.html`.
   - Fix `openSettingsModal('dictations')` in `assets/ui/app.js`.
   - Refactor `app.js` event listeners: replace all unescaped dynamic `onclick` attributes with `data-*` and event listeners.
   - Wire validator error code mapping and preset training language select in `app.js`.
   - Wire migration permanent 4xx handling and non-blocking notice.
   - Implement mic stream tracking (`activeMicStream`), exit track stops, granular error messages, and URL revocation.
   - Write `tests/ui_security_tests.rs` and verify all JS and UI security tests pass.

2. **Phase 2: Rust Store & Time Helpers (Findings 3, 4, 5, 6)**:
   - Expose `current_timestamp_iso()` in `src/storage.rs` or shared module.
   - Write failing tests in `tests/dictation_store_tests.rs` (red) for read I/O error, quarantine failure, read-only add/delete, id/file_name validation, delete ordering, ISO 8601 timestamp.
   - Implement changes in `src/dictations.rs` (green).
   - Run `cargo test --test dictation_store_tests`.

3. **Phase 3: Rust Route Protocol (Finding 7)**:
   - Write failing tests in `tests/dictation_route_tests.rs` (red) for read-only 500 JSON, JSON error escape, and removed CORS.
   - Update `src/ui/window.rs` to use `serde_json::json!`, remove CORS headers and OPTIONS handler (green).
   - Run `cargo test --test dictation_route_tests`.

4. **Phase 4: Full Verification & Manual Try-It**:
   - Run `cargo test --all-targets`.
   - Run `cargo build --release`.
   - Run manual check with isolated `APPDATA`/`LOCALAPPDATA` testing UI, upload, deletion, mic recording.
   - Update `feature_list.json`, `progress.md`, `session-handoff.md`.
   - Write `.maestro/reports/task-006.done.md` as the very last step.
