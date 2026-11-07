# Progress Log - مدرب الطباعة (Arabic Typing Tutor)

## Status: 12/12 Features Complete (100% Passing)

- **FEAT-01**: Typing Engine Core & Metrics State Machine — **passing**
- **FEAT-02**: Arabic Keyboard & 10-Finger Hand Visual Mapping — **passing**
- **FEAT-03**: Asset Registry & Curriculum Loader — **passing**
- **FEAT-04**: User Profile & Progress Persistence — **passing**
- **FEAT-05**: Headless CLI Interactive Drill Runner — **passing**
- **FEAT-06**: Words War Retro Minigame Engine (حرب الكلمات) — **passing**
- **FEAT-07**: Windows 11 Native Modern Desktop GUI Walking Skeleton — **passing**
- **FEAT-08**: Modern Fluent UI & Architecture Upgrade (Rebranding & Fonts) — **passing**
- **FEAT-09**: Strict Physical LTR Layout & Modern Finger Dock Indicators — **passing**
- **FEAT-10**: Multi-User System, Daily Analytics Dashboard, Shortcuts & Theme Toggle — **passing**
- **FEAT-11**: Comprehensive Settings, Trainee Management & Advanced Practice Suite — **passing**
- **FEAT-12**: Dropdown UX Modernization, Live Search, Fluent Floating Scrollbar, and 5-Minute Extended Tests Buffer — **passing**
- **FEAT-13**: Rename to Typing Tutor and restore a green test suite — **passing**
- **FEAT-13**: Rename to Typing Tutor and Restore Green Test Suite — **passing**

## Quad-Framework Audit Report (2026-11-07)
- **Scope**: Entire codebase (`src/`, `assets/`, `tests/`, `installer.iss`, `README.md`, `Cargo.toml`).
- **Auditors**: EGM Swarm (`egm-design`, `egm-zoom-out`, `egm-codebase-details`, `egm-comprehension`) & AgentShield.
- **Overall Health Score**: **84/100 (B+)** — Core features functional and 36/36 tests green, but critical architectural bottlenecks, DOM thrashing, and edge-case bugs identified.
- **AgentShield Security Scan**: **Grade A (100/100)**, 0 vulnerabilities, 0 hardcoded secrets.
- **Rebranding Compliance**: **100% Clean** (0 mentions of legacy brand names).
- **Discovered Gaps Seeded into Backlog**:
  - `GAP-01` [Blocker / Quality]: Windows Arabic 101 `KeyB` (`لا`) multi-char ligature dropped by `length === 1`.
  - `GAP-02` [Blocker / Architecture]: O(N) DOM thrashing on every keypress in `renderExerciseText()` (3,500 spans destroyed/recreated).
  - `GAP-03` [Blocker / Quality]: IPC `SaveSessionResult` hardcodes `number: 1` + schema drift (`date_iso` vs `timestamp`).
  - `GAP-04` [Blocker / Architecture]: Non-atomic file replacement in `save_atomic` + self-destructive corrupted profile overwrite.
  - `GAP-05` [Blocker / Architecture]: LocalStorage 5MB quota exhaustion via base64 audio dictation uploads.
  - `GAP-06` [Major / Architecture]: Rust backend engine duplicated and unused by GUI + Net WPM formula divergence.
  - `GAP-07` [Major / Architecture]: Audio concurrency race condition in `playDictationTrack` + WebAudio node leak.
  - `GAP-08` [Major / Documentation]: Broken launcher reference (`شغل_مدرب_الطباعة.bat`), CLI stdin claim, hardcoded `F:\` paths.
  - `GAP-09` [Major / Quality]: Silent process termination when Evergreen WebView2 runtime is absent on host.
  - `GAP-10` [Major / Architecture]: UI event-loop blocked by synchronous file I/O inside Wry IPC handler.

## Quality Gates & Verification Evidence
- **Test Suite**: 36 passed across 20 suites (100% green).
- **AgentShield Security Scan**: Grade A (100/100), 0 vulnerabilities.
- **Binary Build**: Standalone release executable at `F:\arabictyping\arabictyping.exe` (27.2 MB) and installer at `F:\arabictyping\ArabicTyping_Setup.exe` (13.1 MB).
- **Console / Terminal Window**: Permanently suppressed via `#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]`.
- **Application Icon**: Custom 256x256 Fluent squircle icon embedded into PE resource header, desktop shortcut, and installer wizard.
- **Scrollbar & Dropdown Modernization**:
  - Replaced legacy 17px Windows OS scrollbar with Windows 11 Fluent Floating Scrollbar (5px width, zero arrow buttons, capsule thumb, transparent track).
  - Curriculum Stages: Divided 14 lessons into 4 clear pedagogical stages with section headers.
  - Live Search & Filter: Instant search input at the top of the lessons dropdown with auto-filter.
  - Active Glow & Badges: Highlight currently active lesson with royal blue glow and checkmark, plus numbered badges.
  - Keyboard Navigation: ArrowUp / ArrowDown item navigation and Enter key selection.
