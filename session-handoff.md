# Session Handoff — Project Backlog Complete (`CUR-01`..`CUR-05` + Content Safety + `GAP-24`..`GAP-25`)

## Branch & Implementation Status
- **Git Branch**: `feature/wave5-docs-portable-ci` (carries `feature/5-exercise-curriculum-numpad` `CUR-01`..`CUR-05` + `b53a887` content safety + Wave 5 `GAP-24`..`GAP-25`)
- **All Backlog Features Passing**: Every item in [`feature_list.json`](feature_list.json) (`FEAT-01`..`FEAT-47`, `GAP-01`..`GAP-25`, `CUR-01`..`CUR-05`) is marked `"passing"` with zero `"active"` or `"not-started"` rows remaining.
- **Blockers**: None locally (`iscc` Inno Setup compiler is not installed on the local workstation and runs inside Windows GitHub Actions `.github/workflows/release.yml`).

---

## Wave 5 Summary (`GAP-24` & `GAP-25`)

1. **`GAP-24` — Licensing, Documentation & Historical Archive (`6dd9f07`, `f55f51c` + audit fixes)**:
   - Added SIL Open Font License 1.1 + upstream copyright attributions for Google Fonts (`Almarai`, `Amiri`, `Cairo`, `Tajawal`) in [`assets/ui/fonts/OFL.txt`](assets/ui/fonts/OFL.txt).
   - Documented AI-generated project owner audio assets under CC0 1.0 Universal in [`assets/ui/sounds/README.md`](assets/ui/sounds/README.md), [`assets/ui/dictation-samples/README.md`](assets/ui/dictation-samples/README.md), and [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).
   - Updated [`LICENSE`](LICENSE), [`Cargo.toml`](Cargo.toml), and [`CONTRIBUTING.md`](CONTRIBUTING.md) with `Saleh Osman` and official repo URL `https://github.com/SalehOsman/typing-tutor`.
   - Rewrote bilingual [`README.md`](README.md) (`AR + EN`) and updated [`CHANGELOG.md`](CHANGELOG.md) accurately (`22` lessons × `5` exercises/language + Right-Hand Numpad `19–21`, `2` comprehensive tests + timed `open, 1, 2, 3, 5` min tests, `80` articles, `2` dictation samples + `MP3/WAV/OGG/WebM/M4A` & mic recording, `A4 Portrait` certificates, Windows SmartScreen guide, `%APPDATA%` / `%LOCALAPPDATA%` / `portable.txt` paths).
   - Archived superseded specs (`docs/curriculum-spec.md`, `docs/modern-fluent-ui-design.md`, `docs/multi-user-analytics-design.md`) and `2026-11-06..09` plans into [`docs/archive/`](docs/archive/).

2. **`GAP-25` — Portable Mode, Installer WebView2 Bootstrapper & SHA-Pinned CI/Release (`77833ee` + final commit)**:
   - Implemented `portable.txt` isolation (`<exe_dir>/data` for `profiles.json`, `dictations/`, `WebView2/`, `typing-tutor.log`, and `.browser_session.json`) in [`src/storage.rs`](src/storage.rs), [`src/ui/window.rs`](src/ui/window.rs), and [`src/ui/browser_server.rs`](src/ui/browser_server.rs).
   - Updated [`packaging/installer.iss`](packaging/installer.iss) with `Saleh Osman` publisher metadata, `LicenseFile=LICENSE`, `UninstallDisplayIcon={app}\app.ico`, HKLM/HKCU WebView2 Registry detection, stock Inno Setup 6 `CreateDownloadPage` Evergreen Bootstrapper download/install with non-fatal offline fallback and cancel guard.
   - SHA-pinned all external actions in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) and [`.github/workflows/release.yml`](.github/workflows/release.yml) (`actions/checkout` v4.4.0, `dtolnay/rust-toolchain` master + `toolchain: stable` + `clippy`, `actions/setup-node` v4.4.0, `softprops/action-gh-release` v3.0.5), enforced least-privilege `permissions`, fixed `node --test tests/js/*.test.js` with `shell: bash`, added version/tag parity validation, and staged `portable.txt` inside portable ZIPs.
   - Boxed `PersistenceCommand::Save(Box<ProfileStore>)` in [`src/ui/ipc.rs`](src/ui/ipc.rs) to clear Clippy `large_enum_variant` cleanly.

---

## Final Verification Table (After Final Code & Doc Edits)

| Check / Command | Scope | Result | Status |
|---|---|---|---|
| `cargo clippy --all-targets -- -D warnings` | Rust crate & all test targets | `0 errors, 0 warnings` (`3.27s`) | PASS |
| `cargo test --all-targets` | All `29` Rust test suites (`198` tests total) | `198 passed, 0 failed` | PASS |
| `node --test tests/js/*.test.js` | All active JavaScript test files | `317 passed, 0 failed` (`11212.45ms`) | PASS |
| `cargo build --release` | Release desktop executable | `1m 03s` (`target/release/typing-tutor.exe`, `5,207,040` bytes) | PASS |
| `npx --yes ecc-agentshield scan --path .` | Security & configuration audit | `Grade A (100/100)`, `0` findings | PASS |

---

## Next Session / Release Steps
1. Review and merge `feature/wave5-docs-portable-ci` into `main` cleanly (`git checkout main && git merge --no-ff feature/wave5-docs-portable-ci`).
2. Push `main` and create release tag `v1.0.0` (`git tag -a v1.0.0 -m "Typing Tutor v1.0.0" && git push origin main --tags`) so GitHub Actions [`release.yml`](.github/workflows/release.yml) runs `iscc packaging/installer.iss`, builds `TypingTutor-v1.0.0-Portable.zip` + `SHA256SUMS.txt`, and publishes the GitHub Release.
