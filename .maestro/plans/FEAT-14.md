# Plan: FEAT-14 (Round 1 Fixes) - Quarantine Safety, Backup Recovery and Test Depth

## 1. Approach & Rejected Alternatives

### A. F1 (Blocking): Quarantine Rename Check & QuarantineFailed Status
- **Approach**: In `ProfileStore::load_or_default_with_status`:
  1. When file content is corrupt JSON or empty profiles `[]`, attempt `fs::rename(path_ref, &quarantine_path)`.
  2. Check the `rename` result:
     - If `rename` succeeds (`Ok(())`): return `LoadStatus::Corrupted { quarantined_as, recovered_from_bak }` where `quarantined_as` is the new path.
     - If `rename` fails (`Err(e)`): do NOT return `Corrupted`. Instead return `LoadStatus::QuarantineFailed { error: e.to_string(), recovered_from_bak }`. The store in memory is loaded from `.bak` if valid, or default `ProfileStore::new()`.
  3. In `src/ui/window.rs`:
     - If `load_status` is `LoadStatus::TransientIoError { .. }` or `LoadStatus::QuarantineFailed { .. }`, disable profile saves (`allow_save = false`) and log exactly one warning line to stderr. This prevents subsequent saves from overwriting the un-quarantined corrupted file.
  4. In tests (`tests/profile_store_tests.rs`):
     - Under `#[cfg(windows)]`, open `profiles.json` with `std::os::windows::fs::OpenOptionsExt::share_mode(FILE_SHARE_READ)` only (denying `FILE_SHARE_DELETE`).
     - `read_to_string` succeeds, but `fs::rename` fails.
     - Assert status is `QuarantineFailed` and corrupted bytes on disk remain intact.
- **Rejected Alternative**: Silently ignoring rename failure and returning `Corrupted`.
  - *Reason*: If rename fails (e.g. file locked without delete access), returning `Corrupted` keeps saves enabled, which causes the next save to overwrite the corrupt original before any diagnosis or recovery.

### B. F2: Missing `profiles.json` with Valid `.bak` Fallback (`RecoveredFromBakOnly`)
- **Approach**:
  1. When `!path_ref.exists()`:
     - First check if `bak_path` (`profiles.json.bak`) exists and contains a valid store (`read_valid_store(&bak_path)`).
     - If valid: return `(bak_store, LoadStatus::RecoveredFromBakOnly)`. Do NOT write to disk at load time.
     - The next call to `save_atomic` will write `profiles.json` from this recovered store. Because `profiles.json` does not exist prior to this first save, `save_atomic`'s `read_valid_store(path_ref).is_some()` is false, guaranteeing the valid `.bak` is NOT overwritten with default data.
     - If `bak_path` is missing or invalid: proceed to check legacy same-folder `profile.json`.
     - If legacy `profile.json` is missing or invalid: return `(ProfileStore::new(), LoadStatus::NotFound)`.
- **Rejected Alternative**: Defaulting to fresh `ProfileStore::new()` when `profiles.json` is absent despite a valid `profiles.json.bak`.
  - *Reason*: If `profiles.json` was deleted or moved, discarding `.bak` causes catastrophic data loss.

### C. F3 & F4: Frontend Exercise Type Cleanup (`assets/ui/app.js`)
- **Approach**:
  1. In `saveSessionResult`:
     - Determine `isTest` strictly via `currentExerciseType === 'test'`.
     - Remove `document.getElementById('nav-tab-tests')?.classList.contains('active')` fallback.
  2. Grep confirmed `selectDictation` and `selectArticle` have zero callers across `index.html` and `app.js`. Delete both unused functions.
- **Rejected Alternative**: Keeping the DOM tab active check.
  - *Reason*: Starting a weak-keys drill or article practice while the Tests tab was historically highlighted falsely attributes the session as a Test.

### D. F5: Same-Path Destination Replace Lock Test
- **Approach**:
  - Rewrite `test_save_atomic_failure_leaves_target_intact_and_cleans_temp`:
    1. Create valid store at `store_path` ("safe_user").
    2. Open `store_path` with `share_mode(FILE_SHARE_READ)` under `#[cfg(windows)]`.
    3. Attempt `save_atomic(&store_path)` with "failed_user".
    4. Assert save returns `Err`, `store_path` bytes match original bytes, and no `.tmp` files remain.
  - *Why it fails against delete-first*: A delete-first implementation calls `fs::remove_file(&store_path)`. If delete-first were used with delete sharing or if the file was deleted prior to a failing rename, the original bytes would be lost. In the old test, the failing save targeted a different path (`invalid_file`), which tested nothing about target preservation during replace failure.
