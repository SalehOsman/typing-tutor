# Plan: FEAT-24 New Curriculum Part 1 — Format, Beginner Lessons (ar + en), Content Checker, Arabic Symbol Map

- Feature id: `FEAT-24`
- Task: Task 018
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Reference: `docs/curriculum-spec.md` updated 2026-11-08

---

## 1. Approach & Rejected Alternatives

### Chosen Approach

1. **Curriculum Manifests & 7 Units Structure (Spec §5.1, §5.2, §6, Acceptance Criteria A)**:
   - Create `assets/curriculum/arabic/index.json` and `assets/curriculum/english/index.json` sharing the exact same 7 units in identical order:
     1. `"intro"`
     2. `"home-row"`
     3. `"top-row"`
     4. `"bottom-row"`
     5. `"shift-symbols"`
     6. `"numbers"`
     7. `"review"`
   - Arabic has 20 beginner lessons (`ar-beginner-00` to `ar-beginner-19`) and level test `"ar-beginner-test"`.
   - English has 20 beginner lessons (`en-beginner-00` to `en-beginner-19`) and level test `"en-beginner-test"`.
   - Both manifest files will be embedded in release builds via `CurriculumAssets` in `src/ui/assets_embed.rs`.

2. **Complete Lesson-to-Unit & New Keys Mapping**:

   #### Arabic (20 lessons, 00 to 19):
   | Lesson ID | Unit | New Keys (`new_keys`) | Pedagogical Focus / Notes |
   |---|---|---|---|
   | `ar-beginner-00` | `intro` | `[]` | Intro trial exercise (75 chars) practicing anchor keys `ب`, `ت`, space |
   | `ar-beginner-01` | `home-row` | `["ب", "ت", "ن", "ي"]` | Indexes and middles in home position (`+ space`) |
   | `ar-beginner-02` | `home-row` | `["م", "س", "ك", "ش"]` | Rings and pinkies on home row |
   | `ar-beginner-03` | `home-row` | `["ا", "ل"]` | Index stretches to center |
   | `ar-beginner-04` | `home-row` | `["أ", "ط"]` | Pinky right `ط`, Left Shift + index right `أ` |
   | `ar-beginner-05` | `home-row` | `["،", ":", "\""]` | Home row punctuation: Shift + `ن` / `ك` / `ط` |
   | `ar-beginner-06` | `top-row` | `["ع", "ق"]` | Top row index stretches |
   | `ar-beginner-07` | `top-row` | `["ه", "ث"]` | Top row middle fingers |
   | `ar-beginner-08` | `top-row` | `["خ", "ص"]` | Top row ring fingers |
   | `ar-beginner-09` | `top-row` | `["ح", "ض"]` | Top row pinkies |
   | `ar-beginner-10` | `top-row` | `["ج", "د", "ذ"]` | Pinkies extended (`ذ` on Backquote) |
   | `ar-beginner-11` | `top-row` | `["غ", "ف", "إ"]` | Index fingers and Shift + `غ` (`إ`) |
   | `ar-beginner-12` | `bottom-row` | `["ة", "ر", "لا"]` | Bottom row indexes (`لا` single key B) |
   | `ar-beginner-13` | `bottom-row` | `["و", "ؤ"]` | Bottom row middle fingers |
   | `ar-beginner-14` | `bottom-row` | `["ز", "ء"]` | Bottom row ring fingers |
   | `ar-beginner-15` | `bottom-row` | `["ظ", "ئ"]` | Bottom row pinkies |
   | `ar-beginner-16` | `bottom-row` | `["ى", "آ", ".", "؟"]` | Pinky/ring punctuation `.` `؟` + Shift `آ` + `ى` |
   | `ar-beginner-17` | `shift-symbols` | `["لأ", "لإ", "لآ", "؛"]` | Shift Lam-Alef ligatures + Arabic semicolon `؛` |
   | `ar-beginner-18` | `numbers` | `["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]` | Top digit row (`1 2 3` digits per decision 1) |
   | `ar-beginner-19` | `review` | `[]` | Comprehensive beginner review across all learned keys |
   - **Level Test**: `assets/curriculum/arabic/beginner-test.json` (`id: "ar-beginner-test"`, 300–600 chars, beginner keys only).

   #### English (20 lessons, 00 to 19):
   | Lesson ID | Unit | New Keys (`new_keys`) | Pedagogical Focus / Notes |
   |---|---|---|---|
   | `en-beginner-00` | `intro` | `[]` | Intro trial exercise (75 chars) practicing anchor keys `f`, `j`, space |
   | `en-beginner-01` | `home-row` | `["f", "j"]` | Indexes in home position (`+ space`); letter groups only |
   | `en-beginner-02` | `home-row` | `["d", "k"]` | Middle fingers; letter groups only |
   | `en-beginner-03` | `home-row` | `["s", "l"]` | Ring fingers; letter groups only (no vowels yet) |
   | `en-beginner-04` | `home-row` | `["a", ";"]` | Pinkies; vowel `a` enables real words (`fall`, `ask`, `lad`...) |
   | `en-beginner-05` | `home-row` | `["g", "h"]` | Index stretches to center (`glad`, `half`, `flash`...) |
   | `en-beginner-06` | `top-row` | `["t", "y"]` | Top row index stretches |
   | `en-beginner-07` | `top-row` | `["r", "u"]` | Top row index fingers |
   | `en-beginner-08` | `top-row` | `["e", "i"]` | Top row middle fingers |
   | `en-beginner-09` | `top-row` | `["w", "o"]` | Top row ring fingers |
   | `en-beginner-10` | `top-row` | `["q", "p"]` | Top row pinky fingers |
   | `en-beginner-11` | `bottom-row` | `["v", "m"]` | Bottom row index fingers |
   | `en-beginner-12` | `bottom-row` | `["c", ","]` | Bottom row middle fingers + comma `,` |
   | `en-beginner-13` | `bottom-row` | `["z", "n"]` | Left pinky `z`, Right index stretch `n` |
   | `en-beginner-14` | `bottom-row` | `["x", "b"]` | Left ring `x`, Left index stretch `b` |
   | `en-beginner-15` | `bottom-row` | `[".", "/"]` | Right ring `.` + Right pinky `/` |
   | `en-beginner-16` | `shift-symbols` | `["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z", "'"]` | Capital letters via opposite-hand Shift + apostrophe `'` |
   | `en-beginner-17` | `shift-symbols` | `["?", "!", ":", "\"", "-"]` | Shifted punctuation symbols |
   | `en-beginner-18` | `numbers` | `["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]` | Top digit row |
   | `en-beginner-19` | `review` | `[]` | Comprehensive beginner review across all learned keys |
   - **Level Test**: `assets/curriculum/english/beginner-test.json` (`id: "en-beginner-test"`, 300–600 chars, beginner keys only).

