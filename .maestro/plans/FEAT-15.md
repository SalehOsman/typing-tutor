# Plan: FEAT-15 - User-only audio dictations stored on disk, with microphone recording

## 1. Approach & Rejected Alternatives

### A. Removal of Built-In Dictations
- **Approach**:
  - Delete `assets/dictations/dictations.json` and local audio files in `assets/ui/audio/`.
  - Remove legacy audio patterns (`/assets/ui/audio/*.WAV`, `/assets/ui/audio/*.wav`) from `.gitignore`.
  - Delete `src/model/dictation.rs` and remove `pub mod dictation;` from `src/model/mod.rs`.
  - Remove `get_dictations` method and `use crate::model::dictation::Dictation;` from `src/assets/loader.rs`.
  - Delete static dropdown items in `assets/ui/index.html` under `#dropdown-dictation`.
  - In `assets/ui/app.js`, delete `ARABIC_DICTATIONS`, `ENGLISH_DICTATIONS`, `DICTATIONS`, and all `ARBDICT*`/`ENGDICT*` fallback references.
  - In `tests/asset_loader_tests.rs`, remove `test_load_dictations` and document the user decision in `progress.md`.
  - Preserve `ExerciseType::Dictation` in `src/model/profile.rs` for backward compatibility with existing profile history records.
- **Rejected Alternative**: Retaining built-in dictation records with silent audio or stub text.
  - *Reason*: User explicitly decided that no built-in dictations or legacy text/audio assets should ship with the app.

### B. Storage on Disk (`src/dictations.rs` & `src/lib.rs`)
- **Approach**:
  - Implement `DictationEntry`, `DictationError`, `MAX_AUDIO_BYTES`, and `DictationStore` in `src/dictations.rs`.
  - Expose `pub mod dictations;` in `src/lib.rs`.
  - Dictations are saved in `<data_dir>/dictations/`: audio files named `<id>.<ext>` and metadata in `index.json`.
  - Atomic persistence: `index.json` is written via unique temporary file `.<index_name>.tmp.<pid>.<nanos>` with `file.sync_all()` and atomic replace (`fs::rename`).
  - Audio format sniffed strictly from magic bytes:
    - WAV: `RIFF` prefix + `WAVE` format at offset 8 (`audio/wav`, `.wav`)
    - MP3: `ID3` tag or MPEG frame sync `[0xFF, (b & 0xE0) == 0xE0]` (`audio/mpeg`, `.mp3`)
    - OGG: `OggS` prefix (`audio/ogg`, `.ogg`)
    - WebM/Matroska: `[0x1A, 0x45, 0xDF, 0xA3]` prefix (`audio/webm`, `.webm`)
    - All other byte streams return `DictationError::UnsupportedAudio`.
  - Validation:
    - Bytes > `MAX_AUDIO_BYTES` (20MB) -> `DictationError::TooLarge`.
    - Title < 2 trimmed chars, text < 10 trimmed chars, or language not "arabic"/"english" (case-insensitive) -> `DictationError::InvalidInput(String)`.
    - On any error, nothing is written to disk.
  - IDs contain only `[a-z0-9_]`. `audio_path(id)` and `delete(id)` return `None` and `Ok(false)` for unknown IDs (preventing path traversal).
  - Corrupt `index.json` is quarantined to `index.json.corrupted.<unix_seconds>` with numeric collision suffix, store opens empty, and NO audio files are deleted.
- **Rejected Alternative**: Relying on client-reported MIME type or file extensions for audio format detection.
  - *Reason*: Client-provided headers or extensions can be spoofed or incorrect, risking invalid file formats or media playback failure. Byte-sniffing is tamper-proof.
- **Rejected Alternative**: Base64 storage in `index.json` or `localStorage`.
  - *Reason*: Storing multi-megabyte base64 strings quickly poisons `localStorage` 5MB quota and causes JSON serialization performance degradation. Physical files on disk completely resolve GAP-05.

### C. Transport & Protocol Routes (`src/ui/window.rs`)
- **Approach**:
  - Handle dictation API routes under `app://localhost/api/dictations` in custom protocol handler:
    - `GET /api/dictations`: returns JSON array of `DictationEntry` (200 OK).
    - `POST /api/dictations`: accepts body containing metadata and raw audio bytes.
      Binary layout: 4-byte big-endian `meta_len: u32`, followed by `meta_len` bytes of UTF-8 JSON metadata (`{"title": "...", "text": "...", "language": "..."}`), followed by raw audio bytes. Also tolerates newline-delimited JSON metadata header or HTTP custom headers as fallback.
      Returns 201 Created with created `DictationEntry` JSON, or 400/413/500 with JSON error on failure.
    - `DELETE /api/dictations/<id>`: deletes entry and associated audio file, returns 200 `{"success": true}` or 404 `{"error": "Dictation not found"}`.
    - `GET /api/dictations/<id>/audio`: streams raw audio file with correct `Content-Type: <mime>` and `Content-Length`.
  - Isolate routing into a pure function `handle_dictation_route(&Request<Vec<u8>>, &mut DictationStore) -> Option<Response<Cow<'static, [u8]>>>`, allowing 100% test coverage without running a window.