- **Extended Test Texts & 5-Minute Runway**:
  - Expanded all 6 Arabic tests and all 6 English tests to rich, multi-paragraph authentic prose (over 3,000 characters each).
  - Proactive stream buffer: Automatically extends text runway for timed tests (1, 2, 3, 5 minutes) so typists never run out of text before the timer reaches 00:00.
- **Rebranding**: 0 mentions of legacy "صخر" or "Sakhr" in UI, code, or comments.
- **Physical Layout**: Left hand on physical left, Right hand on physical right, keyboard laid out LTR.
- **Settings & Trainee Management**:
  - Trainee management card list with active switcher and delete confirmation.
  - Safe deletion bounds: last remaining user cannot be deleted.
  - Custom articles creator with instant integration into library and delete option.
  - Custom audio dictation creator supporting MP3, WAV, and OGG with 1.5MB file-size guard.
  - Keystroke sound selector, Pace racer visibility toggle, auto-next toggle.
- **Advanced Practice & Diagnostics**:
  - Smart Weak-Keys adaptive drill generator automatically targeting the trainee's top mistyped keys.
  - Timed speed tests (1, 2, 3, 5 minutes) with continuous buffer looping and countdown display.
  - Interactive Pace Ghost racer showing live Net WPM vs Target WPM in real-time.
  - Printable/PDF Achievement Certificate with official completion seal and `@media print` styling.

## FEAT-13: Rename to Typing Tutor & Green Test Suite Restoration (2026-11-07)
- **Baseline Fixes**: Restored compilation in `tests/profile_tests.rs`, `tests/profile_store_tests.rs`, and `tests/user_ipc_tests.rs` by supplying newly required fields (`lesson_id`, `lesson_title`, `timestamp`, `date_iso`) without weakening assertions.
- **Legacy Timestamp Compatibility (Reviewer Note 7)**:
  - In `src/model/profile.rs`, implemented custom deserializer `Deserialize` for `SessionRecord` to support profiles written by older builds containing only `timestamp` (no `date_iso`), profiles containing only `date_iso`, and modern profiles containing both. This prevents deserialization failures in `ProfileStore::load_or_create` and prevents data loss during upgrade.
  - Added compatibility test `test_session_record_deserialization_legacy_timestamp_compatibility` in `tests/profile_tests.rs`.
- **TDD Storage Migration (`typing_tutor::storage`)**:
  - Implemented `prepare_data_dir` in `src/storage.rs` with constants `LEGACY_APP_DIR_NAME = "ArabicTyping"`, `LEGACY_WEBVIEW2_DIR_NAME = "arabictyping.exe.WebView2"`, `APP_DIR_NAME = "TypingTutor"`, and `PROFILES_FILE_NAME = "profiles.json"`.
  - Atomically copies `%APPDATA%/ArabicTyping/profiles.json` to `%APPDATA%/TypingTutor/profiles.json` byte-identically via a temporary file in `TypingTutor/` (same volume) with cleanup on any error.
  - Guaranteed invariants: never overwrites existing target `profiles.json`, never modifies or deletes legacy data, leaves no partial file on failure.
  - Integration tests in `tests/storage_tests.rs` cover all migration rules and error cases (all 6 pass).
- **Package & Crate Rebranding**:
  - `Cargo.toml`: Package name `typing-tutor`, `default-run = "typing-tutor"`.
  - Updated all library imports across `src/` and `tests/` from `arabictyping` to `typing_tutor`.
  - Binary produced: `target/release/typing-tutor.exe` (27.2 MB).
