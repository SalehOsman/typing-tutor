# Plan FEAT-13 (Round 1 Fixes): Migration Data-Safety Findings

## 1. Approach & Rejected Alternatives

### Approach
1. **F1 (Blocking) - Prevent Default ProfileStore Startup Persistence on Missing/Failed Migration**:
   - In `src/model/profile.rs`, implement `ProfileStore::load_or_default<P: AsRef<Path>>(path: P) -> Self`. Unlike `load_or_create`, if `path` does not exist (and legacy `profile.json` does not exist), it constructs `Self::new()` purely in-memory without calling `save_atomic(path)`.
   - In `src/ui/window.rs`, replace `ProfileStore::load_or_create(&profiles_path)` with `ProfileStore::load_or_default(&profiles_path)`. First disk persistence occurs only when a user action issues an IPC command handled by `store.save_atomic(...)`. If startup migration failed or was skipped, no empty `TypingTutor\profiles.json` is created, allowing subsequent startups to retry migration cleanly.

2. **F2 - Non-Replacing Atomic File Publish & Temp Cleanup**:
   - In `src/storage.rs`, extract and export `publish_temp_file(temp_path: &Path, target_path: &Path) -> io::Result<()>`.
   - Use `fs::hard_link(temp_path, target_path)`:
     - On `Ok(())`: link created; remove `temp_path`; return `Ok(())`.
     - On `Err(e)` if `e.kind() == io::ErrorKind::AlreadyExists`: another instance won the race; target is preserved; remove `temp_path`; return `Ok(())`.
     - On any other `Err(e)`: remove `temp_path`; return `Err(e)`.
   - Update `prepare_data_dir` to use `publish_temp_file`.
   - Optional F7: At start of `prepare_data_dir`, iterate `target_dir` and remove any stale `.profiles.json.tmp.*` files.

3. **F3 - Atomic WebView2 Migration via Sibling Temp Directory**:
   - In `src/storage.rs`, implement `migrate_webview2_dir(src: &Path, target_webview2_dir: &Path) -> io::Result<()>`.
   - If `target_webview2_dir.exists()`, return `Ok(())`.
   - Determine sibling temp folder `let temp_dir = parent.join("WebView2.migrating");`. Remove any stale `temp_dir` if present.
   - Recursively copy from `src` to `temp_dir` using `copy_dir_all`.
   - If copying succeeds, publish by renaming `temp_dir` to `target_webview2_dir`. If target already exists at rename time, remove `temp_dir` and return `Ok(())`.
   - If copying or renaming fails, ensure `temp_dir` is removed via `fs::remove_dir_all(&temp_dir)` and return `Err(e)`. `target_webview2_dir` is never created in a partial state.

4. **F4 - Deterministic Multi-Candidate Legacy WebView2 Discovery**:
   - In `src/storage.rs`, define constant `pub const LEGACY_INSTALL_DIR_NAME: &str = "ArabicTyping";` (satisfying the `LEGACY` name requirement and line rule in `tests/rebranding_tests.rs`).
   - Implement pure candidate resolution function:
     `pub fn get_legacy_webview2_candidates(exe_dir: Option<&Path>, local_app_data: Option<&Path>, program_files: Option<&Path>) -> Vec<PathBuf>`.
     Search order:
     1. `exe_dir.map(|p| p.join(LEGACY_WEBVIEW2_DIR_NAME))`
     2. `local_app_data.map(|p| p.join("Programs").join(LEGACY_INSTALL_DIR_NAME).join(LEGACY_WEBVIEW2_DIR_NAME))`
     3. `program_files.map(|p| p.join(LEGACY_INSTALL_DIR_NAME).join(LEGACY_WEBVIEW2_DIR_NAME))`
   - In `src/ui/window.rs`, resolve environment variables `LOCALAPPDATA` and `ProgramFiles`, call `get_legacy_webview2_candidates`, and invoke `migrate_webview2_dir` on the first existing candidate directory.