- **Rejected Alternative**: Saving to an invalid child folder or directory target.
  - *Reason*: Does not exercise the replace-onto-target failure path of `fs::rename`.

### E. F6: Comprehensive Test Depth Expansion
- **Approach**:
  1. `test_load_or_default_transient_io_error_with_valid_bak_recovers_and_reports_status`: Transient I/O error on `profiles.json` with valid `.bak` returns .bak store with `recovered_from_bak: true`.
  2. `test_save_after_corrupted_bak_recovery_rewrites_profiles_and_preserves_quarantine`: After Corrupted + .bak recovery, saving writes `profiles.json` with recovered data and leaves `quarantined_as` file untouched.
  3. `test_save_atomic_backup_write_failure_cleans_up_temp_bak`: When backup directory creation/write fails, verify no `.bak.tmp.*` temp files remain in directory.
  4. `test_load_or_create_persists_default_profile_to_disk`: Make `load_or_create` test meaningful by verifying actual serialized JSON content on disk and verifying that calling on existing store preserves it.
  5. `test_asset_resolution_release_mode_embed_only_and_debug_mode_disk`: Expose `resolve_asset_with_roots(uri_path, is_debug, disk_roots: &[&Path])`. In release mode (`is_debug = false`), verify that a disk-only file in an injected root returns `None`; in debug mode (`is_debug = true`), verify the exact same file returns `Some(...)`.
- **Rejected Alternative**: Testing release asset resolution only against current working directory.
  - *Reason*: Pollutes project repository and cannot isolate disk lookups from embedded assets.

### F. F7: Stale Temp File Sweeping at Load
- **Approach**:
  - In `load_or_default_with_status`, scan `parent` directory and remove any files whose name starts with `.<file_name>.tmp.` or `.<file_name>.bak.tmp.`.
  - Add test `test_load_sweeps_stale_temp_files`.
- **Rejected Alternative**: Leaving stale temp files until reboot.
  - *Reason*: Crashed processes gradually accumulate hidden temp files in user's profile directory.

### G. F8: Safe Legacy `profile.json` Migration
- **Approach**:
  - In `load_or_default_with_status`, when migrating legacy `profile.json`, only rename `legacy_path` to `profile.json.bak` if `store.save_atomic(path_ref).is_ok()`.
  - Add test `test_legacy_profile_migration_renames_only_on_save_success`.
- **Rejected Alternative**: Renaming legacy file regardless of save result.
  - *Reason*: If saving to `profiles.json` fails, renaming legacy file to `.bak` leaves no active profile file.

---

## 2. Files to Create or Change

- `src/model/profile.rs`:
  - Add `LoadStatus::RecoveredFromBakOnly` and `LoadStatus::QuarantineFailed { error: String, recovered_from_bak: bool }`.
  - In `load_or_default_with_status`:
    - Add stale temp sweeping for `.<file_name>.tmp.*` and `.<file_name>.bak.tmp.*`.
    - Check valid `.bak` in `!path_ref.exists()` before legacy `profile.json`.
    - Only rename legacy `profile.json` to `.bak` if `save_atomic` succeeds.
    - Check `fs::rename` for quarantine; on error return `QuarantineFailed`.
- `src/ui/window.rs`:
  - Handle `LoadStatus::QuarantineFailed` by setting `allow_save = false` and logging warning to stderr.
  - Implement `resolve_asset_with_roots(uri_path, is_debug, disk_roots: &[&Path])` and wire `resolve_asset` to call it with default roots.
- `assets/ui/app.js`:
  - Remove DOM tab check in `saveSessionResult` (`isTest = currentExerciseType === 'test'`).
  - Delete dead functions `selectDictation` and `selectArticle`.
- `tests/profile_store_tests.rs`:
  - Rewrite `test_save_atomic_failure_leaves_target_intact_and_cleans_temp` using Windows share lock.
  - Add F1 quarantine failure test (`test_load_or_default_quarantine_failure_blocks_saves`).
  - Add F2 missing file with valid .bak test (`test_load_or_default_missing_profiles_recovers_from_bak_only`).
  - Add F6 tests:
    - `test_load_or_default_transient_io_error_with_valid_bak_recovers_and_reports_status`
    - `test_save_after_corrupted_bak_recovery_rewrites_profiles_and_preserves_quarantine`
    - `test_save_atomic_backup_write_failure_cleans_up_temp_bak`
    - `test_load_or_create_persists_default_profile_to_disk`
  - Add F7 stale temp sweep test (`test_load_sweeps_stale_temp_files`).
  - Add F8 legacy migration save check test (`test_legacy_profile_migration_renames_only_on_save_success`).
