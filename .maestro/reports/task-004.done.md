# Report task-004

- Status: done
- Feature id: FEAT-14
- Branch and commits: `feature/FEAT-14` (commit `07da3a0 fix(FEAT-14): resolve round 1 findings F1-F8: quarantine safety, bak fallback, test depth`, tip `07da3a0`)
- Plan: `.maestro/plans/FEAT-14.md`, checkpoint answer: APPROVED (task-004-q1, review depth: full)

## Files changed
- `src/model/profile.rs`: Added `LoadStatus::QuarantineFailed` and `LoadStatus::RecoveredFromBakOnly`; added `sweep_stale_temp_files` for `.<filename>.tmp.*` and `.<filename>.bak.tmp.*`; in `load_or_default_with_status`, sweep stale temps at load, check valid `.bak` before legacy `profile.json`, check `fs::rename` returning `QuarantineFailed` when rename fails, and only rename legacy `profile.json` to `.bak` if `save_atomic` succeeds.
- `src/ui/window.rs`: Wired `LoadStatus::QuarantineFailed` into save blocking (`allow_save = false`) with single-line stderr logging distinguishing reason; implemented `resolve_asset_with_roots` with release mode embedded-only isolation (does not even touch disk roots) and debug mode disk lookup.
- `assets/ui/app.js`: In `saveSessionResult`, derived `isTest` strictly from `currentExerciseType === 'test'` (removed "tests tab is active" fallback); deleted dead unused functions `selectDictation` and `selectArticle`.
- `tests/profile_store_tests.rs`: Rewrote `test_save_atomic_failure_leaves_target_intact_and_cleans_temp` using `share_mode(FILE_SHARE_READ)` on Windows; added tests for F1, F2, F6.1, F6.2, F6.3, F6.4, F7, and F8.
- `tests/asset_resolver_tests.rs`: Added `test_asset_resolution_release_mode_embed_only_and_debug_mode_disk` using injected roots to prove release returns None and debug returns Some without panicking on unreadable roots.
- `feature_list.json`: Updated verification evidence to 76 passing tests across 23 suites; left `review: "changes-requested"` untouched.
- `progress.md`: Appended task-004 findings F1-F8 implementation details and verification evidence.
- `session-handoff.md`: Updated test counts and added step-by-step instructions for testing `.bak` recovery and quarantine failure save-blocking.
- `.maestro/plans/FEAT-14.md`: Created detailed execution plan for round 1.

## TDD evidence

### 1. F1: Quarantine rename failure handling & save-blocking
- **Test**: `test_load_or_default_quarantine_failure_blocks_saves`
- **Red output**:
  ```text
  error[E0599]: no variant named `QuarantineFailed` found for enum `LoadStatus`
     --> tests\profile_store_tests.rs:436:21
      |
  436 |         LoadStatus::QuarantineFailed { error, recovered_from_bak } => {
      |                     ^^^^^^^^^^^^^^^^ variant not found in `LoadStatus`
  ```
- **Green output**:
  ```text
  test test_load_or_default_quarantine_failure_blocks_saves ... ok
  ```

### 2. F2: Missing `profiles.json` with valid `.bak` recovery (`RecoveredFromBakOnly`)
- **Test**: `test_load_or_default_missing_profiles_recovers_from_bak_only`
- **Red output**:
  ```text
  error[E0599]: no variant, associated function, or constant named `RecoveredFromBakOnly` found for enum `LoadStatus` in the current scope
     --> tests\profile_store_tests.rs:467:36
      |
  467 |     assert_eq!(status, LoadStatus::RecoveredFromBakOnly);
      |                                    ^^^^^^^^^^^^^^^^^^^^ variant, associated function, or constant not found in `LoadStatus`
  ```
- **Green output**:
  ```text
  test test_load_or_default_missing_profiles_recovers_from_bak_only ... ok
  ```

### 3. F5: Same-path destination replace lock test
- **Test**: `test_save_atomic_failure_leaves_target_intact_and_cleans_temp`
- **Reason it fails against old code**: In the old test, the failing save targeted a different path (`invalid_file`) and compared bytes against `store_path`, which proved nothing about target preservation during replace failure. When holding `share_mode(FILE_SHARE_READ)` on `store_path`, `fs::rename(&tmp_path, &store_path)` fails on Windows with an OS sharing violation. In the old code, failing to handle the rename error left the `.tmp` file behind. The rewritten test verifies that on replace failure, original bytes survive and no `.tmp` files leak in the directory.
- **Green output**:
  ```text
  test test_save_atomic_failure_leaves_target_intact_and_cleans_temp ... ok
  ```

