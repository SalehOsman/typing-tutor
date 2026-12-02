# Progress Log - مدرب الطباعة (Arabic Typing Tutor)

## GAP-28: Revert Static CRT & Add `vc_redist.x64.exe` Bootstrapper to Installer (`v1.0.2`) (2026-12-03)
- **Status**: Complete & Passing (`feature/gap-28-installer-vcredist` ready to merge to `main` and tag `v1.0.2`).
- **Evidence**:
  - **Dynamic MSVC CRT Restoration**: Removed `.cargo/config.toml`, `scripts/verify_pe_imports.ps1`, and the static-CRT PE import check in [`.github/workflows/release.yml`](.github/workflows/release.yml) while preserving [`scripts/generate_sha256sums.ps1`](scripts/generate_sha256sums.ps1). `target/release/typing-tutor.exe` built cleanly at `5,207,040` bytes (exact `v1.0.0` byte size).
  - **Installer VC++ Bootstrapper ([`packaging/installer.iss`](packaging/installer.iss))**: Configured `ArchitecturesAllowed=x64compatible`, `PrivilegesRequired=admin`, `UninstallLegacyPerUserInstall` (`HKCU` `QuietUninstallString`/`UninstallString` upgraded to `/VERYSILENT /NORESTART /SUPPRESSMSGBOXES`), `IsVCRedistInstalled` (requiring `{sys}\vcruntime140.dll`, `{sys}\vcruntime140_1.dll`, and `HKLM` `VC\Runtimes\x64` `Installed = 1` & `>= 14.28`), independent `VCRedistDownloadPage` (fatal on abort/offline failure) and `WebView2DownloadPage` (non-fatal browser fallback) with `not ShouldInstall*` guards, and `CurStepChanged(ssInstall)` `Exec` of `vc_redist.x64.exe /install /quiet /norestart` (handling `0`, `1638`, `3010` -> `NeedsReboot := True` before `NeedRestart()` and `ShouldLaunchAfterInstall`).
  - **Tests & Docs (`1.0.2`)**: Updated [`tests/window_launch_tests.rs`](tests/window_launch_tests.rs) (`test_dynamic_crt_build_uses_default_msvc_linkage`, extended `test_installer_iss_metadata_and_webview2_bootstrapper`, preserved `release_script_tests::test_generate_sha256sums_script_outputs_hashes_with_filenames`) and bumped [`Cargo.toml`](Cargo.toml), [`Cargo.lock`](Cargo.lock), [`README.md`](README.md), [`README.en.md`](README.en.md), and [`CHANGELOG.md`](CHANGELOG.md) to `1.0.2`.
  - **Verification Gate**:
    - `cargo clippy --all-targets -- -D warnings`: `0 errors, 0 warnings`.
    - `cargo test --all-targets`: `200 passed across 29 test targets, 0 failed` (and `window_launch_tests` `5/5`, `rebranding_tests` `3/3`, `ui_integration_tests` `3/3` re-verified after final edits).
    - `node --test tests/js/*.test.js`: `317 passed, 0 failed` (`10557.81ms`).
    - `cargo build --release`: `1m 08s` (`target/release/typing-tutor.exe`, `5,207,040` bytes).
    - `npx --yes ecc-agentshield scan --path .`: `Grade A (100/100)`, `0` findings.

## GAP-27: Fix SHA256SUMS.txt Filenames & Release v1.0.1 (2026-12-03)
- **Status**: Complete & Passing (`feature/gap-26-static-crt` ready to merge to `main` and tag `v1.0.1`).
- **Evidence**:
  - **Checksum Script ([`scripts/generate_sha256sums.ps1`](scripts/generate_sha256sums.ps1) & [`.github/workflows/release.yml`](.github/workflows/release.yml))**: Replaced broken inline `Get-FileHash ... $($_.Name)` expression (which produced blank filenames in `v1.0.0` `SHA256SUMS.txt`) with `scripts/generate_sha256sums.ps1`, emitting sorted `<sha256>  <filename>` entries with LF line endings and excluding `SHA256SUMS.txt`.
  - **TDD Execution Test ([`tests/window_launch_tests.rs`](tests/window_launch_tests.rs))**: Added `test_generate_sha256sums_script_outputs_hashes_with_filenames` (observed RED failure before creating the script, then GREEN passing all `7/7` tests in `window_launch_tests`).
  - **Version Bump (`1.0.1`)**: Updated [`Cargo.toml`](Cargo.toml), [`Cargo.lock`](Cargo.lock), [`packaging/installer.iss`](packaging/installer.iss), [`README.md`](README.md), [`README.en.md`](README.en.md), and [`CHANGELOG.md`](CHANGELOG.md) (`## [1.0.1] - 2026-12-03`).
  - **Verification Gate**:
    - `cargo clippy --all-targets -- -D warnings`: `0 errors, 0 warnings`.
    - `cargo test --all-targets`: `202 passed across 29 test targets, 0 failed`.
    - `node --test tests/js/*.test.js`: `317 passed, 0 failed` (`9370.25ms`).
    - `cargo build --release`: `1m 05s` (`target/release/typing-tutor.exe`, `5,319,168` bytes).
    - `scripts/verify_pe_imports.ps1 -Path target\release\typing-tutor.exe`: `PASSED` (`18` OS DLLs, `kernel32.dll` present, `0` forbidden VC++/WebView2 DLLs).
    - `npx --yes ecc-agentshield scan --path .`: `Grade A (100/100)`, `0` findings.

## GAP-26: Static CRT Linkage (+crt-static) for Windows Portable & Installer Distributions (2026-12-03)
- **Status**: Complete & Passing (`feature/gap-26-static-crt` branched from `main` `dd9528d`).
- **Evidence**:
  - **Static CRT Configuration ([`.cargo/config.toml`](.cargo/config.toml))**: Configured `rustflags = ["-C", "target-feature=+crt-static"]` scoped to `[target.'cfg(all(windows, target_env = "msvc"))']`, embedding `libcmt.lib`, `libvcruntime.lib`, and `libucrt.lib` inside `typing-tutor.exe` for both the Inno Setup installer and Portable ZIP without modifying `packaging/installer.iss` (`PrivilegesRequired=lowest` preserved).
  - **PE Import Regression Tests ([`tests/window_launch_tests.rs`](tests/window_launch_tests.rs))**: Added pure-Rust PE32/PE32+ Import Directory parser `parse_pe_imported_dlls` and tests `test_windows_msvc_binary_has_no_vcruntime_dll_imports`, `test_cargo_config_enables_static_crt_for_windows_msvc`, and `test_release_workflow_verifies_static_crt_pe_imports` (observed RED failure reporting `vcruntime140.dll` prior to `.cargo/config.toml`, then GREEN after enabling `+crt-static`).
  - **Release Workflow Gate ([`scripts/verify_pe_imports.ps1`](scripts/verify_pe_imports.ps1) & [`.github/workflows/release.yml`](.github/workflows/release.yml))**: Added standalone PE32/PE32+ verifier enforcing `kernel32.dll` presence and zero `vcruntime140*`, `msvcp140*`, `concrt140*`, `vccorlib140*`, or `webview2loader.dll` imports immediately after `Compile Release Binary` and before `iscc packaging/installer.iss` / `Package Portable ZIP`.
  - **Cleanup & Docs**: Removed stale pre-fix `dist/TypingTutor-Setup.exe`, documented the fix under `## [Unreleased]` in [`CHANGELOG.md`](CHANGELOG.md), and archived the implementation plan under [`docs/archive/plans/2026-12-03-static-crt-portable-installer.md`](docs/archive/plans/2026-12-03-static-crt-portable-installer.md).
  - **Verification Gate**:
    - `cargo clippy --all-targets -- -D warnings`: `0 errors, 0 warnings`.
    - `cargo test --all-targets`: `201 passed across 29 test targets, 0 failed` (including `6/6` in `window_launch_tests`).
    - `node --test tests/js/*.test.js`: `317 passed, 0 failed` (`8861.83ms`).
    - `cargo build --release`: `1m 02s` (`target/release/typing-tutor.exe`, `5,319,168` bytes).
    - `scripts/verify_pe_imports.ps1 -Path target\release\typing-tutor.exe`: `PASSED` (`18` OS DLL imports, `kernel32.dll` present, `0` forbidden VC++/WebView2 DLLs).
    - `npx --yes ecc-agentshield scan --path .`: `Grade A (100/100)`, `0` findings.

## CUR-01 .. CUR-05: 5-Exercise Modular Curriculum Redesign, Single-Open Accordion UI & Right-Hand Numpad (19–21) (2026-11-30)
- **Status**: Complete & Passing (`feature/5-exercise-curriculum-numpad` branched from `feature/wave4-architecture-test-cleanup` `31f9d74`).
- **Evidence**:
  - **`CUR-01` (`1378b59`, `79642b9`) — Schema v1 ProfileStore, Asset Index Refactor & Legacy 19 Scrub**:
    - Extended `ExerciseType::Lesson { number, exercise: Option<u32> }` in `src/model/profile.rs` and rejected invalid `exercise` values (`0` or `>= 6`) in `SaveSessionResult` (`src/ui/ipc.rs`).
    - Added `ProfileStore.schema_version = 1` migration (`migrate_if_needed()`) scrubbing legacy Lesson 19 Review completions while preserving `0..=18` legacy completions (and applying v0->v1 migration on legacy `profile.json` import before `save_atomic`).
    - Refactored `src/ui/assets_embed.rs` to load flattened `units` / `numpad-XX.json` assets dynamically with explicit `Result` errors and updated i18n copy in `assets/ui/i18n/{ar,en}.json` removing `"المستوى المبتدئ"` / `"Beginner"` framing.
  - **`CUR-02` (`c507196`, `cdb2745`) — Typing Core Numpad Support, 5/5 Certificate Gating & V2 Validator**:
    - Pruned legacy Intensive Mode (`composeLessonText`, `hasIntensiveDrill`, intensive UI triggers) cleanly across `typing-core.js`, `index.html`, `app.js`, and i18n dictionaries.
    - Added `'Clear'` navigation guard, `NUMPAD_CODE_MAP`, `NUMPAD_MAPPINGS`, Arabic laptop operator fallbacks (`×`/`÷`/`،`/`٫`/`,`), and language-scoped numeric `WeakKeys` keys (`ar:`/`en:`) in `assets/ui/typing-core.js`.
    - Updated `assets/ui/certificate-core.js` with `5/5` distinct-exercise gating for Lesson Completion & Lesson Certificates while preserving `0..=18` legacy completions and excluding legacy Lesson `19` on `unit === 'numpad'`.
    - Added `checkNumpadLessonV2` & `validateCurriculumV2` in `tests/js/helpers/curriculum-checker.js`.
  - **`CUR-03` (`0f92720`, `a1b3a3c`) — Single-Open Accordion Dropdown, Exercise Step Bar & `#numpad-view` Visual Guide**:
    - Implemented single-open `#dropdown-lessons` accordion with `0/5..5/5` ratio badges, direct `1..5` exercise buttons, persistent search query, collapsed-panel arrow-key filtering, `#exercise-step-bar`, sequential Next (`Ex 1..5 -> Next Lesson -> Comprehensive Test`), `Repeat` exercise retention, and `Ex X/5` display in Analytics.
    - Built `#numpad-view` inside `#keyboard-view` with tactile `.home-anchor` on `Numpad5`, shared `Space`, right-hand finger highlights, forced `dir="ltr"` in `#text-display` on Numpad lessons, `#numlock-indicator` warning on NumLock OFF, and media-query height scoping so `.numpad-tall` row spans stay intact.
  - **`CUR-04` (`22ac340`) — 22 Arabic V2 Lessons × 5 Exercises (110 Exercises) + Numpad 19–21**:
    - Rebuilt Arabic `beginner-00..18.json` at simplified bounds (`70–105` introduce; `80–140` reinforce/words/sentences/review) with zero `{ "type": "review", "generated": true }`, zero diacritics, and new `numpad-19..21.json` (`4 5 6`, `7 8 9 1 2 3 0`, `. + - * /`).
    - Flattened `assets/curriculum/arabic/index.json` (dropping `levels`), cleaned `arabic/beginner-test.json`, deleted `arabic/beginner-19.json`, and removed `lesson.ar-beginner-19.*` i18n keys.
  - **`CUR-05` & Code Audit Hardening — Symmetric 22 English V2 Lessons + Cleanup**:
    - Rebuilt English `beginner-00..18.json` (preserving pre-vowel `00–03` progression & zero 3-token overlap between `00` and `01`) plus symmetric `numpad-19..21.json`, flattened `english/index.json`, deleted `english/beginner-19.json`, pruned `lesson.en-beginner-19.*`, `unit.review`, and dead V1 intermed/advanced test i18n keys.
    - Resolved all 5 Major & 7 Nit findings from `egm-codebase-details` audit (`profile.json` v0->v1 migration before persist, `switchActiveUser` / `confirmProfileSelection` `nextExercise` preservation + `loadTest(1)` when completed, responsive `.kbd-main-rows` media-query scoping + `.key.home-anchor`, `/api/curriculum` error alert, `getLessonExercises` deduplication, `validateCurriculumV2` reusing `checkRule9`).
  - **Verification Gate**:
    - `node --test tests/js/*.test.js`: `317 passed, 0 failed` (`8826.10ms`).
    - `cargo clippy --all-targets -- -D warnings`: `0 errors, 0 warnings`.
    - `cargo test --all-targets`: `191 passed across 29 suites, 0 failed`.
    - `cargo build --release --target-dir target/rel`: Built cleanly in `1m 02s` (`target/rel/release/typing-tutor.exe`).
    - `npx --yes ecc-agentshield scan --path .`: `Grade A (100/100)`, `0` findings.

## FEAT-24 (Round 2) Complete Beginner Curriculum Rewrite, Checker Rules & Standard Track (2026-11-13)
- **Status**: Complete & Passing (on isolated branch `feature/FEAT-24-r2`).
- **Evidence**:
  - **C7 Curriculum Checker Enhancements (`assets/ui/curriculum-checker.js`)**:
    - Added Rule 10: Rejects identical stages or subset prefix copies within the same lesson.
    - Added Rule 11: Rejects repeated 4-consecutive-word/token runs within any stage.
    - Added Rule 12: Rejects stage duplication from previous lesson and cross-lesson 6-word runs (review lesson 19 exempt from cross-lesson run).
    - Updated Rule 5 introduce stage upper bound from 180 to 150 characters.
    - Authored 9 broken fixtures and unit tests in `tests/js/curriculum_checker.test.js` (22/22 tests passing).
  - **Complete Rewrite of All 40 Beginner Lessons (`assets/curriculum/`)**:
    - Rewrote all 20 Arabic beginner lessons (`assets/curriculum/arabic/beginner-00.json` .. `beginner-19.json`).
    - Rewrote all 20 English beginner lessons (`assets/curriculum/english/beginner-00.json` .. `beginner-19.json`).
    - 0 repetition violations across the entire curriculum.
    - Satisfies all stage length bounds: introduce [60, 150], reinforce [150, 300], words [150, 300], sentences [150, 350].
    - Lead-in >= 70 pure keystrokes for introduce stages.
    - Real vocabulary (20-35 distinct words per words stage, no invented non-words).
    - High-quality Arabic texts: resolved C3, C4, C5 (removed untaught «امان», corrected «غالٍ» / «ثمين», «قال الإمام», natural phrasing without tashkeel).
    - High-quality English texts: C9 clean natural drills without clichés ("a sad lad; ask dad").
  - **C6 Standard Track Refactoring (`assets/ui/typing-core.js`)**:
    - Refactored `composeLessonText(..., 'standard')` to eliminate word duplication from `introduce` and to incorporate sentences.
    - Produces coherent 350–600 character standard track texts.
    - Verified by `tests/js/lesson_text_composition.test.js` (7/7 passing).
  - **FEAT-47 Review Finding 1 Fix (`assets/ui/app.js`)**:
    - Decoupled onboarding guide from startup profile selector via `isStartupProfileConfirmed` guard.
    - Stopped Enter event propagation on profile selector from closing the onboarding guide.
    - Onboarding guide opens only when trainee is confirmed and lesson 0 begins.
    - Verified by `tests/js/intro_onboarding_guide.test.js` (5/5 passing).
  - **C8 Lesson Title Symmetry & Script Independence (`assets/ui/i18n/`)**:
    - Aligned lesson titles symmetrically across `ar.json` and `en.json`.
    - Maintained strict script independence in `en.json` (zero Arabic characters `[\u0600-\u06FF]`).
  - **In-Memory Static Bundle Parity**:
    - Synchronized `CURRICULUM_DATA_STATIC` in `assets/ui/app.js` using `scripts/sync_curriculum_bundle.js`.
    - Verified 100% parity via `tests/js/curriculum_bundle_parity.test.js`.
  - **Verification Gate**:
    - Full Node.js test suite: 295 passed, 0 failed (`node --test tests/js/*.test.js`).
    - Full Rust backend test suite: 172 passed across 32 suites (`cargo test --all-targets`).
    - Clippy: 0 errors, 0 new warnings (`cargo clippy --all-targets`).
    - Release build: clean compilation and linking (`cargo build --release`).


## FEAT-46 Project Restructuring, Dead Code Pruning, Hygiene, and v1.0.0 Release Preparation (2026-11-09)
- **Status**: Complete & Passing (Merged to `main`, Tag `v1.0.0` Created).
- **Evidence**:
  - **Dead Code Cleanup**: Deleted stub `src/audio/mod.rs` and cleanly removed `pub mod audio;` from `src/lib.rs`. Removed root binaries (`typing-tutor.locked.exe`, `typing-tutor.exe`).
  - **File Restructuring**: Relocated `installer.iss` to `packaging/installer.iss` with `SourceDir=..` and `OutputDir=dist`. Relocated `generate_icon.ps1` to `scripts/generate_icon.ps1` with parent root resolution. Updated `run.bat` with `%*` argument forwarding.
  - **Git Hygiene**: Excluded `.maestro/` from git tracking (73 files untracked) in `.gitignore`. Pruned 20 merged local branches (`feature/FEAT-13`..`33`).
  - **Cargo v1.0.0 Optimization**: Bumped `Cargo.toml` to `1.0.0` with full open-source metadata. Enabled `lto = true`, `codegen-units = 1`, `panic = "abort"`, and `strip = true`, reducing release binary to 4.93 MB.
  - **Open Source Governance**: Authored `LICENSE` (MIT), `CHANGELOG.md` (v1.0.0), and `CONTRIBUTING.md`.
  - **GitHub Actions Automation**: Added `.github/workflows/ci.yml` (automated test runner) and `.github/workflows/release.yml` (Windows runner, Inno Setup compiler, portable zip, GNU SHA256SUMS, GitHub Release draft).
  - **Verification Gate**:
    - All 32 Rust integration test suites passed (`cargo test --all-targets`).
    - All 93 Node.js unit tests passed (`node --test tests/js`).
    - AgentShield Security Gate: Grade A (100/100).
    - Git tag `v1.0.0` successfully created on `main`.


