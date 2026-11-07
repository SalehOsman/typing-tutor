# Report task-001

- Status: done
- Feature id: FEAT-13
- Branch and commits: `feature/FEAT-13`, commit `52333e24ea1288ad7a29174222c9d7630ca1d022`
- Plan: `.maestro/plans/FEAT-13.md`, checkpoint answer: APPROVED (Full review depth, all 6 reviewer notes applied)

## Files changed
- `Cargo.toml`: Package name `typing-tutor`, `default-run = "typing-tutor"`.
- `Cargo.lock`: Updated package lock metadata.
- `src/lib.rs`: Added `pub mod storage;`.
- `src/storage.rs`: Created storage module with `prepare_data_dir`, `copy_dir_all`, and legacy constants `LEGACY_APP_DIR_NAME` and `LEGACY_WEBVIEW2_DIR_NAME`.
- `src/main.rs`: Invokes `typing_tutor::ui::window::run_desktop_app()`.
- `src/bin/cli.rs`: Updated crate imports and banner text to `"Typing Tutor"`.
- `src/model/profile.rs`: Resolved serde alias conflict on `SessionRecord.date_iso` (`alias = "timestamp"` was conflicting with `timestamp: Option<String>`).
- `src/ui/window.rs`: Integrated `prepare_data_dir`, updated window title to `"Typing Tutor"`, and routed WebView2 data to `%APPDATA%\TypingTutor\WebView2` via wry's `WebContext` with best-effort migration from `arabictyping.exe.WebView2`.
- `installer.iss`: Rebranded to `Typing Tutor`, updated executable to `typing-tutor.exe`, publisher to `Typing Tutor Contributors`, setup filename to `TypingTutor-Setup`, and assigned fresh GUID `DA114AC6-D096-401C-B198-43FE72434303`.
- `run.bat`: Launches `typing-tutor.exe`.
- `تشغيل_مدرب_الطباعة.bat`: Deleted legacy Arabic-named launcher duplicate.
- `assets/ui/index.html`: Title set to `Typing Tutor` and titlebar brand updated to `مدرب الطباعة - Typing Tutor`.
- `assets/ui/app.js`: Header comment updated.
- `assets/ui/style.css`: Header comment updated.
- `tests/storage_tests.rs`: 6 integration tests covering all requirements and error paths for `prepare_data_dir`.
- `tests/rebranding_tests.rs`: Kept existing checks and added `test_rebranding_no_legacy_brand_names` scanning codebase for zero legacy strings.
- `tests/profile_tests.rs`: Fixed `SessionRecord` initializations; updated crate import.
- `tests/profile_store_tests.rs`: Fixed `SessionRecord` initializations; updated crate import and temp dir names.
- `tests/user_ipc_tests.rs`: Fixed `IpcRequest::SaveSessionResult` initializations; updated crate import.
- `tests/asset_loader_tests.rs`, `tests/embedded_assets_tests.rs`, `tests/game_engine_tests.rs`, `tests/ipc_profile_tests.rs`, `tests/keyboard_mapping_tests.rs`, `tests/typing_engine_tests.rs`, `tests/ui_integration_tests.rs`: Updated crate imports to `typing_tutor`.
- `feature_list.json`: Added `FEAT-13` with `status: "passing"` and verification evidence.
- `progress.md`: Appended FEAT-13 execution details.
- `session-handoff.md`: Added "How to try it" instructions.

## TDD evidence

### Behaviour: Storage Data Dir & Migration (`tests/storage_tests.rs`)

#### Red output (after crate rename, before `src/storage.rs` implementation):
```
$ cargo test --test storage_tests
   Compiling typing-tutor v0.1.0 (F:\arabictyping)
error[E0432]: unresolved import `typing_tutor::storage`
 --> tests\storage_tests.rs:3:19
  |
3 | use typing_tutor::storage::{prepare_data_dir, APP_DIR_NAME, LEGACY_APP_DIR_NAME, PROFILES_FILE_NAME};
  |                   ^^^^^^^ could not find `storage` in `typing_tutor`

For more information about this error, try `rustc --explain E0432`.
error: could not compile `typing-tutor` (test "storage_tests") due to 1 previous error
```

#### Green output (after implementing `src/storage.rs` and exposing in `src/lib.rs`):
```
$ cargo test --test storage_tests
   Compiling typing-tutor v0.1.0 (F:\arabictyping)
    Finished `test` profile [unoptimized + debuginfo] target(s) in 6.23s
     Running tests\storage_tests.rs (target\debug\deps\storage_tests-939638bdd9105b2b.exe)

running 6 tests
test test_prepare_data_dir_creates_new_dir_when_neither_exists ... ok
test test_prepare_data_dir_handles_invalid_root ... ok
test test_prepare_data_dir_copy_failure_leaves_no_partial_file ... ok
test test_prepare_data_dir_never_modifies_or_deletes_legacy_data ... ok
test test_prepare_data_dir_migrates_legacy_profiles_byte_identical ... ok
test test_prepare_data_dir_never_overwrites_existing_new_profiles ... ok

test result: ok. 6 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.03s
```

## Verification
| Command | Result (real output, shortened) |
|---|---|
| `cargo build --release` | `Finished release profile [optimized] target(s) in 30.26s` producing `target/release/typing-tutor.exe` (27.2 MB) |
| `cargo test --all-targets` | `Finished test profile [unoptimized + debuginfo] target(s) in 30.19s` running 21 suites: 43 passed; 0 failed; 0 ignored; 0 measured |
| `cargo run --bin cli -- --lesson 1 --level beginner --lang arabic --dry-run` | `Finished dev profile [unoptimized + debuginfo] target(s) in 1.02s`<br>`============================================================`<br>`                        Typing Tutor                        `<br>`============================================================`<br>`اللغة: arabic \| المستوى: beginner \| الدرس: 1 ... 100.0% ممتاز` |

Mutation (if configured): Not configured (`mutation_cmd` empty in `.maestro/config.json`).

## Tests changed or removed
- `tests/profile_tests.rs`, `tests/profile_store_tests.rs`, `tests/user_ipc_tests.rs`: Initializer fields (`timestamp`, `lesson_id`, `lesson_title`, `date_iso`) added to match current struct definitions. No assertions deleted or weakened.
- `tests/ui_integration_tests.rs`: Updated assertion from checking legacy "Arabic Typing Tutor" to "Typing Tutor" while preserving Arabic check for "مدرب الطباعة".
- `tests/rebranding_tests.rs`: Kept existing checks and added codebase scan asserting zero occurrences of legacy brand names across `src/`, `tests/`, `assets/ui/`, `Cargo.toml`, `installer.iss`, and launchers (except `LEGACY_` constants in `src/storage.rs`).
- `تشغيل_مدرب_الطباعة.bat`: Deleted duplicate launcher as instructed by task specification.

## Problems / assumptions
- In `src/model/profile.rs`, `date_iso` had `#[serde(alias = "timestamp")]` alongside `pub timestamp: Option<String>`. When saving and reloading `SessionRecord` containing both fields, serde failed with duplicate key collisions during deserialization. Removed the conflicting attribute from `date_iso`, restoring full round-trip JSON serialization compatibility.
- WebView2 user data migration is performed best-effort from `arabictyping.exe.WebView2` located in the directory of the running executable to `%APPDATA%\TypingTutor\WebView2`, logging any failure to stderr without terminating the application.
