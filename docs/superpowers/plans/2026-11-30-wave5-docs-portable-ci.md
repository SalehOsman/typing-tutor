# Wave 5: Documentation, Licensing, Portable Mode, Installer & CI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or subagent-driven-development) to implement this plan task-by-task following strict TDD (Red -> Green -> Refactor) and **One Active Feature at a Time** (`GAP-24` completed & verified before activating `GAP-25`). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete `GAP-24` (authentic SIL OFL 1.1 & CC0 1.0 asset licensing, owner/repo metadata, accurate bilingual AR+EN `README.md` & `CHANGELOG.md`, and archival of superseded historical plans) and `GAP-25` (`portable.txt` portable storage isolation under `<exe_dir>/data`, Inno Setup 6 WebView2 Registry check + Evergreen Bootstrapper download/install + `LicenseFile`/`UninstallDisplayIcon`, and SHA-pinned GitHub Actions CI/Release workflows with Cargo/installer/tag version parity).

**Architecture:** Preserve existing `%APPDATA%`/`%LOCALAPPDATA%` `resolve_app_storage_paths` behavior intact while layering two small pure helpers (`resolve_runtime_storage_paths`, `resolve_profiles_path`) in `src/storage.rs` consumed by both `get_appdata_paths()` and `get_profiles_path_only()` in `src/ui/window.rs` — automatically propagating portable `<exe_dir>/data` paths to `typing-tutor.log` (`src/ui/ipc.rs`) and `.browser_session.json` (`src/ui/browser_server.rs`) without duplicating path logic. Keep Inno Setup 6 native (`DownloadTemporaryFile` / `CreateDownloadPage` + `RegQueryStringValue` across `HKLM` & `HKCU` — zero external `.dll` plugins) and archive old docs via `git mv` into `docs/archive/`.

**Tech Stack:** Rust (`rust_embed`, `std::path`, `serde`), Inno Setup 6 Pascal Script, GitHub Actions YAML + PowerShell, Node.js (`node:test`).

**Spec / Harness Reference:** Features `GAP-24` and `GAP-25` in [`feature_list.json`](../../../feature_list.json).

---

## Global Constraints

1. **Repository & Ownership:** `https://github.com/SalehOsman/typing-tutor`, Publisher / Copyright Holder: `Saleh Osman`, Target Version: `1.0.0`.
2. **Rebranding Compliance:** ZERO occurrences of `"ArabicTyping"`, `"arabictyping"`, `"صخر"`, or `"Sakhr"` in `README.md`, `Cargo.toml`, `packaging/installer.iss`, `run.bat`, `src/`, `tests/`, or `assets/ui/` (verified by `tests/rebranding_tests.rs`).
3. **Accurate Product Facts in Docs:** `44` lessons (`22` Arabic + `22` English × `5` simplified exercises = `110` exercises/language, `220` total across `7` units including Right-Hand Numpad `19–21`), `2` comprehensive curriculum tests, timed speed tests, `80` built-in articles, `2` built-in dictation samples (`ar-sample-01.mp3`, `en-sample-01.mp3`), Words War (`3` tiers), **A4 Portrait** print certificates (`@page { size: A4 portrait; }`), SmartScreen guidance (`More info` -> `Run anyway`), data paths (`%APPDATA%\TypingTutor`, `%LOCALAPPDATA%\TypingTutor\WebView2`, portable `<exe_dir>\data` via `portable.txt`), JS test command `node --test tests/js/*.test.js`, no deleted `cli` binary.
4. **Asset Licensing:**
   - Fonts (`Almarai-Regular.ttf`, `Amiri-Regular.ttf`, `Cairo-Regular.ttf`, `Tajawal-Regular.ttf`): Google Fonts under **SIL Open Font License 1.1 (`OFL-1.1`)**, documented in one shared `assets/ui/fonts/OFL.txt` and `THIRD_PARTY_LICENSES.md`.
   - Audio (`assets/ui/sounds/*.wav` and `assets/ui/dictation-samples/*.mp3`): AI-generated and provided by the project owner (`Saleh Osman`), dedicated under **CC0 1.0 Universal** in `assets/ui/sounds/README.md`, `assets/ui/dictation-samples/README.md`, and `THIRD_PARTY_LICENSES.md`.
