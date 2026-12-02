# Changelog

All notable changes to **Typing Tutor (مدرب الطباعة)** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.2] - 2026-12-03

### Changed
- **Dynamic MSVC CRT Linkage:** Removed `.cargo/config.toml` (`+crt-static`), `scripts/verify_pe_imports.ps1`, and the static-CRT PE import check in [`.github/workflows/release.yml`](.github/workflows/release.yml) to restore `v1.0.0` dynamic MSVC CRT linkage and avoid the `Trojan:Win32/Bearfoos.B!ml` Microsoft Defender false positive observed on static-CRT builds.
- **Installer VC++ Bootstrapper (`packaging/installer.iss`):** Configured `ArchitecturesAllowed=x64compatible`, `PrivilegesRequired=admin`, legacy per-user uninstall cleanup, combined file and registry detection for VC++ 2015–2022 (x64), and automatic `vc_redist.x64.exe` download/install with explicit exit-code (`0`/`1638`/`3010`) and download failure handling.
- **Portable ZIP Prerequisite Docs:** Documented the Microsoft Visual C++ 2015–2022 Redistributable (x64) prerequisite for Portable ZIP users in [`README.md`](README.md) and [`README.en.md`](README.en.md).

## [1.0.1] - 2026-12-03

### Fixed
- **Standalone Windows CRT Linkage (`+crt-static`):** Configured static C Runtime linkage in [`.cargo/config.toml`](.cargo/config.toml) for Windows MSVC targets, eliminating dynamic Microsoft Visual C++ Redistributable (`VCRUNTIME140.dll` / `VCRUNTIME140_1.dll`) dependencies from `typing-tutor.exe` across both the Windows Installer and Portable ZIP builds.
- **Release & CI PE Import Verification:** Added pure-Rust PE Import Directory tests in [`tests/window_launch_tests.rs`](tests/window_launch_tests.rs) and a post-build [`scripts/verify_pe_imports.ps1`](scripts/verify_pe_imports.ps1) gate in [`.github/workflows/release.yml`](.github/workflows/release.yml).
- **Release Checksum Filenames (`SHA256SUMS.txt`):** Replaced the inline `Get-FileHash` expression (`$_.Name`) in [`.github/workflows/release.yml`](.github/workflows/release.yml) with [`scripts/generate_sha256sums.ps1`](scripts/generate_sha256sums.ps1) so every entry in `SHA256SUMS.txt` prints `<sha256>  <filename>` with LF line endings.

## [1.0.0] - 2026-11-30

### Added
- **Desktop & Browser Architecture:** Windows Fluent UI desktop application powered by Rust (`tao` / `wry` WebView2 + `rust-embed` embedded assets) with automatic **Universal Browser Mode** (`--browser` / `--web`) fallback secured by per-session random CSRF tokens (`X-TT-Token`) on localhost.
- **Structured 22-Lesson × 5-Exercise Curriculum (AR & EN):** `22` Arabic lessons and `22` English lessons (`110` simplified exercises per language / `220` total) across `7` units, featuring a single-open accordion dropdown (`X/5` tracking), sequential exercise progression, and lesson completion gating at `95%` accuracy across all `5` exercises.
- **Dedicated Right-Hand Numpad Unit (Lessons 19–21):** Progressive training on numeric keypad keys (`4–6`, `7–9 / 1–3 / 0`, `. + - * /`) with a visual `#numpad-view` keypad guide, right-hand finger mapping, top-row laptop fallback, and `NumLock` warning indicator.
- **Assessments, Articles, Dictation & Words War:** Comprehensive curriculum assessments (`AR` & `EN`), timed speed tests (`open`, `1m`, `2m`, `3m`, `5m`), `80` bilingual built-in practice articles (`40` AR + `40` EN) plus custom articles, Dictation studio with `2` built-in AI-generated audio samples (`CC0 1.0`), custom audio upload (`MP3`/`WAV`/`OGG`/`WebM`/`M4A`), and in-app microphone recording, plus the **Words War** game (`3` tiers + adaptive lesson words).
- **Analytics, Multi-User Profiles & A4 Portrait Certificates:** Multi-trainee profile management, daily WPM/accuracy trend analytics, weak-key detection, and printable **A4 Portrait** certificates (`@page { size: A4 portrait; }`).
- **Storage, Portable Mode & Packaging:** Atomic profile & dictation persistence under `%APPDATA%\TypingTutor` with `%LOCALAPPDATA%\TypingTutor\WebView2` cache separation, **Portable Mode** activated by placing `portable.txt` next to `typing-tutor.exe` (`<exe_dir>\data`), and an Inno Setup 6 Windows installer (`packaging/installer.iss`) with WebView2 Runtime detection and Evergreen Bootstrapper fallback.
- **Explicit Asset Licensing:** SIL Open Font License 1.1 (`assets/ui/fonts/OFL.txt`) covering bundled Google Fonts (`Almarai`, `Amiri`, `Cairo`, `Tajawal`), CC0 1.0 declarations for AI-generated sound effects and dictation samples, and unified [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).
