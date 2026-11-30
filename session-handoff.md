# Session Handoff — Wave 1 Critical Fixes (`GAP-11` .. `GAP-16`)

## Branch & Implementation Status
- **Git Branch**: `feature/wave1-critical-fixes` (branched from `feature/FEAT-24-r2` `9bd9e1e`; Wave 0 audit ledger at `4b22e99`)
- **Completed Wave**: Wave 1 (`GAP-11`, `GAP-12`, `GAP-13`, `GAP-14`, `GAP-15`, `GAP-16`) + Phase 4 review refactor (`8afc98c`)
- **Status**: Complete & Verified (`feature_list.json` `GAP-11`..`GAP-16` marked `"passing"`; `GAP-17`..`GAP-25` remain `"not-started"`)
- **Blockers**: None

---

## Summary of Delivered Work

1. **`GAP-11` (`1fcb10e`) — Typographic Punctuation Normalization & `en-sample-01`**:
   - Expanded `TypingCore.normalizeExerciseText` (`assets/ui/typing-core.js`) to strip zero-width chars (`\uFEFF\u200B-\u200D`) and normalize NBSP (`\u00A0`), en/em/minus dashes (`[\u2013\u2014\u2212]`), curly quotes (`[\u2018\u2019\u02BC\u201C\u201D]`), and ellipsis (`\u2026`).
   - Fixed `assets/ui/dictation-samples/samples.json` (`ar-sample-01` punctuation and `en-sample-01` `"Speaking Fingers"` + ASCII `'-'`).
2. **`GAP-12` (`6979c2d`) — Persistent Profile Stats Hydration**:
   - Added `TypingCore.computeProfileAggregateStats(profile)` (`assets/ui/typing-core.js`) and `hydrateProfileStoreStats(store)` (`assets/ui/app.js`) so header pill, trainee cards (`assets/ui/dictation-core.js`), and analytics modal derive `best_net_wpm`, `total_practice_time_secs`, `avgNetWpm`, and `avgAccuracy` from `profile.history` across cold starts.
3. **`GAP-13` (`cf97adb`) — Authored Tests, Pass Criteria, Lesson 0 Certificates & Course Copy**:
   - Restricted `getCurriculumTests(lang)` (`assets/ui/app.js`) to authored tests (`id: 1`, `{ accuracy: 95, wpm: 'target' }`) and aligned `tests/js/scripts_load_together.test.js` with the single authored test per language.
   - Updated `CertificateCore.isPassingSession` (`assets/ui/certificate-core.js`) for `goal.wpm === 'target'`, enabled Lesson `0` certificates (`id < 0`), added `'المرحلة السابعة'` to `ARABIC_STAGE_ORDINALS`, and updated `cert.subtitle_course` / `cert.praise_course` copy in `ar.json` and `en.json`.
4. **`GAP-14` (`3b5ff50`) — Built-in & Custom Article Repeat, Next & Category Persistence**:
   - Updated `TypingCore.resolveRepeatTarget` (`assets/ui/typing-core.js`) and `saveSessionResult`, `goToNextLesson`, `repeatCurrentLesson`, and `loadArticle` (`0` index guard) in `assets/ui/app.js` using `currentArticleId`.
5. **`GAP-15` (`f535783`) — LTR Direction, i18n Integrity, Modal Key Safety & 32-Char Bounds**:
   - Fixed `.text-stream-container[dir="ltr"]` & `[dir="ltr"]`/`[dir="rtl"]` hand guide CSS rules (`assets/ui/style.css`).
   - Added `maxlength="32"` (`assets/ui/index.html`) and aligned 32-char + case-insensitive duplicate trainee enforcement across `assets/ui/app.js`, `src/model/profile.rs`, and `src/ui/ipc.rs`.
   - Removed raw `<bdi>` HTML from `intro_guide.rule_accuracy`, fixed `common.lang_ar`, Arabic gender & key labels, and localized 27 dictation/article/weak-keys UI strings in `ar.json`, `en.json`, `dictation-core.js`, and `app.js`.
   - Fixed `#modal-app-dialog` Enter-on-Cancel destructive bug, topmost modal `Escape` closing inside inputs, and `#modal-add-user` Enter submission (`assets/ui/app.js`).