## FEAT-43 Curriculum-Wide Concise Standard Track & Post-Completion Intensive Drills Rollout (2026-11-09)
- **Status**: Complete & Passing (on isolated branch `feature/FEAT-38` for user review).
- **Evidence**:
  - Generalized the two-tier lesson pacing architecture across all 20 lessons (Lessons 0 to 19) in Arabic and English:
    1. **Concise Standard Track**: Automatically loads a ~200-character drill (introductory lead-in + core vocabulary) taking ~1.5 minutes, eliminating cognitive fatigue and 95% accuracy failure frustration across all multi-stage lessons.
    2. **Post-Completion Intensive Drill**: Passed lessons ($\ge 95\%$ accuracy) display `[🎯 خوض التمرين المكثف]` in both `#modal-summary` and `#exercise-completed-bar`, loading the full ~650–710 character deep drill with `(تمرين مكثف 🎯)` title badge.
    3. **Lesson 0 Orientation Exemption**: Lesson 0 (orientation drill) correctly runs full unclipped text (94 chars in Arabic, 252 chars in English) without displaying intensive buttons.
  - Implemented pure, robust composition logic in `TypingCore.composeLessonText` and `TypingCore.hasIntensiveDrill`:
    - Word appending strictly preserves space `' '` separation between tokens.
    - Preserves pure lead-in $\ge 70$ characters and zero unlearned characters.
  - Updated `assets/ui/app.js`:
    - Generalized `hasIntensiveDrill(lessonNum, lessonData)` to dynamically evaluate any lesson.
    - Bound `currentLessonData` in state to guarantee safe scoping.
    - Removed hardcoded lesson 1 restrictions in `setExerciseCompletedUi` and `showSummaryModal`.
  - Authored targeted TDD suite `tests/js/curriculum_wide_concise_intensive.test.js` (5/5 passing).
  - All 268 JavaScript unit tests pass across all test suites (`node --test tests/js/*.test.js`).
  - All 30 Rust backend test suites pass (`cargo test --all-targets`).
  - AgentShield Security Gate: Grade A (100/100), zero vulnerabilities, zero hardcoded secrets.
  - Standalone release binary built cleanly at `typing-tutor.exe` (5,456,384 bytes).

## FEAT-42 Fullscreen Window Launch, Topmost Focus, Inline Intensive Drill & Resume Card Badge Clarification (2026-11-09)
- **Status**: Complete & Passing (on isolated branch `feature/FEAT-38` for user review).
- **Evidence**:
  - Implemented application launch window UX in `src/ui/window.rs`:
    - Configured Tao `WindowBuilder` with `.with_maximized(true)` and `.with_focused(true)` so the desktop application opens maximized across the full screen.
    - Brought application to the foreground on launch above all open windows via elevation cycle: `w.set_always_on_top(true); w.set_always_on_top(false); w.set_focus();`.
  - Added inline intensive drill action `#btn-inline-intensive` (`[🎯 خوض التمرين المكثف]`) to `#exercise-completed-bar` in `assets/ui/index.html`.
  - Updated `assets/ui/app.js`:
    - Synchronized `#btn-inline-intensive` tooltip and `#lbl-inline-intensive` label in `updateNavLabels()` for real-time bilingual language toggle.
    - Eliminated stale state in `checkCompletion()`: computed metrics and pass status *before* calling `setExerciseCompletedUi(true)`.
    - Bound click handler on `#btn-inline-intensive` to launch `loadLesson(currentLessonId || 1, 'intensive')`.
    - Protected keyboard accessibility in `setupKeyboardListener`: prevented global Space/Enter hijacking when focused element is a `BUTTON`.
    - Removed misleading `resume-attempt-badge` from `#resume-next-info` in `updateResumeCard(username)` to eliminate trainee confusion between previous failed attempts on next lessons and current lesson passing scores.
  - Authored targeted TDD suites:
    - `tests/js/inline_intensive_and_window_launch.test.js` (6/6 passing).
    - `tests/window_launch_tests.rs` (1/1 passing).
  - All 263 JavaScript unit tests pass across all test suites (`node --test tests/js/*.test.js`).
  - All 30 Rust backend test suites pass (`cargo test --all-targets`).
  - AgentShield Security Gate: Grade A (100/100), zero vulnerabilities, zero hardcoded secrets.
  - Standalone release binary built cleanly at `typing-tutor.exe` (5,454,336 bytes).

## FEAT-41 Lesson 01 Concise Standard Track & Post-Completion Intensive Mode Prototype (2026-11-09)
- **Status**: Complete & Passing (on isolated branch `feature/FEAT-38` for user review).
- **Evidence**:
  - Implemented two-tier lesson pacing on Lesson 01 (`ar-beginner-01`) per pedagogical feedback regarding beginner cognitive fatigue under the 95% accuracy gate:
    1. **Default Standard Track**: Automatically loads concise ~211-character drill combining `introduce` stage and core vocabulary (`بيت بنت تين نبت بني تبين يبني`), keeping pure lead-in >= 70, zero unlearned letters, and target duration ~1.5 minutes.
    2. **Post-Completion Intensive Drill**: Added `#btn-modal-intensive` (`[🎯 خوض التمرين المكثف]`) in summary modal (`#modal-summary`), displayed exclusively after passing standard Lesson 01 ($\ge 95\%$).
    3. **Intensive Mode Drill Execution**: Clicking the button immediately loads the comprehensive 709-character drill with title indicator (`الدرس 1: إصبعا الوسطى — ن ي (تمرين مكثف 🎯)`), preserving repeating capability via `repeatCurrentLesson()`, while advancing to next lesson automatically resets mode to standard.
  - Authored targeted TDD suite `tests/js/lesson_01_concise_intensive_prototype.test.js` (5/5 passing).
  - All 257 JavaScript tests pass across all test suites (`node --test tests/js/*.test.js`).
  - All 29 Rust backend test suites pass (`cargo test --all-targets`).
  - AgentShield Security Gate: Grade A (100/100), zero vulnerabilities, zero hardcoded secrets.
  - Standalone release binary built cleanly at `typing-tutor.exe` (5,450,752 bytes).

## FEAT-40 Trainee Creation Isolation, Modal Stacking Order & Certificate Accuracy Parity (2026-11-09)
- **Status**: Complete & Passing (on isolated branch `feature/FEAT-38` for user review).
- **Evidence**:
  - Fixed modal stacking order in `assets/ui/style.css` by assigning `#modal-add-user { z-index: 10020; }` so that opening the add-trainee dialog from `#modal-settings` (z-index 9999) displays cleanly in the foreground without being obscured behind the settings modal.
  - Sanitized `users.target_wpm_hint` in `assets/ui/i18n/ar.json` and `en.json` by removing raw `<bdi>` tags, preventing literal code from rendering inside the modal.
  - Resolved trainee creation state isolation in `assets/ui/app.js`: updated `submitAddNewUser()` to trigger `switchActiveUser(name)`, which resets preferences, clears the lessons dropdown to clean unstarted state (0/20), resets `#resume-card` to beginner track, and automatically loads introductory Lesson 00 for the new trainee.
  - Aligned certificate praise text templates in `assets/ui/app.js` across stage, course, and achievements certificates from legacy 90% to truthful 95% minimum accuracy requirement (`الحد الأدنى للدقة: 95%` / `Min Accuracy: 95%`).
  - Authored targeted TDD suite `tests/js/trainee_creation_and_cert_parity.test.js` (5/5 passing).
  - All 252 JavaScript unit tests pass across all test suites (`node --test tests/js/*.test.js`).
  - All 29 Rust backend test suites pass (`cargo test --all-targets`).
  - AgentShield Security Gate: Grade A (100/100), zero vulnerabilities, zero hardcoded secrets.
  - Standalone release binary built cleanly at `typing-tutor.exe` (5,448,192 bytes).

## FEAT-39 Differentiated Completion Feedback & Pedagogical Passing Criteria Transparency (2026-11-09)
- **Status**: Complete & Passing (on isolated branch `feature/FEAT-38` for user review).
- **Evidence**:
  - Differentiated lesson vs test passing criteria across 4 user touchpoints:
    1. **Trainee Creation Modal (`modal-add-user`)**: Added clear contextual hint under `#input-target-wpm` explaining that target speed is a personal goal tested in official speed tests, while lessons require $\ge 95\%$ accuracy to cement muscle memory without speed pressure.
    2. **Golden Rule 2 in Intro Guide (`modal-intro-guide`)**: Explicitly documented that accuracy $\ge 95\%$ is the prerequisite for completing lessons and progressing through the curriculum.
    3. **Summary Modal Status Banner (`modal-summary`)**: Added dynamic `#summary-status-banner` above results grid:
       - On Pass ($\ge 95\%$): Displays green celebratory banner with checkmark (`summary.status_lesson_passed` or `summary.status_test_passed`), promotes `btn-modal-next` to primary button, focuses it, and assigns `Enter` shortcut.
       - On Retry ($< 95\%$): Displays distinct high-contrast amber/orange retry banner (`summary.status_lesson_retry`), demotes `btn-modal-next` to outline, promotes `btn-modal-repeat` to primary button, auto-focuses it, and safely redirects `Enter` shortcut to `repeatCurrentLesson()`.
       - Safe decimal formatting: Displays `94.7%` instead of rounding up to `95%` to prevent trainee confusion on near-pass attempts.
    4. **Completion Bar Status (`#completed-bar`)**: Updates text dynamically on retry with retry guidance.
  - Implemented real-time dropdown & resume card invalidation in `saveSessionResult` and `setExerciseCompletedUi`, ensuring dropdown checkmarks, stage counters, percentages, and next lesson indicators refresh immediately without restarting the app.
  - Authored targeted TDD suite `tests/js/completion_feedback_criteria.test.js` (6/6 passing).
  - All 247 JavaScript tests pass (`node --test tests/js/*.test.js`).
  - All 29 Rust backend test suites pass (`cargo test --all-targets`).
  - AgentShield Security Gate: Grade A (100/100), zero vulnerabilities, zero hardcoded secrets.
  - Standalone release binary built and updated at `typing-tutor.exe` (5,448,192 bytes).

## FEAT-38 Floating 2-Row Curriculum Progress Card & Responsive Small-Screen Focus Mode (2026-11-09)
- **Status**: Complete & Passing (on isolated branch `feature/FEAT-38` for user review).
- **Evidence**:
  - Restructured `#resume-card` into a 2-row layout:
    - **Row 1**: Trainee greeting, overall completed lessons tally badge (e.g. `5 من 20 درساً (25%)`), and last passed session summary with speed & accuracy (`الدرس التمهيدي (بسرعة 53 ك/د · دقة 100%) ✓`).
    - **Row 2**: Next recommended lesson (`التالي: الدرس 5...`), previous attempt badge if attempted (`🎯 محاولة سابقة 94.7%`), explicit passing criteria badge (`📋 شرط الاجتياز المنهجي: دقة ≥ 95%`), and the 3 action buttons (`[تابع ⏎]`, `[أعد السابق]`, `[اختر درساً آخر]`).
  - Implemented responsive floating focus mode for small screens / high display scaling (`@media (max-height: 820px)` and `@media (max-height: 720px)`):
    - Absolute floating overlay with backdrop blur (`backdrop-filter: blur(25px); position: absolute; z-index: 20;`).
    - Takes card out of document flow on compact screens, ensuring **Zero Cumulative Layout Shift (CLS = 0)** when typing starts or stops.
    - Smoothly transitions out on first keystroke (`.is-typing` added to `#main-workspace` $\rightarrow$ `opacity: 0; transform: translateY(-16px); pointer-events: none;`).
    - Smoothly re-appears upon exercise completion or reset with updated statistics.
    - Optimized compact paddings and heights for `.main-workspace`, `.exercise-card`, `.hand-card`, and keyboard keys (`.key` height `34px`) so text and full virtual keyboard fit on screen without vertical scrolling on 768p and 125%/150% scaled displays.
    - Wrapped ratios, percentages, and mathematical expressions in `<bdi>` tags to guarantee proper BiDi rendering in Arabic RTL.
  - Authored TDD unit test suite `tests/js/resume_card_2row_focus.test.js` (4/4 passing).
  - All 241 JavaScript tests pass (`node --test tests/js/*.test.js`).
  - All 29 Rust backend test suites pass (`cargo test --all-targets`).
  - AgentShield Security Gate: Grade A (100/100), zero vulnerabilities, zero hardcoded secrets.
  - Standalone release binary built and updated at `typing-tutor.exe` (5,438,976 bytes).

## FEAT-37 Beginner Test I18n Key & Title Resolution (2026-11-09)
- **Status**: Complete & Passing (Merged to `main`).
- **Evidence**:
  - Fixed localization keys in `assets/ui/i18n/ar.json` and `en.json` by adding `test.ar-beginner-test.title` and `test.ar-beginner-test.summary` ("اختبار المستوى المبتدئ").
  - Implemented `resolveCurriculumTestTitle(testId, isTrainingEn, uiLang)` and unified test title resolution across dropdowns and header displays.
  - Authored targeted regression suite `tests/js/curriculum_tests_i18n_resolution.test.js` (4/4 passing).
  - All tests passing and release binary built.

## FEAT-35 Curriculum Pedagogy Realignment: Lesson 01 Middle Fingers (ن ي) & Anchor Keys (ب ت) (2026-11-09)
- **Status**: Complete & Passing.
- **Evidence**:
  - Realigned Arabic curriculum foundation by dedicating Lesson 00 (`assets/curriculum/arabic/beginner-00.json`) to index finger anchor keys (`ب ت`) with `new_keys: ["ب", "ت"]` and dedicated `key_tips`.
  - Realigned Lesson 01 (`assets/curriculum/arabic/beginner-01.json`) to middle fingers with `new_keys: ["ن", "ي"]` and dedicated `key_tips`.
  - Structured Lesson 01 `introduce` stage text with an exact 76-character pure `ن`/`ي` lead-in ($\ge 70$ required by Rule 9), followed by combinations with anchor keys (`ب ت`) and vocabulary (`بيت`, `بنت`, `تين`...), with total length 169 chars (satisfying Rule 5 $[60, 180]$ bounds).
  - Streamlined i18n titles and summaries in `assets/ui/i18n/ar.json` and `en.json` per user feedback: cleanly phrased as "الدرس 1: إصبعا الوسطى — ن ي" without clutter ("مع مرتكز").
  - Synchronized `CURRICULUM_DATA_STATIC` in `assets/ui/app.js` using `scripts/sync_curriculum_bundle.js`.
  - Updated specification in `docs/curriculum-spec.md` Section 5.1 table.
  - Authored targeted TDD regression suite `tests/js/lesson_01_middle_fingers_pedagogy.test.js` (4/4 passing).
  - All 229 JavaScript unit tests pass across all test suites (`node --test tests/js/*.test.js`).
  - All 29 Rust backend test suites pass (`cargo test --all-targets`).
  - AgentShield Security Gate: Grade A (100/100), zero vulnerabilities, zero hardcoded secrets.
  - Standalone release binary built and deployed at `typing-tutor.exe` (5.42 MB).

## FEAT-34 Introductory Onboarding Guide Visual Polish (Ergonomic Posture Alignment & Minimalist Touchpoint Badges) (2026-11-08)
- **Status**: Complete & Passing.
- **Evidence**:
  - Upgraded Card 1 in `assets/ui/index.html` with calibrated ergonomic posture geometry: monitor on riser with top edge aligned at eye level (`y=40`), horizontal dashed sightline (`.posture-sightline`), upper arm vertical and forearm horizontal forming an exact 90° right angle at elbow with green indicator badge (`.posture-elbow-badge`), upright supported spine (`.posture-spine`), 90° knee bend, and flat feet on floor.
  - Upgraded Card 2 in `assets/ui/index.html` with Option 1: Minimalist Touchpoint Badges (`.touchpoint-badge`, `.touchpoint-pill`, `.touchpoint-text`) identifying all fingers across the 11 Home Row keys (`ش` to `ط`) and Space bar, with glowing tactile bumps on `ب / F` and `ت / J`, completely eliminating clumsy Bézier freehand hand outlines.
  - High-contrast dark mode polish in `assets/ui/style.css` for modal titles and exercise title (`#f1f5f9`), plus semantic tokens for touchpoint badges and posture sightlines.
  - Resolved `findArabicOffenders` scanner parity in `tests/js/i18n_keys.test.js` to recognize visual keyboard preview `#intro-card-placement`.
  - Authored comprehensive test suite `tests/js/intro_guide_visual_enhancement.test.js` (4/4 passing).
  - All 225 JavaScript tests pass (`node --test tests/js/*.test.js`).
  - All 29 Rust backend test suites pass (`cargo test --all-targets`).
  - AgentShield Security Scan: Grade A (100/100), zero vulnerabilities, zero hardcoded secrets.
  - Standalone release binary built and updated at `typing-tutor.exe` (5.40 MB).

## FEAT-33 Introductory Onboarding Guide & Connected Syllable Drills for L00 (2026-11-08)
- **Status**: Complete & Passing.
- **Goal**: Implement an illustrated onboarding modal for Lesson 00 (sitting posture, home-row resting position with tactile bumps on index fingers, and three golden rules) and enrich Lesson 00 in Arabic and English with connected 2-letter and 3-letter syllable drills.

## FEAT-32 Curriculum Pedagogy Refinement (L00, L01, L02, L19) (2026-11-08)
- **Status**: Complete & Passing.
- **Evidence**:
  - Refactored `ar-beginner-00.json` (91 chars) and `en-beginner-00.json` (90 chars) to provide $\ge 80$ characters of pure 2-finger anchor drills (`ب ت` and `f j`), completely filling 2 visual lines before any stage transition.
  - Refactored `ar-beginner-01.json` (`ب ت ن ي`) to expand pure non-word permutations to 76 characters before introducing first real words (`بني`, `بيت`, `بنت`), keeping total length at 114 chars (well within $[60, 180]$ bounds).
  - Refactored `ar-beginner-02.json` (`م س ك ش`) to expand pure non-word permutations to 84 characters before introducing first real words (`شمس`, `مشمش`, `كشك`), keeping total length at 123 chars (well within $[60, 180]$ bounds).
  - Refactored `ar-beginner-19.json` (81 chars) to provide structured rhythmic recall of the complete Arabic alphabet and numbers `1 2 3 4 5 6 7 8 9 0` in `introduce` stage.
  - Enhanced `checkRule9` in `assets/ui/curriculum-checker.js` to actively validate Order 0 anchor keys against $\ge 70$ characters pure lead-in rule.
  - Extended static in-memory bundle parity test `tests/js/curriculum_bundle_parity.test.js` to assert strict deep equality across all lessons from `order <= 19`.
  - Regenerated `CURRICULUM_DATA_STATIC` in `assets/ui/app.js` using `scripts/sync_curriculum_bundle.js`.
  - Authored targeted regression test suite `tests/js/foundation_review_pedagogy.test.js` (4/4 passing).
  - All 217 JavaScript tests pass (`node --test tests/js/*.test.js`).
  - All 29 Rust backend test suites pass (`cargo test --all-targets`).
  - AgentShield Security Scan: Grade A (100/100), zero vulnerabilities, zero hardcoded secrets.
  - Standalone release binary built and deployed at `typing-tutor.exe` (5.40 MB).