5. **Portable Mode Invariant:** Activated strictly when `<exe_dir>/portable.txt` is an existing regular file (`is_file()`). Never commit `portable.txt` to repository root; stage a generated `portable.txt` inside `release.yml`'s portable ZIP bundle only.
6. **Installer Invariant:** Built cleanly with stock Inno Setup 6 (`choco install innosetup` / `iscc`). No hardcoded SHA for Microsoft's Evergreen WebView2 link (`https://go.microsoft.com/fwlink/p/?LinkId=2124703`); offline or failed bootstrapper download must warn non-fatally and allow setup to finish cleanly (relying on `run_browser_fallback`).
7. **Supply-Chain Security Invariant:** Every GitHub Action pinned to its verified full 40-char commit SHA with readable `# tag/branch` comment:
   - `actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4.4.0`
   - `dtolnay/rust-toolchain@df2a88e9fe4098bad09cb42c3dec7187f15861fc # master` (`with: toolchain: stable`)
   - `actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020 # v4.4.0`
   - `softprops/action-gh-release@3bb12739c298aeb8a4eeaf626c5b8d85266b0e65 # v2.6.2`
   Include explicit top-level `permissions:` (`contents: read` in `ci.yml`; `contents: write` in `release.yml`).

---

## Review Focus (Top 5 High-Risk Failure Modes Pinned by Tests)

1. **`get_profiles_path_only()` vs `get_appdata_paths()` Drift in Portable Mode:** Both single-instance reactivation and main runtime storage must read `<exe_dir>/data` cleanly via shared helpers in `src/storage.rs` so `.browser_session.json` and `typing-tutor.log` match `profiles.json` (`Task 2.1` tests in `tests/storage_tests.rs`).
2. **Non-File `portable.txt` Directory or Accidental Legacy AppData Leak into Portable Mode:** Creating a directory named `portable.txt` must NOT trigger portable mode, and active portable mode must NEVER trigger `%APPDATA%\ArabicTyping` migration or touch `LOCALAPPDATA` (`Task 2.1` tests in `tests/storage_tests.rs`).
3. **Existing Asset/Rebrand Test Breakage (`rebranding_tests.rs`, `embedded_assets_tests.rs`, `ui_integration_tests.rs`, `font_assets_tests.rs`):** Every asset/license/doc edit must preserve required checks (`provided by the project owner`, all 7 `.wav` filenames, zero legacy brand tokens) and validate updated license assertions (`Task 1.1` & `Task 1.2` tests).
4. **Non-Admin WebView2 Detection Miss (`HKCU` vs `HKLM`) & Typoed Key (`EdgeUpdateClient`):** Because `packaging/installer.iss` sets `PrivilegesRequired=lowest`, `IsWebView2Missing()` MUST check `HKLM\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}`, `HKLM\SOFTWARE\Microsoft\EdgeUpdate\Clients\{...}`, and `HKCU\Software\Microsoft\EdgeUpdate\Clients\{...}` (`Task 2.2` tests in `tests/window_launch_tests.rs`).
5. **Unpinned Actions / Missing `toolchain: stable` on `dtolnay@master` / Version Drift in CI & Release:** Pinning `dtolnay/rust-toolchain` `master` SHA requires explicit `toolchain: stable`; `ci.yml` and `release.yml` must verify `Cargo.toml` == `installer.iss` (`MyAppVersion`) and `release.yml` must match `GITHUB_REF_NAME` + run `node --test tests/js/*.test.js` (`Task 2.2` tests in `tests/window_launch_tests.rs`).

---

## Feature 1 (`GAP-24`): Documentation, Licensing & Historical Archive

### Pre-Task Step: Activate `GAP-24` in `feature_list.json`
- [ ] Mark `"id": "GAP-24"` as `"status": "active"` in `feature_list.json`.

### Task 1.1: SIL OFL 1.1 Font Licenses & Explicit CC0 1.0 AI-Audio Attribution

**Files:**
- Create: `assets/ui/fonts/OFL.txt`
- Create: `THIRD_PARTY_LICENSES.md`
- Modify: `assets/ui/sounds/README.md`
- Modify: `assets/ui/dictation-samples/README.md`
- Modify: `tests/font_assets_tests.rs`
- Modify: `tests/embedded_assets_tests.rs`
- Modify: `tests/ui_integration_tests.rs`

