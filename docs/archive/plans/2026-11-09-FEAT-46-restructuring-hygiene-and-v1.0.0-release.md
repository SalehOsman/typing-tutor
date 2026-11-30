# FEAT-46: Project Restructuring, Dead Code Pruning, Hygiene, and v1.0.0 Release Preparation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clean, restructure, optimize, and package the Arabic Typing Tutor repository into an exemplary open-source project ready for its official v1.0.0 release on GitHub.

**Architecture:** Remove dead code (`src/audio/mod.rs`), isolate root ghost binaries, relocate scripts and packaging artifacts while correcting all relative path references (`SourceDir=..`, `OutputDir=dist`), add Cargo release optimizations (`lto`, `strip`, `panic = "abort"`), add MIT `LICENSE`, `CHANGELOG.md`, `CONTRIBUTING.md`, exclude internal agent scaffolding (`.maestro`), prune merged git branches, and introduce automated GitHub Actions for CI and Windows release packaging. Keep frontend `app.js` and `style.css` untouched to eliminate regression risks on the eve of release (deferring modularization to v1.1.0).

**Tech Stack:** Rust (Edition 2024, Cargo), WebView2 / Wry / Tao, Inno Setup 6+, GitHub Actions, PowerShell, Git.

**Spec:** Recommendations from `audit-project` Quad-Framework Audit, confirmed by `egm-design` (Hostile Design Critic), `egm-zoom-out` (Skeptical Architect), and `egm-implementation-readiness` (Technical Lead).

## Global Constraints

- Never break relative path references in scripts, Inno Setup installer, or rust-embed mappings.
- Preserve 100% test passing state across all 32 Rust integration suites and 93 Node.js unit tests.
- Maintain AgentShield Security Grade A (100/100) with zero secrets or insecure permissions.
- Do NOT refactor or split `assets/ui/app.js` or `assets/ui/style.css` in v1.0.0; preserve existing verified frontend runtime stability.
- All Inno Setup scripts must cleanly compile and output to `dist/TypingTutor-Setup.exe`.

## Review Focus

- Inno Setup path resolution: In `packaging/installer.iss`, pairing `SourceDir=..` with `OutputDir=dist` ensures the compiled installer is written directly to the repository root `dist/` directory.
- Atomic module removal: Deleting `src/audio/mod.rs` must simultaneously remove `pub mod audio;` from `src/lib.rs` to avoid compile errors.
- Script path resolution: Moving `generate_icon.ps1` to `scripts/` must resolve `$repoRoot` via `Split-Path -Parent $PSScriptRoot`.
- Git repository hygiene: Untrack `.maestro/` in git and add to `.gitignore` so internal AI prompts/reviews do not pollute the public repository.
- GitHub Actions CI/CD correctness: `release.yml` must include `permissions: contents: write`, add Inno Setup to `$env:GITHUB_PATH`, install via `choco install innosetup -y --no-progress`, and generate standard GNU-format checksums in `dist\SHA256SUMS.txt`.

---

### Task 1: Dead Code & Ghost Binaries Cleanup

**Files:**
- Modify: `src/lib.rs:1-8`
- Delete: `src/audio/mod.rs`
- Delete: `typing-tutor.locked.exe`
- Delete: `typing-tutor.exe` (from root; release binary lives in `target/release/`)

**Interfaces:**
- Consumes: None
- Produces: Cleaned Rust module graph without dead stubs, and clean workspace root.

- [ ] **Step 1: Update `src/lib.rs` and delete `src/audio/mod.rs`**
  In `src/lib.rs`, remove line 5 (`pub mod audio;`).
  The updated `src/lib.rs` must read:
  ```rust
  pub mod engine;
  pub mod model;
  pub mod assets;
  pub mod game;
  pub mod ui;
  pub mod storage;
  pub mod dictations;
  ```
  Delete the file `src/audio/mod.rs` and the directory `src/audio/`.

- [ ] **Step 2: Verify Rust compilation passes after module removal**
  Run: `cargo check`
  Expected: PASS with 0 errors.

