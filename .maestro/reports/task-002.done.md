# Report task-002

- Status: done
- Feature id: FEAT-13
- Branch and commits: `feature/FEAT-13`, commit `552ee64 fix(FEAT-13): resolve migration data-safety findings (round 1)`
- Plan: `.maestro/plans/FEAT-13.md`, checkpoint answer: APPROVED (Reviewer Notes 1 and 2 incorporated)

## Files changed
- `src/model/profile.rs`: Added `ProfileStore::load_or_default` which returns an in-memory default store without writing to disk if missing; updated `SessionRecord::deserialize` to return `missing_field("date_iso")` error when both date and timestamp are absent and leave `timestamp` as `None` when only `date_iso` is present.
- `src/storage.rs`: Added `publish_temp_file` and `publish_temp_file_via_create_new` ensuring existing target files are never replaced; added stale `.profiles.json.tmp.*` cleanup at start of `prepare_data_dir`; added `should_allow_profile_save`; implemented atomic `migrate_webview2_dir` via sibling temp staging (`WebView2.migrating`); defined constant `LEGACY_INSTALL_DIR_NAME = "ArabicTyping"`; implemented pure candidate resolver `get_legacy_webview2_candidates`.
- `src/ui/window.rs`: Replaced `load_or_create` with `load_or_default` at startup; gated IPC profile saving with `should_allow_profile_save(migration_failed, legacy_profiles_exist)`; wired WebView2 migration to resolve candidate paths via `get_legacy_webview2_candidates` and migrate atomically with `migrate_webview2_dir`.
- `tests/profile_tests.rs`: Updated case 3 in `test_session_record_deserialization_legacy_timestamp_compatibility` to assert `timestamp: None`; added `test_session_record_deserialization_missing_both_errors`.
- `tests/storage_tests.rs`: Added 10 new tests covering F1 (load_or_default non-persistence & startup retry), F2 (non-replacing publish & create_new fallback), F3 (nested tree atomic migration & failure cleanup), F4 (candidate ordering & filtering), and F7 (stale temp file cleanup).
- `feature_list.json`: Merged the two duplicate `FEAT-13` entries into a single entry, updated verification evidence, and preserved `"review": "changes-requested"`.
- `progress.md`: Appended task-002 summary, rationale for test change, and verification output.
- `session-handoff.md`: Updated test counts (55 tests across 22 suites) and "How to try it" instructions.
- `.maestro/plans/FEAT-13.md`: Detailed approach, rejected alternatives, test specifications, and review checkpoint notes.

## TDD evidence

### 1. F5: SessionRecord Deserialization (`tests/profile_tests.rs`)
- **Red output (before fix in `src/model/profile.rs`)**:
  ```
  running 5 tests
  test test_profile_json_serialization_and_deserialization ... ok
  test test_session_record_deserialization_missing_both_errors ... FAILED
  test test_session_record_deserialization_legacy_timestamp_compatibility ... FAILED
  test test_user_profile_creation_and_defaults ... ok
  test test_user_profile_record_session ... ok

  failures:

  ---- test_session_record_deserialization_missing_both_errors stdout ----
  thread 'test_session_record_deserialization_missing_both_errors' panicked at tests\profile_tests.rs:126:5:
  Must fail when both date_iso and timestamp are absent

  ---- test_session_record_deserialization_legacy_timestamp_compatibility stdout ----
  thread 'test_session_record_deserialization_legacy_timestamp_compatibility' panicked at tests\profile_tests.rs:112:5:
  assertion `left == right` failed
    left: Some("2026-11-07T08:00:00Z")
   right: None
  ```
- **Green output (after implementing custom deserializer logic)**:
  ```
  running 5 tests
  test test_profile_json_serialization_and_deserialization ... ok
  test test_session_record_deserialization_legacy_timestamp_compatibility ... ok
  test test_session_record_deserialization_missing_both_errors ... ok
  test test_user_profile_creation_and_defaults ... ok
  test test_user_profile_record_session ... ok

  test result: ok. 5 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.01s
  ```

### 2. F1, F2 & F7: ProfileStore Non-Persistence, Publish Helper & Stale Cleanup (`tests/storage_tests.rs`)
- **Red output (before implementation)**:
  ```
  error[E0432]: unresolved imports `typing_tutor::storage::publish_temp_file`, `typing_tutor::storage::publish_temp_file_via_create_new`, `typing_tutor::storage::should_allow_profile_save`
  error[E0599]: no associated function or constant named `load_or_default` found for struct `ProfileStore`
  error: could not compile `typing-tutor` (test "storage_tests") due to 3 previous errors
  ```
