# Task 002: FEAT-13 fix round 1: migration data-safety findings

- Feature id: `FEAT-13`
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: fix (review round 1)
- Branch: continue on `feature/FEAT-13` (current tip `fdc27c2`). Full findings with context:
  `.maestro/reviews/FEAT-13-round-1.md`.

## Behaviour
Upgrading from the old build must never strand or lose user data, even when the migration fails
or two instances start together. Fix the findings below; everything else in FEAT-13 was accepted
(held-out tests passed, real launch in an isolated profile worked).

## Acceptance criteria
- [ ] **F1 (blocking)** — If `prepare_data_dir` fails, or `profiles.json` in the new dir is missing
      because the migration did not happen, the app must not write a default/empty store to
      `TypingTutor\profiles.json` at startup. The next start must retry the migration and pick up
      the legacy profiles. (E.g. a `ProfileStore` loader variant that does not persist the default,
      with the first save happening only on a real user action.) Test: simulate a failed migration
      → start-up load → assert no `TypingTutor\profiles.json` was written → fix the cause → second
      `prepare_data_dir` migrates the legacy bytes.
- [ ] **F2** — `prepare_data_dir` publishes the copied file without ever replacing an existing
      target (e.g. `OpenOptions::new().write(true).create_new(true)` on the target or `hard_link`;
      `AlreadyExists` counts as success and the existing file is kept). Temp file removed on every
      path. Test: target appears between the check and the publish (call the inner publish helper
      directly with a pre-existing target) → existing bytes unchanged, no temp file left.
- [ ] **F3** — WebView2 migration copies into a sibling temp folder (e.g. `WebView2.migrating`) and
      renames it to `WebView2` only after a full successful copy; on failure the temp folder is
      deleted and no `WebView2` folder is created, so the next start retries. Put the logic in a
      testable function in `src/storage.rs`. Tests: nested tree copies byte-identical; a failing
      source (e.g. unreadable entry / source vanished) leaves neither `WebView2` nor the temp folder.
- [ ] **F4** — The WebView2 migration looks for the legacy folder in this order and uses the first
      that exists: next to the running exe; `%LOCALAPPDATA%\Programs\ArabicTyping\`;
      `%ProgramFiles%\ArabicTyping\` (folder name from `LEGACY_WEBVIEW2_DIR_NAME`; the legacy
      install dir name from a constant whose name contains `LEGACY`). Candidate-list building is a
      pure function taking the exe dir and the env values as arguments, with a unit test.
- [ ] **F5** — `SessionRecord` deserialisation: if both `date_iso` and `timestamp` are absent,
      return a `missing_field("date_iso")` error; when only `date_iso` is present, leave
      `timestamp` as `None`. Keep the existing compatibility test and update its third case
      accordingly (write the reason in `progress.md`); add the missing-both test.
- [ ] **F6** — Every item above has a test that fails without the fix; show red before green in
      the report. Tests use temp dirs only, never the real `%APPDATA%` / `%LOCALAPPDATA%` /
      `%ProgramFiles%`.
- [ ] Optional (F7): at start of `prepare_data_dir`, remove stale `.profiles.json.tmp.*` files in
      the new dir.
- [ ] `feature_list.json` contains **two** `FEAT-13` entries; merge them into one (keep the
      `review` field I set as is).
- [ ] Verify command passes: `cargo build --release && cargo test --all-targets`

## Constraints
- In scope: `src/storage.rs`, `src/ui/window.rs`, `src/model/profile.rs`, `tests/**`, your
  `progress.md` / `feature_list.json` / `session-handoff.md` entries.
- Out of scope: GAP-01…GAP-10 beyond what F1 needs (the general "corrupted profiles.json is
  overwritten" issue GAP-04 is a later feature — do not rewrite `save_atomic`), UI, installer.
- Do not set or change the `review` field. Do NOT run git commands that merge, rebase or push.

## Review depth
full, because it changes stored-data handling (profile and WebView2 migration).

## Context the executor needs
- Finding 9 (old shortcuts break, old install not removed because of the new AppId) is accepted;
  it goes into the v1.0.0 release notes later. Do not change the AppId.

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-002.done.md` (template `.maestro/report-template.md`), written LAST.
