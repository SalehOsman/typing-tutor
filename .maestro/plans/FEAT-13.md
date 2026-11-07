# Plan FEAT-13: Rename to Typing Tutor and restore a green test suite

## 1. Approach & Rejected Alternative

### Approach
1. **Restore Green Test Baseline First**:
   - Fix the struct initialization errors in `tests/profile_tests.rs`, `tests/profile_store_tests.rs`, and `tests/user_ipc_tests.rs` by adding missing fields (`lesson_id`, `lesson_title`, `timestamp`, `date_iso`) to `SessionRecord` and `IpcRequest::SaveSessionResult` instantiations without weakening or deleting any existing assertions.
   - Run `cargo test --all-targets` to verify baseline compilation and all tests passing.

2. **TDD Storage Migration Module**:
   - Write unit and integration tests in `tests/storage_tests.rs` covering all migration specifications:
     - Create new directory if missing when neither legacy nor new profile exists.
     - Byte-identical copy from `%APPDATA%/ArabicTyping/profiles.json` to `%APPDATA%/TypingTutor/profiles.json` when legacy exists and new does not.
     - Never overwrite existing `%APPDATA%/TypingTutor/profiles.json`.
     - Never modify or delete legacy `%APPDATA%/ArabicTyping` files.
     - Clean error return without leaving partial files behind if copy fails (using atomic temp file write + rename + cleanup on failure).
   - Implement `typing_tutor::storage::prepare_data_dir` in `src/storage.rs` and export from `src/lib.rs`.
   - Define legacy constants `LEGACY_APP_DIR_NAME = "ArabicTyping"` and `LEGACY_WEBVIEW2_DIR_NAME = "arabictyping.exe.WebView2"` exclusively in `src/storage.rs`.

3. **Package & Import Renaming**:
   - Update `Cargo.toml`: `name = "typing-tutor"`, `default-run = "typing-tutor"`.
   - Update all `use arabictyping::` references across `src/` and `tests/` to `use typing_tutor::`.
   - Update `src/main.rs` to call `typing_tutor::ui::window::run_desktop_app()`.

4. **UI & Window Integration**:
   - In `src/ui/window.rs`, invoke `prepare_data_dir(&base)`; log any error to stderr without crashing and fall back to the new directory.
   - Set window title to `"Typing Tutor"`.
   - Set WebView2 user data folder explicitly to `%APPDATA%\TypingTutor\WebView2` via wry's `WebContext`. If missing, perform best-effort recursive copy from `arabictyping.exe.WebView2` next to the running executable; log any failure to stderr without crashing.

5. **CLI & Launcher Updates**:
   - In `src/bin/cli.rs`, change banner text to `"Typing Tutor"`.
   - Update `run.bat` to launch `typing-tutor.exe`.
   - Delete `تشغيل_مدرب_الطباعة.bat`.

6. **Installer & Brand Cleansing**:
   - Update `installer.iss`: `MyAppName` = `Typing Tutor`, `MyAppExeName` = `typing-tutor.exe`, `DefaultDirName={autopf}\TypingTutor`, `OutputBaseFilename=TypingTutor-Setup`, publisher `Typing Tutor Contributors`, new `AppId` GUID, and update `Source:` lines.
   - In `assets/ui/index.html` and `assets/ui/app.js`, update product name strings to `Typing Tutor` while preserving Arabic strings like `مدرب الطباعة`.
   - Ensure zero occurrences of `Arabic Typing Tutor`, `ArabicTyping`, or `arabictyping` remain in `src/`, `tests/`, `assets/ui/`, `Cargo.toml`, `installer.iss`, and launchers, except the defined legacy constants in `src/storage.rs`.

7. **Verification & Handoff**:
   - Run verification command: `cargo build --release && cargo test --all-targets`.
   - Update `feature_list.json` (`status: "passing"`, evidence), `progress.md`, and `session-handoff.md`.
   - Write `.maestro/reports/task-001.done.md` as the very last step.

