# Session Handoff — FEAT-46 (v1.0.0 Release Preparation Complete)

## Branch & Release Status
- **Git Branch**: `main`
- **Release Tag**: `v1.0.0` (Tagged on `main` at `HEAD`)
- **Repository State**: Clean, all tests passing (100%), AgentShield Grade A.

## Summary of Delivered Work (FEAT-46)

### 1. Dead Code & Ghost Binaries Cleanup
- Deleted empty stub `src/audio/mod.rs` and removed `pub mod audio;` from `src/lib.rs`.
- Removed root ghost binaries `typing-tutor.locked.exe` and `typing-tutor.exe`.

### 2. File Restructuring & Path Alignment
- Moved Inno Setup script to `packaging/installer.iss` with `SourceDir=..` and `OutputDir=dist`, cleanly compiling the installer to `dist/TypingTutor-Setup.exe`.
- Moved icon generator to `scripts/generate_icon.ps1` with parent repo root resolution (`Split-Path -Parent $PSScriptRoot`).
- Updated `run.bat` with argument forwarding `%*` to launch `target/release/typing-tutor.exe`.
- Updated `README.md` and `tests/rebranding_tests.rs` path references.

### 3. Git Hygiene & Artifacts Exclusion
- Excluded internal AI agent scaffolding `/.maestro/` from git tracking (73 files untracked) in `.gitignore`.
- Pruned 20 merged local branches (`feature/FEAT-13` through `feature/FEAT-33`). Only `* main` remains.

### 4. Cargo v1.0.0 & Release Profile Optimizations
- Bumped `Cargo.toml` version to `1.0.0`.
- Added standard open-source metadata (authors, description, license = MIT, keywords, categories).
- Added `[profile.release]` with `opt-level = 3`, `lto = true`, `codegen-units = 1`, `panic = "abort"`, and `strip = true`.
- Release executable size reduced from 5.50 MB to 4.93 MB.

### 5. Open Source Governance
- Added `LICENSE` (MIT License).
- Added `CHANGELOG.md` documenting v1.0.0 release highlights.
- Added `CONTRIBUTING.md` with developer setup and testing guidelines.

### 6. Automated GitHub Actions Workflows
- `.github/workflows/ci.yml`: Automated CI running on push/PR for `cargo test --all-targets` and `node --test tests/js`.
- `.github/workflows/release.yml`: Automated release pipeline triggered on `v*` tag push, compiling `target/release/typing-tutor.exe`, building Inno Setup installer, packaging `TypingTutor-v1.0.0-Portable.zip`, generating GNU `SHA256SUMS.txt`, and publishing release assets.

## Verification & Health
- **Rust Backend**: 32/32 test suites passed (`cargo test --all-targets`: 172 passed, 0 failed).
- **JS Unit Tests**: 282 unit tests passed (`node --test tests/js/*.test.js`: 282 passed, 0 failed).
- **Clippy**: `cargo clippy --all-targets` clean (0 errors, 0 new warnings).
- **Release Binary**: `target/release/typing-tutor.exe` built and verified via CDP against real WebView2.

## How to try it (FEAT-47 Review Fixes A)
1. **Launch the application in an isolated environment**:
   ```powershell
   $env:APPDATA = "$env:TEMP\TypingTutorManualTest\AppData\Roaming"
   $env:LOCALAPPDATA = "$env:TEMP\TypingTutorManualTest\AppData\Local"
   New-Item -ItemType Directory -Force -Path $env:APPDATA | Out-Null
   .\target\release\typing-tutor.exe
   ```
2. **Verify Startup Profile Selector (A1)**:
   - On startup, the "من سيتدرب الآن؟" / "Who is training now?" profile selector appears even on a fresh single-trainee installation.
   - The default trainee card is preselected.
   - Press <kbd>Enter</kbd> to confirm into the `#resume-card`.
3. **Verify Resume Card & Tally (A5, A9)**:
   - Note the greeting matches the header name ("Trainee" in English UI, "المتدرب" in Arabic UI).
   - Note the progress tally displays `0 of 20 lessons (0%)` (with exactly one `%` sign).
4. **Verify Onboarding Guide Keystroke Isolation (A6)**:
   - On Lesson 0, click to open or view the illustrated onboarding guide (`#modal-intro-guide`).
   - Try typing letters on the keyboard (e.g. <kbd>ب</kbd>, <kbd>f</kbd>, <kbd>Backspace</kbd>). Notice that no keys reach the exercise behind it: the timer stays strictly at `00:00` and errors stay `0`.
   - Press <kbd>Space</kbd> or <kbd>Enter</kbd> to dismiss the guide. Typing now proceeds normally.
5. **Verify 95% Accuracy Pass Rule (A2)**:
   - Finish Lesson 00 with accuracy below 95% (e.g. ~84%). The completion bar and modal clearly state retry guidance, and the lesson is NOT marked completed in the dropdown or profiles.
   - Finish a lesson with accuracy $\ge 95\%$. It passes immediately and shows a green checkmark.
6. **Verify English Training Startup (A4)**:
   - In the trainee menu, switch or create a trainee with English training language.
   - Restart the app and confirm the trainee: notice that English Lesson 00 (`f j`) is immediately loaded with LTR text direction and English keyboard layout.
