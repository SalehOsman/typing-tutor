# Task 001: Rename to Typing Tutor and restore a green test suite

- Feature id: `FEAT-13`
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: feature
- Base: `main` at commit `6d8c40b`. Work on branch `feature/FEAT-13`.

## Behaviour
The application is no longer branded only for Arabic users. Its product name becomes
**Typing Tutor** (English) everywhere a product name appears in code, build metadata, the window,
the CLI banner, launchers and the installer script. The Arabic UI text may keep the Arabic name
"مدرب الطباعة" where the UI speaks Arabic (full UI localisation is a later feature, FEAT-15 — do
not build it here).

Existing users must not lose data on upgrade: the trainee profiles stored by the old build in
`%APPDATA%\ArabicTyping\profiles.json` must be picked up by the new build, which stores data in
`%APPDATA%\TypingTutor\`.

Before any of this, the test suite must compile and pass again. Today `cargo test --all-targets`
fails to compile: `tests/profile_tests.rs`, `tests/profile_store_tests.rs` and
`tests/user_ipc_tests.rs` initialise `SessionRecord` / `IpcRequest` without fields that were added
later (`lesson_id`, `lesson_title`, `timestamp`, `date_iso`).

## Acceptance criteria
- [ ] **Green baseline first:** the three broken test files compile and pass against the current
      structs, with their existing assertions kept. Do not delete or weaken any assertion; if one
      must change, write the reason in `progress.md`.
- [ ] Cargo package name is `typing-tutor`; the GUI binary is `typing-tutor` (so the release
      build produces `target/release/typing-tutor.exe`) and is the `default-run`; the library crate
      is imported as `typing_tutor`. The CLI binary keeps working (`cargo run --bin cli -- ...`).
- [ ] Window title is `Typing Tutor`. The CLI banner says `Typing Tutor`.
- [ ] No occurrence of `Arabic Typing Tutor`, `ArabicTyping` or `arabictyping` remains in `src/`,
      `tests/`, `assets/ui/`, `Cargo.toml`, `installer.iss` or the `.bat` launchers — **except** the
      legacy folder/file names that the migration code must read (keep those in one clearly named
      constant, e.g. `LEGACY_APP_DIR_NAME`).
- [ ] New public function `typing_tutor::storage::prepare_data_dir(appdata_root: &std::path::Path)
      -> std::io::Result<std::path::PathBuf>` (module `src/storage.rs` or `src/storage/mod.rs`,
      exported from `lib.rs`). It returns `appdata_root/TypingTutor`, creating it if missing, and:
  - if `appdata_root/ArabicTyping/profiles.json` exists and `appdata_root/TypingTutor/profiles.json`
    does not, copies it to the new location (byte-identical);
  - **never** overwrites an existing `TypingTutor/profiles.json`;
  - **never** modifies or deletes anything under `appdata_root/ArabicTyping` (copy, don't move);
  - if neither exists, just creates the directory and succeeds;
  - if the copy fails (e.g. legacy file unreadable), returns the error instead of silently
    continuing, and leaves no partial `TypingTutor/profiles.json` behind.
- [ ] `src/ui/window.rs` uses `prepare_data_dir` with `%APPDATA%` (current fallback when unset
      stays) and loads `profiles.json` from the returned directory. If `prepare_data_dir` fails, the
      app still starts using the new directory (log the error to stderr) — it must not crash.
- [ ] WebView2 user data (where `localStorage` lives: theme, custom articles, custom dictations)
      is set explicitly to `%APPDATA%\TypingTutor\WebView2` through wry's `WebContext` instead of
      the default `<exe name>.WebView2` folder next to the executable. Best-effort migration: if the
      new WebView2 folder does not exist yet and a folder named `arabictyping.exe.WebView2` exists
      next to the running executable, copy it recursively first. Failure here is logged, never
      fatal.
- [ ] `installer.iss`: `MyAppName` = `Typing Tutor`, `MyAppExeName` = `typing-tutor.exe`,
      `DefaultDirName={autopf}\TypingTutor`, `OutputBaseFilename=TypingTutor-Setup`, publisher
      `Typing Tutor Contributors`, and a **new** `AppId` GUID. Its `Source:` lines point at the new
      exe name.
- [ ] Launchers: `run.bat` starts `typing-tutor.exe`; delete the Arabic-named duplicate launcher
      `تشغيل_مدرب_الطباعة.bat`.
- [ ] Unit/integration tests cover every `prepare_data_dir` rule above, including the
      never-overwrite and leave-legacy-untouched paths, using temp directories only (never the real
      `%APPDATA%`).
- [ ] Verify command passes: `cargo build --release && cargo test --all-targets`

## Constraints
- In scope: `Cargo.toml`, `Cargo.lock`, `src/**`, `tests/**`, `installer.iss`, `run.bat`, the Arabic
  `.bat` file, `assets/ui/index.html` / `assets/ui/app.js` only for the product-name strings, and
  your own `progress.md` / `feature_list.json` / `session-handoff.md` entries.
- Out of scope: UI localisation (FEAT-15), README/docs rewrite (later release feature), the known
  GAP-01…GAP-10 bugs, `generate_icon.ps1`, audio files, version number (stays `0.1.0`).
- Tests must never read or write the real `%APPDATA%` or the real WebView2 folder.
- Do NOT run git commands that merge, rebase or push.

## Review depth
full, because it touches stored user data (profile migration), `src/ui/window.rs`, `Cargo.toml`
and `installer.iss`, which are listed high-risk paths.

## Context the executor needs
- Decision by the user: the product is renamed to "Typing Tutor" so it is not limited to Arabic
  users; an Arabic/English UI switch comes in a later feature.
- The legacy `.bmp` files and the duplicate `assets/audio` folder were already removed from the
  repo on purpose; the `.WAV` files in `assets/ui/audio/` are git-ignored on purpose (they will be
  replaced). Do not restore or commit them.
- `progress.md` currently claims "36 passed"; that is wrong because three suites do not compile.
  Record the real numbers.

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-001.done.md` (template `.maestro/report-template.md`), written LAST.
