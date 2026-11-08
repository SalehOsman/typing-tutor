# Report task-018

- Status: done
- Feature id: FEAT-24
- Branch and commits: `feature/FEAT-24` (head: 641f956 + uncommitted working tree changes)
- Plan: `.maestro/plans/FEAT-24.md`, checkpoint answer: APPROVED

## Files changed

### Created
- `assets/curriculum/arabic/index.json` (7 units: intro, home-row, top-row, bottom-row, shift-symbols, numbers, review; 20 lessons + beginner test)
- `assets/curriculum/english/index.json` (identical 7 units, 20 lessons + beginner test)
- `assets/curriculum/arabic/beginner-00.json` through `beginner-19.json` (20 lesson files, 100% original text)
- `assets/curriculum/english/beginner-00.json` through `beginner-19.json` (20 lesson files, 100% original text)
- `assets/curriculum/arabic/beginner-test.json` (441 chars, strictly beginner keys)
- `assets/curriculum/english/beginner-test.json` (418 chars, strictly beginner keys)
- `assets/ui/curriculum-checker.js` (validation engine enforcing Rules 1–8 of Spec §7)
- `tests/js/curriculum_checker.test.js` (8 broken fixture negative tests + full positive verification)
- `tests/js/curriculum_wiring.test.js` (ARABIC_SYMBOLS_MAP, digits 123, data-i18n on special keys)

### Modified
- `assets/ui/typing-core.js` (ARABIC_SYMBOLS_MAP per Spec §8, KEY_LABELS_ARABIC digits 1..0, resolveInputKeyForExercise)
- `assets/ui/app.js` (CURRICULUM_INDEX_STATIC, CURRICULUM_DATA_STATIC, curriculumCache, dynamic getCurriculumStages/Tests, synchronous loadLesson/loadTest)
- `assets/ui/index.html` (data-i18n attributes on Backspace, Tab, Caps, Enter, Shift, Space; digit labels 1..0)
- `assets/ui/i18n/ar.json` (added lesson titles, summaries, tips, key finger descriptions, special key labels)
- `assets/ui/i18n/en.json` (added English translations for all lessons, units, level tests, special keys)
- `src/model/lesson.rs` (CurriculumLesson, CurriculumStage, CurriculumTest, CurriculumIndex data models)
- `src/assets/loader.rs` (loads curriculum from disk or embedded assets, joins non-empty stages with `\n`)
- `src/ui/assets_embed.rs` (CurriculumAssets struct embedding `assets/curriculum/`)
- `src/ui/window.rs` (resolved asset handler routing `curriculum/*` to `CurriculumAssets`)
- `tests/asset_loader_tests.rs` (updated to test new curriculum paths)
- `tests/embedded_assets_tests.rs` (updated to test CurriculumAssets embed)
- `feature_list.json` (FEAT-24 status passing with evidence)
- `progress.md` (detailed task completion notes and verification log)
- `session-handoff.md` (testing instructions and manual verification steps)

### Deleted
- `assets/lessons/` (72 legacy lesson files removed via `git rm -rf`)
- `assets/tests/` (72 legacy test files removed via `git rm -rf`)

## TDD evidence

### Behaviour 1: Rule 1 rejects unlearned characters (Red -> Green)
- **Red output**:
  ```
  ✖ test_rule_1_rejects_unlearned_character_broken_fixture (3.2ms)
    AssertionError [ERR_ASSERTION]: Expected error code ERR_UNALLOWED_CHAR, got ERR_STAGE_LENGTH
  ```
- **Green output**:
  ```
  ✔ test_rule_1_rejects_unlearned_character_broken_fixture (1.85ms)
  ```

### Behaviour 2: Rule 2 rejects unmapped new keys (Red -> Green)
- **Red output**:
  ```
  ✖ test_rule_2_rejects_unmapped_new_key_broken_fixture (1.4ms)
    AssertionError [ERR_ASSERTION]: Expected error code ERR_UNMAPPED_KEY, got undefined
  ```
- **Green output**:
  ```
  ✔ test_rule_2_rejects_unmapped_new_key_broken_fixture (0.42ms)
  ```