**Interfaces:**
- Embedded asset paths tested: `fonts/OFL.txt`, `dictation-samples/README.md` (via `EmbeddedAssets::get`), `assets/ui/sounds/README.md` (via `fs`).

- [ ] **Step 1 (RED): Add license verification assertions to tests**
  - In `tests/font_assets_tests.rs`: assert `EmbeddedAssets::get("fonts/OFL.txt")` exists and contains `"SIL OPEN FONT LICENSE Version 1.1"` plus `"Almarai"`, `"Amiri"`, `"Cairo"`, `"Tajawal"`, `"2019 The Almarai Project Authors"`, `"2010-2022 The Amiri Project Authors"`, `"2009 The Cairo Project Authors"`, `"2018 Boutros International"`.
  - In `tests/embedded_assets_tests.rs`: update the `dictation-samples/README.md` check to require `"Provided by the project owner"`, `"AI-generated"`, and `"CC0 1.0"`.
  - In `tests/ui_integration_tests.rs`: keep all 7 `.wav` checks and `"provided by the project owner"`, and assert `"ai-generated"` + `"cc0 1.0"`, plus verify `THIRD_PARTY_LICENSES.md` exists and references `MIT`, `SIL Open Font License 1.1`, and `CC0 1.0`.

- [ ] **Step 2 (RED Verify): Run targeted tests to watch them fail**
  - Run: `cargo test --test font_assets_tests --test embedded_assets_tests --test ui_integration_tests`
  - Expected: FAIL with missing `fonts/OFL.txt`, missing `THIRD_PARTY_LICENSES.md`, and missing `AI-generated`/`CC0 1.0` strings.

- [ ] **Step 3 (GREEN): Create/update font and audio license files**
  - Write `assets/ui/fonts/OFL.txt` with exact Google Fonts copyright headers (`Almarai` 2019, `Amiri` 2010-2022, `Cairo` 2009, `Tajawal` 2018) followed by the verbatim SIL Open Font License Version 1.1 text.
  - Update `assets/ui/sounds/README.md` keeping all 7 `.wav` descriptions and `"Provided by the project owner (Saleh Osman)"`, stating they are AI-generated audio effects dedicated under **CC0 1.0 Universal**.
  - Update `assets/ui/dictation-samples/README.md` cleanly stating: `"AI-generated dictation sample tracks provided by the project owner (Saleh Osman), dedicated to the public domain under CC0 1.0 Universal."`
  - Create root `THIRD_PARTY_LICENSES.md` summarizing MIT source license (`Saleh Osman`), SIL OFL 1.1 fonts (with links & authors), and CC0 1.0 AI-generated audio assets.

- [ ] **Step 4 (GREEN Verify): Run targeted asset & integration tests**
  - Run: `cargo test --test font_assets_tests --test embedded_assets_tests --test ui_integration_tests`
  - Expected: 100% PASS across all 3 test binaries.

- [ ] **Step 5: Commit Task 1.1**
  - Stage and commit `Task 1.1` (`docs(licenses): add SIL OFL 1.1 font and CC0 1.0 AI-audio attribution`).

---

### Task 1.2: Owner/Repo Metadata, Bilingual `README.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, & Plan Archival

**Files:**
- Modify: `LICENSE`
- Modify: `Cargo.toml`
- Modify: `CONTRIBUTING.md`
- Modify: `CHANGELOG.md`
- Modify: `README.md`
- Modify: `tests/rebranding_tests.rs`
- Modify: `tests/ui_integration_tests.rs`
- Move (`git mv`): `docs/curriculum-spec.md` -> `docs/archive/specs/curriculum-spec.md`, `docs/modern-fluent-ui-design.md` -> `docs/archive/specs/modern-fluent-ui-design.md`, `docs/multi-user-analytics-design.md` -> `docs/archive/specs/multi-user-analytics-design.md`, and all `docs/superpowers/plans/2026-11-06*..2026-11-09*` files -> `docs/archive/plans/`
- Modify: `tests/js/helpers/curriculum-checker.js:3` (update JSDoc comment reference to `docs/archive/specs/curriculum-spec.md §7`).

