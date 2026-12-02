# Session Handoff — `GAP-26` Static CRT Linkage Complete (`feature/gap-26-static-crt`)

## Branch & Implementation Status
- **Git Branch**: `feature/gap-26-static-crt` (branched from `main` at `dd9528d`)
- **All Backlog Features Passing**: Every item in [`feature_list.json`](feature_list.json) (`FEAT-01`..`FEAT-47`, `GAP-01`..`GAP-26`, `CUR-01`..`CUR-05`) is marked `"passing"` with zero `"active"` or `"not-started"` rows remaining.
- **Blockers**: None locally (`iscc` Inno Setup compiler is not installed on the local workstation; Windows Installer and Portable ZIP release artifacts are built by `.github/workflows/release.yml` on tag push).

---

## `GAP-26` Summary — Static CRT (`+crt-static`) for Windows Installer & Portable Releases
1. **Static CRT Configuration ([`.cargo/config.toml`](.cargo/config.toml))**:
   - Enabled `rustflags = ["-C", "target-feature=+crt-static"]` strictly under `[target.'cfg(all(windows, target_env = "msvc"))']`.
   - Eliminates `VCRUNTIME140.dll`, `VCRUNTIME140_1.dll`, and dynamic UCRT `api-ms-win-crt-*.dll` dependencies from `typing-tutor.exe` in both the Inno Setup installer and Portable ZIP without requiring admin elevation (`PrivilegesRequired=lowest` in [`packaging/installer.iss`](packaging/installer.iss) stays intact).
2. **PE Import Regression Tests ([`tests/window_launch_tests.rs`](tests/window_launch_tests.rs))**:
   - Added pure-Rust PE32/PE32+ Import Directory parser `parse_pe_imported_dlls` and tests `test_windows_msvc_binary_has_no_vcruntime_dll_imports`, `test_cargo_config_enables_static_crt_for_windows_msvc`, and `test_release_workflow_verifies_static_crt_pe_imports`.
3. **Release Verification Gate ([`scripts/verify_pe_imports.ps1`](scripts/verify_pe_imports.ps1) & [`.github/workflows/release.yml`](.github/workflows/release.yml))**:
   - Added `scripts/verify_pe_imports.ps1` and wired `Verify Static CRT PE Imports` into `.github/workflows/release.yml` directly after `Compile Release Binary` and before `iscc packaging/installer.iss` and `Package Portable ZIP`.
4. **Cleanup & Docs**:
   - Removed stale pre-fix `dist/TypingTutor-Setup.exe`, recorded the change under `## [Unreleased]` in [`CHANGELOG.md`](CHANGELOG.md), and archived the plan to [`docs/archive/plans/2026-12-03-static-crt-portable-installer.md`](docs/archive/plans/2026-12-03-static-crt-portable-installer.md).

---

## Final Verification Table

| Check / Command | Scope | Result | Status |
|---|---|---|---|
| `cargo clippy --all-targets -- -D warnings` | Rust crate & all test targets | `0 errors, 0 warnings` | PASS |
| `cargo test --all-targets` | All `29` Rust test targets (`201` tests total) | `201 passed, 0 failed` | PASS |
| `node --test tests/js/*.test.js` | All active JavaScript test files | `317 passed, 0 failed` (`8861.83ms`) | PASS |
| `cargo build --release` | Release desktop executable | `1m 02s` (`target/release/typing-tutor.exe`, `5,319,168` bytes) | PASS |
| `scripts/verify_pe_imports.ps1 -Path target\release\typing-tutor.exe` | Release binary PE Import Directory | `18` Windows OS DLLs, `kernel32.dll` present, `0` forbidden VC++/WebView2 DLLs | PASS |
| `npx --yes ecc-agentshield scan --path .` | Security & configuration audit | `Grade A (100/100)`, `0` findings | PASS |

---

## Next Session / Release Steps
1. Review and merge `feature/gap-26-static-crt` into `main` (`git checkout main && git merge --no-ff feature/gap-26-static-crt`).
2. Because `v1.0.0` is already tagged on `origin`, when ready to publish a new GitHub Release (`v1.0.1`), bump `version = "1.0.1"` in [`Cargo.toml`](Cargo.toml), `#define MyAppVersion "1.0.1"` in [`packaging/installer.iss`](packaging/installer.iss), move `[Unreleased]` to `[1.0.1]` in [`CHANGELOG.md`](CHANGELOG.md) (and update download label in [`README.md`](README.md) / [`README.en.md`](README.en.md)), then tag and push `v1.0.1` so [`.github/workflows/release.yml`](.github/workflows/release.yml) builds the updated `TypingTutor-Setup.exe` and `TypingTutor-v1.0.1-Portable.zip`.