- **Desktop Window & WebView2 Integration**:
  - Window title updated to `"Typing Tutor"`.
  - Integrated `prepare_data_dir` in `src/ui/window.rs` with stderr logging fallback.
  - Configured wry `WebContext` explicitly to `%APPDATA%\TypingTutor\WebView2`, kept alive throughout Tao's event loop. Added best-effort recursive migration from `arabictyping.exe.WebView2` next to executable.
- **Launchers & Inno Setup Installer**:
  - `installer.iss`: `MyAppName` = `Typing Tutor`, `MyAppExeName` = `typing-tutor.exe`, `DefaultDirName={autopf}\TypingTutor`, `OutputBaseFilename=TypingTutor-Setup`, publisher `Typing Tutor Contributors`, new GUID `1C553011-EED2-4F8F-81D1-072EE96F83A8`.
  - `run.bat`: Updated to launch `typing-tutor.exe`.
  - Deleted duplicate Arabic-named batch file `تشغيل_مدرب_الطباعة.bat`.
- **Zero Legacy Brand Occurrences**:
  - Scanned and confirmed 0 occurrences of `Arabic Typing Tutor`, `ArabicTyping`, or `arabictyping` in `src/`, `tests/`, `assets/ui/`, `Cargo.toml`, `installer.iss`, and launchers (except the migration constants in `src/storage.rs`). Verified via `test_rebranding_no_legacy_brand_names`.
- **Verification**: `cargo build --release && cargo test --all-targets` passed (44 tests across 22 suites, 100% green).
  - Full finger and Shift mapping for all programming brackets and mathematical symbols (Lessons 13 & 14).

## FEAT-13 Execution Summary (2026-11-07)
- **Baseline Test Suite Restoration**: Fixed broken initializations in `tests/profile_tests.rs`, `tests/profile_store_tests.rs`, and `tests/user_ipc_tests.rs` for `SessionRecord` and `IpcRequest::SaveSessionResult`. Resolved serde alias conflict in `src/model/profile.rs` where `#[serde(alias = "timestamp")]` on `date_iso` caused deserialization failures when both fields were present.
- **Product Rebranding**: Renamed package to `typing-tutor` with `default-run = "typing-tutor"`. Updated all crate imports from `arabictyping` to `typing_tutor`.
- **Storage Migration Module (`src/storage.rs`)**:
  - Implemented `typing_tutor::storage::prepare_data_dir(&appdata_root)` adhering to all safety invariants.
  - Atomic byte-identical copy using temporary file (`.profiles.json.tmp.<pid>`) inside target directory, cleaned up on any error path.
  - Existing `%APPDATA%\TypingTutor\profiles.json` is never overwritten.
  - Legacy directory `%APPDATA%\ArabicTyping` and files are never modified or deleted.
  - Defined legacy literals only as constants (`LEGACY_APP_DIR_NAME`, `LEGACY_WEBVIEW2_DIR_NAME`).
- **Desktop Window & WebView2 Context Integration**:
  - Window title set to `"Typing Tutor"`.
  - WebView2 user data explicitly routed to `%APPDATA%\TypingTutor\WebView2` via wry `WebContext`.
  - Best-effort recursive migration from `arabictyping.exe.WebView2` next to running executable, non-fatal and logged to stderr on failure.
  - Ensured `WebContext` outlives `WebView` for entire Tao event loop.
- **CLI & Launchers**:
  - Banner updated to `"Typing Tutor"`.
  - `run.bat` updated to launch `typing-tutor.exe`.
  - Legacy duplicate `تشغيل_مدرب_الطباعة.bat` removed.
- **Inno Setup Installer (`installer.iss`)**:
  - Updated `MyAppName = "Typing Tutor"`, `MyAppExeName = "typing-tutor.exe"`, `DefaultDirName = "{autopf}\TypingTutor"`, `OutputBaseFilename = "TypingTutor-Setup"`, `MyAppPublisher = "Typing Tutor Contributors"`.
  - Assigned fresh GUID `DA114AC6-D096-401C-B198-43FE72434303`.
- **Quality Gates & Verification**:
  - Full release build and test pass: 43 tests across 21 test suites passed (100% green).
  - Standalone release binary built: `target/release/typing-tutor.exe` (27.2 MB).

