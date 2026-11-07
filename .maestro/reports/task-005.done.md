# Report task-005

- Status: done
- Feature id: FEAT-15 (covers backlog item GAP-05 plus user decision)
- Branch and commits: `feature/FEAT-15`, commit `7e8bc8f` (feat(FEAT-15): user-only audio dictations on disk with microphone recording)
- Plan: `.maestro/plans/FEAT-15.md`, checkpoint answer: APPROVED (full review depth, with 6 implementation notes applied)

## Files changed
- `src/dictations.rs` (created): `DictationStore`, `DictationEntry`, `DictationError`, `MAX_AUDIO_BYTES`, magic-byte detection, atomic index persistence, corrupt quarantine, migration deduplication.
- `src/lib.rs` (modified): exported `pub mod dictations;`.
- `src/ui/window.rs` (modified): custom protocol request handler for `/api/dictations` (`GET`, `POST`, `DELETE`, `audio` streaming) with 4-byte big-endian framing, matched before static assets; `handle_dictation_route` pure function.
- `assets/ui/dictation-core.js` (created): pure business logic (`detectLanguageFromText`, `validateDictationInput`, `filterDictationsByLanguage`, `getPendingMigrations`, `removeMigratedDictation`, `decodeDataUrlToUint8Array`, `encodeDictationPayload`).
- `assets/ui/index.html` (modified): removed static dictation items, loaded `dictation-core.js`, added in-app microphone recorder UI with live timer and audio preview.
- `assets/ui/app.js` (modified): removed built-in dictations (`ARABIC_DICTATIONS`, `ENGLISH_DICTATIONS`, `DICTATIONS`, `ARBDICT*`/`ENGDICT*`), wired dynamic dropdown, in-app recording, audio preview, and startup `localStorage` migration.
- `assets/ui/style.css` (modified): added styling for recorder container, mode pills, and pulsing record dot.
- `src/assets/loader.rs` (modified): removed `get_dictations` and `Dictation` import.
- `src/model/mod.rs` (modified): removed `pub mod dictation;`.
- `src/model/dictation.rs` (deleted): legacy built-in model removed.
- `assets/dictations/dictations.json` (deleted): legacy built-in dictation data removed.
- `assets/ui/audio/*.WAV` (deleted): legacy git-ignored audio files removed.
- `.gitignore` (modified): removed legacy audio file patterns.
- `tests/asset_loader_tests.rs` (modified): removed `test_load_dictations`.
- `tests/dictation_store_tests.rs` (created): 20 tests covering store CRUD, magic byte sniffers, quarantine, and validation.
- `tests/dictation_route_tests.rs` (created): 15 tests covering protocol routes, error codes, and binary framing.
- `tests/js/dictation_core.test.js` (created): 12 tests for pure JS logic in Node's built-in test runner.
- `tests/js/index.js` (created): Node.js runner test suite entry point.
- `tests/js_tests.rs` (created): Rust cargo test integration executing `node --test tests/js`.
- `feature_list.json` (modified): added `FEAT-15` as passing and updated `GAP-05` to passing.
- `progress.md` (modified): logged feature architecture, test changes, and decisions.
- `session-handoff.md` (modified): added FEAT-15 summary and step-by-step "How to try it" instructions.

## TDD evidence

### 1. Behavior: Rust DictationStore Disk Storage (`src/dictations.rs`)
- **Test name**: `tests/dictation_store_tests.rs`
- **Red output**:
```text
error[E0432]: unresolved import `typing_tutor::dictations`
 --> tests\dictation_store_tests.rs:4:19
  |
4 | use typing_tutor::dictations::{DictationError, DictationStore, MAX_AUDIO_BYTES};
  |                   ^^^^^^^^^^ could not find `dictations` in `typing_tutor`
error: could not compile `typing-tutor` (test "dictation_store_tests") due to 1 previous error
```
- **Green output**:
```text
running 20 tests
test test_dictation_store_delete_unknown_returns_false ... ok
test test_dictation_store_corrupted_index_quarantine ... ok
test test_dictation_store_atomic_index_persistence ... ok
test test_dictation_store_audio_path_known_and_unknown ... ok
test test_dictation_store_detects_wav ... ok
test test_dictation_store_id_charset_is_safe ... ok
test test_dictation_store_detects_webm ... ok
test test_dictation_store_detects_mp3_id3 ... ok
test test_dictation_store_detects_ogg ... ok
test test_dictation_store_delete_removes_entry_and_audio_file ... ok
test test_dictation_store_detects_mp3_sync ... ok
test test_dictation_store_add_and_list_newest_first ... ok
test test_dictation_store_migration_deduplication ... ok
test test_dictation_store_normalises_language_to_lowercase ... ok
test test_dictation_store_open_empty_dir ... ok
test test_dictation_store_rejects_invalid_language ... ok
test test_dictation_store_rejects_short_text ... ok
test test_dictation_store_rejects_short_title ... ok
test test_dictation_store_rejects_unsupported_audio ... ok
test test_dictation_store_rejects_too_large_audio ... ok

test result: ok. 20 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.17s
```

