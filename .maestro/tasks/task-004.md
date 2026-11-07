# Task 004: FEAT-14 fix round 1: quarantine safety and test depth

- Feature id: `FEAT-14`
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: fix (review round 1)
- Branch: continue on `feature/FEAT-14` (tip `9e5f3b3`). Full findings: `.maestro/reviews/FEAT-14-round-1.md`.

## Behaviour
No load outcome may let a later save destroy bytes that could still be recovered. Everything else
in FEAT-14 was accepted (held-out tests pass; isolated trial with a corrupt file worked).

## Acceptance criteria
- [ ] **F1 (blocking)** — In `load_or_default_with_status`, check the quarantine `fs::rename`. If it
      fails, return a new status (e.g. `QuarantineFailed { error, recovered_from_bak }`), keep the
      .bak (or default) store in memory only, and `window.rs` blocks saves for this session exactly
      like `TransientIoError` (one stderr line). `Corrupted` is returned only when the rename
      succeeded. Test the failure path (e.g. hold `profiles.json` open with
      `std::os::windows::fs::OpenOptionsExt::share_mode(FILE_SHARE_READ)` only, so read works but
      rename is denied; gate the test with `#[cfg(windows)]`).
- [ ] **F2** — `profiles.json` missing but `profiles.json.bak` valid → return the .bak store with a
      distinct status (e.g. `RecoveredFromBakOnly`); the next save writes `profiles.json` from it and
      must not overwrite the good .bak with a default. Keep the existing legacy `profile.json`
      check after the .bak check. Test.
- [ ] **F3** — `assets/ui/app.js` `saveSessionResult`: `isTest` comes only from
      `currentExerciseType === 'test'` (remove the "tests tab is active" fallback).
- [ ] **F4** — Delete the unused `selectDictation` / `selectArticle` in `app.js` if nothing calls them
      (grep `index.html` and `app.js`); otherwise set `currentExerciseType` in them.
- [ ] **F5** — Rewrite `test_save_atomic_failure_leaves_target_intact_and_cleans_temp` so the
      replace onto the **same** path fails (e.g. the share_mode lock above, `#[cfg(windows)]`) and
      assert the old bytes survive and no `.profiles.json.tmp.*` file is left. It must fail against
      the old delete-first implementation (say in the report how you know).
- [ ] **F6** — Add tests: TransientIoError with a valid .bak (`recovered_from_bak: true`); after a
      Corrupted + .bak recovery, a save rewrites `profiles.json` with the recovered data and the
      quarantined file is untouched; after a backup-write failure no `.bak.tmp.*` is left; make the
      `load_or_create` test meaningful (it must fail if `load_or_create` stops persisting); asset
      resolver: release mode returns `None` for a file that exists only on disk in a temp cwd /
      injected root and not in the embedded set, while debug mode returns it (make the disk roots
      injectable if needed — `resolve_asset` signature may change).
- [ ] **F7** — At load, sweep stale `.profiles.json.tmp.*` and `.profiles.json.bak.tmp.*` in the
      profile directory. Test.
- [ ] **F8** — Legacy same-folder `profile.json` branch: rename it to `profile.json.bak` only if the
      save succeeded. Test.
- [ ] Red before green for each item in the report.
- [ ] Verify command passes: `cargo build --release && cargo test --all-targets`

## Constraints
- In scope: `src/model/profile.rs`, `src/ui/window.rs`, `assets/ui/app.js` (F3/F4 only), `tests/**`,
  your state files.
- Out of scope: GAP-05 audio, GAP-01/02, UI text. Do not set the `review` field.
- Try the app only with `APPDATA` and `LOCALAPPDATA` pointed at a temp folder.
- Do NOT run git commands that merge, rebase or push.

## Review depth
full, because it changes stored-data recovery.

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-004.done.md` (template `.maestro/report-template.md`), written LAST.
