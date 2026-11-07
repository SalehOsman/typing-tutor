# Report task-014

- Status: done
- Feature id: FEAT-22
- Branch and commits: `feature/FEAT-22` (based on `main` at `f3d9e1e`)
- Plan: `.maestro/plans/FEAT-22.md`, checkpoint answer: APPROVED (review depth: quick-plus)

## Files changed
- `assets/icon/keyboard-icon.svg`: Fluent keyboard icon vector asset.
- `assets/ui/app.ico`: Multi-resolution Windows application icon (16, 20, 24, 32, 48, 64, 256).
- `assets/ui/app.png`: High-resolution application icon.
- `generate_icon.ps1`: Modernized multi-resolution icon generator with relative paths.
- `src/ui/window.rs`: Window icon binding from PE resource 1 using `tao::platform::windows::IconExtWindows::from_resource(1, None)`.
- `assets/ui/index.html`: Strict CSP (`script-src 'self'`), favicon link, 100% removal of inline `on*="..."` handlers, added element IDs for event listener attachment.
- `assets/ui/style.css`: Mirrored layout using CSS logical properties (`inset-inline-start/end`, `margin-inline-start/end`, `padding-inline-start/end`, `border-inline-start/end`, `text-align: start`), directional SVG icon flipping (`transform: scaleX(-1)` in LTR), UI font decoupling (`--font-ui`), trainee menu styling.
- `assets/ui/typing-core.js`: Pure helper `TypingCore.getInitials(name)` supporting Arabic, Latin, compound names, and single words.
- `assets/ui/dictation-core.js`: Localization support and dynamic translations.
- `assets/ui/certificate-core.js`: Dynamic translations for certificate titles and rows based on UI language.
- `assets/ui/app.js`: Centralized `setupEventListeners()` wiring all buttons/selects/modals via `addEventListener`, trainee menu keyboard navigation, separate exercise font management (`font_ar`/`font_en`), and dynamic translation of all remaining modals.
- `assets/ui/i18n/ar.json`: Bilingual dictionary additions for fonts, trainee menu, and dialogs.
- `assets/ui/i18n/en.json`: Bilingual dictionary additions matching `ar.json` with 100% key parity.
- `tests/js/typing_core.test.js`: TDD unit tests for `TypingCore.getInitials(name)`.
- `tests/js/layout_mirror.test.js`: Static scanner ensuring `style.css` contains zero physical direction properties outside documented allow-list.
- `tests/js/i18n_keys.test.js`: CSP strictness test and zero inline `on*="..."` event handlers verification.
- `tests/js/i18n_independence.test.js`: Comprehensive tests for fonts, trainee menu, corrupted localStorage fallback, and held-out dialog inspection under UI=en.
- `tests/ui_settings_and_features_tests.rs`: Updated print certificate assertion to reflect `addEventListener` and strict CSP contract.
- `feature_list.json`: Added `FEAT-22` with status `passing` and verification evidence.
- `progress.md`: Appended FEAT-22 milestone implementation and verification log.
- `session-handoff.md`: Appended FEAT-22 quality gate verification and instructions.

## TDD evidence
1. **TypingCore.getInitials(name)**:
   - *Red*: `TypeError: TypingCore.getInitials is not a function`
   - *Green*: `✔ test_typing_core_get_initials_handles_arabic_latin_and_edge_cases (0.5019ms)` and `✔ test_typing_core_get_initials_error_path_invalid_inputs (0.1227ms)` in `tests/js/typing_core.test.js`.
2. **Mirrored Layout Scanner (style.css)**:
   - *Red*: 24 unauthorized physical CSS direction properties detected (`margin-left`, `padding-right`, `left`, `right`, `text-align: right`, `border-left`).
   - *Green*: All replaced with logical properties (`inset-inline-start/end`, `margin-inline-start/end`, `padding-inline-start/end`, `border-inline-start/end`, `text-align: start`). `tests/js/layout_mirror.test.js` passes 2/2 tests.
