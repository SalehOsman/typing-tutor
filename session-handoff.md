# Session Handoff — `v1.0.2` Released (`GAP-28` Complete)

## Branch & Release Status
- **Git Branch**: Merged into `main` from `feature/gap-28-installer-vcredist` and tagged `v1.0.2` (`Typing Tutor v1.0.2`).
- **All Backlog Features Passing**: Every item in [`feature_list.json`](feature_list.json) (`FEAT-01`..`FEAT-47`, `GAP-01`..`GAP-28`, `CUR-01`..`CUR-05`) is marked `"passing"` with zero `"active"` or `"not-started"` rows remaining.

---

## `GAP-28` Summary (`v1.0.2`)
1. **Dynamic MSVC CRT Restoration (`v1.0.0` Binary Parity)**:
   - Removed `.cargo/config.toml` (`+crt-static`), `scripts/verify_pe_imports.ps1`, and the static-CRT PE import check in [`.github/workflows/release.yml`](.github/workflows/release.yml) so `typing-tutor.exe` returns to `v1.0.0` dynamic MSVC CRT linkage (`5,207,040` bytes), avoiding the `Trojan:Win32/Bearfoos.B!ml` Microsoft Defender false positive observed on static-CRT builds while preserving [`scripts/generate_sha256sums.ps1`](scripts/generate_sha256sums.ps1).
2. **Hardened Installer VC++ Bootstrapper ([`packaging/installer.iss`](packaging/installer.iss))**:
   - Set `ArchitecturesAllowed=x64compatible` and `PrivilegesRequired=admin`.
   - Added `UninstallLegacyPerUserInstall` in `CurStepChanged(ssInstall)` to clean up prior `v1.0.0`/`v1.0.1` `HKCU` installs silently (`/VERYSILENT /NORESTART /SUPPRESSMSGBOXES`).
   - Added `IsVCRedistInstalled` (requiring `{sys}\vcruntime140.dll`, `{sys}\vcruntime140_1.dll`, and `HKLM` `VC\Runtimes\x64` `Installed = 1` & `>= 14.28`), independent `VCRedistDownloadPage` (fatal on abort/offline error) and `WebView2DownloadPage` (non-fatal browser fallback), and `CurStepChanged(ssInstall)` `Exec` of `vc_redist.x64.exe /install /quiet /norestart` handling exit codes `0`, `1638`, and `3010` (`NeedRestart` + `ShouldLaunchAfterInstall`).
3. **Portable Prerequisite Docs & Tests (`1.0.2`)**:
   - Updated [`Cargo.toml`](Cargo.toml), [`Cargo.lock`](Cargo.lock), [`README.md`](README.md), [`README.en.md`](README.en.md), [`CHANGELOG.md`](CHANGELOG.md), and [`tests/window_launch_tests.rs`](tests/window_launch_tests.rs).

---

## Final Verification Table

| Check / Command | Scope | Result | Status |
|---|---|---|---|
| `cargo clippy --all-targets -- -D warnings` | Rust crate & all test targets | `0 errors, 0 warnings` | PASS |
| `cargo test --all-targets` | All `29` Rust test targets (`200` tests total) | `200 passed, 0 failed` | PASS |
| `node --test tests/js/*.test.js` | All active JavaScript test files | `317 passed, 0 failed` (`10557.81ms`) | PASS |
| `cargo build --release` | Release desktop executable | `1m 08s` (`target/release/typing-tutor.exe`, `5,207,040` bytes) | PASS |
| `npx --yes ecc-agentshield scan --path .` | Security & configuration audit | `Grade A (100/100)`, `0` findings | PASS |