- **Rejected Alternative**: Using Tao IPC `with_ipc_handler` with base64 strings for audio file upload and transfer.
  - *Reason*: Wry IPC is one-way from JS to Rust and lacks request-response ergonomics. Passing multi-megabyte audio files over IPC strings incurs high JSON and base64 overhead. Using `fetch` over custom protocol with raw binary body provides direct request-response, streaming audio playback, and zero base64 overhead.

### D. UI Implementation & Microphone Recording (`assets/ui/`)
- **Approach**:
  - In `assets/ui/index.html` and `assets/ui/app.js`:
    - Tab Settings -> Dictations:
      - Training language selector (Arabic / English, defaulted to current language).
      - Title and Text input fields.
      - Dual creation options:
        1. Upload file: supports MP3, WAV, OGG, WebM (up to 20MB).
        2. Record now: in-app microphone recording using HTML5 `MediaRecorder` API. Live countdown/elapsed timer (up to 10 minutes max with auto-stop), stop button, audio preview element, and discard/re-record option. If microphone access is denied or unavailable, display clear Arabic error notification while keeping file upload available.
    - Dictation Menu (`#dropdown-dictation`):
      - Dynamically queries and displays user dictations filtered for current training language.
      - If empty, displays an informative placeholder message and a button navigating directly to Settings -> Dictations.
    - Migration:
      - On app startup, checks `localStorage.getItem('custom_dictations')`.
      - For each legacy entry, detects language from text if missing (`detectLanguageFromText`), decodes data URL to binary array, and sends via `POST /api/dictations`.
      - Deletes entry from `localStorage` ONLY upon successful HTTP confirmation. Preserves failed items for future retries.
- **Rejected Alternative**: Forcing microphone recording only or file upload only.
  - *Reason*: Both methods are required by the brief; users without microphones need file upload, while trainees wanting quick oral exercises need in-app recording.

### E. Core Logic & Node.js Test Suite (`assets/ui/dictation-core.js` & `tests/js/`)
- **Approach**:
  - Extract pure business logic into `assets/ui/dictation-core.js`:
    - `detectLanguageFromText(text)`
    - `validateDictationInput(input)`
    - `filterDictationsByLanguage(list, lang)`
    - `getPendingMigrations(localStorageDicts)`
    - `removeMigratedDictation(list, id)`
    - `decodeDataUrlToUint8Array(dataUrl)`
    - `encodeDictationPayload(metadata, audioBytes)`
  - CommonJS export guard to allow seamless execution both in browser via `<script src="dictation-core.js">` and in Node.js test runner.
  - Unit tests in `tests/js/dictation_core.test.js` using Node.js built-in `node:test` and `node:assert`.
  - Rust integration test in `tests/js_tests.rs` invoking `node --test tests/js` via `std::process::Command` to integrate JS tests into `cargo test --all-targets`.
- **Rejected Alternative**: Installing external npm packages (Jest, Mocha).
  - *Reason*: Pinned, dependency-free execution using Node's native test runner introduces zero bloat and complies with the "no unpinned network installs" rule.

---

## 2. Files to Create or Change

- **Files to Create**:
  - `src/dictations.rs`: `DictationEntry`, `DictationError`, `MAX_AUDIO_BYTES`, `DictationStore` (CRUD, atomic index save, quarantine, audio type detection).
  - `assets/ui/dictation-core.js`: Pure logic for validation, language detection, migration parsing, payload encoding.
  - `tests/dictation_store_tests.rs`: Complete Rust tests for `DictationStore` rules and error paths.
  - `tests/dictation_route_tests.rs`: Tests for custom protocol routes (`GET`, `POST`, `DELETE`, `audio`) without window.
  - `tests/js/dictation_core.test.js`: Pure JS unit tests using `node:test`.
  - `tests/js_tests.rs`: Rust test invoking `node --test tests/js`.

