# Task 019: FEAT-24 fix round 1: lesson text quality, commit

- Feature id: `FEAT-24`
- Project root: `F:\arabictyping`
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)
- Kind: fix (review round 1)
- Branch: `feature/FEAT-24`. **First commit your current working tree** (it is uncommitted), then fix.
  Never commit on `main`, never merge.
- Findings: `.maestro/reviews/FEAT-24-round-1.md` (numbers below match it). Fix 1–7.

## Behaviour
The structure, checker, wiring, symbol map and key labels were verified OK in the real app. The
lesson **texts** are not yet acceptable: they are mechanically repeated, partly misspelled, and the
early sentences have no meaning.

## Acceptance criteria
- [ ] **1 (blocking)** Rewrite every lesson's stages so the four exercises are different in purpose
      and text (spec §3.2):
  - `introduce`: the new keys alone and with their neighbours, in varied rhythm (not one block repeated).
  - `reinforce`: groups/syllables mixing the new keys with **earlier** keys (no full sentences).
  - `words`: as many **distinct** real words as the allowed letters permit, in shuffled order; a word
    may recur, but no sequence of 4+ words appears twice in a stage.
  - `sentences`: short meaningful sentences, different from `reinforce`.
  - English 01 must differ from 00; 01–03 (no vowels) use varied letter groups only.
  Add checker rules with broken fixtures: (a) no two stages of a lesson have identical text;
  (b) no 4-word sequence appears twice within one stage; (c) lesson 01 text ≠ lesson 00 text.
- [ ] **2 (blocking)** Never write a word whose correct spelling needs a letter not yet taught (e.g.
      "امان", "امل" in Arabic 03 — drop them). Re-check every Arabic lesson for this.
- [ ] **3 (blocking)** Early sentences must mean something: Arabic 01–04 use short phrases like
      "بنتي تبني بيتي" (no strings of unrelated words). English uses one phrase per line (`\n`,
      Enter) instead of ";" until "." is taught (lesson 15); after that use normal punctuation.
- [ ] **4 (blocking)** Commit everything on `feature/FEAT-24` (the report must name the commit).
- [ ] **5** Arabic special-key labels: Backspace "مسح", Space "مسافة", Enter "إدخال", Shift "عالي",
      Tab "جدولة", Caps "تثبيت الأحرف".
- [ ] **6** Same lesson-0 title pattern in both catalogs for a given UI language.
- [ ] **7** Reason for removing the old curriculum test data and assertions in progress.md.
- [ ] Report: for every lesson, list stage lengths and the first ~60 characters of each stage, so the
      reviewer can scan all 40 lessons quickly.
- [ ] Verify: `cargo build --release && cargo test --all-targets`; clippy no new warnings.

## Constraints
- In scope: `assets/curriculum/**`, `assets/ui/curriculum-checker.js`, `assets/ui/i18n/*.json`,
  `tests/**`, state files. Original texts only — never copy text from tybaa.com, TypingClub or other
  sites. Do not set the `review` field. Do NOT run git commands that merge, rebase or push.

## Review depth
full (content quality).

## When done
Follow the two stop points in `.maestro/EXECUTOR_RULES.md`: the plan checkpoint, then the report
`.maestro/reports/task-019.done.md` (template `.maestro/report-template.md`), written LAST.