## FEAT-13 Round 1 Fixes: Migration Data-Safety Findings (Task 002) (2026-11-07)
- **F1 (Blocking) - Startup Load Non-Persistence & IPC Save Gate**:
  - Added `ProfileStore::load_or_default<P: AsRef<Path>>(path: P) -> Self` in `src/model/profile.rs`. When neither target `profiles.json` nor legacy same-folder `profile.json` exists, it constructs `Self::new()` purely in memory without persisting to disk.
  - In `src/ui/window.rs`, replaced `load_or_create` with `load_or_default`. If `prepare_data_dir` fails or migration is delayed, no empty default store is written to `TypingTutor\profiles.json`.
  - Added pure decision helper `should_allow_profile_save(migration_failed, legacy_profiles_exist) -> bool` in `src/storage.rs`. In `src/ui/window.rs`, if migration failed and legacy profiles exist, IPC saves are blocked during the session (logging to stderr), guaranteeing that legacy profiles cannot be stranded by an instance started during a file lock.
- **F2 - Non-Replacing Atomic Publish & Sibling Fallback**:
  - Implemented `publish_temp_file` in `src/storage.rs` using `fs::hard_link` with `AlreadyExists` treated as benign concurrent success, and temp files deleted on every exit path.
  - Implemented portable fallback `publish_temp_file_via_create_new` using `OpenOptions::new().write(true).create_new(true)` to support FAT32, exFAT, and network shares where hard links are unsupported.
  - Exposed `publish_temp_file` and `publish_temp_file_via_create_new` for deterministic unit testing.
- **F3 - Atomic WebView2 Sibling Migration**:
  - Implemented `migrate_webview2_dir(src, target_webview2_dir)` in `src/storage.rs`. Copies into a sibling temp directory (`<target>.migrating`) and renames to target only upon complete successful copy.
  - On any copy or rename failure, removes the temp folder and leaves no target directory behind, ensuring the next startup retries without leaving corrupted partial localStorage data.
