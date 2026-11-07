# Task 014: Bilingual UI part 2 — mirrored layout, English fonts, trainee menu, remaining dialogs

- Feature id: `FEAT-22` (part 2 of the bilingual UI; part 1 was FEAT-19)
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: feature
- Base: `main` at `f3d9e1e` (FEAT-19 merged). Work on branch `feature/FEAT-22`. Never commit on `main`, never merge.

## Behaviour (user feedback on the English UI, with a screenshot)
1. In the English UI, menus still open from the right and icons sit on the wrong side: the layout
   does not mirror. `style.css` has ~21 physical `left/right/margin-left/…/text-align: left|right`
   rules.
2. English text is drawn with the Arabic fonts (Cairo/Almarai…). English needs its own font.
3. The trainee menu is badly laid out in English (clipped labels such as "& Delete Trainees",
   "y Trainee", icons at the wrong end, "0 WPM" for a trainee who never trained) and the user wants it
   more professional in both languages.
4. The remaining interface strings (dialogs, summary, certificates, analytics, settings messages,
   game overlay, dictation messages) are still Arabic-only (listed in task-011/013 reports).

## Acceptance criteria
### A. Mirrored layout
- [ ] Replace physical direction rules with logical ones (`margin-inline-start/end`,
      `padding-inline-*`, `inset-inline-start/end`, `text-align: start/end`, `border-inline-*`), or
      `[dir="ltr"]`/`[dir="rtl"]` pairs where no logical property exists. Directional icons
      (chevrons, arrows) flip in LTR. The keyboard, hands and exercise text keep their own direction
      rules from FEAT-19.
- [ ] Every dropdown/popover opens from the side of its trigger button and stays inside the window in
      both directions (trainee menu, lessons, tests, articles, dictation, settings selects).
- [ ] Test: a static test that `style.css` contains no physical `left|right` direction property
      except an explicit allow-list (keyboard/hand/text-display rules) with a reason per entry.

### B. Fonts
- [ ] UI font follows the UI language: Arabic keeps today's Arabic font choice; English uses
      `"Segoe UI Variable", "Segoe UI", system-ui, sans-serif` (no new font files).
- [ ] Exercise text font follows the **training** language: Arabic exercises use the selected Arabic
      font; English exercises use the English font. The font picker in Settings lists Arabic fonts for
      Arabic training and English fonts (Segoe UI Variable, Segoe UI, Consolas) for English training;
      the two choices are saved separately (`localStorage` `font_ar`, `font_en`, try/catch).

### C. Trainee menu (both languages)
- [ ] Header: round avatar with the trainee's initials (first letters of the first two words;
      Arabic and Latin), full name (ellipsis, full name in `title`), level chip, and a small line
      "Target X WPM · Best Y WPM" ("—" when no sessions).
- [ ] List of trainees: avatar, name, level chip, best speed in an aligned column ("—" when none),
      ✓ on the active trainee; the active row is highlighted; long names truncate cleanly.
- [ ] Actions in a separate section below a divider, same order in both languages: Add trainee,
      Manage trainees, Performance log, Analytics — icon at the inline-start, full label, no clipping.
- [ ] Opens aligned to its trigger in both directions; keyboard-accessible (Esc closes, arrows move).
- [ ] Pure helper in `typing-core.js` (held-out tests use this name):
      `TypingCore.getInitials(name)` → trimmed name split on whitespace; the first character (code
      point) of each of the first two words, Latin letters upper-cased; one word → its first
      character; empty/blank/non-string → `"?"`. Examples: "Saleh Osman" → "SO", "سارة أحمد علي" →
      "سأ", "  maria  " → "M", "" → "?".

### D. Remaining translation and CSP
- [ ] All dynamic interface strings in app.js / certificate-core.js / dictation-core.js messages go
      through `t()`: summary modal, analytics, settings messages, trainee management, certificates and
      achievements report (certificate text follows the UI language), dictation errors, game overlay,
      confirmations. User data and exercise content are not translated.
- [ ] Remove the remaining inline event handlers from index.html (use `addEventListener`) and drop
      `'unsafe-inline'` from `script-src` in the CSP meta (style-src may keep it if needed — say why).
- [ ] Extend the held-out-style rule test: with UI = en, after opening each dialog (settings tabs,
      analytics, summary, certificate, add-trainee, trainee manager) no Arabic interface text is
      visible except user data and exercise content.

### F. App icon (user request: a keyboard icon in the window title bar)
- [ ] New app icon showing a keyboard (simple, readable at 16×16, Fluent style, works on light and
      dark title bars). Keep an editable source (`assets/icon/keyboard-icon.svg`) and regenerate
      `assets/ui/app.ico` (16, 20, 24, 32, 48, 64, 256) and `assets/ui/app.png` from it with a script
      in the repo (update `generate_icon.ps1`, no hard-coded `F:\` paths).
- [ ] The window title-bar icon uses it: set the tao window icon from the embedded exe resource
      (e.g. `tao::platform::windows::IconExtWindows::from_resource`, matching the resource id winres
      uses) — no new crate. The exe, taskbar and installer icons use the same file.
- [ ] `index.html` declares `<link rel="icon" href="app.png">` so the `favicon.ico` 404 disappears.
- [ ] Manual check: screenshot of the title bar in the report.

### E. Tests and verification
- [ ] Red before green. Verify: `cargo build --release && cargo test --all-targets`; clippy no new warnings;
      scripts-load-together test passes.
- [ ] **Manual check in the report** (release build, temp APPDATA/LOCALAPPDATA, real WebView2), in
      both UI languages: screenshots or measured `getBoundingClientRect` of the trainee menu and one
      nav dropdown showing they open from the trigger's side; the computed `font-family` of the UI and
      of the exercise text for each training language; no console error (CSP violations included).

## Constraints
- In scope: `assets/ui/*`, `tests/**`, state files. Out of scope: curriculum, dictation samples
  (FEAT-21), Rust code (unless a served path is missing).
- Do not set the `review` field. Do NOT run git commands that merge, rebase or push.

## Review depth
quick-plus: front-end only, large and user-visible; held-out tests and a real-app check in both
directions by the reviewer.

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-014.done.md` (template `.maestro/report-template.md`), written LAST.