### 2. Behavior: Transport Protocol Routes & Binary Framing (`src/ui/window.rs`)
- **Test name**: `tests/dictation_route_tests.rs`
- **Red output**:
```text
error[E0432]: unresolved import `typing_tutor::ui::window::handle_dictation_route`
 --> tests\dictation_route_tests.rs:6:5
  |
6 | use typing_tutor::ui::window::handle_dictation_route;
  |     ^^^^^^^^^^^^^^^^^^^^^^^^^^----------------------
  |                               |
  |                               no `handle_dictation_route` in `ui::window`
error: could not compile `typing-tutor` (test "dictation_route_tests") due to 1 previous error
```
- **Green output**:
```text
running 15 tests
test test_route_post_dictation_body_too_short ... ok
test test_route_post_dictation_invalid_input ... ok
test test_route_post_dictation_invalid_json_meta ... ok
test test_route_server_error_when_store_fails ... ok
test test_route_post_dictation_meta_len_exceeds_64k ... ok
test test_route_post_dictation_meta_len_zero ... ok
test test_route_post_dictation_truncated_body ... ok
test test_route_post_dictation_unsupported_audio ... ok
test test_route_get_audio_stream_success_and_not_found ... ok
test test_route_get_dictations_empty_and_populated ... ok
test test_route_delete_dictation_success_and_not_found ... ok
test test_route_post_dictation_success ... ok
test test_route_unknown_api_path_returns_404 ... ok
test test_route_unsupported_method_returns_405 ... ok
test test_route_post_dictation_too_large ... ok

test result: ok. 15 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.12s
```

### 3. Behavior: JavaScript Logic & Node.js Test Runner (`assets/ui/dictation-core.js`)
- **Test name**: `tests/js/dictation_core.test.js` / `tests/js_tests.rs`
- **Red output**:
```text
Error: Cannot find module '../../assets/ui/dictation-core.js'
    at Module._resolveFilename (node:internal/modules/cjs/loader:1564:15)
    at require (node:internal/modules/helpers:157:16)
    at Object.<anonymous> (F:\arabictyping\tests\js\dictation_core.test.js:12:5)
thread 'test_run_node_js_test_suite' panicked at tests\js_tests.rs:18:5:
Node.js test suite failed
```
- **Green output**:
```text
running 1 test
test test_run_node_js_test_suite ... ok

test result: ok. 1 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.21s
```
Direct Node execution (`node --test tests/js`):
```text
✔ detectLanguageFromText detects Arabic correctly (1.1632ms)
✔ detectLanguageFromText detects English correctly (0.929ms)
✔ validateDictationInput accepts valid input (0.235ms)
✔ validateDictationInput rejects short title (0.1956ms)
✔ validateDictationInput rejects short text (0.1569ms)
✔ validateDictationInput rejects invalid language (0.1235ms)
✔ validateDictationInput rejects files larger than 20MB (0.1342ms)
✔ filterDictationsByLanguage filters properly (0.1771ms)
✔ getPendingMigrations detects language when missing and maps legacy id (0.2711ms)
✔ removeMigratedDictation removes item by id (0.3209ms)
✔ decodeDataUrlToUint8Array decodes base64 payload (0.2129ms)
✔ encodeDictationPayload frames 4-byte length + JSON + audio (0.8906ms)
ℹ tests 12
ℹ suites 0
ℹ pass 12
ℹ fail 0
```

## Verification

| Command | Result (real output, shortened) |
|---|---|
| `cargo build --release` | `Finished release profile [optimized] target(s) in 0.51s` |
| `cargo test --all-targets` | `All 25 test suites passed: 111 passed; 0 failed; 0 ignored; finished in 0.88s` |
| `node --test tests/js` | `12 passed; 0 failed; duration_ms 126.66ms` |
| `cargo test --test rebranding_tests` | `test_rebranding_no_sakhr_in_ui ... ok; test_rebranding_no_legacy_brand_names ... ok` |

## Tests changed or removed
- `tests/asset_loader_tests.rs::test_load_dictations`: Removed because the user decision removed all legacy built-in dictation texts and audio files from the project.

## Problems / assumptions
- In Evergreen WebView2 on Windows, calling `navigator.mediaDevices.getUserMedia` requires user microphone permission. If denied or if no microphone device is connected, the UI catches the error and renders an informative alert message in Arabic while keeping file upload available.
- Binary length prefix framing was pinned to single layout: 4-byte big-endian `u32` length prefix + UTF-8 JSON metadata + raw audio bytes, with validation: `0 < meta_len <= 64KiB` and `meta_len + 4 <= body.len()`.
- Migration retains `legacy_id` on disk to ensure idempotence during startup migrations.
