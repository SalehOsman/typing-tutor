# Task 017: Header font picker readable in dark mode

- Feature id: `FEAT-23`
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: fix
- Base: `main` at `b676045` (FEAT-21 merged). Work on branch `feature/FEAT-23`. Never commit on `main`, never merge.

## Behaviour (user report)
In dark mode, opening the header font picker (`#font-family-select`, class `.font-select`) shows a
white list with white text, so it looks empty. The other six selects (class `.pref-select`) are fine
(user confirmed). Cause: `.font-select` has `background: transparent` and `color: var(--text-main)`,
so the native popup keeps the default white background while the option text is white.

## Acceptance criteria
- [ ] The font picker's popup follows the current theme in both light and dark mode: option
      background and text use the same theme tokens as `.pref-select` (e.g. `--card-bg`,
      `--text-main`), and the page declares `color-scheme: light` / `color-scheme: dark` per
      `[data-theme]` so native popups and scrollbars follow the theme. The closed control keeps its
      current look in the header.
- [ ] Nothing changes for the other selects (no regression in light or dark mode).
- [ ] Test: a static CSS test that `.font-select option` (or the select itself) gets a non-transparent
      themed background and text colour, and that `color-scheme` is set for both themes.
- [ ] Verify: `cargo build --release && cargo test --all-targets`; clippy no new warnings.
- [ ] **Manual check in the report** (release build, temp APPDATA/LOCALAPPDATA, real WebView2): in dark
      and light mode, the computed `background-color` and `color` of a `#font-family-select option`
      differ and match the theme; screenshot of the open picker in dark mode.

## Constraints
- In scope: `assets/ui/style.css` (and `index.html` only if a class is needed), `tests/**`, state files.
- Do not set the `review` field. Do NOT run git commands that merge, rebase or push.

## Review depth
quick (CSS only).

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-017.done.md` (template `.maestro/report-template.md`), written LAST.