6. **`GAP-16` (`33e5d5f`, `8afc98c`) — Shadda Backquote, Cross-Layout Punctuation, IME/CapsLock & Cleanup**:
   - Updated `Backquote` shifted label & remap to Shadda (`ّ` U+0651) in `typing-core.js` and `index.html`.
   - Added cross-layout Arabic punctuation remapping, `e.isComposing` / `keyCode === 229` IME guards, CapsLock XOR mapping, and `#capslock-indicator` badge (`app.js`, `index.html`, `style.css`, `ar.json`, `en.json`).
   - Excluded newlines and captured Lam-Alef ligatures in `recordUserMistake`, and purged per-trainee `localStorage` keys (`user_mistakes_*`, `words_war_highscore_*`) in `confirmDeleteTrainee` (`app.js`).
   - Deduplicated `updateCapsLockIndicator(e)` and table-drove modal `Escape` dispatch in `8afc98c`.

---

## Verification Table (Run After Final Edit `8afc98c`)

| Check / Command | Scope | Result | Status |
|---|---|---|---|
| `node --test tests/js/*.test.js` | 37 JS test files | 314 passed, 0 failed (`3.97s`) | PASS |
| `cargo test --all-targets` | 32 integration suites + 3 unit harnesses | 182 passed, 0 failed | PASS |
| `cargo clippy --all-targets` | Rust crate & tests | 0 errors, 14 pre-existing warnings in `src/` | PASS |
| `cargo build --release` | Release desktop executable | Built in `59.84s` | PASS |
| `npx --yes ecc-agentshield scan --path f:\arabictyping` | Repository & config security | Grade A (100/100), 0 findings | PASS |

---

## Files Changed (`4b22e99..HEAD`)
- **Production code**: `assets/ui/app.js`, `assets/ui/certificate-core.js`, `assets/ui/dictation-core.js`, `assets/ui/dictation-samples/samples.json`, `assets/ui/i18n/ar.json`, `assets/ui/i18n/en.json`, `assets/ui/index.html`, `assets/ui/style.css`, `assets/ui/typing-core.js`, `src/model/profile.rs`, `src/ui/ipc.rs`
- **Tests**: `tests/js/articles_navigation.test.js`, `tests/js/certificate_core.test.js`, `tests/js/dictation_core.test.js`, `tests/js/keyboard_shift_visual_guide.test.js`, `tests/js/profile_stats_persistence.test.js`, `tests/js/scripts_load_together.test.js`, `tests/js/typing_core.test.js`, `tests/js/ui_polish_and_dialog_safety.test.js`, `tests/profile_tests.rs`, `tests/user_ipc_tests.rs`
- **Project state**: `feature_list.json`, `progress.md`, `session-handoff.md`

---

## Next Session Startup Steps (**Wave 2**: `GAP-17` .. `GAP-19`)
1. Confirm with user to proceed with **Wave 2** on `feature/wave2-transport-persistence` (or stacked/isolated branch from `feature/wave1-critical-fixes`).
2. Follow `feature_list.json` strictly (**One Active Feature at a Time**):
   - Start with `GAP-17` (`status: "active"`, `/api/profile` + `/api/ipc` transport unification, Windows `fs::rename` retry, shutdown flush), run TDD Red -> Green -> verification, then mark `"passing"`.
   - Continue sequentially through `GAP-18` (disk-backed durable user state & `LOCALAPPDATA` WebView2 cache) and `GAP-19` (server concurrency bounds, `Range` `206` audio streaming, `.m4a`, `index.json.bak`, local reactivation channel).