- **Green output (after implementing `load_or_default`, `publish_temp_file`, `publish_temp_file_via_create_new`, and stale cleanup)**:
  ```
  running 12 tests
  test test_prepare_data_dir_creates_new_dir_when_neither_exists ... ok
  test test_prepare_data_dir_handles_invalid_root ... ok
  test test_prepare_data_dir_copy_failure_leaves_no_partial_file ... ok
  test test_prepare_data_dir_never_modifies_or_deletes_legacy_data ... ok
  test test_prepare_data_dir_never_overwrites_existing_new_profiles ... ok
  test test_failed_migration_leaves_no_profiles_and_subsequent_run_succeeds ... ok
  test test_prepare_data_dir_migrates_legacy_profiles_byte_identical ... ok
  test test_prepare_data_dir_removes_stale_temp_files ... ok
  test test_should_allow_profile_save_logic ... ok
  test test_publish_temp_file_preexisting_target_leaves_bytes_unchanged_and_cleans_temp ... ok
  test test_startup_load_or_default_does_not_persist_when_missing ... ok
  test test_publish_temp_file_via_create_new_fallback ... ok

  test result: ok. 12 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.03s
  ```

### 3. F3 & F4: WebView2 Atomic Migration & Candidate Resolution (`tests/storage_tests.rs`)
- **Red output (before implementation)**:
  ```
  error[E0432]: unresolved imports `typing_tutor::storage::get_legacy_webview2_candidates`, `typing_tutor::storage::migrate_webview2_dir`, `typing_tutor::storage::LEGACY_INSTALL_DIR_NAME`
  error: could not compile `typing-tutor` (test "storage_tests") due to 1 previous error
  ```
- **Green output (after implementing `LEGACY_INSTALL_DIR_NAME`, `get_legacy_webview2_candidates`, `migrate_webview2_dir`)**:
  ```
  running 16 tests
  test test_get_legacy_webview2_candidates_ordering_and_filtering ... ok
  test test_migrate_webview2_dir_failure_leaves_no_target_and_cleans_temp ... ok
  test test_migrate_webview2_dir_skips_when_target_already_exists ... ok
  test test_prepare_data_dir_copy_failure_leaves_no_partial_file ... ok
  test test_migrate_webview2_dir_nested_tree_copied_byte_identical ... ok
  test test_prepare_data_dir_creates_new_dir_when_neither_exists ... ok
  test test_failed_migration_leaves_no_profiles_and_subsequent_run_succeeds ... ok
  test test_prepare_data_dir_handles_invalid_root ... ok
  test test_prepare_data_dir_never_overwrites_existing_new_profiles ... ok
  test test_prepare_data_dir_removes_stale_temp_files ... ok
  test test_prepare_data_dir_never_modifies_or_deletes_legacy_data ... ok
  test test_prepare_data_dir_migrates_legacy_profiles_byte_identical ... ok
  test test_should_allow_profile_save_logic ... ok
  test test_publish_temp_file_preexisting_target_leaves_bytes_unchanged_and_cleans_temp ... ok
  test test_startup_load_or_default_does_not_persist_when_missing ... ok
  test test_publish_temp_file_via_create_new_fallback ... ok

  test result: ok. 16 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.05s
  ```

### 4. Rebranding Compliance Check (`tests/rebranding_tests.rs`)
- **Red output (temporary doc comment formatting)**:
  ```
  thread 'test_rebranding_no_legacy_brand_names' panicked at tests\rebranding_tests.rs:40:9:
  Forbidden legacy brand in F:\arabictyping\src\storage.rs at line 140
  ```
- **Green output (with LEGACY compliance across all doc/code lines)**:
  ```
  running 2 tests
  test test_rebranding_no_sakhr_in_ui ... ok
  test test_rebranding_no_legacy_brand_names ... ok

  test result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.02s
  ```

## Verification

| Command | Result (real output, shortened) |
|---|---|
| `cargo build --release` | Finished `release` profile [optimized] target(s) in 0.49s. Standalone binary: `target/release/typing-tutor.exe` (27.2 MB). |
| `cargo test --all-targets` | Finished `test` profile [unoptimized + debuginfo] target(s) in 13.41s. 55 tests passed across 22 test suites (100% green, 0 failed, 0 ignored). |

Mutation (if configured): Not configured (`mutation_cmd` is empty in `config.json`).

## Tests changed or removed
- `tests/profile_tests.rs`: In `test_session_record_deserialization_legacy_timestamp_compatibility` case 3 (record containing only `date_iso`), updated assertion `assert_eq!(rec3.timestamp, None);` (previously asserted `Some(...)`).
  - *Reason*: Deserializing a record with only `date_iso` must not synthesize a non-existent `timestamp`; doing so corrupts legacy record fidelity and invents timestamp data that was never recorded.

## Problems / assumptions
- Note 1 (F2 fallback): `publish_temp_file` uses `fs::hard_link` as the primary atomic publish mechanism, falling back to `publish_temp_file_via_create_new` (`OpenOptions::new().write(true).create_new(true)`) for FAT32, exFAT, and network shares where hard links are not supported.
- Note 2 (F1 gating): `should_allow_profile_save` gates IPC save calls in `src/ui/window.rs` when `migration_failed && legacy_profiles_exist`, ensuring a running instance started under temporary file locks cannot strand existing legacy user profiles.
