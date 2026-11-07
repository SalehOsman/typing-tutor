# Task 010: FEAT-18 fix round 1: scripts load together, Lam-Alef robustness, save banner

- Feature id: `FEAT-18`
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: fix (review round 1)
- Branch: continue on `feature/FEAT-18` (tip `403034c`). Never commit on `main`, never merge.
- Findings with places: `.maestro/reviews/FEAT-18-round-1.md` (numbers below match it). Fix 1–10.

## Behaviour
The UI loads in the real app (today app.js throws on load and nothing works), the Lam-Alef key works
on a real Windows Arabic keyboard regardless of event timing, and save failures are visible.

## Acceptance criteria
- [ ] **1 (blocking)** No top-level name is shared between `typing-core.js`, `dictation-core.js`,
      `certificate-core.js` and `app.js`. Wrap each core file in an IIFE exposing only its API
      object (`window.TypingCore` / `window.DictationCore` / `window.CertificateCore` and
      `module.exports`). New `tests/js/scripts_load_together.test.js`: read the `<script src>` list
      from `index.html`, run the files in that order in ONE `vm` context with a minimal DOM/window
      stub, assert no exception and that `handleKeystroke`, `cursor`'s owner functions and the three
      API objects exist. Show it red on `403034c` and green after.
- [ ] **2** One save-status / ipc-error response shape used by window.rs, browser_server.rs and
      app.js; the banner appears when a save failed. JS test uses a fixture equal to the Rust
      handler's real output (assert the Rust side produces exactly that JSON in a Rust test).
- [ ] **3–4** Lam-Alef: one stateful key-event helper in `typing-core.js` used by app.js (no second
      copy of the state machine in app.js). The collector stays open until keyup or the next keydown
      (no short timer). Stray single-char keypress (no collector, keydown not handled) counts once.
      Tests feed the exact recorded sequences: Unidentified/KeyB → keypress ل → keypress ا (→ one
      `لا`, +2/+2); Shift+B → ل + آ (→ `لآ`); the same with a 100 ms gap between the events; a
      normal letter keydown + its keypress (→ counted once); Unidentified keydown + one non-Lam char
      → that char once.
- [ ] **5** Token generation fails closed (no time/pid fallback); browser mode refuses to start with
      a clear message if the OS RNG fails.
- [ ] **6** Socket-level tests: foreign Host on `/index.html` → 403; foreign Origin on
      `/api/dictations` → 403; `POST /api/ipc` `text/plain` → 415; a valid request → 200.
- [ ] **7–10** Strip the `#t=` hash with `history.replaceState` after reading it; constant-time token
      comparison; pass rule compares **unrounded net WPM** as well as unrounded accuracy (round only
      for display/storage of displayed values — store unrounded in the session record); remove the
      dead `netWpm`/`accuracy` fallbacks.
- [ ] **Manual check in the report**: run the release build with temp `APPDATA`/`LOCALAPPDATA` and
      state that the console shows no script error on load and that a lesson can be typed.
- [ ] Red before green for each item. Verify: `cargo build --release && cargo test --all-targets`;
      clippy adds no new warnings.

## Constraints
- In scope: `assets/ui/*.js|html`, `src/ui/browser_server.rs`, `src/ui/window.rs`, `src/ui/ipc.rs`,
  `tests/**`, state files. Out of scope: localisation, curriculum (`docs/curriculum-spec.md` is
  another session's work — do not touch or commit it).
- Do not set the `review` field. Do NOT run git commands that merge, rebase or push.

## Review depth
full, because it fixes a dead UI, the local server's token and save-error reporting.

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-010.done.md` (template `.maestro/report-template.md`), written LAST.
