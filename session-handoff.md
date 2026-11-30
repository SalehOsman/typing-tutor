# Session Handoff — Wave 4 Architecture Simplification, Dead Code Pruning & Test Integrity (`GAP-22` .. `GAP-23`)

## Branch & Implementation Status
- **Git Branch**: `feature/wave4-architecture-test-cleanup` (branched from `feature/wave3-curriculum-articles` `cb76a1d`)
- **Completed Wave**: Wave 4 (`GAP-22`, `GAP-23`)
- **Status**: Complete & Verified (`feature_list.json` `GAP-22`..`GAP-23` marked `"passing"`; `GAP-24`..`GAP-25` remain `"not-started"`)
- **Blockers**: None (Note: user's open `target/release/typing-tutor.exe` PID `24308` held a file lock on the default `target/release/` output binary, so release verification was built cleanly under `target/rel/release/typing-tutor.exe` via `--target-dir target/rel`)

---

## Summary of Delivered Work

1. **`GAP-22` (`984da4e`) — Single-Source Curriculum Endpoint, Dev Asset Exclusion, Dead Rust Pruning & Clippy Clean**:
   - Implemented `build_curriculum_bundle_json` in [src/ui/assets_embed.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/assets_embed.rs) and `GET /api/curriculum` in [src/ui/ipc.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/ipc.rs), verified by [tests/browser_server_tests.rs](file:///f:/TypingTutorWorkspace/typing-tutor/tests/browser_server_tests.rs).
   - Removed ~46 KB inline `CURRICULUM_INDEX_STATIC` / `CURRICULUM_DATA_STATIC` duplication from [assets/ui/app.js](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/app.js) and deleted obsolete `scripts/sync_curriculum_bundle.js`; wired `loadCurriculumBundle()` into `DOMContentLoaded`, `loadLesson`, and `loadTest`, backed by [tests/js/curriculum_bundle_parity.test.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/curriculum_bundle_parity.test.js) and [tests/js/helpers/dom_vm_harness.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/helpers/dom_vm_harness.js).
   - Moved `curriculum-checker.js` out of `assets/ui/` into [tests/js/helpers/curriculum-checker.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/helpers/curriculum-checker.js) (updated [tests/js/curriculum_checker.test.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/curriculum_checker.test.js) and [tests/embedded_assets_tests.rs](file:///f:/TypingTutorWorkspace/typing-tutor/tests/embedded_assets_tests.rs)).
   - Pruned dead Rust modules (`src/engine/`, `src/game/`, `src/assets/`, `src/bin/cli.rs`, `src/model/lesson.rs`), obsolete Rust test suites (`keyboard_mapping_tests.rs`, `typing_engine_tests.rs`, `game_engine_tests.rs`, `asset_loader_tests.rs`), and direct `unicode-segmentation` dependency in [Cargo.toml](file:///f:/TypingTutorWorkspace/typing-tutor/Cargo.toml) / [src/lib.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/lib.rs) / [src/model/mod.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/model/mod.rs).
   - Eliminated all remaining Clippy warnings across [src/model/profile.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/model/profile.rs), [src/ui/window.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/window.rs), [src/storage.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/storage.rs), and [src/dictations.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/dictations.rs).
2. **`GAP-23` (`ef9caeb`) — Balanced Modal Scanner, Phantom Shim Removal, `js_tests.rs` Deduplication & Dead i18n Pruning**:
   - Replaced the non-greedy `</div>\s*</div>` modal regex with balanced `extractElementById` in [tests/js/i18n_independence.test.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/i18n_independence.test.js) scanning all 9 full modals/dialogs (with explicit autonym allowlist for `settings.preferences.ui_lang_ar`).
   - Removed phantom legacy element shims (`btn-repeat`, `input-article-title`, `custom-dictation-text`) from [tests/js/helpers/dom_vm_harness.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/helpers/dom_vm_harness.js) and updated [tests/js/scripts_load_together.test.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/scripts_load_together.test.js) to target real DOM IDs in [assets/ui/index.html](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/index.html).
   - Removed duplicate `tests/js_tests.rs` wrapper.
   - Pruned all 48 legacy `curriculum.(arabic|english).(lesson|stage|test).*` keys from [assets/ui/i18n/ar.json](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/i18n/ar.json) and [assets/ui/i18n/en.json](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/i18n/en.json) (96 entries) and tightened [tests/js/i18n_keys.test.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/i18n_keys.test.js) to assert active curriculum keys cleanly.
3. **Post-Wave-4 Refinement (`feb7bf1`) — English Lessons 0 & 1 Radical Differentiation (Option 2)**:
   - Realigned [assets/curriculum/english/beginner-00.json](file:///f:/TypingTutorWorkspace/typing-tutor/assets/curriculum/english/beginner-00.json) into a concise 88-character single-stage `introduce` tactile orientation drill, and rebuilt [assets/curriculum/english/beginner-01.json](file:///f:/TypingTutorWorkspace/typing-tutor/assets/curriculum/english/beginner-01.json) into a 416-character two-stage alternation & Space cadence drill (`119` + `296` chars) with zero 3-word run overlap, updated bilingual metadata in `ar.json`/`en.json`, and updated [tests/js/foundation_review_pedagogy.test.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/foundation_review_pedagogy.test.js) and [tests/js/curriculum_wide_concise_intensive.test.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/curriculum_wide_concise_intensive.test.js).

---

## Verification Table (Run After Final Code Edit `feb7bf1`)

| Check / Command | Scope | Result | Status |
|---|---|---|---|
| `cargo clippy --all-targets -- -D warnings` | Rust crate & all test targets | `0 errors`, `0 warnings` | PASS |
| `cargo test --all-targets` | 28 integration suites + 2 unit harnesses | `191 passed, 0 failed` | PASS |
| `node --test tests/js/*.test.js` | All 39 JS test files | `326 passed, 0 failed` (`5102.7425ms`) | PASS |
| `cargo build --release --target-dir target/rel` | Release desktop executable | Built cleanly in `57.14s` (`target/rel/release/typing-tutor.exe`) | PASS |
| `npx --yes ecc-agentshield scan --path .` | Security & config audit (`43516d9`) | `Grade A (100/100)`, `0` findings | PASS |

---

## Files Changed (`cb76a1d..HEAD`)
- **Build & Production Rust**: `Cargo.toml`, `Cargo.lock`, `src/lib.rs`, `src/model/mod.rs`, `src/model/profile.rs`, `src/storage.rs`, `src/dictations.rs`, `src/ui/assets_embed.rs`, `src/ui/ipc.rs`, `src/ui/window.rs` (plus deletions: `src/engine/`, `src/game/`, `src/assets/`, `src/bin/cli.rs`, `src/model/lesson.rs`)
- **UI & i18n**: `assets/ui/app.js`, `assets/ui/i18n/ar.json`, `assets/ui/i18n/en.json` (moved `assets/ui/curriculum-checker.js` -> `tests/js/helpers/curriculum-checker.js`; deleted `scripts/sync_curriculum_bundle.js`)
- **Tests**: `tests/asset_resolver_tests.rs`, `tests/browser_server_tests.rs`, `tests/embedded_assets_tests.rs`, `tests/js/curriculum_bundle_parity.test.js`, `tests/js/curriculum_checker.test.js`, `tests/js/helpers/curriculum-checker.js`, `tests/js/helpers/dom_vm_harness.js`, `tests/js/i18n_independence.test.js`, `tests/js/i18n_keys.test.js`, `tests/js/scripts_load_together.test.js` (deleted: `tests/asset_loader_tests.rs`, `tests/game_engine_tests.rs`, `tests/js_tests.rs`, `tests/keyboard_mapping_tests.rs`, `tests/typing_engine_tests.rs`)
- **Project state**: `feature_list.json`, `progress.md`, `session-handoff.md`

---

## Next Session Startup Steps (**Wave 5**: `GAP-24` .. `GAP-25`)
1. Obtain user approval to proceed with **Wave 5** (`GAP-24`, `GAP-25`) on an isolated branch from `feature/wave4-architecture-test-cleanup`.
2. Close open `typing-tutor.exe` instance (PID `24308`) if updating `target/release/typing-tutor.exe` directly via `cargo build --release`.
3. Follow `feature_list.json` strictly (**One Active Feature at a Time**):
   - **`GAP-24`**: Add SIL OFL 1.1 font licenses and explicit audio license statements, fix owner/repository metadata in `LICENSE`/`Cargo.toml`/`CONTRIBUTING.md`, rewrite `README.md` bilingually (AR+EN) with accurate lesson/article counts, A4 portrait orientation, SmartScreen guidance, and data paths, update `CHANGELOG.md`, and archive superseded design/plan logs.
   - **`GAP-25`**: Implement `portable.txt` mode storing profiles, dictations, and WebView2 data under `<exe_dir>/data`, add WebView2 Runtime detection/bootstrapper and `LicenseFile`/`UninstallDisplayIcon` to `packaging/installer.iss`, and pin GitHub Actions workflows by SHA with version/tag parity validation.