5. **F5 - Strict SessionRecord Deserialization & Timestamp Preservation**:
   - In `src/model/profile.rs`, update `Deserialize` for `SessionRecord`:
     - If both `date_iso` and `timestamp` are `None`: return `Err(serde::de::Error::missing_field("date_iso"))`.
     - If `date_iso` is present and `timestamp` is `None`: set `date_iso` to the string and keep `timestamp: None` (do not synthesize a timestamp).
     - If `timestamp` is present and `date_iso` is `None`: set `date_iso` to `timestamp.clone()` and `timestamp: Some(...)`.
     - If both are present: set each to its parsed value.
   - In `tests/profile_tests.rs`, update the 3rd assertion of `test_session_record_deserialization_legacy_timestamp_compatibility` to assert `rec3.timestamp == None`, document the change in `progress.md`, and add a unit test asserting error on missing both fields.

6. **Cleanup & Verification**:
   - Deduplicate `feature_list.json` by merging the two `FEAT-13` entries into a single entry, keeping `"review": "changes-requested"`.
   - Execute verification: `cargo build --release && cargo test --all-targets`.

### Rejected Alternatives
- **Alternative 1 (for F1 - Marker file / in-place creation)**: Creating a dummy marker file or keeping `load_or_create` behavior and writing an uncommitted marker file. Rejected because keeping `ProfileStore` unpersisted in-memory until an explicit user IPC action occurs is strictly simpler, adheres to zero side-effects on startup, and guarantees uninhibited migration retry on next start.
- **Alternative 2 (for F2 - TOCTOU exists() check + rename)**: Checking `target_file.exists()` and calling `fs::rename`. Rejected because Windows `rename` replaces target files or produces sharing violations under concurrent instances; `hard_link` with `AlreadyExists` mapped to success is atomic on the filesystem level and completely eliminates TOCTOU overwrite windows while guaranteeing temp file deletion.
- **Alternative 3 (for F3 - Direct destination copy with rollback delete)**: Copying files directly into `WebView2/` and attempting `fs::remove_dir_all` on error. Rejected because an abrupt process termination (power loss, task kill) leaves a corrupted partial folder in place that prevents future migration retries. Sibling staging (`WebView2.migrating`) guarantees atomic transition upon completion.

---

## 2. Files to Create or Change

| File | Nature of Change |
|---|---|
| `src/model/profile.rs` | Add `ProfileStore::load_or_default`; fix `SessionRecord::deserialize` to reject missing date/timestamp and avoid synthesizing timestamp |
| `src/storage.rs` | Add `LEGACY_INSTALL_DIR_NAME`; add `publish_temp_file`; add stale temp file cleanup to `prepare_data_dir`; add `migrate_webview2_dir`; add `get_legacy_webview2_candidates` |
| `src/ui/window.rs` | Switch `ProfileStore::load_or_create` to `ProfileStore::load_or_default`; integrate `get_legacy_webview2_candidates` and `migrate_webview2_dir` |
| `tests/storage_tests.rs` | Add tests for F1, F2, F3 (success + failure), F4, and F7 |
| `tests/profile_tests.rs` | Update test 3 of timestamp compatibility (timestamp is None); add test for missing both fields (F5) |
| `feature_list.json` | Merge the two `FEAT-13` entries into one, preserving reviewer's `review` field |
| `progress.md` | Log decisions, rationale for test update, and verification outputs |
| `session-handoff.md` | Update with how-to-try-it and current status |
| `.maestro/reports/task-002.done.md` | Final report following report template (written last) |

---

## 3. Test List (One per Requirement & Error Path)

1. **F1 - Startup load non-persistence & retry**:
   - `test_startup_load_or_default_does_not_persist_when_missing`: Verify `ProfileStore::load_or_default` on non-existent path creates in-memory default but does not create file on disk.
   - `test_failed_migration_leaves_no_profiles_and_subsequent_run_succeeds`: Simulate blocked `prepare_data_dir` -> call `load_or_default` -> assert `profiles.json` was not created -> unblock path -> call `prepare_data_dir` -> assert legacy bytes successfully migrated.
2. **F2 - Non-replacing publish & temp cleanup**:
   - `test_publish_temp_file_success`: Verify `publish_temp_file` atomically links temp to non-existent target and deletes temp file.
   - `test_publish_temp_file_preexisting_target_preserves_target_and_removes_temp`: Target file already exists with specific bytes; call `publish_temp_file` with temp containing different bytes; assert target bytes remain completely unchanged and temp file is removed.