3. **Content Originality & Punctuation Constraints (§6.2, §11 item 5)**:
   - All exercise texts are 100% original. Zero copied texts from tybaa.com, TypingClub, or other sources.
   - Punctuation appears only from the lesson that introduces it:
     - Arabic: `، : "` from lesson 05; `. ؟` from lesson 16; `؛` from lesson 17.
     - English: `;` from lesson 04; `,` from lesson 12; `. /` from lesson 15; `'` from lesson 16; `? ! : " -` from lesson 17.
   - For English lessons 01–03, no vowels exist yet, so `words` and `sentences` stages are omitted (per spec §3.2 and §5.2); real words begin at lesson 04 with `a`.
   - Stage character bounds enforced strictly:
     - `introduce`: 60–150 characters
     - `reinforce`: 150–300 characters
     - `words`: 150–300 characters (optional for English lessons 01–03)
     - `sentences`: 150–350 characters (optional for English lessons 01–03)

4. **Automated Content Checker (Spec §7, Acceptance Criteria C)**:
   - Implement `assets/ui/curriculum-checker.js` (with CommonJS export for Node.js test runner) and `tests/js/curriculum_checker.test.js`.
   - Enforce all 8 rules:
     - **Rule 1**: Every char in each stage text ∈ allowed keys for that lesson.
     - **Rule 2**: Every `new_keys` entry exists in physical finger map (`ARABIC_MAPPINGS` or `ENGLISH_MAPPINGS`).
     - **Rule 3**: No character is repeated in `new_keys` across two lessons.
     - **Rule 4**: Full alphabet coverage: all 36 Arabic letter glyphs, all 26 English a–z letters, and digits `0–9` in `numbers` unit.
     - **Rule 5**: Stage lengths satisfy exact bounds.
     - **Rule 6**: All i18n keys referenced in lessons exist in both `ar.json` and `en.json`.
     - **Rule 7**: Level test text is 300–600 chars using only taught keys.
     - **Rule 8 (Updated)**: Both indexes have the same levels (`beginner`), the same 7 units in the same order (`intro`, `home-row`, `top-row`, `bottom-row`, `shift-symbols`, `numbers`, `review`), and a level test.
   - Provide a Red test with a deliberately broken fixture for each of the 8 rules.