## FEAT-31 Luminous Shift Key Illumination & Dual-Hand Badges (2026-11-08)
- **Status**: Complete & Passing.
- **Evidence**:
  - Defined `.key.shift-active` rule in `assets/ui/style.css` with primary luminous blue styling (`var(--primary-color)`), glowing box-shadow (`0 0 14px rgba(0, 120, 212, 0.85)`), and alternating glow pulse animation (`pulse-shift-key`).
  - Updated `updateVisualGuide()` in `assets/ui/app.js` to ensure opposite-hand Shift key routing (`ShiftLeft` or `ShiftRight`) and simultaneous dual-hand badge indicators: target finger on one hand and `${shiftFingerName} (⇧ Shift)` on the other.
  - Authored comprehensive unit and regression test suite `tests/js/keyboard_shift_visual_guide.test.js` (4/4 passing).
  - All 213 JavaScript tests pass (`node --test tests/js/*.test.js`).
  - All 29 Rust backend test suites pass (`cargo test --all-targets`).
  - AgentShield Security Scan: Grade A (100/100), zero vulnerabilities, zero hardcoded secrets.
  - Standalone release binary built and deployed at `typing-tutor.exe` (5.40 MB).

## FEAT-30 Curriculum Pedagogy Milestone 2 (Lessons 11..18) (2026-11-08)
- **Status**: Complete & Passing.
- **Evidence**:
  - Upgraded all 16 lesson files (`ar-beginner-11..18` and `en-beginner-11..18`) with pure `new_keys` isolated lead-ins (72 to 134 characters, strictly `>= 70` chars required).
  - Preserved cumulative vocabulary (Rule 1) and exact stage length bounds `[60, 180]` (Rule 5: verified 114 to 137 chars across all 16 lessons).
  - Arabic Lessons 16 & 17: strictly formatted with exact Arabic question mark `؟` (`\u061F`), Arabic semicolon `؛` (`\u061B`), and complete ligatures (`لا`, `لأ`, `لإ`, `لآ`).
  - English Lesson 16: 108 characters of pure uppercase/apostrophe drill prior to lowercase letter introduction.
  - English Lesson 17: strictly formatted with valid JSON double-quote escaping `\"` and 75 chars of pure punctuation lead-in.
  - Lesson 18: Western Arabic digits `0..9` aligned across both languages per curriculum spec §11.
  - Expanded automated Rule 9 validator in `assets/ui/curriculum-checker.js` and `tests/js/curriculum_checker.test.js` to `maxOrder: 18`.
  - Extended in-memory bundle parity test `tests/js/curriculum_bundle_parity.test.js` to `order <= 18`.
  - Synchronized `CURRICULUM_DATA_STATIC` in `assets/ui/app.js` using `scripts/sync_curriculum_bundle.js`.
  - All 209 JavaScript tests pass (`node --test tests/js/*.test.js`).
  - All 29 Rust backend test suites pass (`cargo test --all-targets`).
  - AgentShield Security Scan: Grade A (100/100), zero vulnerabilities, zero hardcoded secrets.
  - Standalone release binary built and updated at `typing-tutor.exe` (5.40 MB).