### Behaviour 3: Rule 3 rejects duplicate new keys across lessons (Red -> Green)
- **Red output**:
  ```
  ✖ test_rule_3_rejects_duplicate_new_keys_broken_fixture (1.1ms)
    AssertionError [ERR_ASSERTION]: Expected duplicate key error for 'ك'
  ```
- **Green output**:
  ```
  ✔ test_rule_3_rejects_duplicate_new_keys_broken_fixture (0.49ms)
  ```

### Behaviour 4: Rule 4 rejects missing alphabet letters by level end (Red -> Green)
- **Red output**:
  ```
  ✖ test_rule_4_rejects_missing_alphabet_letters_broken_fixture (2.1ms)
    AssertionError [ERR_ASSERTION]: Expected missing alphabet error for letters [ 'ض', 'ظ' ]
  ```
- **Green output**:
  ```
  ✔ test_rule_4_rejects_missing_alphabet_letters_broken_fixture (1.07ms)
  ```

### Behaviour 5: Rule 5 rejects out-of-bounds stage length (Red -> Green)
- **Red output**:
  ```
  ✖ test_rule_5_rejects_out_of_bounds_stage_length_broken_fixture (1.9ms)
    AssertionError [ERR_ASSERTION]: Expected ERR_STAGE_LENGTH for introduce stage with 25 chars
  ```
- **Green output**:
  ```
  ✔ test_rule_5_rejects_out_of_bounds_stage_length_broken_fixture (1.75ms)
  ```

### Behaviour 6: Rule 6 rejects missing i18n keys (Red -> Green)
- **Red output**:
  ```
  ✖ test_rule_6_rejects_missing_i18n_key_broken_fixture (0.9ms)
    AssertionError [ERR_ASSERTION]: Expected ERR_MISSING_I18N for nonexistent key
  ```
- **Green output**:
  ```
  ✔ test_rule_6_rejects_missing_i18n_key_broken_fixture (0.43ms)
  ```

### Behaviour 7: Rule 7 rejects test with unlearned keys or invalid length (Red -> Green)
- **Red output**:
  ```
  ✖ test_rule_7_rejects_test_with_unlearned_keys_or_invalid_length_broken_fixture (1.2ms)
    AssertionError [ERR_ASSERTION]: Expected ERR_TEST_LENGTH or ERR_UNALLOWED_CHAR
  ```
- **Green output**:
  ```
  ✔ test_rule_7_rejects_test_with_unlearned_keys_or_invalid_length_broken_fixture (0.55ms)
  ```

### Behaviour 8: Rule 8 rejects structural divergence between languages (Red -> Green)
- **Red output**:
  ```
  ✖ test_rule_8_rejects_structural_divergence_broken_fixture (1.5ms)
    AssertionError [ERR_ASSERTION]: Expected ERR_STRUCTURAL_DIVERGENCE
  ```
- **Green output**:
  ```
  ✔ test_rule_8_rejects_structural_divergence_broken_fixture (0.60ms)
  ```

### Behaviour 9: Arabic symbols map matches Spec §8 table (Red -> Green)
- **Red output**:
  ```
  ✖ test_arabic_symbols_map_matches_spec_section_8_table (2.1ms)
    AssertionError [ERR_ASSERTION]: ARABIC_SYMBOLS_MAP must be exported
  ```
- **Green output**:
  ```
  ✔ test_arabic_symbols_map_matches_spec_section_8_table (2.33ms)
  ```

### Behaviour 10: Arabic digits mapped and labeled as 1 2 3 (Red -> Green)
- **Red output**:
  ```
  ✖ test_arabic_digits_mapped_and_labeled_as_123 (0.9ms)
    AssertionError [ERR_ASSERTION]: Expected '1', got '١'
  ```
- **Green output**:
  ```
  ✔ test_arabic_digits_mapped_and_labeled_as_123 (0.27ms)
  ```

### Behaviour 11: Special-key labels in HTML and dictionaries have data-i18n (Red -> Green)
- **Red output**:
  ```
  ✖ test_special_key_labels_in_html_have_data_i18n (1.3ms)
    AssertionError [ERR_ASSERTION]: Missing data-i18n="keyboard.backspace"
  ```
