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
