# Task 012: Built-in sample dictations and slower playback without distortion

- Feature id: `FEAT-21`
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: feature
- Base: `main` after FEAT-19 (task-011) is merged. Work on branch `feature/FEAT-21`. Never commit on `main`, never merge.

## Behaviour
1. The app ships two **sample dictations** (one Arabic, one English) supplied by the project owner,
   so the dictation menu is not empty on first run. They appear like the trainee's own dictations,
   marked "sample", for the matching training language.
2. The trainee can **slow down** dictation playback without distorting the voice (pitch preserved),
   down to 75 % at most.

## Acceptance criteria
### A. Sample dictations
- [ ] Copy the files from `F:\arabictyping_samples_staging\` (prepared by the reviewer; do not take
      anything from `%APPDATA%`) into `assets/ui/dictation-samples/`: `ar-sample-01.mp3`,
      `en-sample-01.mp3`, `samples.json` (array of `{ id, language, title, text, file, mime }`).
      Keep the bytes and texts exactly as given. Add `assets/ui/dictation-samples/README.md`:
      "Provided by the project owner, who holds the distribution rights."
- [ ] They are embedded in the release build (like the rest of `assets/ui`) and loaded with relative
      URLs (`dictation-samples/samples.json`, audio via `fetch` → blob as today).
- [ ] The dictation menu lists, for the current **training** language: samples first (with a
      "sample" badge, translated via the FEAT-19 i18n system), then the trainee's dictations
      (newest first). Titles stay in the dictation's own language. The empty-state message only
      shows when both lists are empty.
- [ ] Samples cannot be deleted (no delete button in Settings → Dictations; listed in a separate,
      read-only "Sample dictations" group). A preference "Show sample dictations" (default on,
      `localStorage` key `show_sample_dictations`, try/catch) hides them from the menu.
- [ ] A finished sample dictation is saved in history as `ExerciseType::Dictation { id: "sample:<id>" }`
      (no Rust model change needed).

### B. Playback speed
- [ ] Allowed rates: `1`, `0.9`, `0.8`, `0.75`. A speed control in the dictation player bar shows the
      current rate (100 % / 90 % / 80 % / 75 %); labels via i18n.
- [ ] Set `audio.preservesPitch = true` (and the prefixed variants if present) before playback; apply
      the rate on load, on replay and after pause/resume.
- [ ] The choice is saved in `localStorage` key `dictation_speed` (try/catch) and restored at
      startup; an invalid stored value falls back to `1`.

### C. Pure functions (in `dictation-core.js`; held-out tests use these names)
```js
DictationCore.normalizePlaybackRate(x)  // → one of [1, 0.9, 0.8, 0.75]: nearest allowed value;
                                        //   NaN / non-number / <= 0 → 1; anything below 0.75 → 0.75; above 1 → 1
DictationCore.mergeDictationLists(samples, userList, trainingLanguage, showSamples)
                                        // → array: matching-language samples (each with isSample: true)
                                        //   first in their given order (only if showSamples), then
                                        //   matching-language user dictations newest first
                                        //   (by created_at), each with isSample: false
```

### D. Tests and verification
- [ ] Node tests for C (incl. edge cases); a test that `samples.json` is valid, both files exist,
      languages are `arabic`/`english`, and each text passes the existing dictation validator; the
      scripts-load-together test still passes.
- [ ] Red before green for each behaviour. Verify: `cargo build --release && cargo test --all-targets`;
      clippy adds no new warnings.
- [ ] **Manual check in the report** (release build, temp `APPDATA`/`LOCALAPPDATA`, real WebView2):
      no console error; the Arabic sample appears with training = Arabic and the English one with
      training = English; it plays; switching to 75 % keeps playing at the same pitch (say how you
      checked: `audio.playbackRate` and `preservesPitch` values); the rate survives a restart.

## Constraints
- In scope: `assets/ui/dictation-samples/*`, `assets/ui/app.js` (dictation menu/player/settings),
  `assets/ui/dictation-core.js`, `assets/ui/index.html`, `assets/ui/style.css`, `assets/ui/i18n/*.json`,
  `tests/**`, state files.
- Out of scope: the Rust dictation store, user dictations' storage, curriculum. Keep the CSP working
  and use `addEventListener` (no new inline handlers).
- Do not set the `review` field. Do NOT run git commands that merge, rebase or push.

## Review depth
quick-plus: front-end only and small, but user-visible; the reviewer will run held-out tests and a
real-app playback check.

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-012.done.md` (template `.maestro/report-template.md`), written LAST.
