# Task 013: FEAT-19 fix round 1: finish main-screen and index.html translation

- Feature id: `FEAT-19`
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: fix (review round 1)
- Branch: continue on `feature/FEAT-19` (tip `5dd7d0d`). Never commit on `main`, never merge.
- Findings: `.maestro/reviews/FEAT-19-round-1.md` (numbers below match it).

## Behaviour
With the UI language set to English, no Arabic interface text is visible on the main screen, and
`index.html` has no static interface text without a translation key. Everything else in FEAT-19 was
accepted (independence of the two languages and display rounding verified in the real app).

## Acceptance criteria
- [ ] **1 (blocking)** Translate the main screen completely: title bar, default exercise title and
      instruction, the hand guide (hand names, "(L) Left"/"(R) Right", finger names: pinky, ring,
      middle, index, thumb), finger badges, and level names (مبتدئ/متوسط/متقدم ↔
      Beginner/Intermediate/Advanced) wherever a level is displayed. A trainee's own name is user
      data and is never translated (the built-in default trainee name may be keyed).
- [ ] **2 (blocking)** `index.html`: every Arabic text node and every `title` / `placeholder` /
      `aria-label` containing Arabic, outside `#keyboard-view` and `#text-display`, sits on an
      element with the matching `data-i18n` / `data-i18n-title` / `data-i18n-placeholder` /
      `data-i18n-aria-label` key — including the settings, analytics, summary and certificate modal
      markup. Static markup that JS always rebuilds (e.g. old lesson/test dropdown items) is deleted
      instead. Add a test with this exact rule (parse index.html; fail listing offenders).
- [ ] **3** `en.json`: `app.title` / `titlebar.title` = "Typing Tutor", `settings.preferences.ui_language_title`
      = "Interface language:"; `ar.json`: "مدرب الطباعة" and "لغة الواجهة:". The two language
      options may keep their native names ("العربية", "English").
- [ ] Test: with UI = en in the vm independence test, no visible Arabic text remains in the main
      screen containers (header, nav, stats bar, guide section, exercise header) after init.
- [ ] Red before green. Verify: `cargo build --release && cargo test --all-targets`; clippy no new warnings.
- [ ] **Manual check in the report** (release build, temp APPDATA/LOCALAPPDATA, real WebView2): list
      any Arabic text still visible on the main screen with UI = en (expected: none except the
      trainee's own name, the training-language keyboard labels and the exercise text).

## Constraints
- In scope: `assets/ui/index.html`, `assets/ui/app.js`, `assets/ui/i18n/*.json`, `tests/**`, state files.
- Dynamic strings built in app.js for dialogs/certificates/analytics remain part 2 (list them again
  in the report); static markup for those dialogs in index.html is in scope here.
- Do not set the `review` field. Do NOT run git commands that merge, rebase or push.

## Review depth
quick-plus (same as round 1).

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-013.done.md` (template `.maestro/report-template.md`), written LAST.