- **F4 - Deterministic Legacy WebView2 Candidate Search**:
  - Defined `pub const LEGACY_INSTALL_DIR_NAME: &str = "ArabicTyping";` in `src/storage.rs` meeting the `LEGACY` name requirement and line rule in `tests/rebranding_tests.rs`.
  - Implemented pure candidate list resolution `get_legacy_webview2_candidates(exe_dir, local_app_data, program_files)` checking in priority order: (1) next to exe, (2) `%LOCALAPPDATA%\Programs\ArabicTyping\`, (3) `%ProgramFiles%\ArabicTyping\`.
  - Wired candidate discovery into `src/ui/window.rs` to migrate the first existing candidate.
- **F5 - Strict SessionRecord Deserialization & Timestamp Fidelity**:
  - Updated custom serde `Deserialize` for `SessionRecord` in `src/model/profile.rs`:
    - Absence of both `date_iso` and `timestamp` returns a `missing_field("date_iso")` error.
    - Presence of only `date_iso` leaves `timestamp` as `None` rather than fabricating a timestamp.
  - Updated test case 3 in `tests/profile_tests.rs`: changed `rec3.timestamp` expectation from `Some(...)` to `None`.
    - *Reason for test change*: Deserializing a record with only `date_iso` must not synthesize a non-existent `timestamp`; doing so corrupts legacy record fidelity and invents timestamp data that was never recorded.
  - Added unit test `test_session_record_deserialization_missing_both_errors`.
- **F7 - Stale Temp Files Cleanup**:
  - At the start of `prepare_data_dir`, scan `target_dir` and remove any stale `.profiles.json.tmp.*` files left by crashed processes.
- **Feature List & Suite Health**:
  - Merged duplicate `FEAT-13` entries in `feature_list.json` into a single entry, keeping `"review": "changes-requested"` intact.
  - Full verify command passed: `cargo build --release && cargo test --all-targets` (55 tests passed across 22 suites, 100% green).

## FEAT-14: Profile Data Safety, Atomic Persistence, Corrupted Quarantine & Real Session Records (Task 003) (2026-11-07)
- **Atomic Persistence & Backup (`src/model/profile.rs`)**:
  - Re-implemented `ProfileStore::save_atomic(path)`: writes JSON to a unique temporary file (`.<filename>.tmp.<pid>.<nanos>`) in the same parent directory and explicitly calls `file.sync_all()` to ensure physical persistence.
  - Prior to replacing, if `path` holds a valid store, creates `<filename>.bak` via temp file + atomic rename so crashes never leave a half-written backup. Per Reviewer Note 2, failure to write `.bak` logs a warning to stderr and continues with the primary atomic save.
  - Replaces destination atomically using `fs::rename` without deleting the destination first (removing the race condition window).
  - Guarantees error cleanup: on any failure during write, sync, or destination rename, temp files are deleted and existing files are left intact.
- **Corrupted File Quarantine & Transient I/O Distinction (`src/model/profile.rs`)**:
  - Implemented `read_valid_store` helper verifying readability, JSON parsing, and non-empty profiles list.
  - Implemented `load_or_default_with_status`: per Reviewer Note 1, distinguishes transient I/O sharing errors (e.g. locks, permission denied, directory path) from true corruption.
  - True corrupted files are renamed to `<filename>.corrupted.<unix_seconds>` (with auto-incrementing numeric suffix on collision), then recovered from `.bak` if valid, or else fresh default store.
  - Transient I/O errors are NOT quarantined (preserving valid bytes) and report `LoadStatus::TransientIoError` which disables profile saving for the session.
  - Refactored `load_or_create` to strictly be `load_or_default` followed by `save_atomic`, eliminating duplicate loading logic.
- **Real Session Records & History Tolerance (`src/ui/ipc.rs` & `assets/ui/app.js`)**:
  - In `assets/ui/app.js`, tracked `currentExerciseType` across exercise loaders (`lesson`, `test`, `article`, `dictation`, `weak-keys`, `custom-article`, `custom-dictation`).
  - `saveSessionResult` sends in IPC payload: `lesson_id` (numeric for lessons and tests; `null` for articles, dictations, weak-keys drills, custom texts), `lesson_title` (visible text from `#exercise-title`), `date_iso` (`new Date().toISOString()`), `is_test`.
  - Local JS `session` object uses `date_iso`, and history table renderer tolerates both `date_iso || timestamp`. Exercises with `number: 0` render by title (never "Lesson 0" or "الدرس 0", per Reviewer Note 4).
  - In `src/ui/ipc.rs`, `SaveSessionResult` stores `lesson_id: Some(id)` and `ExerciseType::{Test|Lesson} { number: id }`; when null, stores `lesson_id: None` and `number: 0` (never inventing 1).
  - In `src/model/profile.rs`, `UserProfile::add_record` guards against adding `0` to `completed_lessons`.
- **Asset Loading Security & Traversal Hardening (`src/ui/window.rs`)**:
  - Implemented pure testable `resolve_asset(uri_path, is_debug, exe_dir)` and `get_mime_type`.
  - Performs percent-decoding and rejects parent directory traversals (`..`, `%2e%2e`), backslashes, absolute paths, drive letters (`C:`), and null bytes in both debug and release modes (Reviewer Note 3).
  - In release builds (`cfg!(debug_assertions)` false), strictly serves embedded assets from `EmbeddedAssets::get` and never touches the disk.
  - In debug builds, allows local disk lookups (`assets/ui`, `assets`, `<exe dir>/assets/ui`) before embedded fallback.
  - Wired into Wry's custom protocol handler in `run_desktop_app`.
- **Error Logging & Save Gate (`src/ui/window.rs`)**:
  - Stderr logging added for failed `save_atomic` and `handle_ipc_message` errors.
  - Save blocking warning from FEAT-13 is logged only once per session using `AtomicBool`.
- **Verification & Health**:
  - Full verify command passed: `cargo build --release && cargo test --all-targets` (68 tests passed across 23 suites, 100% green).

## FEAT-14 Round 1 Fixes: Quarantine Safety, Backup Recovery & Test Depth (Task 004) (2026-11-07)
- **F1 (Blocking) - Quarantine Rename Failure & Save Block Gate (`src/model/profile.rs` & `src/ui/window.rs`)**:
  - In `load_or_default_with_status`, checked `fs::rename` when quarantining corrupted profiles.
  - If rename fails (e.g. file locked without delete access), returns `LoadStatus::QuarantineFailed { error, recovered_from_bak }` and retains `.bak` (or default) store in memory only without writing to disk.
  - In `src/ui/window.rs`, wired `QuarantineFailed` into save gate (`allow_save = false`) with exactly one specific stderr line warning, preventing subsequent saves from overwriting the un-quarantined corrupted file.
  - Added test `test_load_or_default_quarantine_failure_blocks_saves` (holding file open with `share_mode(FILE_SHARE_READ)` on Windows).
