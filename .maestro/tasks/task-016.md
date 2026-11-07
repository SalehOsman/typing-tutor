# Task 016: FEAT-21 fix round 1: speed control, visible dialogs, game input

- Feature id: `FEAT-21`
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: fix (review round 1)
- Branch: continue on `feature/FEAT-21` (tip `66c8943`). Never commit on `main`, never merge.
- Findings: `.maestro/reviews/FEAT-21-round-1.md` (numbers below match it). Fix 1–4.

## Behaviour
Verified OK in the real app: the two-cursor path, Repeat after test→article and dictation→article,
samples per language, pitch preservation. Broken in the real app: the speed control, the in-app
dialog (invisible), and typing in Words War (regression from FEAT-18).

## Acceptance criteria
- [ ] **1 (blocking)** Speed: values from the select and from `localStorage` are strings; convert
      with `Number()` at the boundary before `normalizePlaybackRate` (keep the helper strict). Choosing
      90/80/75 % sets `audio.playbackRate` accordingly, keeps `preservesPitch`, survives replay,
      pause/resume and an app restart, and the select shows the stored value. Tests with string inputs.
- [ ] **2 (blocking)** In-app dialog: actually visible when opened (same show/hide mechanism as the
      other modals, or a CSS rule for the class you use — the inline `display: none` must not win),
      above other modals, focus trapped; Confirm/OK/Enter resolve `true`, Cancel/Esc resolve `false`.
      Test in vm with computed style; end-to-end tests that deleting a custom article and a custom
      dictation works after confirming and does nothing after cancelling.
- [ ] **3 (blocking)** Keyboard listeners (`keydown`, `keypress`, `keyup` and the Lam-Alef collector)
      do nothing and never call `preventDefault` when the Words War game is active or the event target
      is an editable element (INPUT, TEXTAREA, SELECT, contenteditable). Tests: game input receives
      "abc"; a settings text field, the dictation textarea and the lesson search receive typed text;
      exercise typing still works (incl. Lam-Alef and Enter).
- [ ] **4** Weak-keys "no mistakes" message via `t('weak_keys.no_mistakes', …)` in the **UI** language
      (training language name as a parameter), keys in both dictionaries; no hard-coded sentence.
- [ ] Red before green. Verify: `cargo build --release && cargo test --all-targets`; clippy no new warnings.
- [ ] **Manual check in the report** (release build, temp APPDATA/LOCALAPPDATA, real WebView2):
      speed 75 % (`playbackRate` value), delete a custom article via the dialog, type "abc" in Words
      War, finish a multi-line article using Enter at each line end.

## Constraints
- In scope: `assets/ui/*`, `tests/**`, state files. Do not set the `review` field. Do NOT run git
  commands that merge, rebase or push.

## Review depth
quick-plus (same as round 1).

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-016.done.md` (template `.maestro/report-template.md`), written LAST.
