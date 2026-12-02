# Static CRT Linkage (`+crt-static`) for Windows Installer & Portable Releases Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate dynamic `VCRUNTIME140.dll` and `VCRUNTIME140_1.dll` runtime dependencies from `typing-tutor.exe` across both the Inno Setup installer (`TypingTutor-Setup.exe`) and Portable ZIP (`TypingTutor-v*-Portable.zip`) distributions.

**Architecture:** Configure Cargo in `.cargo/config.toml` with `-C target-feature=+crt-static` scoped strictly to Windows MSVC targets (`[target.'cfg(all(windows, target_env = "msvc"))']`). Because both `packaging/installer.iss` and `.github/workflows/release.yml` package `target/release/typing-tutor.exe`, statically linking the CRT (`libcmt.lib`, `libvcruntime.lib`, and `libucrt.lib`) inside `typing-tutor.exe` removes the Visual C++ Redistributable dependency across both distribution formats without requiring `vc_redist.x64.exe` elevation in the installer (while WebView2 continues to be handled by the installer bootstrapper or automatic browser fallback). Add a dependency-free Rust PE Import Directory (`IMAGE_IMPORT_DESCRIPTOR`) integration test in `tests/window_launch_tests.rs` plus a shared `scripts/verify_pe_imports.ps1` script invoked by `.github/workflows/release.yml` right after `cargo build --release` (and tested locally against `target/release/typing-tutor.exe`).

**Tech Stack:** Rust (`edition = "2024"`, MSVC toolchain), Cargo `.cargo/config.toml`, PowerShell PE32/PE32+ verifier (`scripts/verify_pe_imports.ps1`), GitHub Actions (`windows-latest`), Inno Setup 6 (`packaging/installer.iss`).

**Spec:** User-approved solution from Phase 1 architectural & YAGNI scrutiny (`GAP-26` in `feature_list.json`).

## Global Constraints

- Scope `.cargo/config.toml` strictly to `[target.'cfg(all(windows, target_env = "msvc"))']` so non-Windows and GNU toolchains are unaffected.
- Zero new Cargo crate dependencies in `Cargo.toml` or `Cargo.lock`.
- Do NOT modify `packaging/installer.iss` (`PrivilegesRequired=lowest` must remain intact without `vc_redist.x64.exe` elevation).
- Do NOT modify `.github/workflows/ci.yml` and do NOT set `env: RUSTFLAGS: ""` anywhere (an empty `RUSTFLAGS` env var in Cargo overrides and disables `.cargo/config.toml` `rustflags`). Clean GitHub-hosted runners + `cargo test --all-targets` running `test_windows_msvc_binary_has_no_vcruntime_dll_imports` catch any accidental `RUSTFLAGS` override.
- Preserve all invariants in `tests/window_launch_tests.rs` (`test_github_workflows_sha_pinned_and_version_parity`), including the exact literal two-line block `shell: bash` followed immediately by `        run: node --test tests/js/*.test.js` with no intervening lines.
- Do NOT bump `1.0.0` in `Cargo.toml` or `packaging/installer.iss`; document the fix under `## [Unreleased]` in `CHANGELOG.md` and note `v1.0.1` tagging steps in `session-handoff.md`.
- Remove stale local `dist/TypingTutor-Setup.exe` (gitignored, built 2026-11-08 without `+crt-static`).

## Review Focus

- `WebView2LoaderStatic.lib` (`webview2-com-sys 0.39.1`) or `proc-macro` DLLs failing to link or re-introducing `VCRUNTIME140*.dll` / `MSVCP140*.dll` under `+crt-static` -> verified by compiling full workspace (`cargo clippy --all-targets -- -D warnings`, `cargo test --all-targets`, `cargo build --release`) and inspecting PE Import Directory of both test and release binaries.
- `RUSTFLAGS` environment variable silently overriding `.cargo/config.toml` -> caught by `test_windows_msvc_binary_has_no_vcruntime_dll_imports` in `ci.yml` (`cargo test --all-targets`) and `scripts/verify_pe_imports.ps1` in `release.yml`.
- `imp_rva == 0` / `imp_size == 0` or `VirtualSize > SizeOfRawData` RVA edge cases in PE parsers -> pinned by explicit `imp_rva == 0 || imp_size == 0` handling, strict `(rva - va) < raw_size` bounds checks in `rva_to_offset`, and `test_windows_msvc_binary_has_no_vcruntime_dll_imports` exercising `parse_pe_imported_dlls` on the compiled test binary and requiring `kernel32.dll` so an empty list never passes vacuously.
- Release binary (`target/release/typing-tutor.exe` with `lto = true`, `strip = true`) diverging from `cargo test` debug binary -> pinned by executing `scripts/verify_pe_imports.ps1 -Path target\release\typing-tutor.exe` locally in Task 2 and in `.github/workflows/release.yml` before `iscc packaging/installer.iss`.
- Stale local `dist/TypingTutor-Setup.exe` built prior to `+crt-static` -> pinned by deleting stale untracked `dist/TypingTutor-Setup.exe` before handoff.