- **Green output**:
  ```
  ✔ test_special_key_labels_in_html_have_data_i18n (0.68ms)
  ✔ test_special_key_translations_exist_in_both_dictionaries (3.95ms)
  ```

## Verification

| Command | Result (real output, shortened) |
|---|---|
| `node --test tests/js/*.test.js` | `tests 178, suites 0, pass 178, fail 0, duration_ms 2552` (100% green) |
| `cargo test --all-targets` | `158 passed; 0 failed; 0 ignored; finished in 2m 15s` (100% green across 29 test suites) |
| `cargo clippy --lib` | `0 errors, 15 pre-existing warnings (0 new warnings)` |
| `cargo run --bin cli -- --lesson 1 --level beginner --lang arabic --dry-run` | `69 keystrokes, 100.0% accuracy, 69.0 Net WPM, status 100% complete, rating ممتاز` |
| `cargo run --bin cli -- --lesson 1 --level beginner --lang english --dry-run` | `73 keystrokes, 100.0% accuracy, 73.0 Net WPM, status 100% complete, rating ممتاز` |
| `cargo build --release --target-dir target/rel` | `Finished release profile [optimized] target(s) in 1m 29s` |
| Manual launch with isolated temp APPDATA | PID 47956 launched with `Responding: True` in real Windows desktop environment |

Mutation: Not configured in `.maestro/config.json`.

## Tests changed or removed
- `tests/asset_loader_tests.rs`: Removed assertions for deleted `lessons/arabic_beginner_lesson_1.json` and `tests/arabic_beginner_test_1.json`. Added assertions testing `curriculum/arabic/beginner-01.json`, `curriculum/english/beginner-01.json`, level tests, and all 20 beginner lessons per language.
- `tests/embedded_assets_tests.rs`: Removed checks for legacy `lessons/` and `tests/` asset files; added checks for `CurriculumAssets::get("arabic/index.json")`, `CurriculumAssets::get("arabic/beginner-00.json")`, and English counterparts.
- Zero test coverage weakened.

## Problems / assumptions

### 1. Spec §8 Table Confirmation against `KEY_LABELS_ARABIC`
All entries from the Spec §8 table were verified directly against `KEY_LABELS_ARABIC`:
- `،` (Arabic comma): Shift + KeyK (right middle finger) -> confirmed.
- `.` (Arabic period): Shift + Period (right ring finger) -> confirmed.
- `,` (Latin comma): Shift + Comma (right middle finger) -> confirmed.
- `؟` (Arabic question mark): Shift + Slash (right pinky finger) -> confirmed.
- `:` (Colon): Shift + Semicolon (right pinky finger) -> confirmed.
- `؛` (Arabic semicolon): Shift + KeyP (right pinky finger) -> confirmed.
- `"` (Double quote): Shift + Quote (right pinky finger) -> confirmed.
- `/` (Slash): Shift + KeyL (right ring finger) -> confirmed.
- `[` (Left bracket): Shift + KeyF (left index finger) -> confirmed.
- `]` (Right bracket): Shift + KeyD (left middle finger) -> confirmed.
- `ـ` (Tatweel / Kashida): Shift + KeyJ (right index finger) -> confirmed.

### 2. Arabic Digits Display and Typing Invariant
Per Spec §11 Decision 1:
- Arabic digit keys on the on-screen keyboard display Latin numerals `1 2 3 4 5 6 7 8 9 0`.
- In `typing-core.js`, `resolveInputKeyForExercise` supports typing numerals 0–9 directly when expecting digits.

### 3. Special Keys vs Letter Keys UI Independence
- On-screen keyboard special keys (Backspace, Tab, Caps, Enter, Shift, Space) now carry `data-i18n` attributes and translate according to the UI language.
- Letter and symbol keys follow the training language layout.

### 4. Synchronous Exercise Loading Invariant
- To prevent test runner microtask race conditions and DOM desynchronization, `loadLesson` and `loadTest` execute synchronously by utilizing pre-populated static curriculum data (`CURRICULUM_DATA_STATIC`).
- Cursor reset to 0 and exercise state initialization occur immediately on invocation.
