# Session Handoff — Wave 3 Curriculum Round 3 & Practice Articles (`GAP-20` .. `GAP-21`)

## Branch & Implementation Status
- **Git Branch**: `feature/wave3-curriculum-articles` (branched from `feature/wave2-transport-persistence` `393740d`)
- **Completed Wave**: Wave 3 (`GAP-20`, `GAP-21`)
- **Status**: Complete & Verified (`feature_list.json` `GAP-20`..`GAP-21` marked `"passing"`; `GAP-22`..`GAP-25` remain `"not-started"`)
- **Blockers**: None

---

## Summary of Delivered Work

1. **`GAP-20` (`92d4af3`) — Curriculum Checker Rule 13, Intra-Lesson Deduplication & Sentence Refinements**:
   - Added `collectRule13Violations` and `checkRule13` (forbidding 5+ consecutive shared words between stages within a lesson) in [assets/ui/curriculum-checker.js](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/curriculum-checker.js).
   - Refactored `composeLessonText` in [assets/ui/typing-core.js](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/typing-core.js) (`collectWordRunSet`, `appendNonOverlappingWords`) to prevent repeated word runs in `standard` mode and preserve `\n` line breaks inside `sentences` stages (while keeping lessons `0..5` standard mode newline-free).
   - Rewrote Arabic lessons `beginner-01..18.json` and English lessons `beginner-03..14,18.json`, synced `CURRICULUM_DATA_STATIC` in [assets/ui/app.js](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/app.js), and added regression coverage in [tests/js/curriculum_checker.test.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/curriculum_checker.test.js) and [tests/js/lesson_text_composition.test.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/lesson_text_composition.test.js).
2. **`GAP-21` (`938f763`) — Original Diacritic-Free Bilingual Articles, Single Binary Embedding & History Wiring**:
   - Replaced legacy [assets/articles/all_articles.json](file:///f:/TypingTutorWorkspace/typing-tutor/assets/articles/all_articles.json) with 80 original bilingual practice articles (40 Arabic + 40 English across `history`, `literat`, `science`, `sports`), free of untaught Arabic diacritics and smart punctuation, and verified 100% typable against `TypingCore.matchKeystroke` and keyboard maps.
   - Added `pub struct ArticleAssets` in [src/ui/assets_embed.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/assets_embed.rs), added `#[serde(default)] pub title: String` in [src/model/article.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/model/article.rs), wired `articles/` resolution in [src/ui/window.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/window.rs), and added embedded fallback in [src/assets/loader.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/assets/loader.rs).
   - Removed inline `ARABIC_ARTICLES` / `ENGLISH_ARTICLES` blobs from [assets/ui/app.js](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/app.js), added `loadBuiltinArticles()` (`fetch('articles/all_articles.json')`) populating categorized `#dropdown-articles` and recording accurate `Article` category/filename/title in session history and `renderSessionsTable`, with unit/integration verification in [tests/embedded_assets_tests.rs](file:///f:/TypingTutorWorkspace/typing-tutor/tests/embedded_assets_tests.rs), [tests/asset_resolver_tests.rs](file:///f:/TypingTutorWorkspace/typing-tutor/tests/asset_resolver_tests.rs), [tests/js/articles_navigation.test.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/articles_navigation.test.js), and [tests/js/helpers/dom_vm_harness.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/helpers/dom_vm_harness.js).

---

## Verification Table (Run After Final Code Edit `938f763`)

| Check / Command | Scope | Result | Status |
|---|---|---|---|
| `node --test tests/js/*.test.js` | All JS test files | `324 passed, 0 failed` (`5133.1497ms`) | PASS |
| `cargo test --all-targets` | 32 integration suites + 3 unit harnesses | `201 passed, 0 failed` | PASS |
| `cargo clippy --all-targets` | Rust crate & tests | `0 errors`, 11 pre-existing warnings in `src/` (`0` new) | PASS |
| `cargo build --release` | Release desktop executable | Built cleanly in `1m 02s` | PASS |
| `npx --yes ecc-agentshield scan --path .` | Security & config audit | `Grade A (100/100)`, `0` findings | PASS |

---

## Files Changed (`393740d..HEAD`)
- **Curriculum & Articles**: `assets/articles/all_articles.json`, `assets/curriculum/arabic/beginner-01..18.json`, `assets/curriculum/english/beginner-03..14,18.json`
- **Production code**: `assets/ui/app.js`, `assets/ui/curriculum-checker.js`, `assets/ui/typing-core.js`, `src/assets/loader.rs`, `src/model/article.rs`, `src/ui/assets_embed.rs`, `src/ui/window.rs`
- **Tests**: `tests/asset_resolver_tests.rs`, `tests/embedded_assets_tests.rs`, `tests/js/articles_navigation.test.js`, `tests/js/curriculum_checker.test.js`, `tests/js/helpers/dom_vm_harness.js`, `tests/js/lesson_text_composition.test.js`
- **Project state**: `feature_list.json`, `progress.md`, `session-handoff.md`

---

## Next Session Startup Steps (**Wave 4**: `GAP-22` .. `GAP-23`)
1. Obtain user approval to proceed with **Wave 4** (`GAP-22`, `GAP-23`) on an isolated branch from `feature/wave3-curriculum-articles`.
2. Follow `feature_list.json` strictly (**One Active Feature at a Time**):
   - **`GAP-22`**: Eliminate double-embedded curriculum duplication (`CURRICULUM_DATA_STATIC` in `app.js` vs `CurriculumAssets`), exclude `curriculum-checker.js` from production `EmbeddedAssets`, prune dead Rust `engine`/`game`/`assets`/`cli` modules and unused `unicode-segmentation` dependency, and eliminate all Clippy warnings (`cargo clippy --all-targets -- -D warnings`).
   - **`GAP-23`**: Fix non-greedy modal regex in `tests/js/i18n_independence.test.js`, remove phantom legacy element shims in `tests/js/helpers/dom_vm_harness.js`, remove duplicate `tests/js_tests.rs` CI double-run, and prune 96 dead legacy curriculum i18n keys.