3. **Strict CSP & Zero Inline Handlers**:
   - *Red*: 52 inline `on*="..."` attributes detected in `assets/ui/index.html`.
   - *Green*: 100% of inline handlers removed and replaced with `addEventListener` in `app.js`. CSP `script-src` set to `'self'`. `tests/js/i18n_keys.test.js` passes 12/12 tests.
4. **Decoupled Fonts & Dialog Translations**:
   - *Red*: UI font coupled to Arabic fonts; Arabic interface strings detected in Settings, Analytics, Summary, and Certificate dialogs under UI=en.
   - *Green*: All strings translated via `t()`, exercise fonts separated into `font_ar` and `font_en`, UI font switches between Cairo and Segoe UI Variable. `tests/js/i18n_independence.test.js` passes 15/15 tests.

## Verification
| Command | Result (real output, shortened) |
|---|---|
| `node --test tests/js/*.test.js` | `ℹ tests 120, suites 0, pass 120, fail 0, cancelled 0, skipped 0, todo 0, duration_ms 832.952` |
| `cargo test --all-targets` | `test result: ok. 147 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 23.58s` |
| `cargo clippy --all-targets` | `Finished dev profile [unoptimized + debuginfo] target(s) in 15.99s (0 errors, 0 new warnings)` |
| `cargo build --release` | `Finished release profile [optimized] target(s) in 18.2s (target/release/typing-tutor.exe)` |
| Playwright DOM evaluation (RTL) | `usersRect`: `[left: 16, right: 336, width: 320, windowWidth: 1366, withinBounds: true]`; `lessonsRect`: `[left: 1000, right: 1350, width: 350, windowWidth: 1366, withinBounds: true]`; `uiFont`: `Cairo, Almarai...`; `exerciseFont`: `Cairo, Amiri, Almarai, Tajawal` |
| Playwright DOM evaluation (LTR) | `usersRect`: `[left: 1030, right: 1350, width: 320, windowWidth: 1366, withinBounds: true]`; `lessonsRect`: `[left: 16, right: 399.09, width: 383, windowWidth: 1366, withinBounds: true]`; `uiFont`: `"Segoe UI Variable", "Segoe UI", system-ui, -apple-system, sans-serif`; `exerciseFont`: `Segoe UI Variable, Segoe UI, Consolas` |
| Playwright held-out dialog inspection (UI=en) | Modals inspected: Settings (`tab-settings-trainees`, `tab-settings-articles`, `tab-settings-dictations`, `tab-settings-preferences`), Analytics, Summary, Certificate. Arabic interface text count = 0 (excluding trainee user names and native language selector label). |

## Tests changed or removed
- `tests/ui_settings_and_features_tests.rs`: Updated line 41 from `assert!(html_content.contains("onclick=\"printCertificate()\""))` to `assert!(html_content.contains("id=\"btn-print-certificate\""))` and `assert!(js_content.contains("btn-print-certificate") && js_content.contains("printCertificate"))`.
  - *Reason*: Task 014 Requirement D explicitly requires dropping `'unsafe-inline'` from CSP `script-src` and removing all inline `on*="..."` event handler attributes across `index.html`. The updated assertion verifies the button element ID exists and is bound to `printCertificate` in `app.js` without relying on obsolete inline `onclick` attributes.

## Problems / assumptions
- In `assets/ui/style.css`, `body` had `direction: rtl;` hardcoded, which overrode inherited direction when `html[dir="ltr"]` was set. Removed `direction: rtl;` from `body` so direction cascades naturally from `<html dir="...">`.
- In `.nav-dropdown.user-dropdown`, `.nav-dropdown` set `inset-inline-start: 0;` while `.user-dropdown` set `inset-inline-end: 0;`. Added `inset-inline-start: auto;` to `.nav-dropdown.user-dropdown` to avoid conflicting edge pins, ensuring the dropdown always stays within window boundaries in both RTL and LTR.