3. **F3 - WebView2 atomic migration**:
   - `test_migrate_webview2_dir_nested_tree_copied_byte_identical`: Recursive multi-level directory with files migrated into target `WebView2`; assert byte-identical structure and cleanup of temp staging directory.
   - `test_migrate_webview2_dir_failure_leaves_no_target_and_cleans_temp`: Source directory disappears or file copy fails; assert `WebView2` is NOT created and sibling temp directory `WebView2.migrating` is deleted.
   - `test_migrate_webview2_dir_skips_if_target_already_exists`: Target directory already exists; migration returns `Ok(())` without copying or creating temp folder.
4. **F4 - Legacy WebView2 candidate ordering**:
   - `test_get_legacy_webview2_candidates_ordering_and_filtering`: Pass exe dir, local app data, and program files; verify candidates list contains exactly 3 entries in proper order; test with `None` values to verify proper filtering.
5. **F5 - SessionRecord deserialization edge cases**:
   - `test_session_record_deserialization_date_iso_only_leaves_timestamp_none`: Deserializing record with only `date_iso` yields `timestamp: None`.
   - `test_session_record_deserialization_missing_both_errors`: Deserializing record missing both `date_iso` and `timestamp` returns an error with `missing field \`date_iso\``.
6. **F7 - Stale temp cleanup**:
   - `test_prepare_data_dir_cleans_stale_temp_files`: Populate target directory with `.profiles.json.tmp.99999`; run `prepare_data_dir`; verify stale temp file is removed.

---

## 4. Execution Steps (In Order)

1. **Plan Checkpoint**:
   - Call `maestro_checkpoint` with kind `"plan"`, project root, task `"002"`, and plan summary.
   - Wait for `APPROVED` or corrections from Claude.
2. **TDD Phase 1 - F5 (SessionRecord Deserialization)**:
   - Update `tests/profile_tests.rs` with new/updated tests.
   - Run `cargo test --test profile_tests` to observe RED failure.
   - Update `src/model/profile.rs` deserializer to fix behavior.
   - Run `cargo test --test profile_tests` to observe GREEN pass.
3. **TDD Phase 2 - F1 & F2 (ProfileStore Non-Persistence, Publish Helper & Stale Cleanup)**:
   - Add tests for F1, F2, and F7 in `tests/storage_tests.rs` and `tests/profile_store_tests.rs`.
   - Run `cargo test --test storage_tests` to observe RED failure.
   - Implement `ProfileStore::load_or_default` in `src/model/profile.rs`.
   - Implement `publish_temp_file` and stale file cleanup in `src/storage.rs`.
   - Update `src/ui/window.rs` to use `load_or_default`.
   - Run `cargo test --test storage_tests` to observe GREEN pass.
4. **TDD Phase 3 - F3 & F4 (WebView2 Atomic Migration & Candidate Resolution)**:
   - Add tests for F3 and F4 in `tests/storage_tests.rs`.
   - Run `cargo test --test storage_tests` to observe RED failure.
   - Implement `LEGACY_INSTALL_DIR_NAME`, `get_legacy_webview2_candidates`, and `migrate_webview2_dir` in `src/storage.rs`.
   - Wire candidate search and migration into `src/ui/window.rs`.
   - Run `cargo test --test storage_tests` to observe GREEN pass.
5. **Rebranding & Full Suite Check**:
   - Run `cargo test --test rebranding_tests` to ensure no forbidden legacy strings were introduced.
   - Run `cargo test --all-targets` and `cargo build --release`.
6. **Feature List & Documentation Updates**:
   - Merge the two `FEAT-13` entries in `feature_list.json` into one, retaining the `review` property.
   - Update `progress.md` with decisions, test modifications, and verification output.
   - Update `session-handoff.md` with instructions.
7. **Final Report (Stop Point 2)**:
   - Write `.maestro/reports/task-002.done.md` with TDD evidence (red and green output), git commits, and verification.