- `tests/asset_resolver_tests.rs`:
  - Update tests to use `resolve_asset_with_roots`, asserting release mode returns `None` and debug mode returns `Some(...)` for an injected disk root.
- `feature_list.json`: Update evidence for FEAT-14.
- `progress.md`: Append round 1 fix decisions and verification output.
- `session-handoff.md`: Update handoff notes.
- `.maestro/reports/task-004.done.md`: Written last following template.

---

## 3. Tests to Write (Named & Categorized)

1. `test_load_or_default_quarantine_failure_blocks_saves` (F1 requirement & error path):
   - Corrupt `profiles.json` locked with `share_mode(FILE_SHARE_READ)` on Windows.
   - Asserts `load_or_default_with_status` returns `LoadStatus::QuarantineFailed`.
   - Asserts corrupt bytes on disk are untouched.
2. `test_load_or_default_missing_profiles_recovers_from_bak_only` (F2 requirement):
   - `profiles.json` absent, `profiles.json.bak` valid.
   - Asserts status is `LoadStatus::RecoveredFromBakOnly` and recovered store matches backup.
   - Asserts subsequent `save_atomic` creates `profiles.json` without modifying `.bak`.
3. `test_save_atomic_failure_leaves_target_intact_and_cleans_temp` (F5 requirement & error path):
   - Rewrite: lock existing valid `profiles.json` with `share_mode(FILE_SHARE_READ)` on Windows.
   - Saving to same path fails; asserts original bytes intact and no `.tmp` files remain.
4. `test_load_or_default_transient_io_error_with_valid_bak_recovers_and_reports_status` (F6 requirement):
   - Transient I/O on `profiles.json` (locked / dir) with valid `.bak`.
   - Asserts `LoadStatus::TransientIoError { recovered_from_bak: true, .. }` and store matches `.bak`.
5. `test_save_after_corrupted_bak_recovery_rewrites_profiles_and_preserves_quarantine` (F6 requirement):
   - After Corrupted + .bak recovery, saving rewrites `profiles.json` and preserves quarantined file.
6. `test_save_atomic_backup_write_failure_cleans_up_temp_bak` (F6 error path):
   - Block backup creation (dir at `.bak`), assert `save_atomic` succeeds and leaves no `.bak.tmp.*`.
7. `test_load_or_create_persists_default_profile_to_disk` (F6 requirement):
   - Test non-existent file creates default profile on disk, verifies disk JSON matches schema, and verifies existing file is preserved.
8. `test_asset_resolution_release_mode_embed_only_and_debug_mode_disk` (F6 requirement):
   - File exists only in injected root: release mode returns `None`; debug mode returns `Some`.
9. `test_load_sweeps_stale_temp_files` (F7 requirement):
   - Stale `.profiles.json.tmp.*` and `.profiles.json.bak.tmp.*` files in directory are deleted on load.
10. `test_legacy_profile_migration_renames_only_on_save_success` (F8 requirement & error path):
    - When `save_atomic` succeeds, `profile.json` renamed to `.bak`.
    - When target path cannot be saved, `profile.json` is not renamed.

---

## 4. Execution Steps

1. **Plan Checkpoint**: Submit plan via `maestro_checkpoint` (kind: "plan", task_id: "004") and wait for `APPROVED`.
2. **Branch**: Continue on branch `feature/FEAT-14`.
3. **TDD Phase 1 - Model & Tests (`src/model/profile.rs`, `tests/profile_store_tests.rs`)**:
   - Write red tests for F1, F2, F5, F6 (1-4), F7, F8. Run and capture red failure output.
   - Implement `LoadStatus::{QuarantineFailed, RecoveredFromBakOnly}`, quarantine rename check, stale temp sweep, `.bak` precedence, legacy rename condition in `src/model/profile.rs`.
   - Run tests and capture green output.
4. **TDD Phase 2 - UI & Frontend (`src/ui/window.rs`, `assets/ui/app.js`)**:
   - Update `window.rs` to block saves on `QuarantineFailed`.
   - Implement `resolve_asset_with_roots` in `window.rs`.
   - Write red tests in `tests/asset_resolver_tests.rs`. Run and capture red failure.
   - Run tests and capture green output.
   - Clean up `assets/ui/app.js` (F3 `isTest` fix, F4 deletion of dead functions).
5. **Self-Verification**:
   - Run `cargo build --release && cargo test --all-targets`.
   - Update `feature_list.json` (`status: "passing"` with full test output).
   - Update `progress.md` and `session-handoff.md`.
6. **Report**:
   - Write `.maestro/reports/task-004.done.md` following `.maestro/report-template.md` as the very last step.
