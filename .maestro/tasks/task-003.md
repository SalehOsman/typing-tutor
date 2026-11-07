# Task 003: Profile data safety and real session records

- Feature id: `FEAT-14` (covers backlog items GAP-03 and GAP-04, plus two review follow-ups)
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: feature
- Base: `main` at `2b98d8e`. Work on branch `feature/FEAT-14`.

## Behaviour
A trainee's saved progress (`%APPDATA%\TypingTutor\profiles.json`) must survive crashes, power
cuts, locked files and corrupted content, and every saved session must record the real exercise
(number, title, date) instead of always "lesson 1".

## Acceptance criteria
### A. Atomic save (GAP-04)
- [ ] `ProfileStore::save_atomic(path)` never leaves a moment where `path` is missing: write the
      JSON to a temp file in the same directory, flush it (`sync_all`), then replace `path` with
      `fs::rename` (which replaces on Windows). Remove the current "delete destination first" step.
- [ ] Before replacing, if `path` currently holds a valid store, copy it to the backup file
      `<file name>.bak` in the same directory (for `profiles.json` that is `profiles.json.bak`).
- [ ] On any failure the previous `path` content is intact, the error is returned, and no temp file
      is left behind.

### B. Corrupted file handling (GAP-04)
- [ ] When `profiles.json` exists but cannot be read, cannot be parsed, or has no profiles, the
      loader never overwrites or deletes it. It renames it to
      `profiles.json.corrupted.<unix_seconds>` (add a numeric suffix if that name exists), then:
  - if `profiles.json.bak` holds a valid store, returns that store (and the next save rewrites
    `profiles.json` from it);
  - otherwise returns a fresh default store.
- [ ] Refactor (review follow-up from FEAT-13): `load_or_create` must be `load_or_default` plus a
      save; no duplicated loading code. Keep the FEAT-13 rule: at startup the app still uses
      `load_or_default` and does not write anything until a real user action.

### C. Real session records (GAP-03)
- [ ] `assets/ui/app.js` `saveSessionResult` sends in the IPC payload: `lesson_id` (the numeric id
      of the current lesson or test; `null` for articles, dictations, weak-keys drills and custom
      texts), `lesson_title` (the visible exercise title), `date_iso` (`new Date().toISOString()`),
      plus the existing fields. The local JS `session` object uses `date_iso` too (keep reading old
      `timestamp` entries when displaying history, so old records still show their date).
- [ ] `src/ui/ipc.rs` `SaveSessionResult`: stores the given `lesson_id` and title; `is_test`
      → `ExerciseType::Test { number }`, else `Lesson { number }`. When `lesson_id` is absent/null,
      store `lesson_id: None` and `number: 0` — never invent `1`.
- [ ] The save path's errors are no longer silent: `window.rs` logs a failed `save_atomic` and a
      `handle_ipc_message` error to stderr; the "saving blocked" warning from FEAT-13 is logged only
      once per session.

### D. Asset loading (security / robustness)
- [ ] In release builds (`cfg!(debug_assertions)` false) the `app://` protocol serves only the
      assets embedded in the binary; the disk lookups (`./assets/ui`, `./assets`, `<exe dir>/assets/ui`)
      stay available only in debug builds for hot editing. Unknown paths and `..` traversal return
      404 in both modes. Put the decision in a testable function.

### Tests and verification
- [ ] Tests (temp dirs only, never the real `%APPDATA%`) for: save replaces atomically and writes
      `.bak`; failure keeps the old file and leaves no temp; corrupt / empty / unreadable file is
      quarantined (original bytes preserved in the `.corrupted.*` file) and recovered from `.bak`
      when valid, else default; IPC stores real id/title/date for lesson and test, `None`/0 when
      missing; release-mode asset resolution never touches disk; `..` rejected.
- [ ] Red output before green for each behaviour in the report.
- [ ] Verify command passes: `cargo build --release && cargo test --all-targets`

## Constraints
- In scope: `src/model/profile.rs`, `src/ui/ipc.rs`, `src/ui/window.rs`, `src/storage.rs` (only if a
  shared helper fits there), `assets/ui/app.js` (only `saveSessionResult` and the history display
  that reads the date), `tests/**`, your state files.
- Out of scope: custom audio storage (GAP-05, next feature), keystroke/ligature/render work
  (GAP-01/02), UI text and localisation, installer, README.
- When you try the app ("How to try it"), always set `APPDATA` and `LOCALAPPDATA` to a temp folder
  first. Never run the app against the real user profile.
- Do NOT run git commands that merge, rebase or push.

## Review depth
full, because it changes how stored user data is written, recovered and served (`profile.rs`,
`ipc.rs`, `window.rs` are high-risk paths).

## Context the executor needs
- FEAT-13 (rename + migration) is merged. `prepare_data_dir`, `load_or_default` and the save gate
  in `window.rs` must keep working; their tests must stay green.
- The release binary embeds `assets/ui/` via rust-embed (`src/ui/assets_embed.rs`).

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-003.done.md` (template `.maestro/report-template.md`), written LAST.
