# `SHA256SUMS.txt` Filename Fix & `v1.0.1` Release Preparation Plan

**Goal:** Fix `SHA256SUMS.txt` checksum generation so every line outputs `<sha256>  <filename>` instead of blank filenames, bump release metadata to `1.0.1`, verify all gates, merge to `main`, and publish tag `v1.0.1` on GitHub.

## Tasks
1. **TDD Red -> Green (`scripts/generate_sha256sums.ps1` + `tests/window_launch_tests.rs` + `.github/workflows/release.yml`)**:
   - Add `test_generate_sha256sums_script_outputs_hashes_with_filenames` in `tests/window_launch_tests.rs` running `scripts/generate_sha256sums.ps1` against a temporary directory containing sample artifacts and an existing `SHA256SUMS.txt`, asserting exact `<64-hex>  <filename>` lines sorted alphabetically with LF endings, excluding `SHA256SUMS.txt`, and asserting `.github/workflows/release.yml` invokes `./scripts/generate_sha256sums.ps1 -Directory dist` without the broken `Get-FileHash ... $_.Name` expression.
   - Verify RED failure, implement `scripts/generate_sha256sums.ps1`, wire it into `.github/workflows/release.yml`, and verify GREEN.
2. **Version Bump to `1.0.1`**:
   - Update `Cargo.toml`, `packaging/installer.iss`, `README.md`, `README.en.md`, and `CHANGELOG.md` (`## [1.0.1] - 2026-12-03`).
3. **Full Verification, AgentShield & Release Push**:
   - Run `cargo clippy --all-targets -- -D warnings`, `cargo test --all-targets`, `node --test tests/js/*.test.js`, `cargo build --release`, `scripts/verify_pe_imports.ps1`, and `npx --yes ecc-agentshield scan --path .`.
   - Finalize `feature_list.json`, `progress.md`, and `session-handoff.md`.
   - Commit, merge `feature/gap-26-static-crt` into `main`, create annotated tag `v1.0.1`, and push `main` + `v1.0.1` to `origin`.
