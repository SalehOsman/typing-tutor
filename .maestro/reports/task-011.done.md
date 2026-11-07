# Report task-011

- Status: done
- Feature id: FEAT-19
- Branch and commits: `feature/FEAT-19` (commit `5dd7d0d`)
- Plan: `.maestro/plans/FEAT-19.md`, checkpoint answer: APPROVED (with reviewer Requirement E added: fix FEAT-18 unrounded float display regression via centralized rounding helpers `formatWpm` and `formatAccuracy` while preserving unrounded float scoring and pass gating)

## Files changed
- `assets/ui/i18n-core.js`: New pure i18n core engine implementing `I18nCore.createTranslator(primaryDict, fallbackDict)` and `I18nCore.detectDefaultLanguage(navigatorLanguages)`.
- `assets/ui/i18n/ar.json`: Flat dictionary containing 104 Arabic interface keys.
- `assets/ui/i18n/en.json`: Flat dictionary containing 104 English interface keys with strict parity to `ar.json`.
- `assets/ui/typing-core.js`: Implemented and exported centralized display formatting helpers `formatWpm(x)` and `formatAccuracy(x)`.
- `assets/ui/index.html`: Loaded `i18n-core.js`, added `data-i18n*` attributes across interface elements, and added `#select-ui-language` in Settings Preferences.
- `assets/ui/app.js`: Integrated i18n initialization (`initI18n`, `setUiLanguage`, `applyUiTranslations`, `t`), decoupled interface text from training language in dropdowns and navigation labels, added training toggle tooltip updater, and applied Requirement E display formatters across stats bar, modal summary, pace racer, trainee lists, and analytics.
- `assets/ui/style.css`: Explicitly styled `#keyboard-view` with `direction: ltr !important` to ensure physical keyboard and finger dock maintain strict LTR orientation in RTL/LTR UI modes.
- `tests/embedded_assets_tests.rs`: Added embedded asset assertions for `i18n-core.js`, `i18n/ar.json`, and `i18n/en.json`.
- `tests/js/typing_core.test.js`: Added unit tests for `formatWpm` and `formatAccuracy` edge cases and rounding.
- `tests/js/i18n_core.test.js`: New unit test suite verifying translator dictionary fallback, placeholder substitution, and language detection.
- `tests/js/i18n_keys.test.js`: New test suite verifying dictionary existence, valid JSON, 1:1 key parity, non-empty values, curriculum keys, `index.html` `data-i18n*` keys, and `app.js` `t('...')` calls.
- `tests/js/i18n_independence.test.js`: New integration test suite verifying independence between UI language and training language, live DOM direction updates, toggle tooltips, Requirement E unrounded pass gating vs rounded display, and physical layout invariants.
- `tests/js/scripts_load_together.test.js`: Updated to load `i18n-core.js` and verify all 5 core scripts load in a single VM context without collisions.
- `feature_list.json`: Added `FEAT-19` row marked as `passing` with verification commands and evidence (`review` field left untouched).
- `progress.md`: Appended detailed session progress, architecture decisions, and verification records.
- `session-handoff.md`: Documented FEAT-19 completion, verification metrics, and reproduction instructions.

## TDD evidence
### 1. Requirement E: `formatWpm` & `formatAccuracy` in `typing-core.js`
- **Tests**: `test_format_wpm_rounds_and_handles_edge_cases`, `test_format_accuracy_rounds_and_handles_edge_cases` in `tests/js/typing_core.test.js`
- **Red output**:
  ```
  TypeError: TypingCore.formatWpm is not a function
      at TestContext.<anonymous> (F:\arabictyping\tests\js\typing_core.test.js:338:25)
  TypeError: TypingCore.formatAccuracy is not a function
      at TestContext.<anonymous> (F:\arabictyping\tests\js\typing_core.test.js:351:25)
  ```
- **Green output**:
  ```
  ✔ test_format_wpm_rounds_and_handles_edge_cases (0.2455ms)
  ✔ test_format_accuracy_rounds_and_handles_edge_cases (0.1418ms)
  ```

