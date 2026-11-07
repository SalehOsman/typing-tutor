# Task 012: Built-in sample dictations and slower playback without distortion

- Feature id: `FEAT-21`
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: feature
- Base: `main` at ffb5bf2 (FEAT-22 merged). Work on branch `feature/FEAT-21`. Never commit on `main`, never merge.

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

### B2. User-reported bugs (fix in this feature)
- [ ] **Enter for line breaks.** Multi-line texts (articles, dictations) contain line breaks, but
      `matchKeystroke` treats `Enter` as a control key, so the cursor stops at the end of the line and
      cannot continue. Required:
  - New pure helper `TypingCore.normalizeExerciseText(text)`: `\r\n` and `\r` → `\n`, trailing
    spaces before a `\n` removed, more than one consecutive `\n` collapsed to one, leading/trailing
    whitespace of the whole text trimmed. Every exercise text (lesson, test, article, custom article,
    dictation, sample, weak-keys drill) goes through it when loaded.
  - `matchKeystroke(chars, cursor, 'Enter')` → `correct`/1 when `chars[cursor] === '\n'`, `error`/0
    otherwise; any other control key stays `ignored`. Stats count a newline like a character.
  - The text display shows line breaks as real line breaks with a visible "↵" marker on the current
    newline; the visual guide highlights the Enter key (right pinky) when the next char is `\n`.
- [ ] **Repeat reloads the wrong exercise.** `repeatCurrentLesson` checks which nav tab looks active
      before `currentExerciseType`, so after a dictation, choosing an article and pressing Repeat
      reloads the dictation text under the article title. Required: decide only from the current
      exercise state (`currentExerciseType` + its id: lesson/test id, article key, custom id, dictation
      id, sample id, weak-keys drill), never from tab CSS classes; Repeat reloads exactly the same
      exercise. Put the decision in a pure function `TypingCore.resolveRepeatTarget(state)` → e.g.
      `{ kind: 'article', key: … }` and test every kind, including "dictation then article then Repeat".
- [ ] **Native browser dialogs.** app.js uses `alert()` (≈ lines 763, 2643, 4578) and `confirm()`
      (≈ 769, 3069, 3568): they show "app.localhost says", ignore the app design, and the weak-keys
      "no mistakes yet" message is Arabic even in the English UI. Replace all six with one in-app
      dialog component (message + OK, or message + Confirm/Cancel; Esc = cancel, Enter = confirm,
      focus trapped, mirrored in RTL/LTR) whose texts come from `t()`. Add a static test that no
      `alert(` / `confirm(` / `prompt(` call remains in `assets/ui/*.js`.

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
