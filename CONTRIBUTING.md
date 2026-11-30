# Contributing to Typing Tutor

Thank you for helping improve **Typing Tutor (مدرب الطباعة)**!

## Getting Started

1. Clone the repository:
   ```bash
   git clone https://github.com/SalehOsman/typing-tutor.git
   cd typing-tutor
   ```
2. Install prerequisites:
   - **Rust** (`stable` toolchain via `rustup`)
   - **Node.js** (`v21+` recommended on Windows PowerShell, or `v20+` using Git Bash, for `node:test`)
   - **WebView2 Runtime** (pre-installed on modern Windows and downloaded automatically by setup if needed; optional when testing `--browser` mode)

## Running Tests & Lints Before Opening a PR

All Rust unit/integration tests, Clippy checks, and JavaScript tests must pass before submitting changes:

```bash
cargo clippy --all-targets -- -D warnings
cargo test --all-targets
node --test tests/js/*.test.js
```

## Notes for Contributors

- Keep **Arabic (`ar.json`)** and **English (`en.json`)** i18n keys synchronized with zero English-key Arabic leakage.
- Any curriculum edit (`assets/curriculum/`) must pass `tests/js/curriculum_checker.test.js` and `tests/js/foundation_review_pedagogy.test.js` (progressive key unlock rules, `70–140` character ranges, no diacritics, no unsafe words).
- Embedded asset and rebranding tests (`tests/embedded_assets_tests.rs`, `tests/rebranding_tests.rs`, `tests/font_assets_tests.rs`) guard license files and clean project naming.
- Please open an issue on <https://github.com/SalehOsman/typing-tutor/issues> before starting large architectural changes.
