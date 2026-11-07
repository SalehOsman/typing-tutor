# Task 018: New curriculum part 1 — format, beginner lessons (ar + en), content checker, Arabic symbol map

- Feature id: `FEAT-24`
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: feature
- Base: `main` at `d917a52`. Work on branch `feature/FEAT-24`. Never commit on `main`, never merge.
- **Read first:** `docs/curriculum-spec.md` (approved by the user; §5.1, §5.2, §6.2, §7 and §11 were
  UPDATED on 2026-11-08 — Arabic order now follows tybaa.com in 20 lessons, English 20 lessons (TypingClub order); take
  only the order from references, never copy their texts). Sections 2, 3.2, 5.1, 5.2, 6, 7, 8 and
  11 are requirements for this task. Section 9/9b (lesson engine, stars, level certificates) is a
  later feature — do not build it here.

## User decisions for this task
1. Until the lesson engine exists, each new lesson is shown in today's lesson screen as **one
   continuous exercise**: its stage texts joined with `\n` (Enter between stages — Enter already works).
2. The new beginner curriculum **replaces** today's lessons and tests now (no migration; old history
   records simply do not match new lessons).
3. **You write the exercise texts**; the reviewer checks their language quality; the user reads lessons
   1–3 of each language.

## Acceptance criteria
### A. Files and format (spec §6)
- [ ] `assets/curriculum/arabic/index.json` and `assets/curriculum/english/index.json` (embedded in the
      release build), each exactly:
```json
{ "language": "arabic",
  "levels": [ { "id": "beginner",
                "units": [ { "id": "intro",    "lessons": ["ar-beginner-00"] },
                           { "id": "home-row", "lessons": ["ar-beginner-01", "ar-beginner-02", "ar-beginner-03"] },
                           … ],
                "test": "ar-beginner-test" } ] }
```
      Lesson ids `ar-beginner-00` … `ar-beginner-19` (20 lessons) / `en-beginner-00` … `en-beginner-19`
      (20 lessons) — spec §5.1/§5.2 as updated 2026-11-08; files `<language>/beginner-NN.json`; level test `<language>/beginner-test.json`.
- [ ] Lesson files follow spec §6.2 (`id, language, level, order, unit, new_keys, goal, i18n, stages`).
      Units and `new_keys` per spec §5.1 (Arabic) and §5.2 (English). The last lesson of each language = review (no new keys). Units, in this order for both languages:
      `intro`, `home-row`, `top-row`, `bottom-row`, `shift-symbols`, `numbers`, `review`.
      Lesson 00 = intro: for now only its trial exercise (spec §4 item 6) as one `introduce` stage;
      the onboarding screens come with the engine.
- [ ] Level test file: `{ "id", "language", "level": "beginner", "type": "level-test", "text" }`,
      300–600 characters, using only beginner keys.
- [ ] All titles, summaries, tips and per-key finger instructions are i18n keys present in both
      `assets/ui/i18n/ar.json` and `en.json` (spec §6.3 naming).

### B. Content rules (spec §2, §3.2, §6.2) — enforced by the checker in C
- Allowed characters in a lesson = its `new_keys` + all earlier lessons' `new_keys` + space + `\n`
  (`لا`/`لأ`/`لإ`/`لآ` count as their two letters; capitals allowed from the English Shift lesson on).
- No punctuation in Arabic sentences before lesson 11, none in English before the lessons that teach it.
- Stage lengths: introduce 60–150, reinforce 150–300, words 150–300, sentences 150–350 characters;
  `words`/`sentences` optional only when real words are impossible (English lesson 1).
- Words must be real words; sentences short and meaningful, natural Modern Standard Arabic / plain
  English. No invented words to fill space.

### C. Content checker (spec §7, all 8 rules) as automated tests
- [ ] Rust or Node tests (run by `cargo test --all-targets`) implementing every rule of spec §7,
      including: by the end of the beginner level every Arabic letter
      (ا ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي ة ى ء أ إ آ ؤ ئ) and every English
      letter a–z has been taught; digits 0–9 taught in the `numbers` unit; both indexes have the same levels, the same units in the
      same order and a level test (lesson counts per unit may differ — spec §7 rule 8 as updated).
      Each rule has a red test with a deliberately broken fixture.

### D. Wiring (interim, decision 1)
- [ ] Remove `ARABIC_LESSONS`, `ENGLISH_LESSONS`, `ARABIC_TESTS`, `ENGLISH_TESTS` and the old
      `assets/lessons/`, `assets/tests/`; `getCurriculumStages` / `getCurriculumTests` and the
      certificate catalog are built from `index.json` + i18n. Lesson menu: units as stage headers,
      all lessons of the level with titles in the UI language. Tests menu: the beginner level test (duration chips
      keep working). Lesson/test loading uses the joined stage texts through `startExercise`.
- [ ] `src/assets/loader.rs` and the CLI read the new format (`cargo run --bin cli -- --lesson 1 …`
      still works).

### E. Keyboard fixes (spec §8 + user report)
- [ ] Arabic symbol map per spec §8 table (`،` `.` `,` `؟` `:` `؛` `"` `/` `[` `]` `ـ` with their real
      Arabic 101 keys and Shift), replacing the use of the English `COMMON_SYMBOLS_MAP` for Arabic.
      Write in the report which table entries you could confirm against `KEY_LABELS_ARABIC`.
- [ ] Arabic digits taught and displayed as `1 2 3` (spec §11 decision 1): keyboard labels and
      mappings.
- [ ] **User report:** with UI = English the on-screen keyboard still shows Arabic labels on special
      keys ("مسح" on Backspace, "عالي" on both Shift keys, "مسافة (Space)" on the space bar). Special-key
      labels (Backspace, Tab, Caps, Enter, Shift, Space) follow the **UI** language via i18n; letter
      labels keep following the training language.

### F. Tests and verification
- [ ] Red before green. Verify: `cargo build --release && cargo test --all-targets`; clippy no new warnings.
- [ ] **Manual check in the report** (release build, temp APPDATA/LOCALAPPDATA, real WebView2): both
      training languages, lesson menu shows 20 Arabic / 20 English lessons in 7 units, lesson 1 and the level test can be
      typed to completion (Enter between stages), special-key labels follow the UI language.

## Constraints
- In scope: `assets/curriculum/**`, `assets/ui/*`, `assets/lessons`, `assets/tests` (delete),
  `src/assets/loader.rs`, `src/bin/cli.rs`, `src/model/lesson.rs`, `tests/**`, state files.
- Out of scope: lesson engine, intro screens, stars/badges, level certificates (spec §9/9b),
  intermediate/advanced content.
- Do not set the `review` field. Do NOT run git commands that merge, rebase or push.

## Review depth
full, because it replaces all learning content and the curriculum data model, and its quality is
user-facing (the reviewer will read the texts and run held-out content checks).

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-018.done.md` (template `.maestro/report-template.md`), written LAST.