## FEAT-29 Curriculum Pedagogy Milestone 1 (Lessons 5..10) (2026-11-08)
- **Status**: Complete & Passing.
- **Evidence**:
  - Upgraded all 12 lesson files (`ar-beginner-05..10` and `en-beginner-05..10`) with pure `new_keys` isolated lead-ins (73-78 characters, >= 70 chars required).
  - Preserved cumulative vocabulary (Rule 1) and exact length bounds `[60, 180]` (Rule 5).
  - Arabic Lesson 05: strictly formatted with escaped ASCII double-quotes `\"` and exact Arabic comma `\u060C`.
  - Arabic Lesson 10: strictly unvocalized plain letters (`ج`, `د`, `ذ`), zero Tashkeel or Shaddah.
  - Expanded automated Rule 9 validator in `assets/ui/curriculum-checker.js` to `maxOrder: 10`.
  - Extended in-memory bundle parity test `tests/js/curriculum_bundle_parity.test.js` to `order <= 10`.
  - Synchronized `CURRICULUM_DATA_STATIC` in `assets/ui/app.js` using `scripts/sync_curriculum_bundle.js`.
  - All 209 JavaScript tests pass (node --test tests/js/*.test.js).
  - All 29 Rust backend test suites pass (cargo test --all-targets).
  - AgentShield Security Scan: Grade A (100/100), zero vulnerabilities, zero hardcoded secrets.
  - Standalone release binary built and updated at `typing-tutor.exe` (5.39 MB).

## FEAT-28 Eliminate Enter Key in Intro and Home-Row Lessons (2026-11-08)
- **Status**: Complete & Passing.
- **Evidence**:
  - Implemented `composeLessonText(lessonData, lessonNum)` in `typing-core.js` ensuring lessons 0..5 (Intro & Home Row) join stage texts using `' '` (spaces) with zero `\n`, eliminating premature Enter keystroke prompts.
  - Wired into `loadLesson` in `assets/ui/app.js`.
  - Added unit test suite `tests/js/lesson_text_composition.test.js` (3/3 passing), confirming all real Arabic and English lessons 0..5 compose with zero `\n`.
  - All 208 JS tests green (100% passing).
  - Security audit: AgentShield Grade A (100/100).
  - Rebuilt and updated release executable at `typing-tutor.exe` (5.39 MB).

## FEAT-27 Realistic Keyboard Special Key Labels (2026-11-08)
- **Status**: Complete & Passing.
- **Evidence**:
  - Replaced archaic literal translations (`مسافة للخلف`, `علامة جدولة`, `تثبيت العالي`, `عالي`, `مسطرة المسافة`) with standard physical keyboard labels matching physical keyboards in the Arab world: `⌫ Backspace`, `↹ Tab`, `⇪ Caps Lock`, `⇧ Shift`, `↵ Enter`, `Space`.
  - Updated `assets/ui/index.html`, `assets/ui/i18n/ar.json`, and `assets/ui/i18n/en.json`.
  - Added unit and negative regression test suite `tests/js/keyboard_special_keys.test.js` (3/3 passing).
  - All 205 JS tests pass (100% green).
  - AgentShield security scan: Grade A (100/100).
  - Updated release executable built and deployed to `typing-tutor.exe` (5.39 MB).

## FEAT-26 Curriculum Pedagogy Upgrade (Lessons 0..4) (2026-11-08)
- **Status**: Complete & Passing.
- **Evidence**:
  - Rule 9 automated validator implemented in `curriculum-checker.js` (scoped to `maxOrder: 4`) with 13/13 checker tests green.
  - Arabic and English lessons 0..4 upgraded with pure 70-90 char isolated new_keys lead-ins, classical benchmark drills (`كمنت شسيب`, `asdf jkl;`), and authentic vocabulary/sentences.
  - In-memory static bundle synchronized in `assets/ui/app.js` and locked via `tests/js/curriculum_bundle_parity.test.js`.
  - All 202 JS tests passing. All Rust tests passing across all targets.
  - AgentShield security scan: Grade A (100/100).
  - Standalone release binary updated at `typing-tutor.exe`.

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

## FEAT-15 Round 1 Fixes: XSS, Store Safety, Recorder Lifecycle (Task 006) (2026-11-07)
- **F1 (Blocking) - Dictations Empty-State Navigation**:
  - Replaced undefined `openSettings('dictations')` with `openSettingsModal('dictations')` in `assets/ui/app.js`.
  - Added regression test in `tests/ui_security_tests.rs::test_open_settings_modal_handler_exists_and_no_stale_open_settings` asserting zero occurrences of `openSettings(`.
- **F2 (Blocking) - XSS Elimination, Pure Escaping, and Origin-Only CSP**:
  - Created pure `escapeHtml(str)` in `assets/ui/dictation-core.js` covering `<`, `>`, `&`, `"`, `'`, null, undefined, and non-string inputs.
  - Replaced unescaped `innerHTML` interpolations and inline `onclick="...('${userStr}')"` across `renderUsersDropdown`, `renderTraineesManagementList`, `populateArticlesDropdown`, `renderCustomArticlesList`, `populateDictationDropdown`, `renderCustomDictationsList`, and `renderSessionsTable`.
  - Switched user-controlled actions to `data-*` attributes (`data-id`, `data-trainee-name`, `data-cat-key`, `data-cat-idx`, `data-article-id`) with event delegation and explicit click listeners.
  - Added pure HTML building helpers (`renderDictationDropdownItemHtml`, `renderCustomDictationRowHtml`, `renderCustomArticleRowHtml`, `renderTraineeCardHtml`) and verified with test cases asserting XSS injection strings like `<img src=x onerror=alert(1)>` are properly escaped with 0 inline event handlers.
  - Added Content-Security-Policy meta tag in `assets/ui/index.html`: `default-src 'self' app:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' app:; img-src 'self' data:; media-src 'self' blob: app:; connect-src 'self' app:;`.
  - *Follow-up noted*: As requested by reviewer note 1, move remaining inline handlers to addEventListener and drop `'unsafe-inline'` from script-src as a follow-up for the bilingual-UI feature.
- **F3 (Blocking) - DictationStore Non-Quarantining Read-Only Mode & Safety Invariants**:
  - In `src/dictations.rs`, distinguished `NotFound` (creates empty writable store) from transient read I/O errors (e.g. sharing violation, antivirus locks).
  - Transient read errors open the store empty and read-only (`read_only: true`) without quarantining or corrupting the existing `index.json`.
  - Corrupted JSON triggers quarantine to `index.json.corrupted.<timestamp>`. If the quarantine rename fails (e.g. locked file), the store opens empty and read-only (`read_only: true`).
  - Read-only stores reject `add` with `DictationError::ReadOnly` and `delete` with an error mapped in `src/ui/window.rs` to a 500 JSON response informing the user that the library is temporarily read-only and to restart the app.
- **F4 (Should-Fix) - Strict ID and File Name Traversal Validation**:
  - Validated `id` (`^[a-z0-9_]+$`) and `file_name` (`^[a-z0-9_]+\.(wav|mp3|ogg|webm)$`) on index load in `DictationStore::open`.
  - Any tampered entry containing traversal sequences (`..`, `/`, `\`) or invalid characters is dropped and logged to stderr, preventing unauthorized file access or deletion.
- **F5 (Should-Fix) - Delete Ordering: Index First, File Second**:
  - In `DictationStore::delete`, atomic `save_index_atomic` is performed before deleting the physical audio file from disk.
  - If saving the index fails, the entry is restored in the store and the audio file is left intact on disk.
- **F6 (Should-Fix) - ISO 8601 UTC Timestamp**:
  - Replaced unix seconds string (`"<unix>Z"`) with true ISO 8601 UTC format (`YYYY-MM-DDTHH:MM:SSZ`) via shared `current_timestamp_iso()` in `src/storage.rs`.
- **F7 (Should-Fix) - JSON Errors and CORS Header Removal**:
  - In `src/ui/window.rs`, generated all error bodies using `serde_json::json!({ "error": msg })` preventing JSON syntax corruption from quotes or backslashes.
  - Dropped unnecessary `Access-Control-Allow-*` headers from `/api/` responses and removed the `OPTIONS` preflight branch.
- **F8 (Should-Fix) - Full Microphone Stream Lifecycle and URL Revocation**:
  - Tracked `activeMicStream` and ensured all media tracks are explicitly stopped on every exit path: normal stop, cancel/reset, MediaRecorder constructor failure, MediaRecorder runtime `onerror`, 10-minute timeout auto-stop, and closing the settings modal (`closeSettingsModal`).
  - Implemented distinct user feedback for NotSupported, PermissionDenied, NotFound, and Constructor/MIME failures.
  - Revoked audio preview object URLs via `URL.revokeObjectURL(currentPreviewBlobUrl)` on reset, starting new recordings, and successful saving.
- **F9 (Should-Fix) - Migration Rejection Notice & Core Hardening**:
  - Updated `migrateLegacyDictations()`: permanently rejected entries (HTTP 4xx or malformed audio data) are retained without silent infinite retries on startup.
  - Added non-blocking banner notice (`showMigrationNotice`) listing unmigrated titles. Retries are restricted strictly to network errors or 5xx server errors.
  - Hardened `decodeDataUrlToUint8Array` to catch `atob` exceptions gracefully on malformed URLs.
  - Tested `removeMigratedDictation` matching on `legacy_id`.
- **F10 (Should-Fix) - Pure Validator Error Codes & Language Preset**:
  - Updated `validateDictationInput` to return programmatic error codes (`ERR_TITLE_TOO_SHORT`, `ERR_TEXT_TOO_SHORT`, `ERR_INVALID_LANGUAGE`, `ERR_AUDIO_TOO_LARGE`).
  - Mapped error codes to user-facing bilingual messages in `app.js`.
  - Preset `#select-custom-dictation-lang` to active training language when opening Settings -> Dictations tab.
- **F11 (Note) - Preview Player Style**:
  - Removed duplicate `display: flex;` in `#dictation-record-preview-container` inline style in `assets/ui/index.html`.
- **F12 (Note) - CARGO_MANIFEST_DIR in js_tests**:
  - Updated `tests/js_tests.rs` to set `.current_dir(env!("CARGO_MANIFEST_DIR"))`.
- **Verification & Health**:
  - `cargo build --release && cargo test --all-targets` passed 100% green (122 tests across 26 suites).
  - `node --test tests/js`: 17 passed, 0 failed.
  - Release binary built: `target/release/typing-tutor.exe` (2.88 MB).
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

## FEAT-16: Lam-Alef Typing, O(1) Text Rendering, Keystroke Sounds, Certificate Print (Task 007) (2026-11-07)
- **Keystroke Matching & Arabic Ligature Support (`assets/ui/typing-core.js` & `assets/ui/app.js`)**:
  - Implemented pure `matchKeystroke(chars, cursor, key)` supporting both single code point keys (`advance: 1`) and Windows Arabic 101/102 multi-character Lam-Alef ligatures (`لا`, `لآ`, `لإ`, `لأ`) (`advance: 2`), resolving `GAP-01`.
  - Typing `ل` then `ا` sequentially remains fully functional.
  - Non-typing and control keys (`Shift`, `Dead`, `Unidentified`, `Process`, `Enter`, `Tab`, `Backspace`, `Escape`) return `{ status: 'ignored', advance: 0 }`.
  - Added pure `applyKeystrokeStats(stats, result)` ensuring that 2-character Lam-Alef ligatures add 2 to both `correctKeystrokes` and `totalKeystrokes` so typing accuracy (`correct / total`) remains properly scaled and never exceeds 100%. Ligature errors count as 1 error.
  - Extended `ARABIC_MAPPINGS` with entries for `لا` (KeyB), `لآ` (KeyB + Shift), `لإ` (KeyT + Shift), and `لأ` (KeyG + Shift).
  - Updated `updateVisualGuide()` to check for Lam-Alef pairs at the current cursor and illuminate KeyB/KeyT/KeyG, the active hand/finger (left index), and opposite Shift key (right pinky) when appropriate.
  - Unified character indexing on native code-point arrays (`currentChars = Array.from(currentText)`) eliminating UTF-16 surrogate inconsistencies.
- **O(1) DOM Text Rendering (`GAP-02`)**:
  - Eliminated $O(N)$ DOM thrashing caused by `container.innerHTML = ''` recreating 3,500+ spans on every single keypress.
  - Spans are instantiated once on drill load (`renderExerciseText(true)`).
  - Implemented pure `computeSpanUpdates(oldCursor, newCursor, oldPendingError, newPendingError)` calculating the minimal set of changed indices and their target states (`correct`, `current`, `error`, `pending`).
  - Proved via property tests that keystrokes touch $\le 4$ DOM nodes regardless of exercise text length.
  - When timed tests extend the text buffer, new spans are appended incrementally via `appendExerciseSpans` as `pending` without rebuilding the existing DOM.
  - Smoothly keeps the active character scrolled into view via `scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })`.
- **Acoustic Keystroke Sounds & Persistent Sync (`assets/ui/typing-core.js` & `assets/ui/app.js`)**:
  - Implemented pure `getKeySoundProfile(type)` returning three distinct acoustic profiles (`mechanical`: 800Hz triangle wave; `typewriter`: 1400Hz square wave; `soft`: 450Hz sine pop), `null` for `'mute'`, and fallback to mechanical for unknown types.
  - Wired `playSound('click')` to drive WebAudio oscillator/gain nodes using the active sound profile.
  - Added `syncSoundUi()` and `initSoundPreference()` with `localStorage` persistence under key `key_sound` (wrapped in try/catch) restored at startup.
  - Synchronized state bidirectionally between `#select-sound-type` in Settings and the header sound toggle `#btn-toggle-sound`.
- **Isolated Single-Page Certificate Print (`assets/ui/style.css`)**:
  - Added `@page { size: A4 landscape; margin: 0; }`.
  - Updated `@media print` rules to hide `.win-frame`, `.cert-actions-bar`, and all `.modal-overlay:not(#modal-certificate)`.
  - Verified that opening the certificate from the trainee performance summary modal prints only the certificate on a single A4 landscape page without modal bleed-through or background elements.
- **Verification & Health**:
  - `cargo build --release && cargo test --all-targets` passed 100% green (123 tests across 26 suites).
  - `node --test tests/js`: 49 passed, 0 failed (including 32 new unit and static tests in `tests/js/typing_core.test.js`).
  - Standalone release binary built: `target/release/typing-tutor.exe`.

## FEAT-17: Truthful Certificates (Lesson, Stage, Course, Test) & Achievements Certificate (Task 008) (2026-11-07)
- **Pure Certificate & Achievements Engine (`assets/ui/certificate-core.js`)**:
  - Implemented `isPassingSession(session, targetWpm)` enforcing the single pass rule (`session.net_wpm >= targetWpm && session.accuracy >= 90`) everywhere.
  - Implemented `computeAchievements(history, targetWpm, catalog)` computing `lessons`, `stages`, `tests`, `courseCompleted`, `courseCompletedDate`, `firstSessionDate`, and `lastSessionDate` strictly from `record.exercise_type` (`Lesson` or `Test` with valid `number > 0` present in `catalog`).
  - Records without a recognizable `exercise_type` (or free practice, articles, dictations, weak-keys drills with `number: 0`, or games) never count toward lessons or tests.
  - Stage completion date equals the `firstPassDate` of the last missing lesson in that stage to be passed; course completion date equals the latest stage `completedDate` when all 4 stages are completed.
  - Implemented `certificateFor(achievements, request, catalog)` supporting `{ kind: 'lesson' | 'stage' | 'course' | 'test' | 'achievements', id? }`, returning `null` whenever the requested certificate is not earned.
  - Implemented `resolveSummaryCertificateRequests(achievements, sessionContext)` selecting the highest earned certificate (`course` > `stage` > `lesson`, or `test`) after a passing lesson/test and returning switcher options for narrower certificates.
- **UI & Profile Integration (`assets/ui/app.js`, `assets/ui/index.html`, `assets/ui/style.css`)**:
  - Extracted curriculum catalog builders (`getCurriculumStages`, `getCurriculumTests`, `buildCatalog`) so dropdowns and certificates share a single bilingual source of truth.
  - Updated `saveSessionResult` to include `exercise_type: { type: isTest ? 'Test' : 'Lesson', number: lessonId || 0 }` on the in-memory `profile.history` record so live sessions match Rust's serialized `SessionRecord` schema immediately without requiring an app restart.
  - Updated `showSummaryModal` to use `CertificateCore.isPassingSession` and show `#btn-modal-certificate` only when the session passed and was a `lesson` or `test`.
  - Refactored `openCertificateModal(request, switcherOptions)` with zero fallback values and zero unmeasured claims, rendering truthful titles, tables, and a switcher bar (`#cert-switcher-bar`) for navigating between Course, Stage, and Lesson certificates earned in that session.
  - Added `#btn-analytics-certificate` («إصدار شهادة الإنجازات» / `"Issue Achievements Certificate"`) in `#modal-analytics`, disabled with «لم تُسجَّل إنجازات بعد» when no passes exist, and opening the comprehensive `achievements` certificate when passes exist (showing completed stages with `✔` and date, passed lessons grouped by stage, unfinished stages with neutral «اجتاز X من Y دروس» wording, passed tests, and training period `firstSessionDate → lastSessionDate`).
- **Verification & Health**:
  - `cargo build --release && cargo test --all-targets` passed 100% green (129 tests across 27 Rust test suites).
  - `node --test tests/js`: 61 passed, 0 failed (including 12 new unit test suites in `tests/js/certificate_core.test.js`).
  - Standalone release binary built: `target/release/typing-tutor.exe`.

## FEAT-18: Review Fixes — Truthful Certificate Numbers, Session Language, Browser-Mode Security & Arabic 101 KeyB Ligatures (Task 009) (2026-11-07)
- **1. One Real Session per Certificate Line (Blocking)**:
  - Updated `computeAchievements` in `assets/ui/certificate-core.js` so each passed lesson and speed test stores `best: { net_wpm, accuracy, date_iso }` from a single real passing session (picked by highest `net_wpm`, tie -> higher `accuracy`, tie -> earlier `date_iso`) alongside `firstPassDate`.
  - Removed independent `bestNetWpm` and `bestAccuracy` maxima across different sessions; updated `certificateFor` and `openCertificateModal` in `assets/ui/app.js` to print `best.net_wpm`, `best.accuracy`, and `best.date_iso` (plus `firstPassDate` when different).
  - *Reason for test change in `tests/js/certificate_core.test.js:159-211`*: The previous test asserted that `bestNetWpm` (45 from session 2) and `bestAccuracy` (98% from session 1) were independently maximized across two different sessions, producing a synthetic `(45 WPM, 98% accuracy)` combination that never occurred in any single session. Updated the test to assert `best: { net_wpm: 45, accuracy: 92, date_iso: '2026-11-02T10:00:00Z' }` and `firstPassDate: '2026-11-01T10:00:00Z'`, and added `test_compute_achievements_split_best_speed_and_best_accuracy_keeps_one_real_session` covering tie-breaking rules.
- **2. Session Language Persistence & Filtering (Blocking)**:
  - Added `#[serde(default)] pub language: Option<String>` to `SessionRecord` (`src/model/profile.rs`) and `IpcRequest::SaveSessionResult` (`src/ui/ipc.rs`).
  - Updated `saveSessionResult` in `assets/ui/app.js` to include `language: currentLanguage || 'arabic'`, and updated `loadTest(num)` to use catalog titles from `getCurriculumTests(currentLanguage)`.
  - Updated `computeAchievements(history, targetWpm, catalog, language)` to count only records matching `language`; legacy records without `language` count only when their `lesson_title` exactly matches a lesson/test title in that language's `catalog` (otherwise ignored for certificates while remaining in history).
  - Added Rust round-trip test `test_ipc_save_session_result_round_trips_language_and_defaults_legacy_none` and JS tests verifying an English pass never completes an Arabic stage.
- **3. Browser-Mode Server Security (Blocking)**:
  - Implemented pure `check_request_allowed(method, path, headers, token, port) -> Result<(), u16>` in `src/ui/browser_server.rs` (case-insensitive header names):
    - Enforces `Host` equal to `127.0.0.1:<port>` or `localhost:<port>` on every path (`Err(403)` otherwise).
    - Enforces `Origin` (if present) equal to `http://127.0.0.1:<port>` or `http://localhost:<port>` (`Err(403)` otherwise).
    - Enforces `X-TT-Token == token` on all `/api/*` routes (with `/api/bye` also accepting `?t=<token>` for `navigator.sendBeacon`), returning `Err(403)` otherwise.
    - Enforces `Content-Type: application/json` (parameters allowed) on `POST /api/ipc`, returning `Err(415)` otherwise.
  - Updated `serve_connection` to cap request headers at 64 headers and 8 KiB per line (`431 Request Header Fields Too Large` JSON error), call `check_request_allowed` first, and return JSON error responses on rejection.
  - Generated 128-bit random token per launch from OS CSPRNG (`getrandom = "0.3"`), passed via `/index.html#t=<token>`, stored in `app.js` (and cached in `sessionStorage` across reloads), and sent as `X-TT-Token` on all `/api` fetches.
- **4. Browser Mode Lifetime, `/api/bye` Reload Grace Period & Save Error Surfacing (Should-Fix + Reviewer Note B)**:
  - Extended browser-mode idle timeout to 30 minutes (`1800` seconds) without requests.
  - Wired `pagehide` in `assets/ui/app.js` to `navigator.sendBeacon('/api/bye?t=...')`.
  - Per Reviewer Note B, `/api/bye` schedules server shutdown after a grace period (`10` seconds by default; configurable on `BrowserServerState.bye_grace_duration`), and any subsequent request (such as an F5 page reload) cancels the pending shutdown deadline. Tested both paths (`bye` + request -> stays up; `bye` + silence -> exits).
  - Surfaced failed `/api/ipc` or background profile saves via a visible, non-blocking UI error banner (`#save-error-banner`).
- **5. `ProfilePersistenceWorker` Coalescing & Save Error Logging (Should-Fix)**:
  - Added a 15ms coalescing window, `save_count`, and `last_save_error` tracking to `ProfilePersistenceWorker`, appending any save failure to `<data dir>/typing-tutor.log` and exposing `/api/save-status` in both WebView and browser modes.
  - Strengthened `test_background_persistence_worker_saves_and_coalesces` in `tests/user_ipc_tests.rs` so it asserts `(1..10).contains(&writes)` for 10 rapid enqueues (which would fail if saves were synchronous).
- **6 & 7. Sound Assets Provenance & Dead Code Removal (Should-Fix)**:
  - Added `assets/ui/sounds/README.md` listing all 7 `.wav` files and stating they are provided by the project owner.
  - Removed dead `waveform`, `frequency`, `duration`, and `envelope` fields from `getKeySoundProfile` and removed unused `createAppendedSpanIndices` from `assets/ui/typing-core.js`.
  - *Reason for test changes in `tests/js/typing_core.test.js`*: Updated `test_get_key_sound_profile_*` to assert the real sample playback properties (`sampleUrl`, `spaceSampleUrl`, `gain`, and absence of dead oscillator fields) and replaced the `createAppendedSpanIndices` test with `test_create_appended_span_indices_removed_dead_code`.
- **8. Scoring Rules & Unrounded Pass Accuracy (Blocking + Reviewer Note C)**:
  - Unified default target WPM to `30` everywhere (`certificate-core.js`, `app.js`, `index.html`, `profile.rs`, `ipc.rs`).
  - Preserved unrounded `accuracy` in `applyKeystrokeStats`, `calculateTypingMetrics`, and `saveSessionResult` (rounding only at display/certificate rendering layers) so `89.5%` is never rounded up to `90%` before `isPassingSession`.
  - Added `targetText` (`"الهدف: X ك/د"` / `"Target: X WPM"`) to all certificates and rendered it in `#cert-target-wpm`.
- **9, 10, 11 & 12. Version Counter, Layout Remapping, Event Binding & Windows Arabic 101 `KeyB` Ligatures (Blocking Requirement 12)**:
  - Replaced `currentChars.length !== currentText.length` with `currentTextVersion` / `currentCharsVersion` (`syncCurrentChars`) in `assets/ui/app.js`.
  - Extracted pure `resolveInputKeyForExercise` into `assets/ui/typing-core.js` with unit tests for Arabic/English keyboard layout remapping and Eastern/Western digits; replaced inline `onclick` on `#btn-analytics-certificate` in `assets/ui/index.html` with `addEventListener` in `setupExerciseActionButtons()`.
  - Implemented pure `shouldCollectKeypressForKeydown`, `combineCollectedKeypressChars`, and `collectKeyEventsToKeystrokes` in `assets/ui/typing-core.js` and wired `keydown`/`keypress`/`keyup` collection in `assets/ui/app.js` so Windows Arabic 101 `KeyB` (`keydown key="Unidentified" code="KeyB"` followed by `keypress "ل"` + `keypress "ا"` / `"آ"` / `"إ"` / `"أ"`) is combined into a single Lam-Alef ligature keystroke (`advance: 2`, `+2 correct / +2 total` or `1 error`) while normal printable `keydown` events suppress their own `keypress` to prevent double counting.
- **Verification & Health**:
  - `cmd /c "cargo build --release && cargo test --all-targets"` passed: 138 Rust tests across 27 suites (0 failed) and 71/71 Node.js unit tests in `tests/js` (0 failed).

## FEAT-18 Fix Round 1: scripts load together, Lam-Alef robustness, save banner (Task 010) (2026-11-07)
- **1. Script Isolation & Namespace Pollution Prevention (Finding 1, Blocking)**:
  - Wrapped `typing-core.js`, `dictation-core.js`, and `certificate-core.js` in strict IIFEs exporting only their respective public API objects: `window.TypingCore`, `window.DictationCore`, and `window.CertificateCore` (and `module.exports` for CommonJS test environments).
  - In `assets/ui/app.js`, removed duplicate top-level `const` declarations (`KEY_LABELS_ENGLISH`, `KEY_LABELS_ARABIC`, `resolveInputKeyForExercise`) and delegated cleanly to `TypingCore.*`.
  - Added `tests/js/scripts_load_together.test.js`: dynamically parses `<script src>` tags from `assets/ui/index.html` and executes them in specified order in a single VM context with a DOM/window stub; triggers `DOMContentLoaded`; verifies zero exceptions, existence of globals (`handleKeystroke`, `cursor` owner functions), and API objects.
- **2. Unified Save-Status & IPC Error Response Shape (Finding 2, Should-Fix)**:
  - Added `format_save_status_json(last_error: Option<&str>) -> String` in `src/ui/ipc.rs` producing unified JSON `{ "ok": true, "error": null }` or `{ "ok": false, "error": "<msg>" }`.
  - Used `format_save_status_json` across `src/ui/window.rs` (`/api/save-status`), `src/ui/browser_server.rs` (`/api/save-status`, `/api/ipc` error paths, and connection error responses).
  - In `assets/ui/app.js`, updated `checkBackendSaveStatus()` and `sendIpc()` to handle the unified `{ ok: false, error }` shape and display `#save-error-banner`.
  - Tested in `tests/js/scripts_load_together.test.js` against the exact Rust fixture: `{"ok":false,"error":"Failed to save profile store atomically: Access is denied."}`.
  - Added Rust unit test `test_save_status_and_ipc_error_produce_unified_json_shape` asserting exact JSON serialization in `tests/browser_server_tests.rs`.
- **3 & 4. Stateful Key-Event Collector & Lam-Alef Robustness (Findings 3 & 4, Should-Fix)**:
  - Implemented `createKeyEventCollector()` in `assets/ui/typing-core.js`. Collector stays open until 2-character Lam-Alef completion, `keyup`, or the next `keydown` (no short timer). Handles stray single-char `keypress` events once.
  - In `assets/ui/app.js`, eliminated `pendingKeypressCollector`, `lastHandledKeydownCode`, and the 25ms timer; drives `window.TypingCore.createKeyEventCollector()` directly.
  - Added tests in `tests/js/typing_core.test.js` and `tests/js/scripts_load_together.test.js` covering exact recorded sequences: Unidentified/KeyB -> ل + ا -> `لا` (+2/+2 stats), Shift+B -> ل + آ -> `لآ`, normal letter keydown+keypress (counted once), and live listeners with a 100ms delay between events.
  - *Reason for test change in `tests/ui_integration_tests.rs`*: Updated assertions to verify that `typing-core.js` defines `createKeyEventCollector`, `shouldCollectKeypressForKeydown`, and `combineCollectedKeypressChars` while `app.js` drives `createKeyEventCollector` without duplicate helpers.
- **5. Fail-Closed Browser Token Generation (Finding 5, Should-Fix)**:
  - Updated `generate_browser_token_with<F>` and `generate_browser_token()` in `src/ui/browser_server.rs` to fail closed when `getrandom` fails (returns `Err(String)`, no `nanos ^ pid` fallback).
  - In `src/ui/window.rs` and `src/ui/browser_server.rs`, refused to start browser fallback mode with a clear error message if token generation fails or token length < 32.
  - Added `test_generate_browser_token_fails_closed_when_rng_fails` in `tests/browser_server_tests.rs`.
- **6. Socket-Level Security Tests (Finding 6, Should-Fix)**:
  - Added `test_socket_level_host_origin_content_type_and_valid_requests` in `tests/browser_server_tests.rs`:
    - Foreign Host on `GET /index.html` -> 403.
    - Foreign Origin on `GET /api/dictations` -> 403.
    - `POST /api/ipc` with `Content-Type: text/plain` -> 415.
    - Valid `GET /index.html`, `GET /api/dictations`, and `POST /api/ipc` (`application/json`) -> 200.
- **7. Hash Stripping via History ReplaceState (Finding 7, Note)**:
  - In `assets/ui/app.js`, `initBrowserLaunchToken()` strips the `#t=` fragment from the URL bar and history using `window.history.replaceState`.
  - Verified in `tests/js/scripts_load_together.test.js`.
- **8. Constant-Time Token Comparison (Finding 8, Note)**:
  - Implemented `constant_time_eq(a: &str, b: &str) -> bool` in `src/ui/browser_server.rs` using XOR accumulation across bytes without early content exits.
  - Applied to `X-TT-Token` and `?t=` token validation in `check_request_allowed`.
  - Added unit test `test_constant_time_eq_matches_and_mismatches` in `tests/browser_server_tests.rs`.
- **9. Unrounded Net WPM Pass Evaluation (Finding 9, Note)**:
  - Updated `calculateTypingMetrics` in `assets/ui/typing-core.js` to return raw, unrounded `grossWpm` and `netWpm`.
  - Preserved unrounded values in `assets/ui/app.js` session records and `CertificateCore.isPassingSession` (e.g., `29.5` WPM fails target `30`), rounding only for display strings.
  - Added unit tests in `tests/js/typing_core.test.js` and `tests/js/certificate_core.test.js`.
- **10. Removal of Dead Fallbacks (Finding 10, Note)**:
  - Removed dead legacy fallbacks `r.netWpm || 0` and `r.accuracy || 0` from `assets/ui/app.js` and `assets/ui/certificate-core.js`.
  - Verified via AST/content scan in `tests/js/scripts_load_together.test.js`.
- **Manual Verification**:
  - Launched `target/release/typing-tutor.exe` in real WebView2 mode with clean isolated temporary `%APPDATA%` and `%LOCALAPPDATA%`.
  - Connected via Chrome DevTools Protocol (CDP port 9333): verified zero console errors or exceptions on load, verified all global modules and functions are properly initialized, and typed/completed Lesson 1 successfully (`isCompleted: true`, `#modal-summary` opened).
- **Verification Summary**:
  - `cargo build --release`: succeeded with zero errors.
  - `cargo test --all-targets`: 147 passed, 0 failed across 27 suites.
  - `cargo clippy --all-targets`: 0 errors, 15 warnings (down from 17 in round 1; 0 new warnings).
  - `node --test tests/js`: 73 passed, 0 failed.










## 2026-11-07 - FEAT-19: Bilingual UI Part 1 (i18n core, UI language setting, direction, main screen and menus)

- **Completed FEAT-19 (Task 011)**:
  - **i18n Core Module (`assets/ui/i18n-core.js`)**:
    - Created lightweight IIFE module exporting `I18nCore.createTranslator(primaryDict, fallbackDict)` and `I18nCore.detectDefaultLanguage(navigatorLanguages)`.
    - Supports `{param}` placeholder substitution while retaining unbound placeholders.
    - Accurately detects Arabic variants (`ar`, `ar-SA`, `ar-EG`) and defaults unknown/empty lists to `'en'`.
    - Unit tests in `tests/js/i18n_core.test.js` (9/9 pass).
  - **Bilingual Dictionaries (`assets/ui/i18n/ar.json` and `assets/ui/i18n/en.json`)**:
    - Extracted 104 flat key-value pairs covering titlebar, navigation tabs, dropdown search/actions, timer selectors, custom article headers, dictation empty states, pace racer, stats bar, and all 4 stages, 14 lessons, and 6 tests for both Arabic and English curriculums.
    - Verified strict 1:1 key parity and non-empty values in `tests/js/i18n_keys.test.js`.
    - Embedded into binary release via `rust-embed` and tested in `tests/embedded_assets_tests.rs`.
  - **UI Language Setting & Live Direction Updating**:
    - Added UI language selector (`#select-ui-language`) under Settings Preferences.
    - Preserves user choice in `localStorage.getItem('ui_language')` with fallback to `detectDefaultLanguage`.
    - Changes `<html lang>` and `<html dir>` (`ar` -> `rtl`, `en` -> `ltr`) immediately without requiring app reload.
    - Preserved strict LTR physical keyboard and hands invariance (`#keyboard-view`, `.keyboard-card`, `.kbd-row`, `.guide-section` maintain `dir="ltr"` and `direction: ltr !important`).
  - **Decoupled Training Language from UI Language**:
    - Refactored `updateNavLabels()`, `populateLessonsDropdown()`, `populateTestsDropdown()`, `populateArticlesDropdown()`, and `populateDictationDropdown()` in `assets/ui/app.js` to draw interface labels exclusively from the active UI language via `t()`.
    - Training language toggle tooltip dynamically adapts to both active training language and active UI language (`updateTrainingLangToggleTooltip()`).
    - Verified complete UI/training independence in `tests/js/i18n_independence.test.js`.
  - **Requirement E (Reviewer Checkpoint Fix - Unrounded Float Display Regression)**:
    - Added centralized formatting helpers `formatWpm(x)` and `formatAccuracy(x)` in `assets/ui/typing-core.js`.
    - Applied formatting helpers across all UI display sites: stats bar (`#val-net-wpm`, `#val-gross-wpm`, `#val-acc`), modal summary (`#summary-net-wpm`, `#summary-gross-wpm`, `#summary-acc`), user header/trainee dropdown (`best_net_wpm`), analytics modal badges/tables, and interactive pace racer.
    - Preserved unrounded float math for session metrics and pass gating (`CertificateCore.isPassingSession({ net_wpm: 29.5, accuracy: 89.5 }, 30) === false`), preventing cheat passes on fractional thresholds.
    - Unit tests in `tests/js/typing_core.test.js` and `tests/js/i18n_independence.test.js`.
- **Verification Summary**:
  - `node --test tests/js/*.test.js`: 101/101 tests passed across 6 test suites (0 failed).
  - `cargo test --all-targets`: 147 passed, 0 failed across 27 Rust suites.
  - `cargo build --release`: Built standalone release binary cleanly.
  - `cargo clippy --all-targets`: 0 errors, 0 new warnings introduced.

## 2026-11-07 - FEAT-19 Fix Round 1: Bilingual UI Main Screen & Index.html Translation Parity (Task 013)

- **Completed FEAT-19 Review Fixes (Task 013)**:
  - **Main Screen Complete English Translation (Finding 1)**:
    - Updated window title bar: `titlebar.title` = "Typing Tutor" (en) / "مدرب الطباعة" (ar), `app.title` = "Typing Tutor" (en) / "مدرب الطباعة" (ar).
    - Default exercise title and instructions dynamically translated via `updateExerciseHeader()` called on startup, exercise switch, and UI language changes (`exercise.default_title`, `exercise.default_instruction`).
    - Hand guide finger names, hand tags, dock finger labels, titles, and initial badges translated dynamically in both directions via `updateVisualGuide()`.
    - Active finger badge translated (`guide.active_finger_badge`, `guide.finger_space_label`, and localized finger name), verified to display English finger name even when training in Arabic (e.g. "Pinky (ك)").
    - Trainee user level name translation helper `formatLevel(level)`: maps `"مبتدئ"` -> `"Beginner"`, `"متوسط"` -> `"Intermediate"`, `"متقدم"` -> `"Advanced"` (and reverse when UI=ar) across header badges and user dropdown items without altering underlying stored profile strings (Reviewer Note 1).
  - **Elimination of Unkeyed Arabic in `index.html` (Finding 2)**:
    - Deleted 27 stale static dropdown markup entries in `#dropdown-lessons` (14 items), `#dropdown-tests` (6 items), and `#dropdown-articles` (7 items) that were duplicates of dynamic JS population.
    - Verified dynamic population on init in both UI=ar and UI=en leaves dropdowns non-empty and localized (Reviewer Note 2).
    - Added `data-i18n*` attributes (`data-i18n`, `data-i18n-title`, `data-i18n-placeholder`, `data-i18n-aria-label`) across all remaining 104 Arabic text nodes and attributes outside `#keyboard-view` and `#text-display`.
    - Static scanner in `tests/js/i18n_keys.test.js` reduced unkeyed Arabic offenders from 131 to exactly 0. Added regression test and error-path injection test.
  - **Key Parity & Native Language Options (Finding 3)**:
    - Expanded `assets/ui/i18n/ar.json` and `assets/ui/i18n/en.json` by 94 new keys to 272 keys total, maintaining strict 100% key parity and zero empty values.
    - Configured `settings.preferences.ui_language_title` = "Interface language:" (en) / "لغة الواجهة:" (ar).
    - Configured native UI language selector option names: "العربية" (`ui_lang_ar`) and "English" (`ui_lang_en`), ensuring only the native Arabic option contains Arabic characters when UI=en.
  - **Real WebView2 Runtime Verification (Reviewer Note 3)**:
    - Launched `target/release/typing-tutor.exe` in real WebView2 mode with clean isolated temporary `%APPDATA%` and `%LOCALAPPDATA%`.
    - Connected via Chrome DevTools Protocol (CDP port 9333): switched UI language to English, traversed all DOM containers on main screen and Settings Preferences, confirming 0 unkeyed/unexpected Arabic text nodes.
- **Verification Summary**:
  - `node --test tests/js/*.test.js`: 107/107 tests passed across 6 test suites (0 failed).
  - `cargo test --all-targets`: 147 passed, 0 failed across 27 Rust suites.
  - `cargo clippy --all-targets`: 0 errors, 15 pre-existing warnings (0 new warnings).
  - `cargo build --release`: Built standalone release binary cleanly.

## 2026-11-07 - FEAT-22: Bilingual UI Part 2 — Mirrored Layout, English Fonts, Trainee Menu, Remaining Dialogs, App Icon (Task 014)

- **Completed FEAT-22 Implementation (Task 014)**:
  - **A. Mirrored Layout & Logical Properties**:
    - Converted physical CSS properties across `assets/ui/style.css` to CSS logical properties (`inset-inline-start/end`, `margin-inline-start/end`, `padding-inline-start/end`, `border-inline-start/end`, `text-align: start`, `inset: 0`).
    - Added directional SVG flipping in LTR (`html[dir="ltr"] .directional-flip, html[dir="ltr"] #btn-modal-next svg { transform: scaleX(-1); }`).
    - Ensured dropdown menus (`#dropdown-users`, `#dropdown-lessons`, etc.) stay strictly within window boundaries in both RTL and LTR via `inset-inline-start: auto; inset-inline-end: 0;` and flex alignment.
    - Verified with static scanner `tests/js/layout_mirror.test.js` enforcing zero unauthorized physical directional properties.
  - **B. Fonts System**:
    - Separated UI font (`--font-ui`: `Cairo, Almarai...` for Arabic, `"Segoe UI Variable", "Segoe UI", system-ui, sans-serif` for English) from exercise font (`--font-exercise`).
    - Separated exercise font storage in `localStorage`: `font_ar` (Cairo, Amiri, Almarai, Tajawal) and `font_en` (Segoe UI Variable, Segoe UI, Consolas) with try/catch fallback on corrupted data.
    - Font picker in Settings Preferences dynamically adapts options based on active training language.
  - **C. Trainee Menu**:
    - Header featuring circular initials avatar (`TypingCore.getInitials(name)`), full name with ellipsis, level chip, and dynamic stats ("Target X WPM · Best Y WPM", using em-dash "—" for 0 sessions).
    - Trainee list with initials avatar, level chip, speed column ("—" for 0 sessions), and active checkmark (`✓`).
    - Four unclipped action items in exact order: Add trainee, Manage trainees, Performance log, Analytics.
    - Full keyboard navigation (Escape to close, Arrows to navigate, Enter to select).
  - **D. Dynamic Translations, CSP & Zero Inline Handlers**:
    - Dropped `'unsafe-inline'` from `script-src` in CSP meta tag (`default-src 'self' app:; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' app:; img-src 'self' data:; media-src 'self' blob: app:; connect-src 'self' app:;`).
    - Removed 100% of inline `on*="..."` event handler attributes from `assets/ui/index.html`. Wired all buttons, selects, and dialogs via `addEventListener` in `setupEventListeners()` in `app.js`.
    - Localized all remaining interface strings across Settings modal, Custom Article/Dictation modal, Analytics modal, Summary modal, and Certificate modal.
    - Extended held-out test `tests/js/i18n_independence.test.js` opened all dialogs under UI=en and verified zero Arabic interface text outside trainee names and exercise preview text.
  - **F. Modern Fluent App Icon**:
    - Generated multi-resolution `assets/ui/app.ico` (16, 20, 24, 32, 48, 64, 256) and `assets/ui/app.png` from SVG vector `assets/icon/keyboard-icon.svg` via `generate_icon.ps1`.
    - Bound Tao window icon from PE resource 1 in `src/ui/window.rs` (`tao::platform::windows::IconExtWindows::from_resource(1, None)`).
    - Added `<link rel="icon" href="app.png">` in `assets/ui/index.html`.
- **Verification Summary**:
  - `node --test tests/js/*.test.js`: 120/120 tests passed across 7 test suites (0 failed).
  - `cargo test --all-targets`: 147 passed, 0 failed across 27 Rust suites.
  - `cargo clippy --all-targets`: 0 errors, 0 new warnings.
  - `cargo build --release`: Standalone release executable built cleanly.
  - Playwright live DOM evaluation: verified dropdown coordinates, font-family switches, and zero untranslated Arabic in modals under UI=en.

## 2026-11-07 - FEAT-22 Fix Round 1: Runtime Inline Handlers, Default Trainee Name & Small Icon (Task 015)

- **Completed FEAT-22 Fix Round 1 Resolutions (Task 015)**:
  - **Finding 1 (Blocking) - Elimination of Runtime Inline Handlers & Container Event Delegation**:
    - Eliminated all 11 instances of dynamic inline `onclick=` and `oninput=` attributes in `assets/ui/app.js`:
      - Lessons dropdown: removed `oninput` and `onclick` from `.dropdown-search-input`, `onclick="loadLesson()"` from `.nav-dropdown-item[data-id]`, and `onclick="startWeakKeysDrill()"` from `#btn-weak-keys-drill`.
      - Tests dropdown: removed `onclick="setTestDuration()"` from `.chip-btn[data-duration]` and `onclick="loadTest()"` from `.nav-dropdown-item[data-id]`.
      - Dictations dropdown: removed `onclick="openSettingsModal()"` from empty-state button, replacing with `data-action="open-dictation-settings"`.
      - Migration banner: removed `onclick="this.parentElement.remove()"`, replacing with `data-action="close-banner"` and explicit `addEventListener('click')`.
    - Implemented container-level event delegation on persistent DOM parents (`#dropdown-lessons`, `#dropdown-tests`, `#dropdown-dictation`) in `setupEventListeners()`. Delegated listeners survive menu re-renders across UI language and training language switches.
    - Added static scanner `test_static_scan_assets_ui_js_files_contain_no_inline_event_handlers` in `tests/js/i18n_keys.test.js` ensuring 0 `\son[a-z]+\s*=` attributes exist across all JS files under `assets/ui/`, with an injected handler error path test.
    - Added VM click and delegation test `test_vm_scripts_loaded_together_dropdown_delegation_actions` in `tests/js/scripts_load_together.test.js` exercising clicks on lesson items, test items, duration chips, weak-keys drills, search input filtering, re-renders, and dictation empty-state button.
  - **Finding 2 (Should-Fix) - Default Trainee Name Localization & Initials Avatar**:
    - Updated `renderUserHeader`, `populateUsersDropdown`, and `openCertificateModal` in `assets/ui/app.js` and `renderTraineeCardHtml` in `assets/ui/dictation-core.js`:
      - Identified default trainee via `isDefaultTraineeName` (`name === 'المتدرب' || name === 'Trainee'`).
      - In English UI: displays `t('users.default_name')` ("Trainee") in header, trainee menu header, trainee rows, certificate title, and settings card list, with initials avatar computed from the displayed name ("T").
      - In Arabic UI: displays "المتدرب" with initials "ا".
      - Real user-entered names (e.g. "سارة أحمد", "John Doe") are never translated and retain their exact characters and initials ("سأ", "JD"). Stored profiles are never rewritten.
      - Added regression tests in `tests/js/i18n_independence.test.js` verifying all surfaces and error paths.
  - **Finding 3 (Should-Fix) - Localized Migration Notice Banner Close Label**:
    - Replaced hardcoded "إغلاق" on `#dictation-migration-notice` with `t('common.close')`.
    - Added regression test `test_migration_notice_banner_close_button_has_localized_t_label_and_no_inline_handler` in `tests/js/i18n_keys.test.js`.
  - **Finding 4 (Should-Fix) - High-Contrast Simplified Icon Variant for 16/20/24 px**:
    - In `generate_icon.ps1`, added `Render-KeyboardIconSmall` for sizes $\le 24$ px (16, 20, 24 px) rendering a high-contrast simplified keyboard variant:
      - Vibrant blue squircle base tile (`#0078d4` gradient).
      - Crisp light keyboard silhouette chassis (`#f8fafc`).
      - Fewer, larger keys (3 keys per row, dark slate `#0f172a`, accent blue `#0284c7`, and amber spacebar `#f59e0b`) distinctly readable in the Windows title bar at 16×16.
      - Larger sizes (32, 48, 64, 256) retain the full 5-row detailed keyboard design.
    - Added comprehensive integration tests in `tests/window_icon_tests.rs` verifying 7 icon resolutions in `app.ico`, valid PNG headers, Tao window icon binding, and favicon link.
    - Generated 100% scale title-bar screenshot (`titlebar-100pct-screenshot.png`).
  - **Finding 5 (Note) - Reason for Replaced Print-Certificate Test Assertion**:
    - *Explicit Rationale*: In `tests/ui_settings_and_features_tests.rs`, the assertion `html_content.contains("onclick=\"printCertificate()\"")` was replaced with `html_content.contains("id=\"btn-print-certificate\"")` and `js_content.contains("btn-print-certificate") && js_content.contains("printCertificate")`. Under the strict Content Security Policy (`script-src 'self'`), inline `onclick` attributes are blocked by the browser engine. The print certificate action was migrated from an inline `onclick` handler in `index.html` to an explicit element identifier `id="btn-print-certificate"` with an `addEventListener('click')` binding in `app.js`. The test assertion was updated to verify this secure, CSP-compliant DOM event architecture instead of the deprecated inline handler.
- **Verification Summary**:
  - `cargo build --release && cargo test --all-targets`: Passed 100% green (152 tests passed across 28 test suites, 0 failed).
  - `node --test tests/js/*.test.js`: Passed 100% green (127 tests passed across 7 test suites, 0 failed).
  - `cargo clippy --all-targets`: 0 errors, 15 pre-existing warnings (0 new warnings).
  - Manual WebView2 CDP verification: 0 CSP violations, 0 console errors when exercising lesson click, test click, duration chip click, weak-keys drill, and dictation empty-state button.

## 2026-11-07 - FEAT-21: Built-in Sample Dictations, Slower Playback Without Distortion, and B2 Bug Fixes (Task 012)

- **Completed FEAT-21 Implementation (Task 012)**:
  - **A. Sample Dictations**:
    - Staged sample dictations from `F:\arabictyping_samples_staging\` to `assets/ui/dictation-samples/`: `ar-sample-01.mp3`, `en-sample-01.mp3`, `samples.json`, and added distribution rights `README.md`.
    - Assets embedded in release binary via `rust-embed` and tested via `tests/embedded_assets_tests.rs`.
    - Merged samples and user dictations via pure helper `DictationCore.mergeDictationLists(samples, userList, trainingLanguage, showSamples)`. Samples appear first with a localized "sample" badge (`.dictation-sample-badge`) for the active training language.
    - Displayed sample dictations in Settings → Dictations in a dedicated read-only section (`#sample-dictations-list`) with practice buttons and no delete buttons.
    - Added "Show sample dictations" switch in Settings → Preferences (`#toggle-show-samples`) backed by `localStorage['show_sample_dictations']` (defaults to true).
    - Recorded completed sample dictations in history with `ExerciseType::Dictation { id: "sample:<id>" }` (e.g. `sample:ar-sample-01`). Updated `IpcRequest::SaveSessionResult` in `src/ui/ipc.rs` with `#[serde(default)] exercise_type: Option<ExerciseType>`.
  - **B. Dictation Playback Speed Controls**:
    - Implemented pure rate helper `DictationCore.normalizePlaybackRate(x)` clamping to `[1, 0.9, 0.8, 0.75]`.
    - Added speed control `<select id="dictation-playback-speed">` in `#dictation-player-bar` with localized speed option labels.
    - Preserved audio pitch across all platforms: set `audio.preservesPitch = true`, `audio.webkitPreservesPitch = true`, `audio.mozPreservesPitch = true` before playback. Speed is applied on track load, replay, and pause/resume.
    - Persisted choice in `localStorage['dictation_speed']` with fallback to `1`.
  - **B2. User-Reported Bug Fixes**:
    - **Enter for line breaks**:
      - Implemented pure `TypingCore.normalizeExerciseText(text)`: normalizes CRLF and CR to LF, strips trailing spaces before newlines, collapses consecutive newlines to single newlines, and trims overall text. Wired into all exercise loaders (`loadLesson`, `loadTest`, `loadArticle`, `loadCustomArticle`, `loadDictation`, `startWeakKeysDrill`).
      - Updated `matchKeystroke(chars, cursor, 'Enter')`: returns `{ status: 'correct', advance: 1 }` when `chars[cursor] === '\n'`, else `{ status: 'error', advance: 0 }`. Other control keys remain `ignored`.
      - Display: Added visible "↵" marker on the current newline span (`.char-box.char-newline.char-current::before { content: "↵"; }`).
      - Visual Guide: Highlighted the Enter key and right pinky finger dock indicator when the next character is `\n` via `COMMON_SYMBOLS_MAP['\n'] = { key: 'Enter', hand: 'right', finger: 'pinky' }` and localized guide label `guide.enter`.
    - **Repeat reloads wrong exercise**:
      - Implemented pure `TypingCore.resolveRepeatTarget(state)` determining the exact exercise target from state properties (`currentExerciseType` and specific IDs), completely eliminating reliance on navigation tab CSS classes.
      - Wired `repeatCurrentLesson()` to reload the resolved target. Verified with tests covering every exercise kind, including the specific sequence "dictation then article then repeat".
    - **Native browser dialogs replacement**:
      - Designed and implemented accessible in-app modal `#modal-app-dialog` with message text set strictly via `.textContent` (safe against HTML/XSS injection), Confirm/OK and Cancel buttons, Esc key cancel, Enter key confirm, and focus trapping.
      - Implemented `showAppDialog({ type, message, confirmText, cancelText }) -> Promise<boolean>`.
      - Replaced all 6 native `alert()` and `confirm()` calls in `assets/ui/app.js` (`confirmDeleteTrainee`, `startWeakKeysDrill`, `deleteCustomArticle`, `deleteCustomDictation`, `endGame`).
      - Added static test `test_static_no_native_dialogs_in_ui_js` scanning all files in `assets/ui/*.js` asserting 0 occurrences of `alert(`, `confirm(`, or `prompt(`.
  - **Requirement F (Reviewer Added Requirement - Single Entry Point & State Invariants)**:
    - Implemented single entry point `startExercise(spec)` with incremental `currentExerciseRunId++`, interval and timer clearing, cursor and stats resetting, text normalization, and clean span rebuild.
    - Implemented VM invariant test in `tests/js/scripts_load_together.test.js`: `test_vm_requirement_f_single_entry_point_invariants_and_scripted_sequence` asserting after every step in a scripted sequence (lesson -> type chars -> typo -> backspace -> switch test -> 1-minute test -> countdown tick -> repeat):
      1. Exactly one `.char-current` span.
      2. At most one `.char-error` span (and only on the current span).
      3. Total spans equal exercise text character count.
      4. Zero `.char-correct` spans at or after the cursor.
      5. At most one active countdown interval.
  - **Rationale for Test Modifications**:
    - In `tests/js/typing_core.test.js`: `'Enter'` was previously included in the `ignoredKeys` list of `test_match_keystroke_control_and_meta_keys_ignored`. Because FEAT-21 explicitly requires `Enter` to be an active typing key that advances on newline (`\n`) and triggers an error on other characters, `'Enter'` was removed from `ignoredKeys` and covered by dedicated tests (`test_match_keystroke_enter_on_newline` and `test_match_keystroke_enter_on_non_newline_error_path`).
    - In `tests/user_ipc_tests.rs`: Added `exercise_type: None` to the test `IpcRequest::SaveSessionResult` struct instantiation to match the optional field added in `src/ui/ipc.rs`.
- **Verification Summary**:
  - `cargo build --release && cargo test --all-targets`: Passed 100% green (153 tests passed across 28 test suites, 0 failed).
  - `node --test tests/js/*.test.js`: Passed 100% green (147 tests passed across 8 test suites, 0 failed).
  - `cargo clippy --all-targets`: 0 errors, 0 new warnings.
  - Standalone release binary built: `target/release/typing-tutor.exe` (27.2 MB).
  - Real browser / Playwright manual verification: 6 screenshots captured and verified in artifact directory `C:\Users\saleh\.gemini\antigravity\brain\4c3c3a8b-a352-4a14-8ef2-3e6ab967e591/`.

## 2026-11-07 - FEAT-21 Round 1 Fixes: Speed Control, Visible Dialogs, Game Input (Task 016)

- **Completed Task 016 Round 1 Fixes (Review Findings 1–4)**:
  - **Finding 1 (Blocking) - Dictation Speed Boundary Type Conversion**:
    - *Root Cause*: HTML `<select>` values and `localStorage.getItem()` return strings. `DictationCore.normalizePlaybackRate(x)` was strictly typed (`typeof x !== 'number'` defaults to 1.0). String inputs such as `"0.75"` were treated as invalid types and normalized to 1.0.
    - *Implementation*: Added boundary conversion using `Number(speed)` in `setDictationSpeed(speed)` and `initDictationSpeed()`. Kept `DictationCore.normalizePlaybackRate` strict.
    - *Audio & UI State*: Ensured `audio.playbackRate` is updated, `audio.preservesPitch = true`, `audio.webkitPreservesPitch = true`, persisted in `localStorage['dictation_speed']`, and reflected in `#select-dictation-speed` across track load, replay, restart, and pause/resume.
    - *Tests*: Added unit and VM integration tests in `tests/js/scripts_load_together.test.js` asserting string conversion, fallback to 1.0 on invalid strings, and persistence.
  - **Finding 2 (Blocking) - In-App Dialog Visibility, Layering & Focus Trap**:
    - *Root Cause*: `.modal-overlay` default CSS had `z-index: 9999` and `display: none`. When deleting items inside `#modal-settings` (which also sits at `z-index: 9999`), the in-app confirmation dialog was either hidden behind the settings modal or occluded by inline style conflicts.
    - *Implementation*:
      - Added CSS rule `.modal-overlay.app-dialog-modal { z-index: 10050; }` and `.modal-overlay.app-dialog-modal.active, .modal-overlay.active { display: flex; }` in `assets/ui/style.css`.
      - In `assets/ui/app.js`: In `showAppDialog`, explicitly set `modal.style.display = 'flex'`, added `.active` class, recorded `appDialogPreviousActiveElement = document.activeElement`, and focused `#btn-dialog-confirm`.
      - Trapped Tab focus between `#btn-dialog-confirm` and `#btn-dialog-cancel`.
      - On close (`closeAppDialog`), set `modal.style.display = 'none'`, removed `.active`, and restored focus to `appDialogPreviousActiveElement`.
    - *Tests*: Added VM integration tests asserting computed display (`flex`), z-index (`10050`), focus trap cycling, previous element focus restoration, and end-to-end confirmation/cancellation for deleting custom articles and custom dictations.
  - **Finding 3 (Blocking) - Words War Game Input & Editable Element Keyboard Gating**:
    - *Root Cause*: Global keyboard event listeners on `window` (`keydown`, `keypress`, and `keyup`) passed all events into `collector.keypress(e)` and called `e.preventDefault()`. When Words War (`#game-container`) was active or when an `<input>`, `<textarea>`, or `<select>` was focused, user keystrokes were intercepted and swallowed.
    - *Implementation*:
      - Added helpers `isWordsWarActive()` (checking `#game-container` visibility and `isGameActive`) and `isEditableElement(target)` (checking `INPUT`, `TEXTAREA`, `SELECT`, and `isContentEditable`).
      - Gated `keydown`, `keypress`, and `keyup` listeners: if Words War is active or target is editable, return immediately without touching the collector and without calling `e.preventDefault()`.
      - Preserved body and non-editable button focus (e.g. focus on Repeat button) so exercise typing, Lam-Alef ligatures, and Enter line breaks continue working without requiring mouse re-focusing on the text container.
    - *Tests*: Added VM tests asserting Words War receives "abc" without `defaultPrevented`, settings inputs/textareas receive typing, and exercise typing continues when focus sits on Repeat buttons.
  - **Finding 4 (Should-Fix) - Weak-Keys Localization Parity & Parametric Translation**:
    - *Root Cause*: "No mistakes" message in `startWeakKeysDrill` contained hardcoded Arabic and English sentences instead of using `t()` with dynamic parameters.
    - *Implementation*:
      - Added `common.language_arabic` and `common.language_english` to `assets/ui/i18n/ar.json` and `en.json`.
      - Added `weak_keys.no_mistakes` with `{lang}` parameter in both dictionaries:
        - Arabic: `"لا توجد أخطاء مسجلة في {lang}. أحسنت!"`
        - English: `"No mistakes recorded in {lang}. Well done!"`
      - Replaced hardcoded strings in `startWeakKeysDrill` with `t('weak_keys.no_mistakes', { lang: langName })` in the current UI language.
    - *Tests*: Added dictionary parity test in `tests/js/i18n_keys.test.js` and placeholder substitution test in `tests/js/scripts_load_together.test.js`.
- **Verification Summary**:
  - `cargo build --release && cargo test --all-targets`: Passed 100% green (153 tests passed across 28 test suites, 0 failed).
  - `node --test tests/js/*.test.js`: Passed 100% green (159 tests passed across 8 test suites, 0 failed; 12 new tests added).
  - `cargo clippy --all-targets`: 0 errors, 15 pre-existing warnings (0 new warnings).
  - Real WebView2 CDP manual verification (`target/release/typing-tutor.exe`):
    1. Dictation speed 0.75: stored value `'0.75'`, select value `'0.75'`, audio `playbackRate: 0.75`, `preservesPitch: true`.
    2. In-app dialog: opened with `display: 'flex'`, `computedZIndex: '10050'`, deleted custom article from storage upon confirmation.
    3. Words War input: typed "abc" successfully into `#game-word-input` (`value === "abc"`).
    4. Multi-line article: typed line 1, pressed Enter on `\n`, typed line 2, pressed Enter on `\n`, typed line 3, completed exercise with `summaryVisible: true`.

## 2026-11-07 - FEAT-23: Header Font Picker Readable in Dark Mode (Task 017)

- **Completed FEAT-23 Implementation (Task 017)**:
  - **1. Native Theme Synchronization via `color-scheme`**:
    - Declared `color-scheme: light;` on `:root` and `[data-theme="light"]` in `assets/ui/style.css`.
    - Declared `color-scheme: dark;` on `[data-theme="dark"]` in `assets/ui/style.css`.
    - Tells the WebView2/Chromium rendering engine to render native controls, scrollbars, and select drop-down popups in the matching theme mode.
  - **2. Themed Option Background & Text Color**:
    - Added CSS rule in `assets/ui/style.css`:
      ```css
      .font-select option {
        background-color: var(--card-bg);
        color: var(--text-main);
      }
      ```
    - In light mode: options get `rgba(255, 255, 255, 0.85)` background and `#1f1f1f` text.
    - In dark mode: options get `rgba(32, 32, 32, 0.9)` background and `#f0f0f0` text.
    - The closed control `.font-select` preserves `background: transparent; color: var(--text-main);` in the header bar with zero visual drift.
  - **3. Invariance for Other Selects & Controls (Reviewer Note)**:
    - Verified `.pref-select` (6 settings selects), `.dictation-speed-select`, `.form-group select`, text inputs, and scrollbars retain their styling and computed properties in light and dark mode without regressions.
  - **4. TDD Test Suites (Rust & Node.js)**:
    - Added `tests/ui_font_picker_theme_tests.rs` (5 tests) verifying static CSS declarations, closed control transparency, other select invariance, and error path scanner rejection.
    - Added `tests/js/font_picker_theme.test.js` (5 tests) verifying theme tokens, color-scheme rules, and invalid CSS error path.
  - **5. Real WebView2 CDP Verification & Screenshot**:
    - Spawned release binary `target/release/typing-tutor.exe` with isolated temporary `%APPDATA%` and `%LOCALAPPDATA%` on CDP port 9333.
    - Verified computed styles:
      - Light mode: font option bg `rgba(255, 255, 255, 0.85)`, color `rgb(31, 31, 31)`; select bg `rgba(0, 0, 0, 0)`.
      - Dark mode: font option bg `rgba(32, 32, 32, 0.9)`, color `rgb(240, 240, 240)`; select bg `rgba(0, 0, 0, 0)`.
      - Values differ across themes and match the active theme tokens.
    - Captured screenshot of open picker in dark mode at `C:\Users\saleh\.gemini\antigravity\brain\a841424f-2696-4bbf-a763-a0602144cbb0\font-picker-dark-mode.png`.
- **Verification Summary**:
  - `cargo build --release && cargo test --all-targets`: Passed 100% green (158 tests passed across 29 test suites, 0 failed).
  - `node --test tests/js/*.test.js`: Passed 100% green (164 tests passed across 9 test suites, 0 failed).
  - `cargo clippy --all-targets`: 0 errors, 15 pre-existing warnings (0 new warnings).

## 2026-11-08 - FEAT-24: New curriculum part 1 — format, beginner lessons (ar + en), content checker, Arabic symbol map (Task 018)

- **Completed FEAT-24 Implementation (Task 018)**:
  - **1. New Curriculum Format & Data Model (§6)**:
    - Authored `assets/curriculum/arabic/index.json` and `assets/curriculum/english/index.json` with identical unit structures: `intro`, `home-row`, `top-row`, `bottom-row`, `shift-symbols`, `numbers`, `review`.
    - Authored 20 Arabic beginner lessons (`assets/curriculum/arabic/beginner-00.json` to `beginner-19.json`) and 20 English beginner lessons (`assets/curriculum/english/beginner-00.json` to `beginner-19.json`). All texts are 100% original, natural Arabic/English, zero padding words.
    - Authored Arabic beginner level test (`assets/curriculum/arabic/beginner-test.json`, 441 chars) and English beginner level test (`assets/curriculum/english/beginner-test.json`, 418 chars), strictly using beginner keys only.
    - Added full i18n keys for all 40 lessons (titles, summaries, tips, key finger badges) and level tests in `assets/ui/i18n/ar.json` and `assets/ui/i18n/en.json`.
  - **2. Automated Content Checker (§7)**:
    - Implemented `assets/ui/curriculum-checker.js` validating Rules 1–8 of Spec §7 (allowed characters, new_keys mapping, duplicate keys, complete alphabet coverage, stage length bounds, i18n key existence, level test constraints, structural symmetry).
    - Added comprehensive test suite `tests/js/curriculum_checker.test.js` with red broken fixtures for each of Rules 1–8, plus green verification on the real curriculum.
  - **3. Legacy Asset Removal & Rust Backend Loader Update**:
    - Removed `assets/lessons/` (72 files) and `assets/tests/` (72 files) via `git rm -rf`.
    - Updated Rust models in `src/model/lesson.rs` (`CurriculumLesson`, `CurriculumTest`, `CurriculumUnit`, `CurriculumLevel`, `CurriculumIndex`).
    - Updated `src/assets/loader.rs` to read the new curriculum files from disk or embedded assets, joining non-empty stages with `\n`.
    - Updated `src/ui/assets_embed.rs` and `src/ui/window.rs` to embed `assets/curriculum/` in release builds.
    - Verified CLI runner: `cargo run --bin cli -- --lesson 1 --level beginner --lang arabic --dry-run` and `--lang english` both execute with 100% accuracy.
  - **4. Keyboard Fixes (§8, §11, and Special Keys)**:
    - Implemented `ARABIC_SYMBOLS_MAP` in `assets/ui/typing-core.js` and `assets/ui/app.js` matching Spec §8 table (`،`, `.`, `,`, `؟`, `:`, `؛`, `"`, `/`, `[`, `]`, `ـ`).
    - Updated Arabic digit row keyboard mappings and labels to display `1 2 3 4 5 6 7 8 9 0` per Spec §11 Decision 1.
    - Added `data-i18n` attributes to special keyboard keys (Backspace, Tab, Caps, Enter, Shift, Space) in `assets/ui/index.html` so special-key labels follow the UI language while letters and digits follow the training language.
  - **5. Frontend Wiring & Synchronous Loading**:
    - Removed old hardcoded tables `ARABIC_LESSONS`, `ENGLISH_LESSONS`, `ARABIC_TESTS`, `ENGLISH_TESTS` from `assets/ui/app.js`.
    - Pre-populated static curriculum in `CURRICULUM_DATA_STATIC` and `curriculumCache` in `app.js` to ensure `loadLesson` and `loadTest` execute synchronously with zero lag, keeping VM test harness invariants intact.
    - Updated `getCurriculumStages` and `getCurriculumTests` to dynamically resolve from curriculum index and i18n.
  - **6. Verification Summary**:
    - `cargo test --all-targets`: Passed 100% green (158 tests passed across 29 test suites, 0 failed).
    - `node --test tests/js/*.test.js`: Passed 100% green (178/178 tests passed, 0 failed).
    - `cargo clippy`: 0 errors, 15 pre-existing warnings (0 new warnings).
    - CLI dry-run verified for Arabic and English lesson 1 (100% accuracy).
    - Release binary built cleanly at `target/rel/release/typing-tutor.exe` and verified with isolated APPDATA/LOCALAPPDATA.






## FEAT-25: Startup Profile Selector, Progress Resume Card, and Lesson Completion Tracking (Completed)
- **Status**: passing (100% complete)
- **Plan**: `docs/superpowers/plans/2026-11-08-FEAT-25-profile-gate-resume-card.md`
- **Scope & Accomplishments**:
  1. **Elimination of Obsolete Hardcoded Text**: Removed legacy default string (`"كمنت شسيب..."`), initialized with clean empty state, and dynamically loaded the active trainee's recommended curriculum lesson on startup.
  2. **Single-Source Beginner Pass Criteria & Progress Aggregation**:
     - Added beginner pass criteria (accuracy >= 95%, speed informative) in `CertificateCore.isPassingSession`.
     - Implemented `CertificateCore.buildLessonProgressMap` and `CertificateCore.resolveNextRecommendedLesson` providing single-pass O(N) authentic metrics aggregation.
  3. **Per-User Preferences in Rust & Scoped IPC**:
     - Created `UserPreferences` (`training_language`, `font_family`, `font_size`, `sound_theme`, `sound_enabled`) with `#[serde(default)]` backward compatibility in `src/model/profile.rs`.
     - Scoped `SaveSessionResult` via `target_user` to prevent cross-user misattribution during async saves.
     - Added `IpcRequest::UpdatePreferences` with disk persistence.
  4. **Startup Profile Selector Modal ("من سيتدرب الآن؟")**:
     - Built accessible `#modal-profile-selector` with keyboard navigation (Arrow keys + Enter).
     - Applied single-user zero-friction rule: automatically bypassed when `profiles.length <= 1`.
     - Pre-selected active profile with immediate initial DOM focus.
  5. **Progress-Driven Resume Card ("تابع من حيث وصلت")**:
     - Implemented `#resume-card` displaying authentic single-session metrics (speed & accuracy from same run).
     - Provides instant keyboard-first action: pressing `Enter` on clean workspace immediately continues to the next recommended lesson.
     - Automatically dismisses on first typed keystroke (`cursor > 0`) or tab navigation.
     - Handled edge cases: all 20 lessons completed suggests speed tests; brand-new trainees receive clear welcome and start on Lesson 0.
  6. **Lessons Dropdown Visual Badges & Unit Counters**:
     - Injected `.stage-counter` (e.g. `3/5`) in unit headers.
     - Added `.badge-passed` (`✓ 32 ك/د · 97%`), `.badge-attempted` (`○`), and `.badge-next` ("التالي").
     - Guaranteed language isolation between Arabic and English curriculum tracks.
  7. **Release Packaging**:
     - Release binary `typing-tutor.exe` (5.38 MB) built and packaged via Inno Setup 6.
     - Updated Windows desktop installer produced at `dist/TypingTutor-Setup.exe` (4.62 MB).
- **Verification Evidence**:
  - `cargo test --all-targets`: 100% green across all unittests and integration tests.
  - `node --test tests/js/*.test.js`: 197/197 passing tests.
  - `AgentShield`: Grade A (100/100), 0 vulnerabilities.
  - `dist/TypingTutor-Setup.exe`: Compiled cleanly and verified.


## Feature FEAT-36: Performance & Analytics Integration, Table Polish, Lesson 0 Repeat Fix, and Stage-Based Portrait Certificate
- **Status**: Completed & Passing
- **Key Deliverables**:
  1. Consolidated trainee menu: replaced separate 'سجل الأداء' and 'التحليلات البيانية' with single unified 'سجل الأداء والتحليلات' triggering the analytics modal.
  2. Solid table headers: defined `--table-header-bg` (#ffffff light, #242424 dark) with z-index: 10, completely preventing scrolling rows bleed-through behind sticky headers.
  3. Formatted session timestamps: updated session history table to show local date and time `YYYY-MM-DD HH:MM` via `formatSessionDateTime`.
  4. Truthful beginner pass criteria in curriculum: attached `goal` to curriculum stages, enabling beginner lessons to pass on accuracy >= 95%.
  5. Falsy-zero safety in lesson repetition: eliminated `0 || 1` traps in `repeatCurrentLesson` and `updateExerciseHeader`, ensuring Lesson 0 repeats cleanly to Lesson 0 instead of coercing to Lesson 1.
  6. Stage-based achievements certificate: restructured `openCertificateModal` for achievements to render `cert-ach-stages-table` summary across the 7 curriculum units, eliminating individual lesson pills.
  7. A4 portrait printing: configured root `@page` and `@media print` to A4 portrait (`210mm x 297mm`), ensuring clean single-page printing.
- **Verification Evidence**:
  - `node --test tests/js/*.test.js`: 236/236 passing tests.
  - `cargo test --all-targets`: 29/29 passing suites.
  - `npx --yes ecc-agentshield scan --path .`: Grade A (100/100).
  - `typing-tutor.exe`: Release binary compiled and updated (5,430,272 bytes).


## Feature FEAT-37: Beginner Level Test I18n Key Correction in Tests Dropdown (test.ar-beginner-test.title)
- **Status**: Completed & Passing
- **Key Deliverables**:
  1. Localized `test.ar-beginner-test.title`: Added `"test.ar-beginner-test.title": "اختبار المستوى المبتدئ"` and summary to `assets/ui/i18n/ar.json`.
  2. English dictionary parity: Added `"test.ar-beginner-test.title": "Beginner Level Test (Arabic)"` and summary to `assets/ui/i18n/en.json`.
  3. Defensive resolution in `getCurriculumTests`: Added check `(val && val !== titleKey)` in `assets/ui/app.js` to ensure raw translation keys never leak into the dropdown even if dictionaries fail.
  4. Unit test assertion in `tests/js/i18n_keys.test.js`: Verified existence, parity, and defensive guarding across 237 tests.
- **Verification Evidence**:
  - `node --test tests/js/i18n_keys.test.js`: Passed.
  - `node --test tests/js/*.test.js`: 237/237 passing tests.
  - `cargo test --all-targets`: 29 test suites passing.
  - `npx --yes ecc-agentshield scan --path .`: Grade A (100/100).
  - `typing-tutor.exe`: Release binary compiled and updated (5,430,784 bytes).


## Feature FEAT-44: Words War Adaptive Multi-Tier Engine, Dynamic Acceleration & Curriculum Vocabulary Integration
- **Status**: Completed & Passing
- **Key Deliverables**:
  1. 3 Adaptive difficulty tiers (Beginner, Intermediate, Pro) with gentle warm-up fall velocities (2.75, 4.5, 7.2 px/tick) and length ranges (2-4, 4-7, 6-10 chars).
  2. Curated multi-lingual tier dictionaries in `typing-core.js` covering Arabic and English word pools.
  3. Dynamic wave progression and combo acceleration with maximum safety cap at 1.8x base speed.
  4. Optional curriculum-learned vocabulary toggle with automated diacritics/tatweel stripping and Lesson 0 fallback padding (>= 15 words).
  5. In-container lobby level selector with tier cards, high score persistence, and comprehensive game-over/victory summary card.
- **Verification Evidence**:
  - `node --test tests/js/words_war_adaptive_tiers.test.js`: 7/7 passing tests.
  - `node --test tests/js/*.test.js`: 275/275 passing tests.
  - `cargo test --all-targets`: 30/30 test suites passing.
  - `npx --yes ecc-agentshield scan --path .`: Grade A (100/100).
  - `typing-tutor.exe`: Release binary compiled and updated (5,479,936 bytes).


## Feature FEAT-45: In-App Support and Ko-fi Donation Modal with Safe External Browser Launch
- **Status**: Completed & Passing
- **Key Deliverables**:
  1. Top navigation button: `#btn-support-project` added to `.fluent-nav .nav-controls` with icon `☕` and responsive label `[☕ دعم المشروع] / [☕ Support]` collapsing cleanly on narrow screens.
  2. Support modal dialog: `#modal-support` displaying permanent free software commitment badge (`🕊️ هذا البرنامج مجاني 100% وسيبقى دائماً مجانياً للجميع`), transparent voluntary contribution explanation, and signature Ko-fi action button `#btn-kofi-link`.
  3. Safe external navigation in Tao/wry: configured `.with_new_window_req_handler` and `.with_navigation_handler` with native Windows `ShellExecuteW` and cross-platform fallbacks, launching `https://ko-fi.com/salehosman` in the user's default OS browser without navigating the WebView away from the tutor.
  4. Typing state machine & keystroke isolation: registered `#modal-support` in `setupKeyboardListener` with Tab focus trapping and Escape key dismissal, preventing any keystroke leakage into the active typing buffer.
  5. Words War victory/summary card: added `[🚪 إنهاء اللعبة والعودة]` button (`#btn-game-exit-summary`) alongside Retry and Change Level buttons, allowing direct exit back to normal lessons.
  6. Local app virtual host protection: added `is_local_app_url()` classifying `app://`, `http://app.localhost`, `about:`, `data:`, `blob:`, etc., preventing startup black screen and unwarranted browser popups.
  7. Single-instance application mutex: implemented `SingleInstanceGuard` on Windows (`Local\TypingTutorAppMutex`) with `focus_existing_window`, preventing dual-launch collisions and frozen WebView2 secondary windows.
- **Verification Evidence**:
  - `node --test tests/js/support_donation_modal.test.js`: 5/5 passing tests.
  - `cargo test --test support_url_tests`: 4/4 passing tests.
  - `node --test tests/js/*.test.js`: 281/281 passing tests.
  - `cargo test --all-targets`: 32/32 test suites passing.
  - `npx --yes ecc-agentshield scan --path .`: Grade A (100/100).
  - `typing-tutor.exe`: Release binary compiled and updated (5,495,808 bytes).

## 2026-11-12 - FEAT-47: Review Fixes A: Start Screen, Pass Rule, Certificates, i18n, URL Safety, Behavioural Tests (Tasks 020 & 021)
- **Status**: Completed & Passing
- **Completed FEAT-47 Implementation**:
  - **A1: Start Screen Profile Selector Always Shown at Launch**:
    - Updated `checkAndShowProfileSelector()` in `assets/ui/app.js` to trigger when `profiles.length >= 1`.
    - Single trainee card is preselected by default; Enter confirms selection into `#resume-card`; `+ New Trainee` opens creation modal.
  - **A2: Unrounded Accuracy >= 95% Pass Rule & Per-Language Tracking**:
    - In `src/model/profile.rs`, updated `UserProfile::add_record` so a lesson counts as passed only when `accuracy.is_finite() && accuracy >= 95.0` (84% or 94.99% attempt never appears in `completed_lessons`).
    - Added `completed_lessons_by_language: BTreeMap<String, Vec<u32>>` and `completed_lessons_for(language)` / `is_lesson_completed`.
  - **A3: Truthful Achievements Certificate Rows**:
    - In `assets/ui/certificate-core.js` and `assets/ui/app.js`, achievement certificate stage rows expose and render the single best passing session (`best: { net_wpm, accuracy, date_iso }`) instead of mixing average WPM with max accuracy.
  - **A4: Startup Trainee Preferences Applied Before First Lesson Load**:
    - In `assets/ui/app.js`, `applyActiveUserPreferences(active)` is invoked before initial lesson ID resolution and first `loadLesson()`. English-training profiles immediately load English text in LTR direction.
  - **A5: Single Percent Sign in Resume Tally**:
    - Fixed resume tally badge interpolation to display `"0 of 20 lessons (0%)"` / `"0 من 20 درساً (0%)"` with exactly one `%` sign.
  - **A6: Onboarding Guide Blocks Typing Keystrokes**:
    - Added `isAnyModalBlockingTyping()` and wired `#modal-intro-guide` to block all exercise keystrokes while open (timer stays 00:00, zero errors counted).
  - **A7: Trainee Initials and Names Escaped**:
    - Used `escapeUiHtml` and `textContent` across selector cards, dropdown items, and header avatars to prevent XSS.
  - **A8: Comprehensive i18n Independence**:
    - Extracted all remaining hardcoded interface texts into `ar.json` and `en.json` driven strictly by UI language (`currentUiLanguage`), including onboarding SVG finger labels, Space keycap, lesson menu tooltips, fallback titles, Words War placeholder, and certificate headers. Letters on keycaps continue following training language.
  - **A9: Default Trainee Display Name Localization**:
    - Implemented `resolveTraineeDisplayName()`: localized default trainee name follows UI language (`"Trainee"` in EN, `"المتدرب"` in AR), while user-typed custom names are rendered verbatim.
  - **A10: Strict URL Navigation & Origin Validation**:
    - In `src/ui/window.rs`, implemented `is_allowed_app_navigation()` strictly allowing exact app origins (`app://localhost`, `http(s)://app.localhost`, fallback loopback `http://127.0.0.1:<port>`) and `about:blank`, denying `data:`, `blob:`, `file:`, look-alike hosts, and userinfo smuggling.
  - **A11: External Support URL Allow-list**:
    - In `src/ui/window.rs`, `is_allowed_external_url()` restricts external browser launches strictly to `https://ko-fi.com/salehosman`.
  - **A12: UpdatePreferences Validation & deny_unknown_fields**:
    - In `src/ui/ipc.rs`, `UpdatePreferences` enforces `#[serde(deny_unknown_fields)]` on IPC request payload; validates and normalizes `training_language` and `sound_theme`, clamps `font_size` to 16..=42, and validates `font_family`. Stored profile structs preserve future-field tolerance without `deny_unknown_fields`.
  - **A13: Unknown target_user Returns Error**:
    - In `src/model/profile.rs` and `src/ui/ipc.rs`, `try_record_user_session` returns `Err` when `target_user` is unknown, preventing misattribution to active trainee.
  - **A14: Dual-Mode Single-Instance Mutex & Non-Blocking Notification**:
    - `should_acquire_single_instance()` returns true in both desktop and browser modes; displays localized message without blocking test runners or CI.
  - **A15: Behavioural Test Suite Replacement**:
    - Built `tests/js/helpers/dom_vm_harness.js` and replaced source-string tests with real DOM/VM behavioural tests. Configured `node --test tests/js` and `.github/workflows/ci.yml` to run all `tests/js/*.test.js`.
  - **A16: Clippy Clean**:
    - Fixed all new clippy warnings (`src/model/profile.rs`, `tests/profile_tests.rs`, `tests/user_ipc_tests.rs`).
  - **A17: Curriculum Bundle Parity Coverage**:
    - Extended `tests/js/curriculum_bundle_parity.test.js` to assert deep parity against level tests and `index.json` unit indexes.
  - **A18: Dead Fallback Code Removal**:
    - Removed unreachable fallback exercise and game word pool blocks in `assets/ui/app.js`.
- **Verification Evidence**:
  - `cargo build --release`: Passed (`Finished release profile [optimized]`).
  - `cargo test --all-targets`: Passed (172/172 tests passed across 32 test suites, 0 failed).
  - `node --test tests/js`: Passed (282/282 tests passed, 0 failed).
  - `node --test tests/js/*.test.js`: Passed (282/282 tests passed across 21 test suites, 0 failed).
  - `cargo clippy --all-targets`: 0 errors, 0 new warnings.
  - Real WebView2 CDP manual verification: 5/5 checks passed on release binary with isolated temp profile.

## 2026-11-30 - Quad-Framework Comprehensive Project Audit (Health Score: 74/100)
- **Audit Scope**: Branch `feature/FEAT-24-r2` (`9bd9e1e`, based on `main` `c6c0f6b`) across architecture (`egm-design`), simplicity/YAGNI (`egm-zoom-out`), implementation & spec fidelity (`egm-codebase-details`), documentation comprehension & style (`egm-comprehension`, `egm-style`), and security (`AgentShield`).
- **Live Verification Baseline**:
  - `cargo test --all-targets`: 32/32 Rust test suites passed (0 failures).
  - `node --test tests/js/*.test.js`: 295/295 JS tests passed (0 failures).
  - `cargo clippy --all-targets`: 0 errors, 14 warnings remaining in `src/`.
  - `npx --yes ecc-agentshield scan --path .`: Grade A (100/100), 0 findings.
- **Cataloged Gap Ledger (`GAP-11` .. `GAP-25`, 5 Waves)**:
  - **Wave 1 (Critical User-Facing & Logic Fixes — `GAP-11` .. `GAP-16`)**:
    - `GAP-11`: Unmapped typographic punctuation (`—` U+2014 in `samples.json` `en-sample-01`) soft-locks English dictation; expand `normalizeExerciseText` and fix `samples.json`.
    - `GAP-12`: `UserProfile` omits `best_net_wpm` & `total_practice_time_secs`, resetting stats to `0`/`—` on every restart; derive aggregates dynamically from `profile.history`.
    - `GAP-13`: `loadTest(num)` ignores Tests 2 & 3; `computeAchievements` falls back to 90% instead of 95% on Speed Tests; `id <= 0` blocks Lesson 0 certificate; Course Certificate cites "4 stages" instead of 7 units.
    - `GAP-14`: `resolveRepeatTarget` property drift breaks Repeat/Next and category logging on built-in & custom articles.
    - `GAP-15`: CSS `direction: rtl` overrides `dir="ltr"` on English `.text-stream-container`; raw `<bdi>` renders literally in `intro_guide.rule_accuracy`; `common.lang_ar` missing & dictation strings hardcoded; `Enter` on Cancel confirms delete in `#modal-app-dialog`; `Escape` blocked inside inputs & >32-char trainee names silently dropped over IPC.
    - `GAP-16`: Arabic punctuation cross-layout remapping fails; `Backquote` Shift maps to `~` instead of Shadda `ّ`; missing `e.isComposing` & `CapsLock` guard; `\n` pollutes `user_mistakes_*` and trainee deletion leaks `localStorage` entries.
  - **Wave 2 (Transport Unification, Browser Persistence & Robustness — `GAP-17` .. `GAP-19`)**:
    - `GAP-17`: Unify desktop/browser `/api/profile` & `/api/ipc`, surface errors synchronously, retry `fs::rename` sharing violations on Windows, flush safely on shutdown.
    - `GAP-18`: Move `localStorage`-only durable state (`custom_articles`, `user_mistakes_*`, `words_war_highscore_*`, UI preferences) to backend storage so ephemeral browser port `127.0.0.1:0` stops wiping data; move `WebView2` cache to `%LOCALAPPDATA%`.
    - `GAP-19`: Bound `browser_server.rs` concurrency & pre-auth allocations; add `Range` (`206 Partial Content`), `.m4a`, and `index.json.bak` in `DictationStore`; add local reactivation channel instead of 30-min browser-mode lockout.
  - **Wave 3 (Curriculum Round 3 & Articles — `GAP-20` .. `GAP-21`)**:
    - `GAP-20`: Resolve `FEAT-24` round 2 escalated findings (Rule 13 preventing 5+ shared words across stages, Arabic/English sentence & grammar rewrites, family-safe vocabulary, preserving `\n` in sentence stages).
    - `GAP-21`: Replace orphaned legacy `assets/articles/all_articles.json` with original bilingual articles free of untaught diacritics and wire them into the runtime UI.
  - **Wave 4 (Architecture Simplification & Test Integrity — `GAP-22` .. `GAP-23`)**:
    - `GAP-22`: Eliminate double-embedded curriculum (`CURRICULUM_DATA_STATIC` vs `CurriculumAssets`), relocate `curriculum-checker.js` out of release assets, prune dead Rust `engine`/`game`/`assets`/`cli` modules (~1,260 LOC), and resolve all 14 Clippy warnings.
    - `GAP-23`: Fix non-greedy modal regex in `i18n_independence.test.js`, remove phantom IDs in `dom_vm_harness.js`, eliminate duplicate `tests/js_tests.rs` execution, and prune 96 dead legacy i18n keys.
  - **Wave 5 (v1.0.0 Release Readiness — `GAP-24` .. `GAP-25`)**:
    - `GAP-24`: Add mandatory `SIL OFL 1.1` font licenses & explicit audio licenses, fix owner/repo metadata (`SalehOsman/typing-tutor`), align `README.md` (bilingual + SmartScreen + accurate counts/portrait) & `CHANGELOG.md`, and clean internal plans before release.
    - `GAP-25`: Implement true `portable.txt` data portability, add `WebView2` check/bootstrapper & license info in `packaging/installer.iss`, and pin GitHub Actions by SHA with tag-version validation.

## 2026-11-30 - Wave 1 Critical Fixes (`GAP-11` .. `GAP-16`)
- **Branch**: `feature/wave1-critical-fixes` (branched from `feature/FEAT-24-r2` at `9bd9e1e`; Wave 0 audit ledger at `4b22e99`).
- **Scope & Strict One-Active-Feature Sequence**:
  - **`GAP-11` (`1fcb10e`)**: Expanded `TypingCore.normalizeExerciseText` in `assets/ui/typing-core.js` to strip zero-width characters (`\uFEFF\u200B-\u200D`) and normalize NBSP (`\u00A0`), en/em/minus dashes (`[\u2013\u2014\u2212]`), curly quotes (`[\u2018\u2019\u02BC\u201C\u201D]`), and ellipsis (`\u2026`). Fixed `assets/ui/dictation-samples/samples.json` (`ar-sample-01` period, `en-sample-01` `"Speaking Fingers"` and `'-'`).
  - **`GAP-12` (`6979c2d`)**: Added `TypingCore.computeProfileAggregateStats(profile)` and `hydrateProfileStoreStats(store)` in `assets/ui/app.js` and `assets/ui/dictation-core.js` so `best_net_wpm`, `total_practice_time_secs`, `avgNetWpm`, and `avgAccuracy` are derived dynamically from `profile.history` across cold starts.
  - **`GAP-13` (`cf97adb`)**: Restricted `getCurriculumTests(lang)` in `assets/ui/app.js` to authored speed tests (`id: 1`, `goal: { accuracy: 95, wpm: 'target' }`), aligned `tests/js/scripts_load_together.test.js`, enforced `goal.wpm === 'target'` in `CertificateCore.isPassingSession`, allowed Lesson `0` certificates (`id < 0`), added `'المرحلة السابعة'` in `ARABIC_STAGE_ORDINALS`, and updated `cert.subtitle_course`/`cert.praise_course` copy in `ar.json`/`en.json`.
  - **`GAP-14` (`3b5ff50`)**: Updated `TypingCore.resolveRepeatTarget` (`typing-core.js`), `saveSessionResult`, `goToNextLesson`, `repeatCurrentLesson`, and `loadArticle` (`0` index guard) in `app.js` for built-in (`category/index`) and custom articles using `currentArticleId`.
  - **`GAP-15` (`f535783`)**: Fixed `.text-stream-container[dir="ltr"]` & `[dir="ltr"]`/`[dir="rtl"]` hand guide CSS rules (`style.css`), enforced 32-char trainee names and case-insensitive uniqueness in `app.js`/`src/model/profile.rs`/`src/ui/ipc.rs`, eliminated raw `<bdi>` HTML leaks and 27 hardcoded UI strings (`ar.json`/`en.json`/`dictation-core.js`/`app.js`), fixed `#modal-app-dialog` Enter-on-Cancel behavior, topmost modal `Escape`, and `#modal-add-user` Enter submit.
  - **`GAP-16` (`33e5d5f`, refactor `8afc98c`)**: Fixed `Backquote` shifted label/remap to Shadda (`ّ` U+0651) in `typing-core.js`/`index.html`, added cross-layout Arabic punctuation remapping, added `e.isComposing`/`keyCode === 229` IME guards and CapsLock XOR + `#capslock-indicator` warning badge (`index.html`/`style.css`/`ar.json`/`en.json`/`app.js`), excluded newlines and recorded full Lam-Alef ligatures in `recordUserMistake`, and purged per-trainee `localStorage` keys in `confirmDeleteTrainee`. Deduplicated `updateCapsLockIndicator(e)` and table-drove modal `Escape` dispatch in `8afc98c`.
- **Verification Evidence (Run After Final Edit)**:
  - `node --test tests/js/*.test.js`: `314 passed, 0 failed` across 37 test files (`3.97s`).
  - `cargo test --all-targets`: `182 passed, 0 failed` across 32 integration suites (plus 0 unit tests in lib/bin targets).
  - `cargo clippy --all-targets`: `0 errors`, 14 pre-existing warnings in `src/` (`0` new warnings introduced).
  - `cargo build --release`: `Finished release profile [optimized]` cleanly in `59.84s`.
  - `npx --yes ecc-agentshield scan --path f:\arabictyping`: `Grade A (100/100)`, `0` findings.

## 2026-11-30 - Wave 2 Transport Unification, Browser Persistence & Robustness (`GAP-17` .. `GAP-19`)
- **Branch**: `feature/wave2-transport-persistence` (branched from `feature/wave1-critical-fixes` at `d6289a7`).
- **Scope & Strict One-Active-Feature Sequence**:
  - **`GAP-17` (`eba99d6`) — Unified `/api/profile` + `/api/ipc` Transport, Windows Rename Retry & Shutdown Flush**:
    - Extracted `ProfilePersistenceMode::{Sync, Worker}`, `UnifiedApiState`, and `handle_unified_api_request` in `src/ui/ipc.rs`; wired both desktop WebView2 `app://` protocol (`src/ui/window.rs`) and `BrowserServerState` (`src/ui/browser_server.rs`) through this single router.
    - Eliminated `window.ipc.postMessage` (`with_ipc_handler`) in `src/ui/window.rs` and `assets/ui/app.js`; replaced with serialized FIFO `fetch('/api/ipc')` (`ipcInFlightCount`/`ipcPendingTail`) propagating backend errors synchronously to `#save-error-banner`, plus `sessionStorage` reload `/api/profile` refresh and updated `tests/js/helpers/dom_vm_harness.js`.
    - Added bounded sharing-violation retry/backoff (`rename_with_retry`, `[15, 30, 60, 120] ms` on Windows errors `5 | 32 | 33` / `PermissionDenied`) in `src/storage.rs` and used it across `src/model/profile.rs`, `src/dictations.rs`, and `src/storage.rs`.
    - Added persistence flush hooks on `WindowEvent::CloseRequested | Destroyed`, `Event::LoopDestroyed` (`WM_ENDSESSION` shutdown exit), `CTRL_CLOSE | CTRL_LOGOFF | CTRL_SHUTDOWN`, and browser server `shutdown_requested` drain (`wait_for_inflight_requests`).
  - **`GAP-18` (`55de4ce`) — Disk-Backed Durable State & `LOCALAPPDATA` WebView2 Cache Relocation**:
    - Added `CustomArticle`, `AppSettings` (`theme`, `ui_language`, `font_ar`, `font_en`, `sound_theme`, `pace_racer_visible`, `auto_next`, `show_sample_dictations`, `dictation_speed`), `UserProfile::weak_keys`, and `UserProfile::words_war_high_scores` in `src/model/profile.rs` (`#[serde(default)]`).
    - Added validated IPC handlers `UpdateAppSettings`, `SaveCustomArticle`, `DeleteCustomArticle`, `MigrateCustomArticles`, `UpdateWeakKeys`, and `UpdateWordsWarHighScore` in `src/ui/ipc.rs`.
    - Wired `assets/ui/app.js` (`applyDurableAppStateFromStore`, `migrateLegacyLocalStorageState`, debounced/flushed `UpdateWeakKeys`, and `profileStore` primary reads across ephemeral browser ports with `localStorage` fallback/mirror compatibility) and covered end-to-end behavior in `tests/js/durable_backend_state.test.js`.
    - Added `resolve_webview2_cache_dir` and `resolve_app_storage_paths` in `src/storage.rs` (wired into `src/ui/window.rs`) moving `WebView2` cache to `%LOCALAPPDATA%\TypingTutor\WebView2` with safe migration while keeping durable data in Roaming `%APPDATA%\TypingTutor`.
  - **`GAP-19` (`2da9d9d`) — Server Concurrency/Body Hardening, `HTTP Range` / `.m4a` / `.bak` & Tab Reactivation**:
    - Bounded `browser_server.rs` concurrency (`MAX_CONCURRENT_CONNECTIONS = 32`, `try_acquire_connection_slot`, `503 Service Unavailable`), enforced host/origin/token/content-type before reading body, validated strict `Content-Length` + rejected `Transfer-Encoding: chunked`, and enforced endpoint caps (`25 MB` uploads, `2 MB` `/api/*`, `64 KB` static) with bounded reads.
    - Implemented real HTTP `Range` (`206 Partial Content` + `Content-Range`, `416 Range Not Satisfiable`) via `Seek`/`Read::take` in `src/ui/window.rs` and forwarded `Range`/`Content-Range` in `src/ui/browser_server.rs`.
    - Added `.m4a` magic-byte detection (`audio/mp4`), `is_valid_file_name`, `get_mime_type`, UI `accept=`/i18n labels (`index.html`, `ar.json`, `en.json`), and atomic `index.json.bak` creation/recovery in `src/dictations.rs`.
    - Replaced the browser-mode mutex lockout with local `.browser_session.json` + authenticated `POST /api/activate` reactivation channel (`try_reactivate_browser_session`).
- **Verification Evidence (Run After Final Code Edit `2da9d9d`)**:
  - `node --test tests/js/*.test.js`: `318 passed, 0 failed` (`4517.28ms`).
  - `cargo test --all-targets`: `199 passed, 0 failed` across 32 integration suites (plus 0 tests in lib/bin unit harnesses).
  - `cargo clippy --all-targets`: `0 errors`, 11 pre-existing warnings in `src/` (`0` new warnings in `src/` or `tests/`).
  - `cargo build --release`: `Finished release profile [optimized]` cleanly in `1m 48s`.
  - `npx --yes ecc-agentshield scan --path .`: `Grade A (100/100)`, `0` findings.

## 2026-11-30 - Wave 3 Curriculum Round 3 & Practice Articles (`GAP-20` .. `GAP-21`)
- **Branch**: `feature/wave3-curriculum-articles` (branched from `feature/wave2-transport-persistence` at `393740d`).
- **Scope & Strict One-Active-Feature Sequence**:
  - **`GAP-20` (`92d4af3`) — Checker Rule 13, Intra-Lesson Deduplication, Sentence Rewrites & Newline Integrity**:
    - Added `collectRule13Violations` and `checkRule13` in `assets/ui/curriculum-checker.js` rejecting 5+ consecutive shared words between any two stages in the same lesson.
    - Updated `composeLessonText` in `assets/ui/typing-core.js` (`collectWordRunSet`, `appendNonOverlappingWords`) to prevent repeated multi-word chunks across standard-mode stage joining while preserving `\n` breaks inside `sentences` stages (and keeping lessons `0..5` standard mode newline-free).
    - Rewrote `assets/curriculum/arabic/beginner-01..18.json` and `assets/curriculum/english/beginner-03..14,18.json` to eliminate stage duplication, resolve grammatical/awkward AR & EN sentences, and replace inappropriate vocabulary while passing Rules 1–13; synchronized `CURRICULUM_DATA_STATIC` in `assets/ui/app.js` and expanded tests in `tests/js/curriculum_checker.test.js` and `tests/js/lesson_text_composition.test.js`.
  - **`GAP-21` (`938f763`) — Original Diacritic-Free Bilingual Articles, Single Binary Embedding & History Wiring**:
    - Replaced legacy `assets/articles/all_articles.json` with 80 original bilingual practice articles (40 Arabic + 40 English across `history`, `literat`, `science`, and `sports`, 10 per category/language) with zero untaught Arabic diacritics, zero smart punctuation, and 100% virtual keyboard map coverage & typability via `TypingCore.matchKeystroke`.
    - Added `pub struct ArticleAssets` (`#[folder = "assets/articles/"]`) in `src/ui/assets_embed.rs`, added `#[serde(default)] pub title: String` on `Article` in `src/model/article.rs`, wired `articles/` resolution in `src/ui/window.rs::resolve_asset_with_roots` (release embed-only + browser server support), and added `ArticleAssets` fallback in `src/assets/loader.rs::get_articles`.
    - Removed inline hardcoded `ARABIC_ARTICLES`/`ENGLISH_ARTICLES` duplication from `assets/ui/app.js`, implemented `loadBuiltinArticles()` (`fetch('articles/all_articles.json')`) with category-grouped `#dropdown-articles` rendering and `ExerciseType::Article` filename/title persistence + fallback display in `renderSessionsTable`, and added comprehensive Rust & JS tests in `tests/embedded_assets_tests.rs`, `tests/asset_resolver_tests.rs`, `tests/js/articles_navigation.test.js`, and `tests/js/helpers/dom_vm_harness.js`.
- **Verification Evidence (Run After Final Code Edit `938f763`)**:
  - `node --test tests/js/*.test.js`: `324 passed, 0 failed` (`5133.1497ms`).
  - `cargo test --all-targets`: `201 passed, 0 failed` across 32 integration suites (plus 0 tests in lib/bin unit harnesses).
  - `cargo clippy --all-targets`: `0 errors`, 11 pre-existing warnings in `src/` (`0` new warnings).
  - `cargo build --release`: `Finished release profile [optimized]` cleanly in `1m 02s`.
  - `npx --yes ecc-agentshield scan --path .`: `Grade A (100/100)`, `0` findings.

## 2026-11-30 - Wave 4 Architecture Simplification, Dead Code Pruning & Test Integrity (`GAP-22` .. `GAP-23`)
- **Branch**: `feature/wave4-architecture-test-cleanup` (branched from `feature/wave3-curriculum-articles` at `cb76a1d`).
- **Scope & Strict One-Active-Feature Sequence**:
  - **`GAP-22` (`984da4e`) — Single-Source Curriculum API, Dev Asset Separation, Dead Code Pruning & Zero Clippy Warnings**:
    - Implemented single-source `build_curriculum_bundle_json` in `src/ui/assets_embed.rs` and served `GET /api/curriculum` through `handle_unified_api_request` in `src/ui/ipc.rs` (covered by token-enforced `tests/browser_server_tests.rs`).
    - Removed ~46 KB inline `CURRICULUM_INDEX_STATIC` / `CURRICULUM_DATA_STATIC` duplication from `assets/ui/app.js` and removed obsolete `scripts/sync_curriculum_bundle.js`; implemented `hydrateCurriculumBundle` / `loadCurriculumBundle()` with `DOMContentLoaded` and `loadLesson`/`loadTest` async readiness guards, paired with `dom_vm_harness.js` disk preloading and async parity test in `tests/js/curriculum_bundle_parity.test.js`.
    - Relocated `assets/ui/curriculum-checker.js` to `tests/js/helpers/curriculum-checker.js` so `EmbeddedAssets` no longer ships dev curriculum validator code, and expanded `tests/embedded_assets_tests.rs` to validate all 40 lessons and both level tests directly from `CurriculumAssets`.
    - Pruned dead Rust modules (`src/engine/`, `src/game/`, `src/assets/`, `src/bin/cli.rs`, `src/model/lesson.rs`), obsolete Rust tests (`keyboard_mapping_tests.rs`, `typing_engine_tests.rs`, `game_engine_tests.rs`, `asset_loader_tests.rs`), and direct `unicode-segmentation` dependency in `Cargo.toml` / `Cargo.lock`.
    - Eliminated all remaining Clippy warnings across `src/model/profile.rs`, `src/ui/window.rs`, `src/storage.rs`, and `src/dictations.rs` (`cargo clippy --all-targets -- -D warnings` green with 0 warnings; release binary reduced to `5,159,424` bytes / ~4.92 MB).
  - **`GAP-23` (`ef9caeb`) — Balanced Modal Scanner, Phantom Shim Removal, `js_tests.rs` Deduplication & Dead i18n Pruning**:
    - Replaced the non-greedy `</div>\s*</div>` modal regex in `tests/js/i18n_independence.test.js` with balanced `extractElementById` scanning across all 9 modals/dialogs (`modal-add-user`, `modal-analytics`, `modal-settings`, `modal-summary`, `modal-certificate`, `modal-intro-guide`, `modal-app-dialog`, `game-container`, `dropdown-users`) with explicit allowlist for the bilingual native autonym key `settings.preferences.ui_lang_ar`.
    - Removed synthetic phantom legacy element shims (`btn-repeat`, `input-article-title`, `custom-dictation-text`) from `tests/js/helpers/dom_vm_harness.js` and aligned `tests/js/scripts_load_together.test.js` with real `index.html` element IDs (`btn-header-repeat`, `input-custom-article-title`, `textarea-custom-dictation-text`).
    - Deleted duplicate `tests/js_tests.rs` Node test wrapper to avoid double-execution under `cargo test` and CI workflows.
    - Pruned all 48 dead legacy `curriculum.(arabic|english).(lesson|stage|test).*` keys from both `assets/ui/i18n/ar.json` and `assets/ui/i18n/en.json` (96 entries) while enforcing active `unit.*`, `lesson.{ar,en}-beginner-00..19.*`, and `test.*` coverage in `tests/js/i18n_keys.test.js`.
- **Verification Evidence (Run After Final Code Edit `ef9caeb`)**:
  - `cargo clippy --all-targets -- -D warnings`: `0 errors`, `0 warnings`.
  - `cargo test --all-targets`: `191 passed, 0 failed` across 28 integration suites (plus 0 tests in lib/bin unit harnesses).
  - `node --test tests/js/*.test.js`: `325 passed, 0 failed` (`4984.3665ms`).
  - `cargo build --release --target-dir target/rel`: `Finished release profile [optimized]` cleanly in `1m 42s` (`target/rel/release/typing-tutor.exe`, `5,159,424` bytes; default `target/release/typing-tutor.exe` was locked by running user instance PID `24308`).
  - `npx --yes ecc-agentshield scan --path .`: `Grade A (100/100)`, `0` findings.

## 2026-11-30 - Post-Wave-4 Curriculum Refinement: Differentiate English Lessons 0 & 1 (`feb7bf1`)
- **Scope (User-Selected Option 2)**: Preserve `f j` across English Lessons 0 and 1 while differentiating structure, drills, pacing, and metadata radically.
  - **`assets/curriculum/english/beginner-00.json`**: Simplified to a concise single-stage `introduce` tactile anchor orientation drill (`88` chars: stationary `f f f j j j` + short anchor bigrams/trigrams), matching Arabic Lesson 00 orientation length (`89` chars).
  - **`assets/curriculum/english/beginner-01.json`**: Rebuilt as a `416`-char 2-stage alternation & Space cadence workout (`119`-char `introduce` rhythmic alternating patterns + `296`-char `reinforce` endurance cadence drills) with zero 3-word consecutive run overlap with Lesson 00.
  - **`assets/ui/i18n/ar.json` & `assets/ui/i18n/en.json`**: Updated `lesson.en-beginner-00.*` (Orientation — Posture & Tactile Bumps) and `lesson.en-beginner-01.*` (Index Alternation & Space Rhythm).
  - **`tests/js/foundation_review_pedagogy.test.js` & `tests/js/curriculum_wide_concise_intensive.test.js`**: Added structural, 3-word non-overlap, and i18n title/summary regression test for Option 2 (`tests 5/5`) and aligned concise English L0 length bounds `[80, 150]`.
- **Verification Evidence (`feb7bf1`)**:
  - `node --test tests/js/*.test.js`: `326 passed, 0 failed` (`5102.7425ms`).
  - `cargo clippy --all-targets -- -D warnings`: `0 errors`, `0 warnings`.
  - `cargo test --all-targets`: `191 passed, 0 failed` across 28 integration suites.
  - `cargo build --release --target-dir target/rel`: `Finished release profile [optimized]` cleanly in `57.14s`.





## 2026-11-30 - Curriculum Content Safety Audit & Wave 5 Completion (`b53a887`, `GAP-24` .. `GAP-25`)
- **Branch**: `feature/wave5-docs-portable-ci` (branched from `feature/5-exercise-curriculum-numpad` `b53a887`, which sits cleanly atop `CUR-01`..`CUR-05`).
- **Pre-Wave-5 Content Safety Pass (`b53a887`)**:
  - Removed inappropriate/violent/sensitive syllables and terms across Arabic/English lessons (`assets/curriculum/arabic/beginner-{02,08,10,12,14,15}.json`, `english/beginner-14.json`), Words War fallback (`assets/ui/typing-core.js`), and sports articles (`assets/articles/all_articles.json`), adding permanent banned-term assertions across lessons, all 80 articles, and Words War word pools in `tests/js/curriculum_checker.test.js`.
- **Completed Wave 5 Features (`One Active Feature at a Time`)**:
  - **`GAP-24` (`6dd9f07`, `f55f51c` + audit fixes) — Documentation, Asset Licensing & Historical Archival**:
    - Added [`assets/ui/fonts/OFL.txt`](assets/ui/fonts/OFL.txt) with full SIL Open Font License 1.1 text and upstream copyright attributions for all four bundled Google Fonts (`Almarai`, `Amiri`, `Cairo`, `Tajawal`).
    - Explicitly documented [`assets/ui/sounds/README.md`](assets/ui/sounds/README.md) and [`assets/ui/dictation-samples/README.md`](assets/ui/dictation-samples/README.md) as AI-generated owner assets dedicated under CC0 1.0 Universal, plus consolidated root [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).
    - Updated [`LICENSE`](LICENSE), [`Cargo.toml`](Cargo.toml), and [`CONTRIBUTING.md`](CONTRIBUTING.md) for copyright holder/publisher **Saleh Osman** and official GitHub URL `https://github.com/SalehOsman/typing-tutor`.
    - Rewrote [`README.md`](README.md) bilingually (`AR + EN`) and updated [`CHANGELOG.md`](CHANGELOG.md) matching exact implemented capabilities (`22` lessons × `5` exercises/language incl. Right-Hand Numpad `19–21`, `2` comprehensive tests + timed tests `open, 1, 2, 3, 5` min, `80` articles, `2` dictation samples + custom `MP3/WAV/OGG/WebM/M4A` & mic recording, Words War `3` tiers, `A4 Portrait` certificates, Windows SmartScreen guide, data paths, and Node `21+` / Git Bash testing instructions).
    - Archived superseded V1 specs and historical plans (`2026-11-06..09`) under [`docs/archive/`](docs/archive/) via `git mv`.
  - **`GAP-25` (`77833ee` + final packaging/CI/audit fixes) — Portable Mode, Windows Installer & SHA-Pinned CI/Release**:
    - Implemented `portable.txt` file detection (`current_exe_dir`, `is_portable_mode`, `resolve_portable_storage_paths`, `resolve_runtime_storage_paths`, `resolve_profiles_path`) in `src/storage.rs` and wired `src/ui/window.rs` & `src/ui/browser_server.rs` so `profiles.json`, `dictations/`, `WebView2/`, `typing-tutor.log`, and `.browser_session.json` stay isolated under `<exe_dir>/data` without touching `%APPDATA%` or `%LOCALAPPDATA%`.
    - Upgraded `packaging/installer.iss` with `LicenseFile=LICENSE`, `UninstallDisplayIcon={app}\app.ico`, `THIRD_PARTY_LICENSES.md` payload, Windows WebView2 Registry detection (`HKLM` WOW6432Node + standard + `HKCU`), stock Inno Setup 6 `CreateDownloadPage` Evergreen Bootstrapper download/install (`ShowBaseNameInsteadOfUrl`, non-fatal offline fallback & `AbortedByUser` guard), and `[Run]` ordering prior to app launch.
    - Pinned all external GitHub Actions in `.github/workflows/ci.yml` and `.github/workflows/release.yml` by full 40-char commit SHAs (`actions/checkout` v4.4.0, `dtolnay/rust-toolchain` master + `toolchain: stable` + `clippy`, `actions/setup-node` v4.4.0, `softprops/action-gh-release` v3.0.5), enforced least-privilege `permissions`, ran `node --test tests/js/*.test.js` under `shell: bash`, added `Cargo.toml`/`installer.iss`/tag version parity checks, and packaged `portable.txt` dynamically in portable release ZIPs.
    - Resolved Clippy `large_enum_variant` in `src/ui/ipc.rs` (`PersistenceCommand::Save(Box<ProfileStore>)`).
- **Verification Evidence (After Final Edit)**:
  - `cargo clippy --all-targets -- -D warnings`: `0 errors, 0 warnings` (`3.27s`).
  - `cargo test --all-targets`: `198 passed, 0 failed` across `29` Rust test suites (incl. `storage_tests` 21/21, `window_launch_tests` 3/3, `rebranding_tests` 3/3, `ui_integration_tests` 3/3, `embedded_assets_tests` 6/6, `font_assets_tests` 2/2).
  - `node --test tests/js/*.test.js`: `317 passed, 0 failed` (`11212.45ms`).
  - `cargo build --release`: `Finished release profile [optimized]` cleanly in `1m 03s` (`target/release/typing-tutor.exe`, `5,207,040` bytes).
  - `npx --yes ecc-agentshield scan --path .`: `Grade A (100/100)`, `0` findings.