- [ ] **Step 3: Remove root ghost binaries**
  Delete `typing-tutor.locked.exe` and `typing-tutor.exe` from the repository root.
  Verify `.gitignore` contains `*.exe`.

- [ ] **Step 4: Run test suite to verify no regressions**
  Run: `cargo test --all-targets`
  Expected: PASS with 0 failed tests.

- [ ] **Step 5: Commit changes**
  ```bash
  git add src/lib.rs .gitignore
  git rm src/audio/mod.rs
  git commit -m "chore: remove dead audio module and clean root ghost binaries"
  ```

---

### Task 2: File Restructuring & Path Realignment (Scripts & Packaging)

**Files:**
- Create/Move: `packaging/installer.iss` (relocated from `installer.iss`)
- Create/Move: `scripts/generate_icon.ps1` (relocated from `generate_icon.ps1`)
- Modify: `README.md` (update path references)
- Modify: `run.bat` (update to target `target\release\typing-tutor.exe` with CLI argument forwarding)

**Interfaces:**
- Consumes: Cargo release output in `target/release/typing-tutor.exe`
- Produces: Self-contained `packaging/` and `scripts/` directories with correct relative paths.

- [ ] **Step 1: Relocate and patch `installer.iss` into `packaging/installer.iss`**
  Move `installer.iss` to `packaging/installer.iss`.
  Update the `[Setup]` block to:
  ```iss
  [Setup]
  AppId={{1C553011-EED2-4F8F-81D1-072EE96F83A8}
  AppName={#MyAppName}
  AppVersion={#MyAppVersion}
  AppVerName={#MyAppName} {#MyAppVersion}
  AppPublisher={#MyAppPublisher}
  DefaultDirName={autopf}\TypingTutor
  DefaultGroupName={#MyAppName}
  AllowNoIcons=yes
  SourceDir=..
  OutputDir=dist
  OutputBaseFilename=TypingTutor-Setup
  SetupIconFile=assets\ui\app.ico
  Compression=lzma2/ultra64
  SolidCompression=yes
  WizardStyle=modern
  ArchitecturesInstallIn64BitMode=x64compatible
  PrivilegesRequired=lowest
  ```
  Update the `[Files]` block to reference the Cargo release output:
  ```iss
  [Files]
  Source: "target\release\typing-tutor.exe"; DestDir: "{app}"; Flags: ignoreversion
  Source: "assets\ui\app.ico"; DestDir: "{app}"; Flags: ignoreversion
  ```

- [ ] **Step 2: Relocate and patch `generate_icon.ps1` into `scripts/generate_icon.ps1`**
  Move `generate_icon.ps1` to `scripts/generate_icon.ps1`.
  Update line 9 to navigate to the parent repository root:
  ```powershell
  $repoRoot = Split-Path -Parent $PSScriptRoot
  if (-not $repoRoot) { $repoRoot = (Get-Location).Path }
  ```

- [ ] **Step 3: Update `run.bat` to launch release binary with argument forwarding**
  Update `run.bat` content:
  ```bat
  @echo off
  if exist "%~dp0target\release\typing-tutor.exe" (
      start "" "%~dp0target\release\typing-tutor.exe" %*
  ) else if exist "%~dp0typing-tutor.exe" (
      start "" "%~dp0typing-tutor.exe" %*
  ) else (
      echo Typing Tutor executable not found. Building release binary...
      cargo build --release
      start "" "%~dp0target\release\typing-tutor.exe" %*
  )
  ```

- [ ] **Step 4: Update `README.md` references**
  In `README.md`:
  - Update line 42 from `.\typing-tutor.exe` to `.\target\release\typing-tutor.exe` (or `.\run.bat`).
  - Update line 46 from `.\typing-tutor.exe --browser` to `.\run.bat --browser`.
  - In section `## 📦 التثبيت والتوزيع (Windows Installer)`, update the installer link from `installer.iss` to `packaging/installer.iss`.

- [ ] **Step 5: Verify icon script execution**
  Run: `powershell -ExecutionPolicy Bypass -File scripts/generate_icon.ps1`
  Expected: Generated icons successfully without path errors.