5. **Keyboard & Digits Fixes (Spec §8, §11, Acceptance Criteria E)**:
   - Create `ARABIC_SYMBOLS_MAP` in `assets/ui/typing-core.js` implementing Spec §8 table:
     - `،` -> `Shift + KeyK` (Right Middle)
     - `.` -> `Shift + Period` (Right Ring)
     - `,` -> `Shift + Comma` (Right Middle)
     - `؟` -> `Slash + Shift` (Right Pinky)
     - `:` -> `Semicolon + Shift` (Right Pinky)
     - `؛` -> `KeyP + Shift` (Right Pinky)
     - `"` -> `Quote + Shift` (Right Pinky)
     - `/` -> `KeyL + Shift` (Right Ring)
     - `[` -> `KeyF + Shift` (Left Index)
     - `]` -> `KeyD + Shift` (Left Middle)
     - `ـ` -> `KeyJ + Shift` (Right Index)
     - Map Arabic digits `1`..`0` to `Digit1`..`Digit0` (spec §11 decision 1).
   - In `assets/ui/typing-core.js`: Update `KEY_LABELS_ARABIC` Digit1..Digit0 to `['1', '!']` .. `['0', '(']`.
   - In `assets/ui/index.html`: Update digit row initial text to `1`..`0` and add `data-i18n` to special keys (Backspace, Tab, Caps, Enter, Shift, Space).
   - Update `applyTranslations()`: update special-key labels according to UI language (`keyboard.backspace`, etc.) while letter/digit labels follow training language.

6. **Wiring, Interim Lesson Screen & CLI (Acceptance Criteria D)**:
   - Remove `ARABIC_LESSONS`, `ENGLISH_LESSONS`, `ARABIC_TESTS`, `ENGLISH_TESTS` from `assets/ui/app.js`.
   - Delete legacy directories `assets/lessons/` and `assets/tests/`.
   - In `assets/ui/app.js`: Load `curriculum/<lang>/index.json` and lesson JSONs. Build `getCurriculumStages` and `getCurriculumTests` dynamically from index and i18n.
   - In `loadLesson(num)`: Join non-review stages with `\n` into a single continuous exercise, passed via `startExercise`.
   - In `loadTest(num)`: Load level test text, passed via `startExercise`.
   - In Rust `src/assets/loader.rs` and `src/model/lesson.rs`: Read new curriculum format, joining stages with `\n` so `cargo run --bin cli -- --lesson 1 …` works seamlessly.
   - Embed curriculum files in release binary via `CurriculumAssets` in `src/ui/assets_embed.rs` and handle `curriculum/*` route in `src/ui/window.rs`.

---

## 2. Files to Create or Change

### Files to Create
1. `assets/curriculum/arabic/index.json`: 7 units, 20 lessons (`ar-beginner-00` … `ar-beginner-19`), level test `ar-beginner-test`.
2. `assets/curriculum/english/index.json`: 7 units, 20 lessons (`en-beginner-00` … `en-beginner-19`), level test `en-beginner-test`.
3. `assets/curriculum/arabic/beginner-00.json` … `beginner-19.json`: 20 Arabic lesson files adhering to spec §6.2.
4. `assets/curriculum/english/beginner-00.json` … `beginner-19.json`: 20 English lesson files adhering to spec §6.2.
5. `assets/curriculum/arabic/beginner-test.json`: Arabic beginner level test (300–600 chars).
6. `assets/curriculum/english/beginner-test.json`: English beginner level test (300–600 chars).
7. `assets/ui/curriculum-checker.js`: Pure curriculum validation engine enforcing Spec §7 rules 1–8.
8. `tests/js/curriculum_checker.test.js`: Test suite with positive validation and 8 broken-fixture tests.
9. `tests/curriculum_checker_tests.rs`: Rust integration test verifying curriculum files and loader in `cargo test --all-targets`.

