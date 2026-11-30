# Session Handoff — 5-Exercise Curriculum Redesign, Accordion Navigation & Right-Hand Numpad (`CUR-01` .. `CUR-05`)

## Branch & Implementation Status
- **Git Branch**: `feature/5-exercise-curriculum-numpad` (branched from `feature/wave4-architecture-test-cleanup` `31f9d74`)
- **Completed Features**: `CUR-01` (`1378b59`, `79642b9`), `CUR-02` (`c507196`, `cdb2745`), `CUR-03` (`0f92720`, `a1b3a3c`), `CUR-04` (`22ac340`), `CUR-05` (committed at tip)
- **Status**: Complete & Verified (`feature_list.json` `CUR-01`..`CUR-05` marked `"passing"`; `GAP-24`..`GAP-25` remain `"not-started"`)
- **Blockers**: None (Release verification binary built cleanly via `--target-dir target/rel` at `target/rel/release/typing-tutor.exe`)

---

## Summary of Delivered Work

1. **`CUR-01` (`1378b59`, `79642b9`) — Schema v1, Asset Index Flatten Prep & Legacy 19 Migration**:
   - Extended `ExerciseType::Lesson` in [src/model/profile.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/model/profile.rs) with `exercise: Option<u32>` and enforced `1..=5` bounds in [src/ui/ipc.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/ipc.rs).
   - Added `ProfileStore.schema_version = 1` (`migrate_if_needed()`) scrubbing legacy Lesson 19 Review while preserving `0..=18` completions, including legacy `profile.json` import migration prior to `save_atomic`.
   - Refactored [src/ui/assets_embed.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/assets_embed.rs) to parse flattened top-level `units`/`test` directly with `resolve_curriculum_rel_path` and explicit errors, and stripped `"المستوى المبتدئ"` / `"Beginner"` framing in [assets/ui/i18n/ar.json](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/i18n/ar.json) and [assets/ui/i18n/en.json](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/i18n/en.json).
2. **`CUR-02` (`c507196`, `cdb2745`) — Numpad Engine, 5/5 Certificate Gating & V2 Checker**:
   - Removed Intensive Mode (`composeLessonText`, `hasIntensiveDrill`, UI triggers) cleanly across [assets/ui/typing-core.js](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/typing-core.js), [assets/ui/app.js](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/app.js), and UI assets.
   - Added `'Clear'` navigation guard, `NUMPAD_CODE_MAP`, `NUMPAD_MAPPINGS`, Arabic laptop operator fallbacks, and scoped numeric `WeakKeys` keys in [assets/ui/typing-core.js](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/typing-core.js).
   - Updated [assets/ui/certificate-core.js](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/certificate-core.js) for single-pass `5/5` exercise aggregation, Lesson Certificate gating, legacy `0..=18` continuity, and legacy Lesson 19 Numpad exclusion.
3. **`CUR-03` (`0f92720`, `a1b3a3c`) — Single-Open Accordion UI & Right-Hand Numpad View**:
   - Implemented single-open `#dropdown-lessons` accordion (`0/5..5/5` ratios, `1..5` direct exercise selection, persistent search query, `#exercise-step-bar`, sequential Ex `1..5 -> Next Lesson -> Comprehensive Test`, `Repeat` exercise retention, `Ex X/5` Analytics rows, `switchActiveUser` `nextExercise` preservation, and explicit curriculum load error alert) across [assets/ui/index.html](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/index.html), [assets/ui/style.css](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/style.css), and [assets/ui/app.js](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/app.js).
   - Added `#numpad-view` inside `#keyboard-view` with tactile `.home-anchor` styling on `Numpad5`, responsive `.kbd-main-rows` media-query height scoping, forced `dir="ltr"` text display, `#numlock-indicator`, and right-hand guide highlighting.
4. **`CUR-04` (`22ac340`) & `CUR-05` — 22 Arabic & 22 English Lessons × 5 Simplified Exercises + Numpad 19–21**:
   - Authored all 22 Arabic lessons (`arabic/beginner-00..18.json` + `numpad-19..21.json`) and 22 symmetric English lessons (`english/beginner-00..18.json` + `numpad-19..21.json`) with 5 non-generated exercises (`70–105` introduce; `80–140` reinforce/words/sentences/review), flattened `{arabic,english}/index.json`, cleaned `{arabic,english}/beginner-test.json`, deleted legacy `beginner-19.json` and dead V1 i18n keys, and unified [tests/js/helpers/curriculum-checker.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/helpers/curriculum-checker.js) around `validateCurriculumV2` with `checkRule9` reuse.

---

## Verification Table (Run After Final Code Edit)

| Check / Command | Scope | Result | Status |
|---|---|---|---|
| `node --test tests/js/*.test.js` | All active JS test files | `317 passed, 0 failed` (`8826.10ms`) | PASS |
| `cargo clippy --all-targets -- -D warnings` | Rust crate & all test targets | `0 errors, 0 warnings` | PASS |
| `cargo test --all-targets` | 29 Rust test suites + library unit suite | `191 passed, 0 failed` | PASS |
| `cargo build --release --target-dir target/rel` | Release desktop executable | Built cleanly in `1m 02s` (`target/rel/release/typing-tutor.exe`) | PASS |
| `npx --yes ecc-agentshield scan --path .` | Security & config audit | `Grade A (100/100)`, `0` findings | PASS |

---

## Next Session Startup Steps (**Wave 5**: `GAP-24` .. `GAP-25`)
1. Confirm with user whether to merge `feature/5-exercise-curriculum-numpad` and begin **Wave 5** (`GAP-24`, `GAP-25`) on an isolated branch.
2. **`GAP-24`**: Add SIL OFL 1.1 font licenses and explicit audio license statements, fix owner/repository metadata in `LICENSE`/`Cargo.toml`/`CONTRIBUTING.md`, rewrite `README.md` bilingually (AR+EN) reflecting the 22-lesson × 5-exercise + Numpad curriculum, A4 portrait orientation, SmartScreen guidance, and data paths, update `CHANGELOG.md`, and archive superseded design/plan logs.
3. **`GAP-25`**: Implement `portable.txt` mode storing profiles, dictations, and WebView2 data under `<exe_dir>/data`, add WebView2 Runtime detection/bootstrapper and `LicenseFile`/`UninstallDisplayIcon` to `packaging/installer.iss`, and pin GitHub Actions workflows by SHA with version/tag parity validation.
