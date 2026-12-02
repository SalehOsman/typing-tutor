# Dynamic CRT Revert (`v1.0.0` Binary Layout) & Inno Setup `vc_redist.x64.exe` Bootstrapper (`v1.0.2`) Plan

**Goal:** Eliminate the `Trojan:Win32/Bearfoos.B!ml` Microsoft Defender false positive observed on static-CRT builds by removing `.cargo/config.toml` and `scripts/verify_pe_imports.ps1` to restore `v1.0.0` dynamic MSVC CRT linkage, while making `packaging/installer.iss` automatically detect, download, and install `vc_redist.x64.exe` when `VCRUNTIME140_1.dll` / VC++ 2015–2022 (x64) is missing, and documenting the prerequisite for Portable ZIP users.

## Global Constraints
- Keep `scripts/generate_sha256sums.ps1` and `test_generate_sha256sums_script_outputs_hashes_with_filenames` (independent `SHA256SUMS.txt` fix).
- Preserve all invariants in `tests/window_launch_tests.rs::test_github_workflows_sha_pinned_and_version_parity`, including `shell: bash\n        run: node --test tests/js/*.test.js`.
- Never embed raw `vcruntime140*.dll` files in git or the installer; use Microsoft's official `https://aka.ms/vs/17/release/vc_redist.x64.exe` bootstrapper.
- Keep `Cargo.toml` (`[profile.release]`) and `build.rs` identical in build structure to `v1.0.0`, bumping version to `1.0.2`.

## Tasks
1. **Task 1 (TDD Red -> Green): Revert `+crt-static` & Preserve `SHA256SUMS.txt` Regression Test**:
   - Update `tests/window_launch_tests.rs`:
     - Replace the 3 static-CRT tests inside `windows_crt_tests` with `test_dynamic_crt_build_uses_default_msvc_linkage` (asserting `.cargo/config.toml` and `scripts/verify_pe_imports.ps1` are absent and `.github/workflows/release.yml` does not reference `verify_pe_imports.ps1`).
     - Move `test_generate_sha256sums_script_outputs_hashes_with_filenames` into a standalone `#[cfg(windows)] mod release_script_tests` so it stays active.
   - Run `cargo test --test window_launch_tests` to verify RED failure.
   - Remove `.cargo/config.toml`, remove `scripts/verify_pe_imports.ps1`, and remove the `Verify Static CRT PE Imports` step from `.github/workflows/release.yml`.
   - Run `cargo test --test window_launch_tests` to verify GREEN.

2. **Task 2 (TDD Red -> Green): Upgrade `packaging/installer.iss` with Safe `vc_redist.x64.exe` Bootstrapper**:
   - Extend `test_installer_iss_metadata_and_webview2_bootstrapper` in `tests/window_launch_tests.rs` to assert:
     - `ArchitecturesAllowed=x64compatible` and `PrivilegesRequired=admin`
     - `vcruntime140.dll`, `vcruntime140_1.dll`, `SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64`
     - `https://aka.ms/vs/17/release/vc_redist.x64.exe` and `vc_redist.x64.exe`
     - `CurStepChanged`, `ssInstall` (prior `HKCU` uninstall cleanup and `vc_redist.x64.exe` `Exec` with `/install /quiet /norestart`, exit codes `0`, `1638`, `3010` prior to `NeedRestart`), `NeedRestart`, `ShouldLaunchAfterInstall`
     - Separate `VCRedistDownloadPage` and `WebView2DownloadPage` with `AbortedByUser` resetting `Result := False`
   - Run `cargo test --test window_launch_tests` to verify RED failure.
   - Implement the upgraded `packaging/installer.iss` (keeping `WebView2` non-fatal fallback intact while blocking setup continuation on `vc_redist.x64.exe` download failure/abort and blocking post-install launch on installation failure).
   - Run `cargo test --test window_launch_tests` to verify GREEN.

3. **Task 3: Version Bump (`1.0.2`) & Portable Prerequisite Docs**:
   - Update `Cargo.toml`, `Cargo.lock`, `packaging/installer.iss`, `README.md`, `README.en.md`, and `CHANGELOG.md` (`## [1.0.2] - 2026-12-03`).
   - Document in `README.md` and `README.en.md` that `TypingTutor-Setup.exe` installs missing VC++ 2015–2022 (x64) and WebView2 runtimes automatically, while the Portable ZIP requires Microsoft Visual C++ 2015–2022 Redistributable (x64) (`https://aka.ms/vs/17/release/vc_redist.x64.exe`) on clean Windows machines.

4. **Task 4: Full Verification, Security Scan, Clean Handoff & `v1.0.2` Release**:
   - Run `cargo clippy --all-targets -- -D warnings`, `cargo test --all-targets`, `node --test tests/js/*.test.js`, `cargo build --release`, and `npx --yes ecc-agentshield scan --path .`.
   - Update `feature_list.json` (`GAP-28` -> `"passing"`), `progress.md`, and `session-handoff.md`.
   - Re-run `rebranding_tests`, `ui_integration_tests`, `window_launch_tests`.
   - Commit, merge to `main`, tag `v1.0.2`, push `origin main --tags`, and verify GitHub Actions `CI` and `Release` runs complete cleanly.