- [ ] **Step 6: Commit changes**
  ```bash
  git add packaging/installer.iss scripts/generate_icon.ps1 run.bat README.md
  git rm installer.iss generate_icon.ps1
  git commit -m "refactor(structure): relocate packaging and scripts to dedicated directories"
  ```

---

### Task 3: Git Hygiene & Internal Artifacts Exclusion

**Files:**
- Modify: `.gitignore`
- Prune: 20 stale merged local branches (`feature/FEAT-13` through `feature/FEAT-33`)
- Untrack: `.maestro/` from Git history tracking

**Interfaces:**
- Consumes: Existing git state
- Produces: Clean git index with only `main` branch and public source files.

- [ ] **Step 1: Update `.gitignore` to exclude `.maestro/`**
  In `.gitignore`, update the Maestro section to:
  ```gitignore
  # Maestro held-out runs, internal tasks, and agent scaffolding
  /.maestro/
  /_maestro_heldout/
  ```

- [ ] **Step 2: Untrack `.maestro/` from Git index**
  Run: `git rm -r --cached .maestro`
  Verify that `.maestro` files remain on disk locally but are untracked by git.

- [ ] **Step 3: Prune 20 stale merged local feature branches**
  Run PowerShell command to safely prune the 20 merged feature branches:
  ```powershell
  13..33 | ForEach-Object { $b = "feature/FEAT-$_"; if ($b -ne "feature/FEAT-20") { git branch -D $b 2>$null } }
  ```
  Verify with `git branch` that only `* main` remains.

- [ ] **Step 4: Commit `.gitignore` and untracked `.maestro`**
  ```bash
  git add .gitignore
  git commit -m "chore(git): exclude internal maestro agent scaffolding from repository tracking"
  ```

---

### Task 4: Cargo v1.0.0 Metadata & Release Profile Optimization

**Files:**
- Modify: `Cargo.toml`

**Interfaces:**
- Consumes: None
- Produces: Production-optimized compiler settings yielding smaller, faster executables.

- [ ] **Step 1: Update package metadata in `Cargo.toml`**
  Replace lines 1-6 in `Cargo.toml` with:
  ```toml
  [package]
  name = "typing-tutor"
  version = "1.0.0"
  edition = "2024"
  default-run = "typing-tutor"
  description = "Modern Arabic & English touch typing tutor with Windows 11 Fluent Design"
  authors = ["Typing Tutor Contributors"]
  license = "MIT"
  repository = "https://github.com/saleh-alghmdi/arabictyping"
  readme = "README.md"
  keywords = ["typing", "tutor", "arabic", "keyboard", "fluent"]
  categories = ["education", "gui"]
  ```

- [ ] **Step 2: Add `[profile.release]` optimizations in `Cargo.toml`**
  Append to `Cargo.toml`:
  ```toml
  [profile.release]
  opt-level = 3
  lto = true
  codegen-units = 1
  panic = "abort"
  strip = true
  ```

- [ ] **Step 3: Compile release binary with optimized profile**
  Run: `cargo build --release`
  Expected: Successful compilation, producing a lean, stripped `target\release\typing-tutor.exe`.

- [ ] **Step 4: Run full test suite on release configuration**
  Run: `cargo test --all-targets`
  Run: `node --test tests/js`
  Expected: All 32 Rust integration suites and 93 Node.js tests PASS.

- [ ] **Step 5: Commit changes**
  ```bash
  git add Cargo.toml Cargo.lock
  git commit -m "build: bump version to 1.0.0 and configure release optimizations (LTO, strip)"
  ```

---

### Task 5: Open Source Governance & Documentation

**Files:**
- Create: `LICENSE` (MIT License)
- Create: `CHANGELOG.md` (Complete record of v1.0.0 release)
- Create: `CONTRIBUTING.md` (Contributor guidelines and testing setup)

**Interfaces:**
- Consumes: Repository history from FEAT-01 through FEAT-45
- Produces: GitHub community health standards compliance.