- **Files to Modify**:
  - `src/lib.rs`: Export `pub mod dictations;`.
  - `src/ui/window.rs`: Wire `DictationStore` into custom protocol handler and export `handle_dictation_route`.
  - `src/model/mod.rs`: Remove `pub mod dictation;`.
  - `src/assets/loader.rs`: Remove `Dictation` import and `get_dictations` method.
  - `assets/ui/index.html`: Remove static dictation dropdown items; load `dictation-core.js`; update dictation settings tab with microphone recording UI, audio preview, timer, and language selector.
  - `assets/ui/app.js`: Remove built-in dictation maps; implement dynamic dictation dropdown with empty state; implement in-app recording; implement startup localStorage migration; implement API fetch calls.
  - `assets/ui/style.css`: Add styles for microphone recorder UI, timer, recording indicator, and audio preview controls.
  - `tests/asset_loader_tests.rs`: Remove `test_load_dictations`.
  - `.gitignore`: Remove legacy audio lines (`/assets/ui/audio/*.WAV`, `/assets/ui/audio/*.wav`).
  - `feature_list.json`: Update status of `GAP-05` / add `FEAT-15`.
  - `progress.md`: Document removals, decisions, and verification.

- **Files to Delete**:
  - `src/model/dictation.rs`
  - `assets/dictations/dictations.json` (and `assets/dictations/` folder)
  - `assets/ui/audio/*.WAV`

---

## 3. Named Tests to Write

### A. Rust Dictation Store Tests (`tests/dictation_store_tests.rs`)
1. `test_dictation_store_open_empty_dir`: opens empty store when dir is empty, returns empty list.
2. `test_dictation_store_add_and_list_newest_first`: adds multiple valid entries and verifies `list()` orders newest first.
3. `test_dictation_store_detects_wav`: verifies WAV audio detection (`RIFF....WAVE`) and assigns `audio/wav` + `.wav`.
4. `test_dictation_store_detects_mp3_id3`: verifies MP3 with ID3 tag detection and assigns `audio/mpeg` + `.mp3`.
5. `test_dictation_store_detects_mp3_sync`: verifies MP3 with MPEG sync frame detection and assigns `audio/mpeg` + `.mp3`.
6. `test_dictation_store_detects_ogg`: verifies OGG audio detection (`OggS`) and assigns `audio/ogg` + `.ogg`.
7. `test_dictation_store_detects_webm`: verifies WebM/Matroska audio detection (`1A 45 DF A3`) and assigns `audio/webm` + `.webm`.
8. `test_dictation_store_rejects_unsupported_audio`: verifies unsupported byte signatures return `DictationError::UnsupportedAudio` and writes nothing.
9. `test_dictation_store_rejects_too_large_audio`: verifies input > 20MB returns `DictationError::TooLarge` and writes nothing.
10. `test_dictation_store_rejects_short_title`: verifies title < 2 chars returns `DictationError::InvalidInput` and writes nothing.
11. `test_dictation_store_rejects_short_text`: verifies text < 10 chars returns `DictationError::InvalidInput` and writes nothing.
12. `test_dictation_store_rejects_invalid_language`: verifies language other than arabic/english returns `DictationError::InvalidInput` and writes nothing.
13. `test_dictation_store_id_charset_is_safe`: verifies generated id contains only `[a-z0-9_]`.
14. `test_dictation_store_audio_path_known_and_unknown`: verifies `audio_path` returns `Some(path)` for valid id and `None` for unknown or traversal id.
15. `test_dictation_store_delete_removes_entry_and_audio_file`: verifies `delete` removes entry from index and deletes physical audio file.
16. `test_dictation_store_delete_unknown_returns_false`: verifies `delete` returns `Ok(false)` for non-existent id.
17. `test_dictation_store_corrupted_index_quarantine`: verifies corrupt `index.json` is renamed to `index.json.corrupted.<timestamp>`, store opens empty, and existing audio files are NOT deleted.
18. `test_dictation_store_atomic_index_persistence`: verifies index is saved atomically without partial write risk.

### B. Rust Protocol Route Tests (`tests/dictation_route_tests.rs`)
1. `test_route_get_dictations_empty_and_populated`: `GET /api/dictations` returns 200 OK with JSON array.
2. `test_route_post_dictation_success`: `POST /api/dictations` with binary metadata+audio creates entry, returns 201 Created.
3. `test_route_post_dictation_invalid_input`: `POST /api/dictations` with invalid input returns 400 Bad Request with JSON error.
4. `test_route_post_dictation_too_large`: `POST /api/dictations` with payload > 20MB returns 413 or 400 with JSON error.
5. `test_route_post_dictation_unsupported_audio`: `POST /api/dictations` with invalid audio bytes returns 400 with UnsupportedAudio message.
6. `test_route_delete_dictation_success_and_not_found`: `DELETE /api/dictations/<id>` returns 200 on success and 404 for unknown id.
7. `test_route_get_audio_stream`: `GET /api/dictations/<id>/audio` returns 200 with matching Content-Type and bytes, and 404 for unknown id.

