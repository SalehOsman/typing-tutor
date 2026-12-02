# Session Handoff — `v1.0.1` Released (`GAP-26` + `GAP-27` Complete)

## Branch & Release Status
- **Git Branch**: Merged into `main` from `feature/gap-26-static-crt` and tagged `v1.0.1` (`Typing Tutor v1.0.1`).
- **All Backlog Features Passing**: Every item in [`feature_list.json`](feature_list.json) (`FEAT-01`..`FEAT-47`, `GAP-01`..`GAP-27`, `CUR-01`..`CUR-05`) is marked `"passing"` with zero `"active"` or `"not-started"` rows remaining.

---

## `GAP-26` & `GAP-27` Summary (`v1.0.1`)
1. **Static CRT (`+crt-static`) for Windows Installer & Portable Releases ([`.cargo/config.toml`](.cargo/config.toml))**:
   - Enabled `rustflags = ["-C", "target-feature=+crt-static"]` strictly under `[target.'cfg(all(windows, target_env = "msvc"))']`, removing `VCRUNTIME140.dll`, `VCRUNTIME140_1.dll`, and dynamic UCRT `api-ms-win-crt-*.dll` dependencies from `typing-tutor.exe` across both the Inno Setup installer and Portable ZIP without admin elevation.
2. **PE Import Gate ([`scripts/verify_pe_imports.ps1`](scripts/verify_pe_imports.ps1) & [`tests/window_launch_tests.rs`](tests/window_launch_tests.rs))**:
   - Added pure-Rust PE32/PE32+ Import Directory tests and a post-build `Verify Static CRT PE Imports` gate in [`.github/workflows/release.yml`](.github/workflows/release.yml).
3. **`SHA256SUMS.txt` Filename Fix ([`scripts/generate_sha256sums.ps1`](scripts/generate_sha256sums.ps1))**:
   - Replaced broken `Get-FileHash ... $($_.Name)` in `.github/workflows/release.yml` with `scripts/generate_sha256sums.ps1`, emitting sorted `<sha256>  <filename>` entries with LF line endings and verified by `test_generate_sha256sums_script_outputs_hashes_with_filenames`.
4. **Version `1.0.1` Metadata**:
   - Bumped [`Cargo.toml`](Cargo.toml), [`Cargo.lock`](Cargo.lock), [`packaging/installer.iss`](packaging/installer.iss), [`README.md`](README.md), [`README.en.md`](README.en.md), and [`CHANGELOG.md`](CHANGELOG.md) to `1.0.1`.

---

## Final Verification Table

| Check / Command | Scope | Result | Status |
|---|---|---|---|
| `cargo clippy --all-targets -- -D warnings` | Rust crate & all test targets | `0 errors, 0 warnings` | PASS |
| `cargo test --all-targets` | All `29` Rust test targets (`202` tests total) | `202 passed, 0 failed` | PASS |
| `node --test tests/js/*.test.js` | All active JavaScript test files | `317 passed, 0 failed` (`9370.25ms`) | PASS |
| `cargo build --release` | Release desktop executable | `1m 05s` (`target/release/typing-tutor.exe`, `5,319,168` bytes) | PASS |
| `scripts/verify_pe_imports.ps1 -Path target\release\typing-tutor.exe` | Release binary PE Import Directory | `18` OS DLLs, `kernel32.dll` present, `0` forbidden VC++/WebView2 DLLs | PASS |
| `npx --yes ecc-agentshield scan --path .` | Security & configuration audit | `Grade A (100/100)`, `0` findings | PASS |