---

### Task 1: Add Dependency-Free PE Import Verification Tests & Enable `+crt-static`

**Files:**
- Create: `.cargo/config.toml`
- Modify: `tests/window_launch_tests.rs`

**Interfaces:**
- Consumes: `std::env::current_exe()`, `std::fs::read`, `std::path::Path`
- Produces (inside `#[cfg(all(windows, target_env = "msvc"))]` module/items in `tests/window_launch_tests.rs`):
  - `fn parse_pe_imported_dlls(bytes: &[u8]) -> Result<Vec<String>, String>`
  - `fn test_windows_msvc_binary_has_no_vcruntime_dll_imports()`
  - `fn test_cargo_config_enables_static_crt_for_windows_msvc()`

**Pinned PE Parsing Specification for `parse_pe_imported_dlls`:**
1. Validate `bytes.len() >= 0x40` and `&bytes[0..2] == b"MZ"`.
2. Read `pe_off = u32::from_le_bytes(...) as usize` at `0x3c`; validate `pe_off + 24 <= bytes.len()` and `&bytes[pe_off..pe_off + 4] == b"PE\0\0"`.
3. Read COFF header fields: `num_sections` (`u16` at `pe_off + 6`), `opt_size` (`u16` at `pe_off + 20`) as `usize`; validate `opt_off = pe_off + 24`, `opt_off + opt_size <= bytes.len()`.
4. Read `magic` (`u16` at `opt_off`):
   - `0x20b` (PE32+): require `opt_size >= 128`; `num_rvas_off = opt_off + 108`, `import_dd_off = opt_off + 120`.
   - `0x10b` (PE32): require `opt_size >= 112`; `num_rvas_off = opt_off + 92`, `import_dd_off = opt_off + 104`.
   - Any other magic: return `Err(...)`.
5. Read `num_rvas` (`u32` at `num_rvas_off`). If `num_rvas < 2`, return `Ok(Vec::new())`.
6. Read `imp_rva` (`u32` at `import_dd_off`) and `imp_size` (`u32` at `import_dd_off + 4`). If `imp_rva == 0 || imp_size == 0`, return `Ok(Vec::new())`.
7. Parse `num_sections` 40-byte section headers starting at `sec_off = opt_off + opt_size` (validate `sec_off + num_sections * 40 <= bytes.len()`), capturing `(virtual_address: u32, raw_size: u32, raw_ptr: u32)` from offsets `+12`, `+16`, `+20`.
8. Helper `rva_to_offset(rva: u32) -> Option<usize>`: find section where `rva >= va && (rva - va) < raw_size`, compute `off = raw_ptr as usize + (rva - va) as usize`, return `Some(off)` only if `off < bytes.len()`.
9. Map `imp_off = rva_to_offset(imp_rva)?`, set `imp_end = imp_off.saturating_add(imp_size as usize).min(bytes.len())`. Loop in 20-byte `IMAGE_IMPORT_DESCRIPTOR` steps while `desc_off + 20 <= imp_end`:
   - Read `name_rva` (`u32` at `desc_off + 12`). Break when `name_rva == 0` (also stop if all 5 fields are 0).
   - Map `name_off = rva_to_offset(name_rva)?`, find NUL byte in `bytes[name_off..]`, decode ASCII/UTF-8 lossy, push `.to_ascii_lowercase()`.

- [ ] **Step 1: Write failing tests in `tests/window_launch_tests.rs`**

Add `parse_pe_imported_dlls`, `test_windows_msvc_binary_has_no_vcruntime_dll_imports`, and `test_cargo_config_enables_static_crt_for_windows_msvc` (asserting `kernel32.dll` is present, forbidding any DLL starting with `vcruntime140`, `msvcp140`, `concrt140`, `vccorlib140`, or equal to `webview2loader.dll`, and asserting `.cargo/config.toml` has `[target.'cfg(all(windows, target_env = "msvc"))']` and `"+crt-static"` / `target-feature=+crt-static`).

- [ ] **Step 2: Run test to verify RED failure**

Run: `cargo test --test window_launch_tests`
Expected: FAIL on both new tests (`vcruntime140.dll` / `vcruntime140_1.dll` imported; `.cargo/config.toml` missing).

- [ ] **Step 3: Create `.cargo/config.toml`**

Write `.cargo/config.toml`:
```toml
[target.'cfg(all(windows, target_env = "msvc"))']
rustflags = ["-C", "target-feature=+crt-static"]
```

- [ ] **Step 4: Run `cargo test --test window_launch_tests` to verify GREEN**

Run: `cargo test --test window_launch_tests`
Expected: PASS (all tests in `window_launch_tests` green).

- [ ] **Step 5: Verify full baseline suite and Clippy**

Run:
- `cargo clippy --all-targets -- -D warnings`
- `cargo test --all-targets`
- `node --test tests/js/*.test.js`
Expected: 0 Clippy errors/warnings, 100% Rust and Node.js tests passing.

---