### Files to Change
1. `assets/ui/i18n/ar.json` & `assets/ui/i18n/en.json`: Add titles, summaries, tips, key tips for all 20 Arabic + 20 English lessons, 7 unit titles, level test titles, and special-key labels (`keyboard.backspace`, etc.) with 100% key parity.
2. `assets/ui/typing-core.js`: Add `ARABIC_SYMBOLS_MAP`, update `KEY_LABELS_ARABIC` digits to `1 2 3`.
3. `assets/ui/app.js`: Remove hardcoded lesson/test tables; dynamic `getCurriculumStages` and `getCurriculumTests` from `index.json` + i18n; join stages with `\n` in `loadLesson`; wire `ARABIC_SYMBOLS_MAP`; update special-key labels on UI language change.
4. `assets/ui/index.html`: Update digit row text to `1`..`0`; add `data-i18n` to special keys.
5. `src/model/lesson.rs`: Add structs for curriculum JSON parsing (`LessonCurriculum`, `TestCurriculum`, `CurriculumIndex`).
6. `src/assets/loader.rs`: Read from `assets/curriculum/`, joining stages with `\n`.
7. `src/ui/assets_embed.rs`: Add `CurriculumAssets` embed for `assets/curriculum/`.
8. `src/ui/window.rs`: Route `curriculum/*` requests to `CurriculumAssets` in release mode.
9. `tests/asset_loader_tests.rs`: Update assertions for new curriculum structure.
10. `tests/embedded_assets_tests.rs`: Add assertions for `CurriculumAssets`.

### Files to Delete
- `assets/lessons/` (all legacy 72 files).
- `assets/tests/` (all legacy 72 files).

---

## 3. Tests to Write (One per Requirement & One per Error Path)

### C. Content Checker Tests (`tests/js/curriculum_checker.test.js` & `tests/curriculum_checker_tests.rs`)
1. **Rule 1 (Requirement)**: `test_rule_1_all_stage_characters_allowed_in_lesson`
   - Verifies every character in all 20 Arabic and 20 English lessons is within the lesson's allowed keys.
2. **Rule 1 (Error Path)**: `test_rule_1_rejects_unlearned_character_broken_fixture`
   - Broken fixture with an unlearned character (e.g. `ص` in Arabic lesson 1 or `e` in English lesson 1) is rejected with `ERR_UNALLOWED_CHAR`.
3. **Rule 2 (Requirement)**: `test_rule_2_all_new_keys_exist_in_finger_mappings`
   - Verifies every key in `new_keys` across all lessons exists in `ARABIC_MAPPINGS` or `ENGLISH_MAPPINGS`.
4. **Rule 2 (Error Path)**: `test_rule_2_rejects_unmapped_new_key_broken_fixture`
   - Broken fixture with an unmapped key (e.g. `€`) is rejected with `ERR_UNMAPPED_KEY`.
5. **Rule 3 (Requirement)**: `test_rule_3_no_duplicate_new_keys_across_lessons`
   - Verifies no character appears in `new_keys` of more than one lesson.
6. **Rule 3 (Error Path)**: `test_rule_3_rejects_duplicate_new_keys_broken_fixture`
   - Broken fixture introducing `ب` in both lesson 1 and lesson 3 is rejected with `ERR_DUPLICATE_KEY`.
7. **Rule 4 (Requirement)**: `test_rule_4_full_alphabet_and_digits_covered_by_beginner_level`
   - Verifies all 36 Arabic letter glyphs, all 26 English a–z letters, and digits 0–9 in `numbers` unit are taught.
