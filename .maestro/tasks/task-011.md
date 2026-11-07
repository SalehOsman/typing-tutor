# Task 011: Bilingual UI part 1 — i18n core, UI-language setting, direction, main screen and menus

- Feature id: `FEAT-19` (part 1 of 2; part 2 = remaining dialogs, certificates, messages, inline-handler removal)
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: feature
- Base: `main` at `816a639`. Work on branch `feature/FEAT-19`. Never commit on `main`, never merge.
- Background: `docs/curriculum-spec.md` (approved by the user; principle 6 and section 6.3).

## Behaviour
The app has two independent languages:
- **UI language** (new, in Settings): Arabic or English. It controls every piece of interface
  text and the page direction (`ar` → RTL, `en` → LTR).
- **Training language** (existing toggle on the main screen): Arabic or English. It controls only
  the exercise text, the on-screen keyboard labels and which lessons/tests/articles/dictations are
  listed.

Today the two are mixed: about 105 `isEn` branches in `app.js` pick interface text from the
**training** language (e.g. switching training to English turns the lesson/test/article menus and
nav labels English while the rest stays Arabic). The user explicitly wants this separated.

## Acceptance criteria
### A. i18n core (new `assets/ui/i18n-core.js`, IIFE like the other core files; held-out tests use this API)
```js
I18nCore.createTranslator(primaryDict, fallbackDict) // → t(key, params?)
//   t returns primaryDict[key], else fallbackDict[key], else the key itself;
//   "{name}" placeholders are replaced from params (missing param → left as "{name}")
I18nCore.detectDefaultLanguage(navigatorLanguages)    // → 'ar' if the first entry starts with "ar" (case-insensitive), else 'en'
```
- [ ] Dictionaries `assets/ui/i18n/ar.json` and `assets/ui/i18n/en.json`: flat `"key": "text"`
      objects, identical key sets, no empty values. Embedded in the release build like other assets
      and loaded with relative URLs.

### B. UI-language setting
- [ ] Settings → Preferences gets "Interface language / لغة الواجهة" (العربية / English). Saved in
      `localStorage` key `ui_language` (try/catch). First run with no saved value uses
      `detectDefaultLanguage(navigator.languages)`.
- [ ] Switching applies immediately without reload: `<html lang>` and `<html dir>` change, every
      translated element re-renders, menus are rebuilt. The keyboard and hands stay LTR as today;
      the exercise text direction keeps following the training language.

### C. Translated in this part
- [ ] **index.html static text**: every visible interface text and every `title` / `placeholder` /
      `aria-label` with interface text gets a key (`data-i18n`, `data-i18n-title`,
      `data-i18n-placeholder`, `data-i18n-aria-label`). Excluded: on-screen keyboard key labels
      inside `#keyboard-view` and the exercise text in `#text-display` (training content).
- [ ] **Main screen, nav and menus in app.js**: `updateNavLabels`, the lessons/tests/articles/
      dictation dropdowns (headers, stage names, empty states, buttons), stats bar labels, the
      training-language toggle tooltip, header buttons — all via `t()` and the **UI** language.
      No interface string in these paths may depend on the training language.
- [ ] **Curriculum names**: current lesson, stage and test titles move to i18n keys for **both**
      training languages and **both** UI languages (e.g. `curriculum.arabic.lesson.1.title` exists
      in ar.json and en.json). Keep today's lessons; the new curriculum (curriculum-spec) replaces
      them in a later feature, so do not invent new lessons here.
- [ ] Article **titles** stay in the article's own language; article **category** names follow the
      UI language.
- [ ] Untranslated parts of app.js (dialogs, summary, certificates, analytics, settings messages)
      may stay as they are in this part — list them in the report for part 2.

### D. Tests
- [ ] Node tests for `i18n-core.js` (fallback chain, placeholders, default-language detection).
- [ ] Key parity test (ar/en same keys, no empty values) and a test that every key referenced in
      index.html (`data-i18n*`) and in app.js (`t('…')` literals) exists in both dictionaries.
- [ ] Independence test (vm, all scripts loaded together like `tests/js/scripts_load_together.test.js`):
      with UI = ar, toggling the training language to English and back changes no `data-i18n`
      element text, nav label or menu header; with UI = en, the same. And switching the UI language
      changes them.
- [ ] Red before green for each behaviour in the report.
- [ ] Verify command passes: `cargo build --release && cargo test --all-targets`; clippy adds no new warnings.
- [ ] **Manual check in the report** (release build, temp `APPDATA`/`LOCALAPPDATA`, real WebView2):
      no console error on load; switch UI to English → page is LTR and the main screen/menus are
      English while training stays Arabic; switch training to English with UI Arabic → menus stay
      Arabic; a lesson can be typed and finished.

## Constraints
- In scope: `assets/ui/*` (incl. new `i18n-core.js`, `i18n/ar.json`, `i18n/en.json`), `tests/**`,
  `src/ui/assets_embed.rs`/`window.rs` only if needed to serve the new files, state files.
- Out of scope: curriculum content/engine (FEAT-20), certificates and dialogs translation (part 2),
  installer, README. Do not change scoring, storage or the browser-mode server.
- Keep the CSP working; load `i18n-core.js` as a normal script before `app.js`; add it to the
  scripts-load-together test. No top-level names shared between scripts.
- Do not set the `review` field. Do NOT run git commands that merge, rebase or push.

## Review depth
quick-plus: front-end only (no stored data beyond one localStorage preference), but large and
user-visible, so the reviewer will also run held-out tests and a real-app check.

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-011.done.md` (template `.maestro/report-template.md`), written LAST.