### 4. F6.1: TransientIoError with valid `.bak` reports `recovered_from_bak: true`
- **Test**: `test_load_or_default_transient_io_error_with_valid_bak_recovers_and_reports_status`
- **Green output**:
  ```text
  test test_load_or_default_transient_io_error_with_valid_bak_recovers_and_reports_status ... ok
  ```

### 5. F6.2: Save after Corrupted + `.bak` recovery rewrites `profiles.json` and preserves quarantine
- **Test**: `test_save_after_corrupted_bak_recovery_rewrites_profiles_and_preserves_quarantine`
- **Green output**:
  ```text
  test test_save_after_corrupted_bak_recovery_rewrites_profiles_and_preserves_quarantine ... ok
  ```

### 6. F6.3: Backup write failure cleans up `.bak.tmp.*`
- **Test**: `test_save_atomic_backup_write_failure_cleans_up_temp_bak`
- **Green output**:
  ```text
  test test_save_atomic_backup_write_failure_cleans_up_temp_bak ... ok
  ```

### 7. F6.4: Meaningful `load_or_create` verification
- **Test**: `test_load_or_create_persists_default_profile_to_disk`
- **Green output**:
  ```text
  test test_load_or_create_persists_default_profile_to_disk ... ok
  ```

### 8. F6.5: Asset resolver injected root isolation (release vs debug)
- **Test**: `test_asset_resolution_release_mode_embed_only_and_debug_mode_disk`
- **Red output**:
  ```text
  error[E0432]: unresolved import `typing_tutor::ui::window::resolve_asset_with_roots`
   --> tests\asset_resolver_tests.rs:3:47
    |
  3 | use typing_tutor::ui::window::{resolve_asset, resolve_asset_with_roots};
    |                                               ^^^^^^^^^^^^^^^^^^^^^^^^ no `resolve_asset_with_roots` in `ui::window`
  ```
- **Green output**:
  ```text
  test test_asset_resolution_release_mode_embed_only_and_debug_mode_disk ... ok
  ```

### 9. F7: Stale temporary file sweeping at load
- **Test**: `test_load_sweeps_stale_temp_files`
- **Green output**:
  ```text
  test test_load_sweeps_stale_temp_files ... ok
  ```

### 10. F8: Legacy migration rename conditioned on save success
- **Test**: `test_legacy_profile_migration_renames_only_on_save_success`
- **Green output**:
  ```text
  test test_legacy_profile_migration_renames_only_on_save_success ... ok
  ```

## Verification
| Command | Result (real output, shortened) |
|---|---|
| `cargo build --release` | `Finished release profile [optimized] target(s) in 23.89s` |
| `cargo test --all-targets` | `76 passed; 0 failed; 0 ignored across 23 suites; finished in 0.22s` |
| `cargo test --test profile_store_tests` | `18 passed; 0 failed; 0 ignored; finished in 0.11s` |
| `cargo test --test asset_resolver_tests` | `5 passed; 0 failed; 0 ignored; finished in 0.01s` |
| `cargo test --test ipc_profile_tests` | `4 passed; 0 failed; 0 ignored; finished in 0.00s` |
| `cargo test --test storage_tests` | `16 passed; 0 failed; 0 ignored; finished in 0.05s` |

Mutation (if configured): Not configured in `config.json`.

## Tests changed or removed
- `test_save_atomic_failure_leaves_target_intact_and_cleans_temp`: Rewritten to lock destination path on Windows via `share_mode(FILE_SHARE_READ)` and assert destination bytes survive and no temp files leak (finding 5).
- `test_load_or_create_delegates_to_load_or_default_and_persists`: Replaced with `test_load_or_create_persists_default_profile_to_disk` to verify physical serialization on disk and preservation of existing files (finding 6).

## Problems / assumptions
- None. All 8 findings (F1-F8) were fully resolved, verified via TDD, and all 76 tests across 23 test suites pass green.