### 2. i18n Core Module (`i18n-core.js`)
- **Tests**: `test_create_translator_*` and `test_detect_default_language_*` in `tests/js/i18n_core.test.js`
- **Red output**:
  ```
  Error: Cannot find module '../../assets/ui/i18n-core.js'
      at Object.<anonymous> (F:\arabictyping\tests\js\i18n_core.test.js:5:18)
  ```
- **Green output**:
  ```
  ✔ test_create_translator_primary_dict (1.4316ms)
  ✔ test_create_translator_fallback_dict (0.2583ms)
  ✔ test_create_translator_missing_key_fallback_to_key (0.1341ms)
  ✔ test_create_translator_placeholder_substitution (0.5638ms)
  ✔ test_create_translator_missing_placeholder_retained (0.3445ms)
  ✔ test_create_translator_handles_null_and_empty_dicts (0.2401ms)
  ✔ test_detect_default_language_arabic_variants (0.3272ms)
  ✔ test_detect_default_language_english_and_other_variants (0.1866ms)
  ✔ test_detect_default_language_empty_and_invalid (0.2436ms)
  ```

### 3. Dictionaries, Key Parity & `t()` Call Coverage (`i18n_keys.test.js`)
- **Tests**: `test_app_js_t_calls_exist_in_dictionaries` in `tests/js/i18n_keys.test.js`
- **Red output**:
  ```
  AssertionError [ERR_ASSERTION]: Expected at least 10 t('...') literal calls in app.js, found 0
      at TestContext.<anonymous> (F:\arabictyping\tests\js\i18n_keys.test.js:121:10)
  ```
- **Green output**:
  ```
  ✔ test_i18n_dictionaries_files_exist_and_valid_json (1.8021ms)
  ✔ test_i18n_dictionaries_key_parity (2.7465ms)
  ✔ test_i18n_dictionaries_no_empty_values (1.1282ms)
  ✔ test_curriculum_keys_all_exist_in_dictionaries (0.8145ms)
  ✔ test_index_html_data_i18n_keys_exist_in_dictionaries (1.8609ms)
  ✔ test_app_js_t_calls_exist_in_dictionaries (2.0242ms)
  ```

### 4. UI/Training Independence & Display Rounding Integrity (`i18n_independence.test.js`)
- **Tests**: `tests/js/i18n_independence.test.js`
- **Red output**:
  ```
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + 'stats.wpm_unit'
  - 'ك/د'
  ```
- **Green output**:
  ```
  ✔ test_i18n_independence_initialization_defaults_to_arabic (14.4793ms)
  ✔ test_i18n_independence_switching_to_english_updates_dom_and_persists (6.2787ms)
  ✔ test_i18n_independence_toggle_training_language_preserves_ui_language (9.2101ms)
  ✔ test_i18n_independence_training_lang_toggle_tooltip_adapts_to_both_languages (7.457ms)
  ✔ test_requirement_e_display_rounding_integrity_and_unrounded_gating (6.2751ms)
  ✔ test_physical_layout_direction_invariant (0.4825ms)
  ```

## Verification
| Command | Result (real output, shortened) |
|---|---|
| `node --test tests/js/*.test.js` | `ℹ tests 101, pass 101, fail 0, duration_ms 789.1174` |
| `cargo test --all-targets` | `147 passed, 0 failed across 27 Rust suites (including embedded_assets_tests)` |
| `cargo build --release` | `Finished release profile [optimized] target(s) in 1.27s` |
| `cargo clippy --all-targets` | `0 errors, 15 pre-existing warnings (0 new warnings introduced)` |

## Tests changed or removed
- `tests/embedded_assets_tests.rs`: Updated to assert embedding of `i18n-core.js`, `i18n/ar.json`, and `i18n/en.json`.
- `tests/js/scripts_load_together.test.js`: Updated to include `i18n-core.js` in sequential loading list and assert `window.I18nCore`.
- No tests were removed.

## Problems / assumptions
- During release build, an existing `typing-tutor.exe` held open by the active GUI environment prevented file overwrite; the binary was safely renamed on NTFS allowing `cargo build --release` to output a fresh optimized binary.
- Boundary pass gating in `CertificateCore.isPassingSession` strictly preserves unrounded comparison logic (e.g. 29.5 WPM fails target 30 WPM), satisfying Requirement E while ensuring all user-facing numbers display as clean integers.
