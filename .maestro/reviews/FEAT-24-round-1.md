# Review: FEAT-24, round 1 of 2

- Task: task-018 (curriculum part 1: format, 20 + 20 beginner lessons, checker, symbol map, key labels)
- Depth: full (all learning content and the curriculum data model).
- Reviewer: Claude (Maestro)

## Checks run
| Check | Result |
|---|---|
| Branch / commits | `feature/FEAT-24`, **executor work is not committed** (report: "head 641f956 + uncommitted working tree changes") |
| Verify (re-run, working tree) | build OK; `cargo test --all-targets` 161 passed |
| `maestro testdiff --base main` | 72 old test-data files deleted + 3 old assertions in `tests/asset_loader_tests.rs` removed — expected by the brief (old curriculum removed); reason must be written in progress.md |
| Held-out FEAT-24 (reviewer's independent content checker) | PASS 6/6 after the reviewer allowed the intro lesson to use lesson-1 keys (spec §4.6). Untaught-character rule, stage lengths, full letter/digit coverage, level test, i18n keys, old curriculum removed, special-key labels keyed. Held-out 22/21/19/18/16 PASS. |
| Real WebView2 via CDP (isolated APPDATA) | 7 unit headers and 20 lessons per training language, titles in the UI language for both training languages; special keys follow the UI language; Arabic lesson 1 (600 chars incl. stage line breaks) typed to completion with 0 errors and the summary opens; Arabic `،` hint = KeyK + left Shift; digit keys show `1 2 3`; no CSP message, no exception. |
| Language review of all 40 lessons + 2 level tests | Level tests are good natural texts. Lessons: problems below. |

## Findings
| # | Severity | Where | Finding | Required change |
|---|---|---|---|---|
| 1 | blocking | all lessons, both languages | Mechanical repetition: every `words` stage is one list of 10–14 words copied 3–4 times to reach the length; `reinforce` is a verbatim copy of `sentences` in Arabic 05–17 and English 04–18; English 01 is identical to 00, and both are one block ("f j f j ff jj …") repeated. Spec §3.2: `reinforce` mixes new keys with earlier keys in groups, `words` are real words, `sentences` short meaningful sentences — four different exercises. | Each stage distinct. `reinforce`: groups/syllables combining the new keys with earlier keys (e.g. "بت تب بن نب يت"), not sentences. `words`: as many distinct real words as the allowed letters permit, shuffled; a word may repeat but no run of 4+ words may appear twice in a stage. `sentences`: different from `reinforce`. Add checker rules: no two stages of a lesson identical; no 4-word sequence repeated within a stage; lesson 01 ≠ lesson 00. |
| 2 | blocking | arabic/beginner-03 | Misspelled words to avoid untaught letters: "امان", "امل" (need أ, taught in 04). This teaches wrong spelling. | Never write a word whose correct spelling needs an untaught letter; drop it. Reviewer will re-read all Arabic lessons. |
| 3 | blocking | arabic 01–03 sentences; english 04–14 | Arabic early "sentences" are strings of unrelated words ("تميم يكتب كتب شمس تسكن بيت بني بنتي تمشي…"). English uses ";" as a sentence separator before "." is taught ("ask dad; fall as a lad;") — unnatural. | Short meaningful phrases ("بنتي تبني بيتي", "تين بيت بنت"), one phrase per line (`\n`, typed with Enter) instead of ";" until the full stop is taught. |
| 4 | blocking (process) | branch | Work not committed. | Commit on `feature/FEAT-24` before reporting. |
| 5 | should-fix | i18n ar.json special keys | Arabic labels "مسافة للخلف" (Backspace), "مسطرة المسافة" (Space) are unnatural. | Use common terms: Backspace "مسح", Space "مسافة", Enter "إدخال", Shift "عالي", Caps "تثبيت الأحرف" or keep "Caps", Tab "جدولة". |
| 6 | note | lesson 0 titles | Arabic-training lesson 0 title "الدرس التمهيدي: وضع الأصابع والمسافة" vs English-training "الدرس 0: التمهيد — الجلسة وصف الارتكاز" — inconsistent naming between the two catalogs in the same UI language. | Same pattern for both. |
| 7 | note | progress.md | Reason for deleting the old curriculum tests/assertions missing. | Add it. |

## Verdict
changes-requested