- [ ] **Step 1 (RED): Add doc/metadata accuracy & archive tests**
  - In `tests/rebranding_tests.rs`: assert `Cargo.toml`, `LICENSE`, `CONTRIBUTING.md`, `README.md` do NOT contain `"saleh-alghmdi"` and DO contain `"SalehOsman/typing-tutor"` (where URLs appear) and `"Saleh Osman"` (author/copyright). Also assert `README.md` does NOT claim `"72"`, `"cargo run --bin cli"`, or `"Landscape"`.
  - In `tests/ui_integration_tests.rs`: add a doc-accuracy check asserting `README.md` mentions `"22"`, `"5"`, `"80"`, `"Portrait"`, `"SmartScreen"`, `"%APPDATA%\\TypingTutor"`, `"%LOCALAPPDATA%\\TypingTutor\\WebView2"`, `"portable.txt"`, `"node --test tests/js/*.test.js"`, and both Arabic & English overview headings; assert `docs/archive/plans` exists and old `2026-11-06*..2026-11-09*` plans are no longer loose in `docs/superpowers/plans/`.

- [ ] **Step 2 (RED Verify): Run targeted tests to confirm expected failure**
  - Run: `cargo test --test rebranding_tests --test ui_integration_tests`
  - Expected: FAIL on stale `saleh-alghmdi`, stale `72`/`Landscape`/`cli` references, and missing bilingual/archive assertions.

- [ ] **Step 3 (GREEN): Update metadata, rewrite bilingual docs, and archive old plans**
  - Update `LICENSE` (`Copyright (c) 2026 Saleh Osman`), `Cargo.toml` (`authors = ["Saleh Osman"]`, `repository = "https://github.com/SalehOsman/typing-tutor"`), `CONTRIBUTING.md` (`https://github.com/SalehOsman/typing-tutor.git`, `node --test tests/js/*.test.js`, no stale repo).
  - Rewrite `README.md` cleanly in **Arabic + English** (accurate feature counts: 22 AR + 22 EN lessons × 5 exercises = 220 exercises + Right-Hand Numpad 19–21, 2 comprehensive assessments, timed tests, 80 articles, 2 AI-generated sample dictations, Words War 3 tiers; A4 Portrait certificate printing; SmartScreen guide; `%APPDATA%\TypingTutor` & `%LOCALAPPDATA%\TypingTutor\WebView2` & `portable.txt` `<exe_dir>\data`; accurate build & test commands).
  - Update `CHANGELOG.md` `[1.0.0]` entry to match exact V2 features, 22×5 curriculum, Numpad, 80 articles, A4 Portrait certificates, security hardening, and WebView2/Browser fallback.
  - Run `git mv` to archive old `docs/*.md` specs into `docs/archive/specs/` and `docs/superpowers/plans/2026-11-06..09*.md` plans into `docs/archive/plans/`, keeping only active V2/Wave5 plans (`2026-11-30-*.md`) in `docs/superpowers/plans/`. Update `tests/js/helpers/curriculum-checker.js:3` comment.

- [ ] **Step 4 (GREEN Verify) & GAP-24 Verification Gate:**
  - Run: `cargo test --test rebranding_tests --test ui_integration_tests && node --test tests/js/*.test.js`
  - Expected: 100% PASS with 0 warnings/failures.
  - Mark `"id": "GAP-24"` as `"status": "passing"` with full observed evidence in `feature_list.json`.

- [ ] **Step 5: Commit GAP-24**
  - Commit all `GAP-24` documentation, licensing, archive, test, and `feature_list.json` changes cleanly.

---

## Feature 2 (`GAP-25`): Portable Mode, Installer & SHA-Pinned CI/Release

### Pre-Task Step: Activate `GAP-25` in `feature_list.json`
- [ ] Mark `"id": "GAP-25"` as `"status": "active"` in `feature_list.json`.

### Task 2.1: Portable Mode (`portable.txt`) in `src/storage.rs` & `src/ui/window.rs`

**Files:**
- Modify: `src/storage.rs`
- Modify: `src/ui/window.rs:858-878`
- Modify: `tests/storage_tests.rs`