### Task 2: Release PE Import Gate Script (`scripts/verify_pe_imports.ps1`), Release Workflow Integration & `CHANGELOG.md`

**Files:**
- Create: `scripts/verify_pe_imports.ps1`
- Modify: `.github/workflows/release.yml`
- Modify: `tests/window_launch_tests.rs`
- Modify: `CHANGELOG.md`
- Remove: stale untracked `dist/TypingTutor-Setup.exe`

**Interfaces:**
- Produces:
  - `scripts/verify_pe_imports.ps1 -Path <exe_path>` (exits 0 on clean PE32/PE32+ with `kernel32.dll` and zero forbidden runtime DLLs; throws / exits non-zero on missing file, invalid PE, missing `kernel32.dll`, or any DLL matching `^(vcruntime140|msvcp140|concrt140|vccorlib140|webview2loader\.dll)`).
  - `test_release_workflow_verifies_static_crt_pe_imports` in `tests/window_launch_tests.rs`.

- [ ] **Step 1: Add `test_release_workflow_verifies_static_crt_pe_imports` in `tests/window_launch_tests.rs` (RED)**

Assert that `.github/workflows/release.yml`:
1. Invokes `scripts/verify_pe_imports.ps1` against `target\release\typing-tutor.exe`.
2. Orders the steps strictly: `Compile Release Binary` < `scripts/verify_pe_imports.ps1` < `Compile Windows Installer` (`iscc packaging/installer.iss`) < `Package Portable ZIP`.
3. Does not contain `RUSTFLAGS:` anywhere in `.github/workflows/release.yml` or `.github/workflows/ci.yml`.
4. Also assert `scripts/verify_pe_imports.ps1` exists and checks `vcruntime140`, `msvcp140`, `concrt140`, `vccorlib140`, `webview2loader`, and `kernel32.dll`.

Run: `cargo test --test window_launch_tests`
Expected: FAIL (`scripts/verify_pe_imports.ps1` missing and `release.yml` does not invoke it yet).

- [ ] **Step 2: Create `scripts/verify_pe_imports.ps1` and wire it into `.github/workflows/release.yml`**

1. Create `scripts/verify_pe_imports.ps1` enforcing equivalent PE32/PE32+ Import Directory bounds, `kernel32.dll` presence, and forbidden-DLL checks as `parse_pe_imported_dlls` (throwing directly on missing/empty Import Directories).
2. Add step in `.github/workflows/release.yml` immediately after `Compile Release Binary`:
```yaml
      - name: Verify Static CRT PE Imports
        shell: powershell
        run: ./scripts/verify_pe_imports.ps1 -Path target\release\typing-tutor.exe
```
   Preserve all existing lines in `.github/workflows/release.yml` (especially `shell: bash\n        run: node --test tests/js/*.test.js`).

- [ ] **Step 3: Run `cargo test --test window_launch_tests` to verify GREEN**

Run: `cargo test --test window_launch_tests`
Expected: PASS.

- [ ] **Step 4: Build release binary, verify locally with `scripts/verify_pe_imports.ps1`, and clean stale `dist/`**

1. Run: `cargo build --release`
2. Run: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/verify_pe_imports.ps1 -Path target\release\typing-tutor.exe`
   Expected: Prints imported DLL list including `kernel32.dll`, confirms zero `vcruntime140*` / `msvcp140*` / `concrt140*` / `vccorlib140*` / `webview2loader.dll` imports, exits 0.
3. Check `(Get-Item target/release/typing-tutor.exe).Length` and delete stale `dist/TypingTutor-Setup.exe` if present.

- [ ] **Step 5: Update `CHANGELOG.md` (`## [Unreleased]`)**

Add `## [Unreleased]` above `## [1.0.0] - 2026-11-30` documenting static CRT linkage (`+crt-static`) across both installer and portable releases, plus the release PE import verification gate.

---

### Task 3: Phase 4 Verification, Code Review, AgentShield Gate & Clean Handoff

**Files:**
- Modify: `feature_list.json` (`GAP-26` -> `"passing"` with concrete evidence)
- Modify: `progress.md`
- Modify: `session-handoff.md`

- [ ] **Step 1: Run full verification suite after all edits**

Run:
- `cargo clippy --all-targets -- -D warnings`
- `cargo test --all-targets`
- `node --test tests/js/*.test.js`
- `cargo build --release`
- `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/verify_pe_imports.ps1 -Path target\release\typing-tutor.exe`
- `npx --yes ecc-agentshield scan --path .`

- [ ] **Step 2: Deep codebase review & documentation polish**

Invoke `egm-codebase-details` and `egm-style` (plus `requesting-code-review` checks) against the branch diff (`main..HEAD`).

- [ ] **Step 3: Finalize `feature_list.json`, `progress.md`, and `session-handoff.md`**

Record observed outputs in `feature_list.json` (`GAP-26` `"passing"`), `progress.md`, and `session-handoff.md`, including exact instructions for merging `feature/gap-26-static-crt` into `main` and bumping/tagging `v1.0.1` when ready to publish a new GitHub Release.