- [ ] **Step 1: Create `LICENSE` (MIT)**
  Create `LICENSE` with the exact text:
  ```text
  MIT License

  Copyright (c) 2026 Typing Tutor Contributors

  Permission is hereby granted, free of charge, to any person obtaining a copy
  of this software and associated documentation files (the "Software"), to deal
  in the Software without restriction, including without limitation the rights
  to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
  copies of the Software, and to permit persons to whom the Software is
  furnished to do so, subject to the following conditions:

  The above copyright notice and this permission notice shall be included in all
  copies or substantial portions of the Software.

  THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
  IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
  FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
  AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
  LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
  OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
  SOFTWARE.
  ```

- [ ] **Step 2: Create `CHANGELOG.md`**
  Create `CHANGELOG.md` documenting v1.0.0:
  ```markdown
  # Changelog

  All notable changes to this project will be documented in this file.
  The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
  and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

  ## [1.0.0] - 2026-11-09

  ### Added
  - **Windows 11 Fluent UI**: Modern light/dark theme with dynamic font switcher (Cairo, Amiri, Almarai, Tajawal).
  - **Authentic Audio System**: Mechanical switches, vintage typewriter, soft keys, and spacebar sound samples.
  - **Illuminated Finger Dock**: Real-time vector SVG hands mapping keystrokes to exact fingers and shift keys.
  - **Comprehensive Curriculum**: 72 progressive bilingual lessons and tests (Arabic & English), with two-tier pacing (concise standard drills and intensive master drills).
  - **80 Practice Articles**: Cultural and scientific articles with custom article support.
  - **Dictation Audio Lab**: Audio recording via microphone and file playback with variable speeds.
  - **Words War Arcade**: 3-tier retro minigame with adaptive speeds and vocabulary filtering.
  - **A4 Landscape Certificates**: Full-page verifiable achievement certificates for lessons, stages, and courses.
  - **Universal Dual-Mode Architecture**: Native desktop execution via WebView2 with zero-configuration fallback to system web browsers.
  - **Multi-User Profile Manager**: Local persistent progress storage with atomic backups in `%APPDATA%\TypingTutor`.
  - **Single-Instance Application Mutex**: Windows mutex preventing concurrent multi-instance conflicts.
  - **In-App Project Support**: Voluntary donation modal with official Ko-fi link.
  ```

- [ ] **Step 3: Create `CONTRIBUTING.md`**
  Create `CONTRIBUTING.md`:
  ```markdown
  # Contributing to Typing Tutor

  Thank you for your interest in contributing to Typing Tutor!

  ## Prerequisites
  - **Rust**: Modern stable toolchain supporting Edition 2024 (Rust 1.85+) with MSVC C++ Build Tools.
  - **Node.js**: v18 or later for running JavaScript test suites.
  - **Inno Setup**: v6.0+ for building the Windows installer package.

  ## Development Setup
  1. Clone the repository:
     ```bash
     git clone https://github.com/saleh-alghmdi/arabictyping.git
     cd arabictyping
     ```
  2. Run the application in debug mode:
     ```bash
     cargo run
     ```

  ## Running Tests
  Before submitting any pull request, ensure all test suites pass:
  ```bash
  cargo test --all-targets
  node --test tests/js
  ```

  ## Security & Code Guidelines
  - Zero hardcoded credentials or API keys.
  - Preserve strict Content Security Policy (`CSP`) in `assets/ui/index.html`.
  - External links must route through OS default browser via native `ShellExecuteW`.
  ```

- [ ] **Step 4: Commit governance documentation**
  ```bash
  git add LICENSE CHANGELOG.md CONTRIBUTING.md
  git commit -m "docs: add MIT LICENSE, CHANGELOG, and CONTRIBUTING guide for v1.0.0"
  ```

---

### Task 6: GitHub Actions Workflows (CI & Automated Release)

**Files:**
- Create: `.github/workflows/ci.yml`
- Create: `.github/workflows/release.yml`