**Interfaces:**
- Produces (in `src/storage.rs`):
  - `pub fn is_portable_mode(exe_dir: Option<&Path>) -> bool`
  - `pub fn resolve_portable_storage_paths(exe_dir: &Path) -> AppStoragePaths`
  - `pub fn resolve_runtime_storage_paths(exe_dir: Option<&Path>, roaming_appdata: &Path, local_appdata: Option<&Path>) -> AppStoragePaths`
  - `pub fn resolve_profiles_path(exe_dir: Option<&Path>, roaming_appdata: &Path) -> PathBuf`
- Consumes (`src/ui/window.rs`): `get_profiles_path_only()` calls `resolve_profiles_path(...)`; `get_appdata_paths()` calls `resolve_runtime_storage_paths(...)`, both sharing `current_exe_dir()`.

- [ ] **Step 1 (RED): Write portable mode storage tests in `tests/storage_tests.rs`**
  - Add unit/integration tests covering:
    1. `is_portable_mode` returns `false` for `None`, empty temp dir, or directory named `portable.txt`, and `true` ONLY when `exe_dir.join("portable.txt").is_file()`.
    2. `resolve_runtime_storage_paths` with `portable.txt` file places `data_dir` at `exe_dir/data`, `profiles_path` at `exe_dir/data/profiles.json`, `dictations_dir` at `exe_dir/data/dictations`, `webview2_dir` at `exe_dir/data/WebView2`, sets `allow_save = true`, creates `exe_dir/data` cleanly, and leaves pre-existing legacy `%APPDATA%/ArabicTyping/profiles.json` untouched without creating `%APPDATA%/TypingTutor` or `%LOCALAPPDATA%/TypingTutor`.
    3. `resolve_runtime_storage_paths` without `portable.txt` delegates identically to `resolve_app_storage_paths`.
    4. `resolve_profiles_path` returns `exe_dir/data/profiles.json` when portable and `roaming_appdata/TypingTutor/profiles.json` when standard — ensuring `browser_session_file_path` and `append_log_entry` align cleanly on `<exe_dir>/data` in portable mode.

- [ ] **Step 2 (RED Verify): Run storage tests to verify compilation/assertion failure**
  - Run: `cargo test --test storage_tests`
  - Expected: FAIL (`is_portable_mode`, `resolve_runtime_storage_paths`, `resolve_profiles_path` not found).

- [ ] **Step 3 (GREEN): Implement portable helpers cleanly in `src/storage.rs` & wire `src/ui/window.rs`**
  - Implement `is_portable_mode`, `resolve_portable_storage_paths` (`let _ = fs::create_dir_all(&data_dir);`), `resolve_runtime_storage_paths`, and `resolve_profiles_path` in `src/storage.rs` without altering `resolve_app_storage_paths` signature.
  - Add tiny `current_exe_dir() -> Option<PathBuf>` helper in `src/ui/window.rs` and route both `get_profiles_path_only()` and `get_appdata_paths()` through `resolve_profiles_path` / `resolve_runtime_storage_paths`.

- [ ] **Step 4 (GREEN Verify): Run storage & window tests**
  - Run: `cargo test --test storage_tests --test window_launch_tests`
  - Expected: 100% PASS cleanly.

- [ ] **Step 5: Commit Task 2.1**
  - Commit portable mode implementation and tests cleanly.

---

### Task 2.2: Installer WebView2 Bootstrapper/Metadata & SHA-Pinned CI/Release Parity

**Files:**
- Modify: `packaging/installer.iss`
- Modify: `.github/workflows/ci.yml`
- Modify: `.github/workflows/release.yml`
- Modify: `tests/window_launch_tests.rs`

**Interfaces:**
- Validates exact `packaging/installer.iss` directives (`MyAppPublisher "Saleh Osman"`, `LicenseFile=LICENSE`, `UninstallDisplayIcon={app}\app.ico`, WebView2 registry paths under `HKLM`/`HKCU` `{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}` `pv`, Evergreen link `https://go.microsoft.com/fwlink/p/?LinkId=2124703`, non-fatal download failure handling, `[Run]` WebView2 entry before app launch).
- Validates `.github/workflows/{ci,release}.yml` have zero unpinned `@v` / `@stable` / `@master` external `uses:` refs (every `uses:` uses `@` + 40 lowercase hex SHA), explicit `permissions:`, `node --test tests/js/*.test.js`, `Cargo.toml` / `installer.iss` / `GITHUB_REF_NAME` version parity check, and dynamic portable ZIP packaging `portable.txt`.