- **F2 - Missing `profiles.json` with Valid `.bak` Fallback (`src/model/profile.rs`)**:
  - In `load_or_default_with_status`, when `!path_ref.exists()`, checks valid `profiles.json.bak` before legacy `profile.json`.
  - Returns `LoadStatus::RecoveredFromBakOnly` in-memory. Because `profiles.json` does not exist prior to save, `save_atomic` writes `profiles.json` without overwriting the valid `.bak` file with default data.
  - Added test `test_load_or_default_missing_profiles_recovers_from_bak_only`.
- **F3 & F4 - Frontend Exercise Type & Dead Code Cleanup (`assets/ui/app.js`)**:
  - In `saveSessionResult`, restricted `isTest` strictly to `currentExerciseType === 'test'` (removed "tests tab is active" fallback so weak-keys drills started from test summaries are never tagged as tests).
  - Deleted dead, unreferenced `selectDictation` and `selectArticle` functions.
- **F5 - Same-Path Destination Replace Lock Test (`tests/profile_store_tests.rs`)**:
  - Rewrote `test_save_atomic_failure_leaves_target_intact_and_cleans_temp` using `share_mode(FILE_SHARE_READ)` on Windows.
  - Confirmed target replace fails on the same path, original bytes survive intact, and no temporary files are left.
- **F6 - Comprehensive Test Depth (`tests/profile_store_tests.rs` & `tests/asset_resolver_tests.rs`)**:
  - `test_load_or_default_transient_io_error_with_valid_bak_recovers_and_reports_status`: verifies `TransientIoError` with valid `.bak` reports `recovered_from_bak: true`.
  - `test_save_after_corrupted_bak_recovery_rewrites_profiles_and_preserves_quarantine`: verifies save after recovery rewrites `profiles.json` while quarantined file is untouched.
  - `test_save_atomic_backup_write_failure_cleans_up_temp_bak`: verifies no `.bak.tmp.*` left after backup failure.
  - `test_load_or_create_persists_default_profile_to_disk`: verifies real disk persistence and that existing profiles are preserved.
  - `test_asset_resolution_release_mode_embed_only_and_debug_mode_disk`: implemented `resolve_asset_with_roots` and verified release mode returns `None` for disk-only injected roots while debug mode returns `Some(...)`, and release mode does not panic on unreadable roots.
- **F7 - Stale Temp Files Sweeping (`src/model/profile.rs`)**:
  - Added `sweep_stale_temp_files` at load in `load_or_default_with_status` cleaning up any leftover `.<file_name>.tmp.*` and `.<file_name>.bak.tmp.*`.
  - Added test `test_load_sweeps_stale_temp_files`.
- **F8 - Safe Legacy Migration Rename (`src/model/profile.rs`)**:
  - In `load_or_default_with_status`, legacy same-folder `profile.json` is renamed to `profile.json.bak` only if `store.save_atomic(path_ref).is_ok()`.
  - Added test `test_legacy_profile_migration_renames_only_on_save_success`.
- **Verification & Health**:
  - Full verify command passed: `cargo build --release && cargo test --all-targets` (76 tests passed across 23 suites, 100% green).

## FEAT-15: User-Only Audio Dictations on Disk with Microphone Recording (Task 005) (2026-11-07)
- **Removal of Legacy Built-in Dictations & Test Update**:
  - Deleted legacy audio files `assets/ui/audio/*.WAV`, `assets/dictations/dictations.json`, and `src/model/dictation.rs`.
  - Removed `get_dictations` from `src/assets/loader.rs` and `pub mod dictation;` from `src/model/mod.rs`.
  - Removed static dictation dropdown items from `assets/ui/index.html`.
  - In `assets/ui/app.js`, deleted `ARABIC_DICTATIONS`, `ENGLISH_DICTATIONS`, and `DICTATIONS` tables, as well as all legacy fallback identifiers (`ARBDICT*`/`ENGDICT*`).
  - Removed git-ignored audio patterns from `.gitignore`.
  - *Reason for test change in `tests/asset_loader_tests.rs`*: Removed `test_load_dictations` because user explicitly decided to eliminate all built-in dictation text and legacy audio from the shipping product.
  - Kept `ExerciseType::Dictation` in `src/model/profile.rs` to maintain backward compatibility with existing profile history records.