8. **Rule 4 (Error Path)**: `test_rule_4_rejects_missing_alphabet_letters_broken_fixture`
   - Broken fixture omitting letter `ظ` or `q` is rejected with `ERR_INCOMPLETE_ALPHABET`.
9. **Rule 5 (Requirement)**: `test_rule_5_stage_lengths_within_spec_bounds`
   - Verifies introduce (60–150), reinforce (150–300), words (150–300), and sentences (150–350) character lengths.
10. **Rule 5 (Error Path)**: `test_rule_5_rejects_out_of_bounds_stage_length_broken_fixture`
    - Broken fixture with an introduce stage of 30 characters is rejected with `ERR_STAGE_LENGTH`.
11. **Rule 6 (Requirement)**: `test_rule_6_all_referenced_i18n_keys_exist_in_dictionaries`
    - Verifies all titles, summaries, tips, and key_tips exist in both `ar.json` and `en.json`.
12. **Rule 6 (Error Path)**: `test_rule_6_rejects_missing_i18n_key_broken_fixture`
    - Broken fixture referencing missing key `lesson.ar-beginner-99.title` is rejected with `ERR_MISSING_I18N`.
13. **Rule 7 (Requirement)**: `test_rule_7_level_test_uses_only_taught_keys_and_valid_length`
    - Verifies level tests are 300–600 chars and contain only taught keys.
14. **Rule 7 (Error Path)**: `test_rule_7_rejects_test_with_unlearned_keys_or_invalid_length_broken_fixture`
    - Broken fixture with unlearned symbol or length < 300 chars is rejected with `ERR_INVALID_TEST`.
15. **Rule 8 (Requirement - Updated)**: `test_rule_8_index_structural_parity_between_languages`
    - Verifies both indexes share level `beginner`, identical 7 units in identical order (`intro`, `home-row`, `top-row`, `bottom-row`, `shift-symbols`, `numbers`, `review`), and a level test.
16. **Rule 8 (Error Path)**: `test_rule_8_rejects_structural_divergence_broken_fixture`
    - Broken fixture with unit order mismatch is rejected with `ERR_INDEX_MISMATCH`.

### E. Keyboard & Digits Fixes Tests
17. **Requirement**: `test_arabic_symbols_map_matches_spec_section_8_table`
    - Verifies `،`, `.`, `,`, `؟`, `:`, `؛`, `"`, `/`, `[`, `]`, `ـ` map to their Arabic 101 Shift keys and fingers.
18. **Requirement**: `test_arabic_digits_mapped_and_labeled_as_123`
    - Verifies `Digit1`..`Digit0` are mapped to `1`..`0` and labeled as `1 2 3` in `KEY_LABELS_ARABIC`.
19. **Requirement**: `test_special_key_labels_follow_ui_language`
    - Verifies Backspace, Tab, Caps, Enter, Shift, Space display Arabic in `ar` and English in `en`.
20. **Error Path**: `test_arabic_symbols_map_rejects_english_symbol_positions`
    - Confirms that Arabic `.` does NOT map to `Period` without Shift, and `[` does NOT map to `BracketLeft`.

### D. Wiring & Loader Tests
21. **Requirement**: `test_asset_registry_loads_new_curriculum_lessons_and_tests`
    - In `tests/asset_loader_tests.rs`: verifies `registry.get_lesson("arabic", "beginner", 1)` and `registry.get_test("arabic", "beginner", 1)` load correctly with joined stage text.
22. **Requirement**: `test_cli_dry_run_executes_with_new_curriculum`
    - Verifies `cargo run --bin cli -- --lesson 1 --level beginner --lang arabic --dry-run` succeeds.
23. **Requirement**: `test_embedded_assets_embeds_curriculum_manifests_and_lessons`
    - In `tests/embedded_assets_tests.rs`: verifies `CurriculumAssets::get("arabic/index.json")` and lesson files are embedded.

---

## 4. Steps in Order

1. **Step 1 - Plan Checkpoint**:
   - Write updated `.maestro/plans/FEAT-24.md`.
   - Call `maestro_checkpoint` with `task_id: "018"`, `project: "F:\\arabictyping"`, and summary.
   - Wait for `APPROVED` verdict before proceeding to implementation.