- [ ] **Step 1 (RED): Write installer & workflow parity/supply-chain tests in `tests/window_launch_tests.rs`**
  - Add tests parsing `packaging/installer.iss`, `Cargo.toml`, `.github/workflows/ci.yml`, `.github/workflows/release.yml` verifying every item listed above (including confirming NO `.exe` or `.iss` test misses `EdgeUpdate\Clients`, ensuring NO unpinned `uses:` tags remain, and checking `Cargo.toml` version matches `MyAppVersion` in `installer.iss`).

- [ ] **Step 2 (RED Verify): Run `cargo test --test window_launch_tests` to confirm failure**
  - Run: `cargo test --test window_launch_tests`
  - Expected: FAIL on missing `LicenseFile`, `UninstallDisplayIcon`, WebView2 check, unpinned `@v4`/`@stable`/`@v2` actions, stale `node --test tests/js`, and missing version parity check.

- [ ] **Step 3 (GREEN): Update `packaging/installer.iss`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`**
  - `packaging/installer.iss`: set `MyAppPublisher "Saleh Osman"`, add `AppPublisherURL`, `AppSupportURL`, `AppUpdatesURL` (`https://github.com/SalehOsman/typing-tutor`), `LicenseFile=LICENSE`, `UninstallDisplayIcon={app}\app.ico`; add stock Inno 6 `[Code]` `IsWebView2Missing`, `ShouldInstallWebView2`, `CreateDownloadPage` + `try ... except` handling in `NextButtonClick(wpReady)` downloading Microsoft Evergreen Bootstrapper without a fragile hardcoded binary hash and falling back gracefully to Universal Browser Mode if offline; run `[Run]` `MicrosoftEdgeWebview2Setup.exe /silent /install` (`Check: ShouldInstallWebView2; Flags: waituntilterminated`) before `{app}\{#MyAppExeName}`. Include `THIRD_PARTY_LICENSES.md` in `[Files]`.
  - `.github/workflows/ci.yml`: add top-level `permissions: contents: read`; pin all external actions by verified 40-char commit SHA (`actions/checkout`, `dtolnay/rust-toolchain` `master` SHA + `with: toolchain: stable`, `actions/setup-node`); add version parity check asserting `Cargo.toml` version equals `packaging/installer.iss` `MyAppVersion`.
  - `.github/workflows/release.yml`: add top-level `permissions: contents: write`; pin all external actions by verified 40-char commit SHA; add tag/Cargo/installer parity check validating `${{ github.ref_name }}` (`vX.Y.Z`) against `Cargo.toml` & `installer.iss`; fix JS tests to `node --test tests/js/*.test.js`; stage portable files (`typing-tutor.exe`, `README.md`, `LICENSE`, `THIRD_PARTY_LICENSES.md`, and empty `portable.txt`) before compressing `dist\TypingTutor-$($env:GITHUB_REF_NAME)-Portable.zip`.

- [ ] **Step 4 (GREEN Verify) & Full Wave 5 Phase 4 Verification Gate:**
  - Run:
    - `cargo test --test storage_tests --test window_launch_tests`
    - `cargo clippy --all-targets -- -D warnings`
    - `cargo test --all-targets`
    - `node --test tests/js/*.test.js`
    - `cargo build --release`
    - `npx --yes ecc-agentshield scan --path .`
  - Verify ALL pass with zero warnings, zero errors, and Grade A security scan.
  - Mark `"id": "GAP-25"` as `"status": "passing"` with exact observed evidence in `feature_list.json`.

- [ ] **Step 5: Phase 4 Code Audit, Style Polish, `progress.md` & `session-handoff.md` Cleanup**
  - Run deep codebase audit (`egm-codebase-details` / `requesting-code-review` + `egm-style`, inline thorough fallback if subagent backend 429 continues).
  - Update `progress.md` and `session-handoff.md` reflecting 100% completion across all features in `feature_list.json`, zero leftover temp/scratch files, clean git tree.
  - Final commit on `feature/wave5-docs-portable-ci`.