### Rejected Alternative
- **Direct in-place rename/move (`fs::rename`)**: Moving `%APPDATA%\ArabicTyping` directly to `%APPDATA%\TypingTutor`. Rejected because the specification strictly forbids modifying or deleting anything under `ArabicTyping` (copy, don't move), in order to guarantee safe rollbacks and protect user data across versions.
- **Direct unbuffered file copy without atomic temp file**: Writing directly to the target destination path during migration. Rejected because an unexpected termination, disk-full, or I/O failure would leave a corrupted/partial `profiles.json` behind in `TypingTutor`, violating the zero-partial-file acceptance requirement.

---

## 2. Files to Create or Change

### Create:
- `src/storage.rs`: Public storage module implementing `prepare_data_dir`, directory helpers, and migration constants.
- `tests/storage_tests.rs`: Integration tests for all storage migration rules and error cases.
- `.maestro/plans/FEAT-13.md`: This execution plan.
- `.maestro/reports/task-001.done.md`: Final completion report (written last).

### Modify:
- `Cargo.toml`: Package name `typing-tutor`, `default-run = "typing-tutor"`.
- `src/lib.rs`: Add `pub mod storage;`.
- `src/main.rs`: Update crate name to `typing_tutor`.
- `src/bin/cli.rs`: Update crate imports and banner text to `"Typing Tutor"`.
- `src/ui/window.rs`: Wire `prepare_data_dir`, set window title to `"Typing Tutor"`, configure `WebContext` with WebView2 data path and best-effort legacy migration.
- `tests/profile_tests.rs`: Fix `SessionRecord` initializations; update crate import.
- `tests/profile_store_tests.rs`: Fix `SessionRecord` initializations; update crate import and temp dir names.
- `tests/user_ipc_tests.rs`: Fix `IpcRequest::SaveSessionResult` initializations; update crate import.
- `tests/asset_loader_tests.rs`: Update crate import to `typing_tutor`.
- `tests/embedded_assets_tests.rs`: Update crate import to `typing_tutor`.
- `tests/game_engine_tests.rs`: Update crate import to `typing_tutor`.
- `tests/ipc_profile_tests.rs`: Update crate import to `typing_tutor`.
- `tests/keyboard_mapping_tests.rs`: Update crate import to `typing_tutor`.
- `tests/rebranding_tests.rs`: Update checks for no legacy brand strings.
- `tests/typing_engine_tests.rs`: Update crate import to `typing_tutor`.
- `tests/ui_integration_tests.rs`: Update title checks and remove legacy brand string assertions.
- `assets/ui/index.html`: Update title and brand strings.
- `assets/ui/app.js`: Update header comments.
- `assets/ui/style.css`: Update header comments.
- `installer.iss`: Update setup variables, paths, and new AppId GUID.
- `run.bat`: Update executable name to `typing-tutor.exe`.
- `feature_list.json`: Update FEAT-13 entry status and evidence.
- `progress.md`: Log all completed work and real test results.
- `session-handoff.md`: Add "How to try it" instructions.

### Delete:
- `تشغيل_مدرب_الطباعة.bat`: Legacy Arabic-named launcher duplicate.

---

## 3. Tests to Write (Named, Requirements & Error Paths)

### In `tests/storage_tests.rs`:
- **Requirement 1**: `test_prepare_data_dir_creates_new_dir_when_neither_exists`
  - Validates that if neither `TypingTutor` nor `ArabicTyping` exists, `TypingTutor` directory is created and returned.
- **Requirement 2**: `test_prepare_data_dir_migrates_legacy_profiles_byte_identical`
  - Validates that when `ArabicTyping/profiles.json` exists and `TypingTutor/profiles.json` does not, the file is copied byte-identically.
- **Requirement 3**: `test_prepare_data_dir_never_overwrites_existing_new_profiles`
  - Validates that if `TypingTutor/profiles.json` already exists with distinct content, it is never overwritten even if `ArabicTyping/profiles.json` exists.
- **Requirement 4**: `test_prepare_data_dir_never_modifies_or_deletes_legacy_data`
  - Validates that after migration, `ArabicTyping/profiles.json` and directory remain intact, byte-identical, and un-deleted.
- **Error Path 1**: `test_prepare_data_dir_copy_failure_leaves_no_partial_file`
  - Validates that if copy fails (e.g., simulating unreadable source or simulated write interruption), error is returned and no target `profiles.json` or `.tmp` partial file remains.
- **Error Path 2**: `test_prepare_data_dir_handles_nonexistent_or_invalid_root`
  - Validates behavior when root path is pointing to an invalid file path where directory creation fails.

### In `tests/rebranding_tests.rs`:
- **Requirement 5**: `test_rebranding_no_legacy_brand_names_in_codebase`
  - Scans `src/`, `tests/`, `assets/ui/`, `Cargo.toml`, `installer.iss`, and `.bat` files to assert zero occurrences of `Arabic Typing Tutor`, `ArabicTyping`, and `arabictyping` (except the declared constants in `src/storage.rs`).

---

## 4. Execution Steps in Order

1. **Submit Plan Checkpoint**:
   - Call `maestro_checkpoint` (`kind: "plan"`) and wait for reviewer's verdict.
2. **Fix Baseline Test Compilation**:
   - Update `tests/profile_tests.rs`, `tests/profile_store_tests.rs`, and `tests/user_ipc_tests.rs` with missing fields.
   - Verify with `cargo test --test profile_tests --test profile_store_tests --test user_ipc_tests`.
3. **TDD Storage Module**:
   - **Red**: Create `tests/storage_tests.rs`. Run tests and observe failures.
   - **Green**: Implement `src/storage.rs` with `prepare_data_dir` and migration constants; expose in `src/lib.rs`.
   - **Refactor**: Verify all tests in `tests/storage_tests.rs` pass cleanly.
4. **Crate & Imports Renaming**:
   - Update `Cargo.toml` (`typing-tutor`, `default-run = "typing-tutor"`).
   - Update all `use arabictyping::` to `use typing_tutor::` in `src/` and `tests/`.
   - Update `src/main.rs` and `src/bin/cli.rs`.
5. **Desktop Window & WebView2 Context Integration**:
   - Wire `prepare_data_dir` in `src/ui/window.rs`.
   - Configure wry `WebContext` with `TypingTutor\WebView2` and best-effort migration from `arabictyping.exe.WebView2`.
   - Update window title to `"Typing Tutor"`.
6. **Installer & Launchers**:
   - Update `installer.iss` with new names and newly generated GUID.
   - Update `run.bat` and delete `تشغيل_مدرب_الطباعة.bat`.
7. **UI Assets Cleanup**:
   - Update `assets/ui/index.html`, `assets/ui/app.js`, and `assets/ui/style.css`.
   - Update `tests/rebranding_tests.rs` and `tests/ui_integration_tests.rs`.
8. **Full Verification**:
   - Run `cargo build --release && cargo test --all-targets`.
   - Run CLI binary verification: `cargo run --bin cli -- --lesson 1 --level beginner --lang arabic --dry-run`.
9. **Documentation & Handoff**:
   - Update `feature_list.json`, `progress.md`, `session-handoff.md`.
10. **Final Report**:
    - Write `.maestro/reports/task-001.done.md` as the very last step.