2. **Step 2 - TDD Red Phase (Content Checker & Broken Fixtures)**:
   - Create `assets/ui/curriculum-checker.js` with validators for Rules 1–8.
   - Create `tests/js/curriculum_checker.test.js` with the 8 broken fixture tests and positive verification.
   - Run `node --test tests/js/curriculum_checker.test.js` to observe expected failure (Red).

3. **Step 3 - Curriculum Manifests & Content Authoring**:
   - Create `assets/curriculum/arabic/index.json` (7 units, 20 lessons: `ar-beginner-00` .. `ar-beginner-19`, test `ar-beginner-test`).
   - Create `assets/curriculum/english/index.json` (7 units, 20 lessons: `en-beginner-00` .. `en-beginner-19`, test `en-beginner-test`).
   - Write all 20 Arabic lesson files (`beginner-00.json` to `beginner-19.json`) with original, natural MSA texts following stage lengths and allowed characters.
   - Write all 20 English lesson files (`beginner-00.json` to `beginner-19.json`) with original, natural English texts following stage lengths and allowed characters.
   - Write `assets/curriculum/arabic/beginner-test.json` and `assets/curriculum/english/beginner-test.json` (300–600 chars each).
   - Add all lesson titles, summaries, tips, key tips, unit titles, and test titles to `assets/ui/i18n/ar.json` and `en.json` (100% key parity).
   - Re-run `tests/js/curriculum_checker.test.js` to confirm all 8 rules pass green.

4. **Step 4 - Rust Curriculum Loader, Models & Release Embedding**:
   - Update `src/model/lesson.rs` with curriculum deserialization structs.
   - Update `src/assets/loader.rs` to load from `assets/curriculum/` and join stages with `\n`.
   - Add `CurriculumAssets` embed in `src/ui/assets_embed.rs` and route `curriculum/*` in `src/ui/window.rs`.
   - Remove legacy `assets/lessons/` and `assets/tests/`.
   - Update `tests/asset_loader_tests.rs` and `tests/embedded_assets_tests.rs`.
   - Verify `cargo test --test asset_loader_tests` and `cargo run --bin cli -- --lesson 1 --level beginner --lang arabic --dry-run` pass.

5. **Step 5 - Keyboard Fixes, Symbols Map & Special-Key Localization**:
   - Implement `ARABIC_SYMBOLS_MAP` in `assets/ui/typing-core.js` and `assets/ui/app.js` matching Spec §8 table.
   - Update `KEY_LABELS_ARABIC` digits to `1 2 3`.
   - Update `assets/ui/index.html` digit row text and add `data-i18n` to special keys.
   - Add special key translations (`keyboard.backspace`, `keyboard.tab`, `keyboard.caps`, `keyboard.enter`, `keyboard.shift_left`, `keyboard.shift_right`, `keyboard.space`) to `ar.json` and `en.json`.
   - Update `applyTranslations()` to localize special keys based on UI language.

6. **Step 6 - UI Curriculum Wiring**:
   - Remove `ARABIC_LESSONS`, `ENGLISH_LESSONS`, `ARABIC_TESTS`, `ENGLISH_TESTS` from `assets/ui/app.js`.
   - Dynamically populate lesson and test dropdowns from `index.json` and i18n dictionaries.
   - In `loadLesson`: fetch curriculum JSON and pass joined stage texts to `startExercise`.
   - In `loadTest`: fetch level test JSON and pass text to `startExercise`.
   - Verify certificate catalog adapts cleanly to new stages and level test.

7. **Step 7 - Self-Verification & Quality Gates**:
   - Run `cargo test --all-targets` and `node --test tests/js/*.test.js`.
   - Run `cargo build --release` and `cargo clippy --all-targets`.
   - Conduct manual verification on release binary with clean temp AppData in real WebView2:
     - Verify 20 Arabic lessons in 7 units and 20 English lessons in 7 units in the lesson menu.
     - Type Lesson 1 to completion (Enter between stages).
     - Type Level Test to completion.
     - Verify special keys follow UI language while letters/digits follow training language.
   - Update `feature_list.json` and `progress.md`.
   - Write `.maestro/reports/task-018.done.md` as the very last step.
