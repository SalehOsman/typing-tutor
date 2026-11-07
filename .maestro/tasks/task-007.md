# Task 007: Lam-Alef typing, O(1) text rendering, keystroke sounds, certificate print

- Feature id: `FEAT-16` (covers backlog GAP-01, GAP-02 and two user-reported bugs)
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: feature
- Base: `main` at `2445381`. Work on branch `feature/FEAT-16`.

## Behaviour
1. A trainee using the standard Windows Arabic keyboard can type Lam-Alef with its own key
   (B → `لا`, Shift+B → `لآ`, Shift+T → `لإ`, Shift+G → `لأ`); today these keystrokes are dropped
   because the handler only accepts `e.key.length === 1`.
2. Typing stays smooth on long texts (timed tests reach 3,000+ characters): a keystroke must not
   rebuild the whole text.
3. (User bug) Choosing a keystroke sound in Settings has no effect: `changeSoundType` sets
   `currentSoundType`, but `playSound` never reads it, and the choice is not remembered.
4. (User bug) Printing the certificate also prints the "trainee performance summary" modal behind
   it. Only the certificate may be printed.

## Acceptance criteria
### A. Keystroke matching (new pure module `assets/ui/typing-core.js`)
Loaded by `index.html` before `app.js`, CommonJS guard for Node (same pattern as
`dictation-core.js`). Held-out tests use exactly this API:
```js
// chars: array of code points of the exercise text (Array.from(text)); cursor: index into chars
matchKeystroke(chars, cursor, key) // → { status: 'correct' | 'error' | 'ignored', advance: number }
getKeySoundProfile(type)           // → plain object describing the synthesized click, or null for 'mute'
```
- [ ] `key` of one code point: `correct`/`advance 1` if it equals `chars[cursor]`, else `error`/`0`.
- [ ] `key` that is one of `لا`, `لآ`, `لإ`, `لأ`: `correct` with `advance 2` if the next two chars
      equal it; otherwise `error`/`0` (also when only one char is left).
- [ ] Any other key value (`Shift`, `Dead`, `Unidentified`, `Process`, `Enter`, `Tab`, `Backspace`,
      multi-char names) → `ignored`/`0`. `cursor >= chars.length` → `ignored`.
- [ ] `app.js` uses `matchKeystroke` for every typed key. Typing ل then ا separately keeps working.
      Statistics count each produced character (a Lam-Alef keystroke adds 2 correct characters).
      An error keeps the current behaviour (wait for the right key / Backspace).
- [ ] When the next two chars form a Lam-Alef pair, the visual guide highlights KeyB (plus Shift for
      the shifted forms).
- [ ] Render and comparison use the **same** index unit (the code-point array) — no mixing of
      `currentText[cursor]` (UTF-16) with `Array.from` indexes.

### B. Rendering (GAP-02)
- [ ] Spans are built once when an exercise loads; when a timed test extends the text, only the new
      spans are appended. A keystroke changes classes on at most the spans whose state changed
      (previous/current/error, two extra for Lam-Alef) — no `innerHTML = ''` / full rebuild per key.
- [ ] Put the "which indexes change and to which state" decision in a pure function in
      `typing-core.js` and test that a keystroke touches ≤ 4 indexes regardless of text length.
- [ ] The current char stays scrolled into view.

### C. Keystroke sound
- [ ] `getKeySoundProfile('mechanical' | 'typewriter' | 'soft')` returns three clearly different
      profiles (waveform/frequency/envelope); `'mute'` → `null`; unknown → the `mechanical`
      profile. `playSound('click')` uses the profile of the current choice.
- [ ] The choice is saved in `localStorage` (key `key_sound`, wrapped in try/catch) and restored at
      startup; the settings `<select>` and the header sound toggle reflect the restored state.
      Mute via the header toggle and via the select stay consistent.

### D. Certificate print
- [ ] `@media print` hides every `.modal-overlay` except `#modal-certificate` and everything else in
      the page; the certificate prints alone, on one A4 landscape page, without the summary modal.
      (Today's rule only hides `.win-frame > …`, but the modals are siblings of `.win-frame`.)

### Tests and verification
- [ ] Node tests in `tests/js/` for all of A–C logic; a static test for the print CSS rule. Red
      before green in the report.
- [ ] Verify command passes: `cargo build --release && cargo test --all-targets`

## Constraints
- In scope: `assets/ui/app.js`, `assets/ui/index.html`, `assets/ui/style.css`, new
  `assets/ui/typing-core.js`, `tests/**`, state files.
- Out of scope: Rust code, localisation/translations, the Words War game input, dictation code.
- Keep the CSP working (no new inline handlers; load `typing-core.js` as a normal script).
- Try the app only with `APPDATA` and `LOCALAPPDATA` pointed at a temp folder.
- Do NOT run git commands that merge, rebase or push.

## Review depth
quick, because it touches only front-end logic and styling (no stored data beyond one
`localStorage` preference, no server/IPC, no untrusted input).

## Context the executor needs
- The UI fetches its own routes with relative URLs (`/api/...`); never use `app://` in fetch.
- `tests/js_tests.rs` already runs `node --test tests/js` inside `cargo test`.

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-007.done.md` (template `.maestro/report-template.md`), written LAST.