- **Physical Disk Storage (`src/dictations.rs`)**:
  - Implemented `DictationStore` managing files under `<data_dir>/dictations/` with atomic `index.json` persistence (`file.sync_all()`, temp files with atomic rename).
  - Corrupted `index.json` is quarantined to `index.json.corrupted.<timestamp>` with collision suffix, the store re-opens empty, and no physical audio files are deleted.
  - Magic-byte audio detection for WAV (`RIFF...WAVE`), MP3 (`ID3` tag or MPEG frame sync), OGG (`OggS`), and WebM/Matroska (`1A 45 DF A3`). Unsupported formats return `DictationError::UnsupportedAudio`.
  - Validation: rejects files > 20 MB (`MAX_AUDIO_BYTES`), titles < 2 characters, text < 10 characters, and non-bilingual languages.
  - Identifiers contain strictly `[a-z0-9_]`; unknown IDs return `None` or `Ok(false)` without constructing arbitrary filesystem paths.
  - Added migration deduplication via `add_with_legacy_id` storing `legacy_id: Option<String>` in `DictationEntry` to prevent duplicate files if localStorage removal is interrupted.
- **Transport & Request/Response Protocol Routes (`src/ui/window.rs`)**:
  - Exposed pure `handle_dictation_route(&Request<Vec<u8>>, &mut DictationStore)` supporting:
    - `GET /api/dictations`: returns JSON list of dictations (newest first).
    - `POST /api/dictations`: accepts binary payload (4-byte big-endian metadata length + UTF-8 JSON metadata + raw audio bytes) and returns 201 Created. Validates `0 < meta_len <= 64KiB`.
    - `DELETE /api/dictations/<id>`: deletes entry and underlying audio file (returns 200 or 404).
    - `GET /api/dictations/<id>/audio`: returns raw audio bytes with accurate `Content-Type` and `Content-Length`.
  - Matched `/api/` routes strictly before `resolve_asset` so static files never shadow API endpoints.
  - Dictation store held in thread-safe `Arc<Mutex<Option<DictationStore>>>`; lock failures or initialization errors yield clean 500 JSON errors without crashing Tao or other features.
- **UI & In-App Microphone Recording (`assets/ui/`)**:
  - Enhanced Settings -> Dictations tab with a mode switcher for File Upload (up to 20MB) and Microphone Recording.
  - Implemented in-app audio recording with live elapsed timer (`00:00 / 10:00`), 10-minute auto-stop guard, HTML5 `MediaRecorder` API (`audio/webm` or `audio/ogg`), in-app audio preview playback, and reset/re-record capability.
  - Handled permission denial and missing microphone hardware gracefully with clear Arabic feedback while keeping file upload available.
  - Dynamically populated `#dropdown-dictation` to show only dictations for the active training language. When empty, displays an informative prompt and a shortcut button to Settings -> Dictations.
  - On app launch, `migrateLegacyDictations` reads existing `localStorage['custom_dictations']`, infers missing language from Arabic characters, transmits via `POST /api/dictations`, and deletes from `localStorage` only after server confirmation.
- **Pure JavaScript Core & Node.js Test Suite (`assets/ui/dictation-core.js` & `tests/js/`)**:
  - Extracted pure functions (`detectLanguageFromText`, `validateDictationInput`, `filterDictationsByLanguage`, `getPendingMigrations`, `removeMigratedDictation`, `decodeDataUrlToUint8Array`, `encodeDictationPayload`) into `assets/ui/dictation-core.js` with dual CommonJS / Browser window exports.
  - Implemented unit tests in `tests/js/dictation_core.test.js` executed via Node's native test runner (`node --test tests/js`) and integrated into `cargo test` via `tests/js_tests.rs`.
- **Verification & Health**:
  - `cargo build --release && cargo test --all-targets` passed 100% green (111 tests across 25 suites).
  - Standalone release binary built: `target/release/typing-tutor.exe` (2.88 MB).