### C. JavaScript Core Tests (`tests/js/dictation_core.test.js`)
1. `test_detect_language_arabic`: detects Arabic text containing Arabic Unicode characters as `'arabic'`.
2. `test_detect_language_english`: detects English/Latin text without Arabic characters as `'english'`.
3. `test_validate_dictation_valid_input`: valid input returns `{ valid: true }`.
4. `test_validate_dictation_short_title`: title < 2 trimmed chars returns `{ valid: false, error: ... }`.
5. `test_validate_dictation_short_text`: text < 10 trimmed chars returns `{ valid: false, error: ... }`.
6. `test_validate_dictation_unsupported_language`: language not arabic/english returns `{ valid: false, error: ... }`.
7. `test_validate_dictation_exceeds_max_size`: size > 20MB returns `{ valid: false, error: ... }`.
8. `test_filter_dictations_by_language`: filters array correctly based on current language.
9. `test_get_pending_migrations_infers_language`: extracts localStorage items and infers missing language.
10. `test_remove_migrated_dictation`: removes item by id from list.
11. `test_encode_and_decode_payload`: verifies binary framing of metadata length + JSON + audio bytes.

### D. Cargo Integration Test for JS Tests (`tests/js_tests.rs`)
1. `test_run_node_js_test_suite`: runs `node --test tests/js` and asserts exit status code 0.

---

## 4. Step-by-Step Execution Order

1. **Step 1: Write and Check Plan Checkpoint**:
   - Write `.maestro/plans/FEAT-15.md`.
   - Call `maestro_checkpoint` (kind: "plan") and wait for reviewer approval before writing any code.
2. **Step 2: Clean up Built-in Dictations (Part A)**:
   - Delete `assets/ui/audio/*.WAV`, `assets/dictations/dictations.json`, `src/model/dictation.rs`.
   - Remove `get_dictations` from `src/assets/loader.rs` and `pub mod dictation;` from `src/model/mod.rs`.
   - Remove static dropdown items in `assets/ui/index.html`.
   - Remove `ARABIC_DICTATIONS`, `ENGLISH_DICTATIONS`, `DICTATIONS` from `assets/ui/app.js`.
   - Remove audio lines from `.gitignore`.
   - Remove/replace `test_load_dictations` in `tests/asset_loader_tests.rs`.
3. **Step 3: TDD Disk Storage `src/dictations.rs` (Part B)**:
   - Write tests in `tests/dictation_store_tests.rs`. Run tests and capture RED failure output.
   - Implement `src/dictations.rs` with `DictationEntry`, `DictationError`, `MAX_AUDIO_BYTES`, `DictationStore`.
   - Export in `src/lib.rs`.
   - Run tests and capture GREEN passing output.
4. **Step 4: TDD Transport Routes `src/ui/window.rs` (Part C)**:
   - Write tests in `tests/dictation_route_tests.rs`. Run tests and capture RED failure output.
   - Implement `handle_dictation_route` and integrate with custom protocol in `src/ui/window.rs`.
   - Run tests and capture GREEN passing output.
5. **Step 5: TDD Pure JS Core & Node Runner (Part E)**:
   - Write tests in `tests/js/dictation_core.test.js` and `tests/js_tests.rs`. Run tests and capture RED failure output.
   - Implement `assets/ui/dictation-core.js`.
   - Run tests and capture GREEN passing output.
6. **Step 6: UI Implementation & In-App Microphone Recording (Part D)**:
   - Update `assets/ui/index.html` to load `dictation-core.js` and add in-app microphone recording UI with timer, preview, and language selector.
   - Add necessary styling in `assets/ui/style.css`.
   - Implement dynamic dictation dropdown, in-app recording with 10-minute timer, preview playback, and startup migration in `assets/ui/app.js`.
   - Verify UI elements in existing/new UI tests.
7. **Step 7: Full Verification & Clean State Gating**:
   - Run verify command: `cargo build --release && cargo test --all-targets`.
   - Update `feature_list.json` (`status: "passing"`) and `progress.md`.
   - Update `session-handoff.md` with "How to try it" instructions.
8. **Step 8: Final Report Generation (Stop Point 2)**:
   - Write `.maestro/reports/task-005.done.md` with complete evidence.