**Interfaces:**
- Consumes: GitHub Actions Windows runners (`windows-latest`)
- Produces: Automated verification on push/PR, and automated binary/installer release drafting on tag push.

- [ ] **Step 1: Create `.github/workflows/ci.yml`**
  Create `.github/workflows/ci.yml` with content:
  ```yaml
  name: CI

  on:
    push:
      branches: [ main ]
    pull_request:
      branches: [ main ]

  jobs:
    test:
      name: Verification Test Suite
      runs-on: windows-latest
      steps:
        - name: Checkout repository
          uses: actions/checkout@v4

        - name: Install Rust toolchain
          uses: dtolnay/rust-toolchain@stable

        - name: Setup Node.js
          uses: actions/setup-node@v4
          with:
            node-version: '20'

        - name: Cargo Check
          run: cargo check

        - name: Rust Integration Tests
          run: cargo test --all-targets

        - name: Node.js Unit Tests
          run: node --test tests/js
  ```

- [ ] **Step 2: Create `.github/workflows/release.yml`**
  Create `.github/workflows/release.yml` with content:
  ```yaml
  name: Release

  on:
    push:
      tags:
        - 'v*'

  permissions:
    contents: write

  jobs:
    publish-release:
      name: Build & Publish Release
      runs-on: windows-latest
      steps:
        - name: Checkout repository
          uses: actions/checkout@v4

        - name: Install Rust toolchain
          uses: dtolnay/rust-toolchain@stable

        - name: Setup Node.js
          uses: actions/setup-node@v4
          with:
            node-version: '20'

        - name: Install Inno Setup
          shell: powershell
          run: |
            choco install innosetup -y --no-progress
            "C:\Program Files (x86)\Inno Setup 6" | Out-File -FilePath $env:GITHUB_PATH -Encoding utf8 -Append

        - name: Compile Release Binary
          run: cargo build --release

        - name: Run Test Verification
          run: |
            cargo test --all-targets
            node --test tests/js

        - name: Compile Windows Installer
          run: iscc packaging/installer.iss

        - name: Package Portable ZIP
          shell: powershell
          run: |
            New-Item -ItemType Directory -Path dist -Force | Out-Null
            Compress-Archive -Path target\release\typing-tutor.exe, README.md, LICENSE -DestinationPath dist\TypingTutor-v1.0.0-Portable.zip -Force

        - name: Generate SHA256 Checksums
          shell: powershell
          run: |
            Get-ChildItem -Path dist -File | Where-Object { $_.Name -ne 'SHA256SUMS.txt' } | Get-FileHash -Algorithm SHA256 | ForEach-Object { "$($_.Hash.ToLower())  $($_.Name)" } | Out-File -FilePath dist\SHA256SUMS.txt -Encoding ascii

        - name: Publish GitHub Release
          uses: softprops/action-gh-release@v2
          with:
            files: dist/*
            draft: false
            prerelease: false
            generate_release_notes: true
  ```

- [ ] **Step 3: Commit workflows**
  ```bash
  git add .github/workflows/ci.yml .github/workflows/release.yml
  git commit -m "ci: configure automated CI and GitHub release packaging workflows"
  ```

---

### Task 7: Full Verification Gate & Git Tag v1.0.0

**Files:**
- Verify: Entire repository state

**Interfaces:**
- Consumes: All completed tasks
- Produces: Fully verified, tagged v1.0.0 repository ready for `git push`.

- [ ] **Step 1: Run complete automated test suite**
  Run: `cargo test --all-targets`
  Run: `node --test tests/js`
  Expected: 100% PASS across all suites.

- [ ] **Step 2: Run AgentShield security audit**
  Run: `npx --yes ecc-agentshield scan --path .`
  Expected: Grade A (100/100), 0 vulnerabilities, 0 hardcoded secrets.

- [ ] **Step 3: Verify clean git status**
  Run: `git status`
  Expected: Working tree clean, on branch `main`.

- [ ] **Step 4: Create official git release tag**
  Run: `git tag -a v1.0.0 -m "Typing Tutor v1.0.0 - Official First Release"`
  Verify with: `git tag`
