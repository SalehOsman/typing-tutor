# 5-Exercise Methodology, Core Curriculum Reframing & Dedicated Numpad Unit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the bilingual (Arabic + English) Typing Tutor curriculum into a contiguous 22-lesson × 5 simplified exercises (70–140 chars) structure—removing `"Beginner"` curriculum framing and old Review Lesson 19, adding a dedicated 3-lesson Right-Hand Numpad unit (`19–21`) with visual keypad guide and laptop fallback, upgrading the Lessons dropdown to a single-open Accordion with `x/5` tracking, and gating Lesson/Certificate completion on `5/5` passed exercises while safeguarding legacy `profiles.json` histories.

**Architecture:** Reuse the existing `stages` array in lesson JSON files (`5` authored `{ type, text }` slots mapping 1-to-1 to the 5 progressive exercises per lesson, removing generated review stubs and `beginner-19.json`), while storing an optional `exercise: Option<u32>` (`1..=5`) directly inside Rust's `ExerciseType::Lesson`. Both Rust (`src/model/profile.rs`) and JS (`assets/ui/certificate-core.js`) aggregate distinct passed exercise indices `{1..5}` (`accuracy >= 95%`), prevent legacy Review Lesson 19 collisions on Numpad Lesson 19, and drive a single shared `#keyboard-view` / `updateVisualGuide()` widget that toggles `.is-numpad` and `.numpad-mode` during Lessons `19–21`. Tasks are strictly ordered so both `cargo test --all-targets` and `node --test tests/js/*.test.js` pass 100% at every single task commit.

**Tech Stack:** Rust (`serde`, `rust_embed`, `tao`/`wry`), Vanilla ES6+ HTML/CSS/JS, Node.js `node:test`, `cargo test` / `cargo clippy`.

**Spec / Harness Reference:** Features `CUR-01` through `CUR-05` in [`feature_list.json`](../../../feature_list.json) (ahead of `GAP-24` and `GAP-25` so v1.0 documentation and installer reflect the final 22-lesson × 5-exercise architecture).

---

## Global Constraints

1. **Zero Visible `"المستوى المبتدئ"` / `"Beginner"` Curriculum Framing:** Remove beginner-level framing from all curriculum titles, `index.json` structure, comprehensive test copy, resume empty state (`resume.no_completed`), and curriculum certificates. Trainee profile proficiency (`مبتدئ`/`متوسط`/`متقدم`) and Words War game tiers (`beginner`/`intermediate`/`pro`) remain untouched.
2. **Contiguous 22-Lesson Curriculum (`00–21`) + Comprehensive Assessment:**
   - Core QWERTY + Top-Row Numbers: Lessons `00–18` (19 lessons). Old Lesson 19 ("Comprehensive Beginner Review") and `unit.review` are removed permanently.
   - Dedicated Numpad Unit (`numpad`): Lessons `19` (`["4", "5", "6"]`), `20` (`["7", "8", "9", "1", "2", "3", "0"]`), `21` (`[".", "+", "-", "*", "/"]`).
   - Comprehensive Assessment Test: retains internal IDs `ar-beginner-test` / `en-beginner-test` (JSON fields `"id"`, `"language"`, `"type": "level-test"`, `"text"`; omitting `"level": "beginner"` once converted) while changing visible display titles to `"الاختبار الشامل للمنهج"` / `"Comprehensive Curriculum Assessment"`.
3. **5 Simplified Exercises Per Lesson (`70–140` Chars Each) & No Intensive Mode:**
   - Slots: `1: introduce` (`70–105` chars; Lesson `00` uses `80–95` chars pure anchor keys; Lesson `01` uses `90–102` chars with `>= 72` pure lead-in + anchor blend; Lessons `02–18` use `75–102` chars with `>= 60` pure lead-in; Numpad `19–21` use `70–105` chars with `>= 60` pure new-keys lead-in), `2: reinforce` (`80–140` chars, pairing/bigrams), `3: words` (`80–140` chars, real words once unlocked or progressive rhythmic patterns in `00` AR and `00–03` EN; invoice/numeric tokens in `18–21`), `4: sentences` (`80–140` chars, short natural sentences or rhythmic/math expressions), `5: review` (`80–140` chars, focused lesson consolidation).
   - Remove `{ "type": "review", "generated": true }`, `composeLessonText`, `hasIntensiveDrill`, `#btn-inline-intensive`, `#btn-modal-intensive`, and related i18n keys (`summary.btn_intensive_drill*`, `lesson.badge_intensive`).
4. **Sequential Navigation, Single-Open Accordion & Passing Rules:**
   - Single-open Accordion inside `#dropdown-lessons`: one lesson expanded at a time showing 5 clickable exercise rows (`1..5`) + per-lesson `X/5` badge. Free click navigation with zero hard locks.
   - Top indicator `#exercise-step-bar` shows `تمرين {current} من 5 — {role}` / `Exercise {current} of 5 — {role}`. Next advances `Ex 1 -> 2 -> 3 -> 4 -> 5 -> Next Lesson Ex 1`, and from Lesson `21` Ex `5` transitions to `loadTest(1)`.
   - Each exercise passes at `accuracy >= 95%`. Lesson passes (`5/5`) and unlocks Lesson Certificate only when all 5 distinct exercises (`1..5`) pass.
5. **Numpad Input & Visual Guide:**
   - Primary visual highlight on `#numpad-view` (`Numpad*`) + Right-Hand finger dock (`0` Thumb, `1/4/7` Index, `2/5/8//` Middle, `3/6/9/./*` Ring, `-/+/Enter` Pinky; `#left-hand-card` hidden in `.guide-section.numpad-mode`).
   - Top-row `Digit*` & matching keyboard operators accepted as laptop fallback; `#numlock-indicator` warns if NumLock is OFF when a Numpad key is pressed.
   - Numpad lessons `19–21` allow strictly cumulative `numpad` characters (`0-9`, `.`, `+`, `-`, `*`, `/`, `' '`, `'\n'` — NO `'='` or letters) and force `dir="ltr"` / `textAlign="left"` on `#text-display` in both languages.
6. **Bilingual Parity & Verification:** Keep `ar.json` / `en.json` key sets identical, zero Arabic characters inside `en.json`, zero Arabic diacritics (`tashkeel`) in lessons/tests, preserve DOM layout invariants in `tests/ui_layout_direction_tests.rs`, and keep all test suites passing at every commit.

---

## Review Focus (Top 5 High-Risk Failure Modes Pinned by Tests)

1. **Legacy Lesson 19 Review vs. New Lesson 19 Numpad Collision:** `profiles.json` records with `{ type: "Lesson", number: 19 }` (`exercise: None`) and persisted `completed_lessons` / `completed_lessons_by_language` containing `19` must remain in `history` for overall analytics, MUST NOT grant completion on Numpad Lesson `19` (`unit: "numpad"`), `numpad` stage, Course completion, or Lesson `19` Certificate, and MUST scrub stale `19` from `completed_lessons*` on `schema_version < 1` migration (`Task 1.1` & `Task 2.2` tests). Legacy `0..=18` records with `exercise: None` retain `5/5` completion.
2. **Premature Lesson Completion or Repeated-Exercise Inflation (`1/5` vs `5/5`):** Passing Exercise `1` five times must keep `passedCount === 1`, `status === 'attempted'`, MUST NOT add the lesson to Rust `completed_lessons` or unlock Lesson/Stage/Course certificates (`Task 1.1` & `Task 2.2` tests). Passing all 5 distinct exercises aggregates certificate metrics from each exercise's best session without Ex-1 speed inflation (`Task 2.2` tests).
3. **Windows `Numpad5` (`key === 'Clear'`) NumLock-OFF Deadlock, Arabic OS Operators & RTL BiDi Inversion:** Pressing `Numpad5` with NumLock OFF (`e.key === 'Clear'`) must be ignored BEFORE `Numpad*` code remapping so `createKeyEventCollector` never stalls; Arabic OS laptop operators `×`/`÷`/`،`/`٫`/`,` cleanly resolve to `*`/`/`/`.`; `#text-display` renders strictly LTR during `unit === 'numpad'` even in Arabic mode (`Task 2.1` & `Task 3.2` tests).
4. **Accordion Search Filter Destruction, Completion Re-Render Detach & Collapsed Keyboard Nav:** Filtering `#dropdown-lessons` must search across `.lesson-accordion-group` wrappers without hiding `.stage-header` or losing `searchInput.value` when sessions complete; `ArrowDown`/`ArrowUp` must check `panel.classList.contains('is-open')` (compatible with `dom_vm_harness.js`) so collapsed exercises are never focused (`Task 3.2` tests).
5. **Empty Index Crash, Silent Lesson-1 Fallback & Invalid IPC Exercise Bounds:** `assets_embed.rs` propagates missing/corrupt JSON errors loudly instead of `.ok()` skipping; `loadLesson` calls `showAppDialog` and returns `false` on missing `lessonData` instead of silently substituting Lesson `1`; `SaveSessionResult` returns `IpcResponse::Error` for `exercise: Some(0)` or `Some(6)` (`Task 1.1`, `Task 1.2`, & `Task 3.2` tests).

---

## Exact Interfaces & Canonical Values Reference

- **Shared i18n Keys Added in Task 1.2 (`ar.json` & `en.json`):**
  - `"unit.numpad"`: `"لوحة الأرقام الجانبية (Numpad)"` / `"Numeric Keypad (Numpad)"`
  - `"exercise.role.1"`: `"تأسيس وعزل"` / `"Foundation & Isolation"`
  - `"exercise.role.2"`: `"دمج ومقاطع"` / `"Pairing & Patterns"`
  - `"exercise.role.3"`: `"تطبيق وكلمات"` / `"Words & Applications"`
  - `"exercise.role.4"`: `"جمل وإيقاع"` / `"Sentences & Rhythm"`
  - `"exercise.role.5"`: `"مراجعة مركّزة"` / `"Focused Review"`
  - `"exercise.step_indicator"`: `"تمرين {current} من {total} — {role}"` / `"Exercise {current} of {total} — {role}"`
  - `"exercise.short_badge"`: `"ت {current}/{total}"` / `"Ex {current}/{total}"`
  - `"guide.numlock_off"`: `"⚠️ فعّل مفتاح NumLock للكتابة بلوحة الأرقام"` / `"⚠️ Enable NumLock to type on the numeric keypad"`
  - `"lesson.not_found"`: `"تعذر تحميل الدرس رقم {id}."` / `"Unable to load lesson #{id}."`
  - `"completed_bar.next_exercise"`: `"⏭️ التمرين التالي (Enter)"` / `"⏭️ Next Exercise (Enter)"`
  - `"completed_bar.next_lesson"`: `"⏭️ الدرس التالي (Enter)"` / `"⏭️ Next Lesson (Enter)"`
  - `"completed_bar.next_test"`: `"🏆 الاختبار الشامل للمنهج (Enter)"` / `"🏆 Comprehensive Assessment (Enter)"`
  - `"test.ar-beginner-test.title"`: `"الاختبار الشامل للمنهج"` / `"Comprehensive Curriculum Assessment (Arabic)"`
  - `"test.ar-beginner-test.summary"`: `"اختبار شامل لجميع الحروف والأرقام وعلامات الترقيم الأساسية."` / `"Comprehensive assessment covering all Arabic letters, digits, and punctuation."`
  - `"test.en-beginner-test.title"`: `"الاختبار الشامل للمنهج (إنجليزي)"` / `"Comprehensive Curriculum Assessment (English)"`
  - `"test.en-beginner-test.summary"`: `"اختبار شامل لجميع الحروف والأرقام وعلامات الترقيم الإنجليزية."` / `"Comprehensive assessment covering all English letters, digits, and punctuation."`
  - `"resume.no_completed"`: `"بداية جديدة: المنهج الكامل بانتظارك"` / `"Fresh start: Complete curriculum ready"`
  - `"lesson.ar-numpad-19.{title,summary,tip}"`: `"الدرس 19: لوحة الأرقام — ارتكاز 4 5 6"` / `"Lesson 19: Numpad — Home Row (4 5 6)"`
  - `"lesson.ar-numpad-20.{title,summary,tip}"`: `"الدرس 20: لوحة الأرقام — الصفان العلوي والسفلي 0..9"` / `"Lesson 20: Numpad — Upper, Lower & Zero (0..9)"`
  - `"lesson.ar-numpad-21.{title,summary,tip}"`: `"الدرس 21: لوحة الأرقام — العمليات والنقطة (. + - * /)"` / `"Lesson 21: Numpad — Decimal & Operators (. + - * /)"`
  - `"lesson.en-numpad-19.{title,summary,tip}"`, `"lesson.en-numpad-20.{title,summary,tip}"`, `"lesson.en-numpad-21.{title,summary,tip}"`: exact symmetric English course titles/summaries/tips without Arabic script.
  - `"key.numpad.{0..9,decimal,add,subtract,multiply,divide}"`: concise finger-placement tips in both `ar.json` and `en.json`.

---

## Feature CUR-01: Rust Profile Schema, Migration & Dual-Compatible Curriculum Loader

### Task 1.1: `ExerciseType::Lesson.exercise`, `5/5` Completion Gate, `schema_version = 1` Migration & IPC Guard

**Files:**
- Modify: `src/model/profile.rs:49-135, 322-430, 483-565`
- Modify: `src/ui/ipc.rs:457-512`
- Modify: `tests/profile_tests.rs`, `tests/ipc_profile_tests.rs`, `tests/profile_store_tests.rs`

**Interfaces:**
- Produces in `src/model/profile.rs`:
  - `ExerciseType::Lesson { number: u32, #[serde(default, skip_serializing_if = "Option::is_none")] exercise: Option<u32> }`
  - `ProfileStore { #[serde(default)] pub schema_version: u32, ... }` with `pub const CURRENT_PROFILE_SCHEMA_VERSION: u32 = 1;`
  - `pub fn migrate_if_needed(&mut self) -> bool` invoked inside `ProfileStore::load_or_default_with_status` for `LoadedValid`, `RecoveredFromBakOnly`, and migrated legacy `profile.json` (preserving `RecoveredFromBakOnly` read-only invariant—never auto-writing disk during `.bak` fallback)
  - `fn compute_completed_lessons_for(profile: &UserProfile, target_lang: &str) -> Vec<u32>` shared by `UserProfile::add_record`, `UserProfile::completed_lessons_for`, and `migrate_if_needed`

- [ ] **Step 1: Write failing Rust tests in `tests/profile_tests.rs` and `tests/ipc_profile_tests.rs`**
  - Update existing `ExerciseType::Lesson { number: X }` literals in `tests/profile_tests.rs`, `tests/ipc_profile_tests.rs`, and `tests/profile_store_tests.rs` to `{ number: X, exercise: None }`.
  - Add `test_lesson_requires_five_distinct_exercises` in `tests/profile_tests.rs`:
    - Recording 5 sessions with `ExerciseType::Lesson { number: 2, exercise: Some(1) }`, `lesson_id: Some(2)`, `accuracy: 98.0` keeps `profile.is_lesson_completed("arabic", 2) == false`.
    - Recording `exercise: Some(2), Some(3), Some(4), Some(5)` (`accuracy: 95.0`) sets `profile.is_lesson_completed("arabic", 2) == true`.
  - Add `test_legacy_lesson_19_scrubbed_on_migration_while_0_to_18_preserved` in `tests/profile_tests.rs`:
    - Load JSON fixture omitting `schema_version` (`0`) where `completed_lessons: [0, 1, 19]`, `completed_lessons_by_language: { "arabic": [0, 1, 19] }`, and `history` has legacy `{ number: 0, exercise: None }` (`lesson_id: Some(0)`, `97%`) plus `{ number: 19, exercise: None }` (`lesson_id: Some(19)`, `98%`) + a legacy `completed_lessons: [0, 1]` empty-history profile.
    - Assert after `ProfileStore::load_or_default_with_status`: `store.schema_version == 1`; profile with `history` has `completed_lessons_for("arabic") == vec![0]` (`19` stripped, `history.len() == 2` untouched); empty-history profile keeps `0..=18` and strips `19`; passing `number: 19, exercise: Some(1..=5)` later restores `19` into `completed_lessons_for("arabic")`.
    - Also assert `Lesson { number: 0, exercise: None }` with `lesson_id: None` does NOT credit Lesson `0` (preserving `is_real_lesson` invariant in `tests/ipc_profile_tests.rs:118`).
  - Add `test_save_session_rejects_invalid_exercise_index` in `tests/ipc_profile_tests.rs`:
    - `SaveSessionResult` with `exercise_type: Some(ExerciseType::Lesson { number: 1, exercise: Some(0) })` and `Some(6)` both return `IpcResponse::Error`.
    - Verify `SaveSessionResult` without `exercise_type` falls back cleanly to `ExerciseType::Lesson { number: num, exercise: None }`.

- [ ] **Step 2: Run tests to verify failure**
  - Run: `cargo test --test profile_tests --test ipc_profile_tests --test profile_store_tests`
  - Expected: FAIL (`exercise` / `schema_version` not defined).

- [ ] **Step 3: Implement Rust schema, bitmask completion & migration (`src/model/profile.rs`, `src/ui/ipc.rs`)**
  - In `src/model/profile.rs`:
    - Add `exercise: Option<u32>` on `ExerciseType::Lesson` and `schema_version: u32` (`#[serde(default)]`) on `ProfileStore` (`CURRENT_PROFILE_SCHEMA_VERSION = 1`).
    - Implement shared helper building per-language bitmask `u8` (`0b11111 = 31`):
      - Preserve `let is_real_lesson = number > 0 || rec.lesson_id == Some(0);`
      - Require `rec.accuracy.is_finite() && rec.accuracy >= 95.0`
      - If `exercise == None`: if `number < 19`, set mask `|= 0b11111`; if `number >= 19`, ignore (`0`, legacy Lesson 19 Review never credits Numpad).
      - If `exercise == Some(ex)` where `(1..=5).contains(&ex)`: set `mask |= 1u8 << (ex - 1)`.
      - Precedence for empty-history legacy profiles during `migrate_if_needed`: if `profile.history.is_empty()` and `schema_version < 1`, retain existing `completed_lessons*` entries `< 19` and remove entries `>= 19`; if `history` is non-empty, recompute `completed_lessons_by_language` and `completed_lessons` strictly via `compute_completed_lessons_for` (and update `add_record` + `completed_lessons_for` to compute including the new `record`).
    - Invoke `store.migrate_if_needed()` inside `load_or_default_with_status` on `LoadedValid`, `RecoveredFromBakOnly`, and `profile.json` import paths (`ProfileStore::new()` initializes `schema_version: CURRENT_PROFILE_SCHEMA_VERSION`).
  - In `src/ui/ipc.rs`:
    - Keep `SaveSessionResult` payload fields unchanged (NO new top-level `exercise` field on `#[serde(deny_unknown_fields)]`).
    - Validate `if let ExerciseType::Lesson { exercise: Some(ex), .. } = resolved_exercise_type { if !(1..=5).contains(&ex) { return IpcResponse::Error(format!("Invalid lesson exercise index: {} (expected 1..=5)", ex)); } }`.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `cargo test --test profile_tests --test ipc_profile_tests --test profile_store_tests`
  - Expected: PASS (0 failures).

- [ ] **Step 5: Commit Task 1.1**
  - `git add src/model/profile.rs src/ui/ipc.rs tests/profile_tests.rs tests/ipc_profile_tests.rs tests/profile_store_tests.rs`
  - `git commit -m "feat(cur-01): track 5-exercise lesson mastery and guard legacy Lesson 19"`

---

### Task 1.2: Dynamic Curriculum Bundle Loader (Dual-Compatible) & Reframed i18n Copy

**Files:**
- Modify: `src/ui/assets_embed.rs:20-84`
- Modify: `tests/js/helpers/dom_vm_harness.js:9-43`
- Modify: `assets/ui/i18n/ar.json`, `assets/ui/i18n/en.json`
- Modify: `tests/embedded_assets_tests.rs`, `tests/js/i18n_keys.test.js`

**Interfaces:**
- Produces in `src/ui/assets_embed.rs`:
  - `pub fn resolve_curriculum_rel_path(lang: &str, item_id: &str) -> String` (maps `ar-beginner-00` -> `arabic/beginner-00.json`, `ar-numpad-19` -> `arabic/numpad-19.json`, `en-beginner-test` -> `english/beginner-test.json`)
  - `read_curriculum_value(rel_path: &str, is_debug: bool) -> Result<serde_json::Value, String>` (propagates missing/parse errors loudly via `Result` instead of `.ok()` swallowing)
  - `pub fn build_curriculum_bundle_json(is_debug: bool) -> Result<String, String>` (reads `{ units, test }` from top-level `index.json` OR fallback `levels[0]` while keeping existing 20-lesson disk files valid during `CUR-01..03`, iterating lesson IDs directly from `units[*].lessons` and loading each referenced file loudly).

- [ ] **Step 1: Write failing tests in `tests/embedded_assets_tests.rs` and `tests/js/i18n_keys.test.js`**
  - Add in `tests/embedded_assets_tests.rs`:
    - `test_resolve_curriculum_rel_path_maps_prefixes_cleanly`: asserts `resolve_curriculum_rel_path("arabic", "ar-numpad-19") == "arabic/numpad-19.json"`, `resolve_curriculum_rel_path("english", "en-beginner-00") == "english/beginner-00.json"`, `resolve_curriculum_rel_path("arabic", "ar-beginner-test") == "arabic/beginner-test.json"`.
    - Verify `build_curriculum_bundle_json(false)` parses all indexed lessons and returns `Err` when a malformed path/file helper is called.
  - Update `tests/js/i18n_keys.test.js:500-523`:
    - Update assertions from `'اختبار المستوى المبتدئ'` / `'Beginner Level Test (Arabic)'` to `'الاختبار الشامل للمنهج'` / `'Comprehensive Curriculum Assessment (Arabic)'`.
    - Add assertions that `test.ar-beginner-test.*`, `test.en-beginner-test.*`, and `resume.no_completed` contain zero `'مبتدئ'`/`'المبتدئين'`/`'Beginner'` substrings, and that all new keys (`unit.numpad`, `exercise.role.1..5`, `exercise.step_indicator`, `exercise.short_badge`, `guide.numlock_off`, `lesson.not_found`, `completed_bar.next_*`, `lesson.{ar,en}-numpad-{19,20,21}.*`, `key.numpad.*`) exist in both dictionaries with `en.json` free of Arabic script.

- [ ] **Step 2: Run tests to verify failure**
  - Run: `cargo test --test embedded_assets_tests && node --test tests/js/i18n_keys.test.js`
  - Expected: FAIL (`resolve_curriculum_rel_path` missing, i18n keys still use Beginner copy and lack Numpad/exercise keys).

- [ ] **Step 3: Update `src/ui/assets_embed.rs`, `tests/js/helpers/dom_vm_harness.js`, `ar.json`, & `en.json`**
  - Implement `resolve_curriculum_rel_path` and `Result`-based `read_curriculum_value` + index-driven loop in `src/ui/assets_embed.rs` (accepting top-level `units` or `levels[0]` until `CUR-05` removes `levels[0]`).
  - Sync `loadCurriculumBundleFromDisk()` in `tests/js/helpers/dom_vm_harness.js:9-43` with the identical dual-compat index + dynamic lesson file resolution (`idxJson.units` or `idxJson.levels[0].units`).
  - Update `assets/ui/i18n/ar.json` and `en.json` with exact canonical values from the Reference section above (keeping `unit.review`, `lesson.*-beginner-19.*`, `summary.btn_intensive_drill*`, and `lesson.badge_intensive` temporarily until Tasks 2.1, 4.1, and 5.1 delete their respective callers cleanly). Leave `assets/curriculum/*` JSON files unchanged in Task 1.2 so existing JS tests remain green.

- [ ] **Step 4: Run tests to verify pass & mark `CUR-01` passing**
  - Run: `cargo test --test profile_tests --test ipc_profile_tests --test profile_store_tests --test embedded_assets_tests && node --test tests/js/i18n_keys.test.js tests/js/i18n_independence.test.js tests/js/curriculum_bundle_parity.test.js`
  - Expected: PASS (100%).

- [ ] **Step 5: Commit Task 1.2**
  - Mark `CUR-01` `"passing"` in `feature_list.json` with exact test evidence.
  - `git commit -m "feat(cur-01): index-driven curriculum bundle loader and Beginner-free curriculum i18n"`

---

## Feature CUR-02: 5-Exercise Progress Core, Numpad Input Engine & Intensive Mode Removal

### Task 2.1: Simplify `typing-core.js`, Add Numpad Input + `Clear` Guard, Scope WeakKeys, & Atomically Delete Intensive Mode

**Files:**
- Modify: `assets/ui/typing-core.js:54-97, 281-351, 530-605, 728-769, 780-933, 1185-1215`
- Modify: `assets/ui/index.html:325-327, 623-626`
- Modify: `assets/ui/app.js:19, 2526-2529, 3021-3155, 4073-4133, 5381, 7018-7024`
- Modify: `assets/ui/i18n/ar.json`, `assets/ui/i18n/en.json` (delete `"summary.btn_intensive_drill"`, `"summary.btn_intensive_drill_title"`, `"lesson.badge_intensive"`)
- Delete: `tests/js/lesson_01_concise_intensive_prototype.test.js`, `tests/js/curriculum_wide_concise_intensive.test.js`
- Create: `tests/js/keystroke_engine.test.js`
- Modify: `tests/js/typing_core.test.js:785-875`, `tests/js/lesson_text_composition.test.js`, `tests/js/inline_intensive_and_window_launch.test.js:22-64`

**Interfaces:**
- Produces in `assets/ui/typing-core.js`:
  - `CONTROL_AND_NAVIGATION_KEYS`: includes `'Clear'` alongside `'ArrowLeft'`, `'Home'`, etc.
  - `NUMPAD_CODE_MAP`: `{ Numpad0: '0', ..., Numpad9: '9', NumpadDecimal: '.', NumpadAdd: '+', NumpadSubtract: '-', NumpadMultiply: '*', NumpadDivide: '/' }`
  - `NUMPAD_MAPPINGS`: Right-Hand Numpad key map covering `'0'..'9'`, `'.'`, `'+'`, `'-'`, `'*'`, `'/'`, `'\n'` (`NumpadEnter`, pinky), `' '` (`Space`, thumb).
  - `resolveInputKeyForExercise(e, chars, cursor, currentLanguage, options)`: checks `isControlOrModifierKey(rawKey)` **first** (so `{ key: 'Clear', code: 'Numpad5' }` and `{ key: 'ArrowLeft', code: 'Numpad4' }` stay ignored); handles `rawKey === 'Enter' || code === 'Enter' || code === 'NumpadEnter'` -> `'Enter'`; maps `NUMPAD_CODE_MAP[code]` (and `','`/`'٫'` on `NumpadDecimal` when `expected === '.'`); under `options?.isNumpadLesson` maps Arabic laptop operators `'×'`->`'*'`, `'÷'`->`'/'`, `'،'`/`'٫'`/`','`->`'.'`.
  - `resolveRepeatTarget(state)`: retains `exercise` property ONLY when `typeof state.currentExerciseIndex === 'number' && state.currentExerciseIndex >= 1` (`{ kind: 'lesson', id, exercise }`), otherwise omits `exercise` so existing omitted-index callers preserve exact `{ kind: 'lesson', id }` shape.
  - `filterWeakKeysByLanguage(mistakes, lang)`: Arabic retains Arabic letters + numeric/operator keys (`0-9`, `.`, `+`, `-`, `*`, `/`) when recorded under Arabic scope without pulling English letters; English retains ASCII letters + numeric/operator keys; `buildWeakKeysDrill` uses numeric padding (`4 5 6 + -`) if all weak keys are numeric/operators and keeps single implementation shared with `app.js:4091-4133`.

- [ ] **Step 1: Write failing tests in `tests/js/keystroke_engine.test.js`, `tests/js/typing_core.test.js`, `tests/js/lesson_text_composition.test.js`, and `tests/js/inline_intensive_and_window_launch.test.js`**
  - In `tests/js/keystroke_engine.test.js` (new): verify `'Clear'` on `Numpad5` never stalls `createKeyEventCollector`, `{ key: 'ArrowLeft', code: 'Numpad4' }` stays ignored (`isControlOrModifierKey` checked before `NUMPAD_CODE_MAP`), `{ key: '٤', code: 'Numpad4' }` -> `'4'`, `{ key: '٫', code: 'NumpadDecimal' }` -> `'.'`, `{ key: '×', code: 'KeyO', shiftKey: true }` with `{ isNumpadLesson: true }` -> `'*'`, `code: 'NumpadEnter'` -> `'Enter'`, and Arabic weak-key filtering keeps `'+'`/`'4'` while blocking `'q'`.
  - In `tests/js/typing_core.test.js`: add test for `resolveRepeatTarget({ currentExerciseType: 'lesson', currentLessonId: 5, currentExerciseIndex: 3 })` returning `{ kind: 'lesson', id: 5, exercise: 3 }` while keeping existing `resolveRepeatTarget` assertions green.
  - Update `tests/js/lesson_text_composition.test.js` to assert `TypingCore.composeLessonText === undefined`, `TypingCore.hasIntensiveDrill === undefined`, and `TypingCore.NUMPAD_MAPPINGS` covers `0-9 . + - * / \n ' '`.
  - Update `tests/js/inline_intensive_and_window_launch.test.js` lines `22-64` to assert `#btn-inline-intensive` and `#btn-modal-intensive` do NOT exist in `index.html` and no intensive calls exist in `app.js`.

- [ ] **Step 2: Run tests to verify failure**
  - Run: `node --test tests/js/keystroke_engine.test.js tests/js/typing_core.test.js tests/js/lesson_text_composition.test.js tests/js/inline_intensive_and_window_launch.test.js`
  - Expected: FAIL (`NUMPAD_MAPPINGS` undefined, `'Clear'` not ignored, intensive elements still present).

- [ ] **Step 3: Implement `typing-core.js` updates & remove Intensive Mode atomically**
  - Update `assets/ui/typing-core.js` with `NUMPAD_CODE_MAP`, `NUMPAD_MAPPINGS`, `'Clear'` guard ordering, `NumpadEnter` support, `resolveRepeatTarget` optional `exercise`, scoped `filterWeakKeysByLanguage` / `buildWeakKeysDrill`, and remove `composeLessonText` & `hasIntensiveDrill`.
  - Remove `#btn-inline-intensive` (`325-327`) & `#btn-modal-intensive` (`623-626`) from `assets/ui/index.html`; remove `currentLessonMode`, `hasIntensiveDrill`, `composeLessonText` call (replace temporarily in `loadLesson` with direct `lessonData.stages[0]` until Task 3.2 wires `exerciseIdx`), intensive button handlers from `assets/ui/app.js`; remove `"summary.btn_intensive_drill*"` and `"lesson.badge_intensive"` from `ar.json`/`en.json`.
  - Use per-language `localStorage` scoping helper (`user_mistakes_<user>_<lang>`) in `app.js` / `typing-core.js` (reading legacy unscoped `user_mistakes_<user>` as fallback cleanly) so Arabic Numpad digit mistakes never pollute English weak keys.
  - Delete `tests/js/lesson_01_concise_intensive_prototype.test.js` & `tests/js/curriculum_wide_concise_intensive.test.js`.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `node --test tests/js/*.test.js`
  - Expected: PASS (all JS tests green with zero missing i18n keys).

- [ ] **Step 5: Commit Task 2.1**
  - `git commit -m "feat(cur-02): add Numpad key engine, Clear guard, WeakKeys scoping, and remove Intensive Mode"`

---

### Task 2.2: `CertificateCore` 5/5 Aggregation, `getCurriculumStages` `unit` Metadata, Resume Progress Fix & Checker V2 Tests

**Files:**
- Modify: `assets/ui/certificate-core.js:170-260, 367-420, 723-848`
- Modify: `assets/ui/app.js:1264-1295, 2574-2600` (`getCurriculumStages` adds `id: unit.id` / `unit: unit.id`; `updateResumeCard` reads `progressMap[id].status === 'passed'` & `nextExercise`)
- Modify: `tests/js/helpers/curriculum-checker.js` (dedupe Rules 10–12 into helper collectors, remove dead `expandLigatures`, add exported `validateCurriculumV2` preserving existing `validateCurriculum` until `CUR-04`/`CUR-05` roll out disk JSONs)
- Modify: `tests/js/progress_aggregation.test.js`, `tests/js/certificate_core.test.js`, `tests/js/curriculum_checker.test.js`

**Interfaces:**
- Produces in `assets/ui/certificate-core.js`:
  - `buildLessonProgressMap(history, language = 'arabic', catalog = null)` returns entries `{ id, unit, status, passedExercises, passedCount, totalExercises: 5, nextExercise, attempts, best, firstPassDate }`:
    - For legacy `ex.exercise == null`: if `unit === 'numpad'` (`id >= 19` when catalog omits `unit`) -> skip completely; else for `0..=18` credit `{1..5}` and retain that real session for `best`.
    - For modular `ex.exercise` in `1..=5`: tracks `perExerciseBest` (`Map<ex, Best>`) via `pickBestSession` and `perExerciseFirstPass` (`Map<ex, string>`) via `pickEarlierDate`. Lesson `status === 'passed'` ONLY when all `{1..5}` passed (`passedCount === 5`), with `firstPassDate` = latest date in `perExerciseFirstPass`, lesson `best` = `{ net_wpm: Math.round(mean(5) * 10) / 10, accuracy: Math.round(mean(5) * 10) / 10, date_iso: latestDateAmong5Bests }`, and `nextExercise` = earliest unpassed `1..5` (or `1` if `passedCount === 5`). For `'attempted'` (`passedCount < 5`), `entry.best` is `pickBestSession` over attempts.
  - `computeAchievements(...)` shares the exact same `5/5` gate + legacy `0..=18` single-session preservation (so `certificate_core.test.js:654-723` `stage0.best` keeps matching the single real legacy session when legacy records exist, while `5/5` modular lessons compute mean across all 5 distinct best exercises).
- Produces in `tests/js/helpers/curriculum-checker.js`:
  - `validateCurriculumV2({ arabicLessons, arabicIndex, arabicTest, englishLessons, englishIndex, englishTest, arDict, enDict })` enforcing: 7 units `[intro, home-row, top-row, bottom-row, shift-symbols, numbers, numpad]`, `stages.length === 5` per lesson (all 5 checked, zero `stage.type === 'review'` skip), `introduce: [70, 105]`, `reinforce/words/sentences/review: [80, 140]`, `checkRule1` strict cumulative `numpad` charset (`0-9`, `.`, `+`, `-`, `*`, `/`, `' '`, `'\n'`) for `unit === 'numpad'`, zone-scoped `checkRule3` (`qwerty` vs `numpad`), `checkRule7` against `0..=18` QWERTY keys, and `checkRule9` up to `21`.

- [ ] **Step 1: Write failing unit tests**
  - Add 5/5 & legacy-19 exclusion tests to `tests/js/progress_aggregation.test.js` and `tests/js/certificate_core.test.js`.
  - Add synthetic 22-lesson + Numpad fixture tests exercising `validateCurriculumV2` in `tests/js/curriculum_checker.test.js`.

- [ ] **Step 2: Run tests to verify failure**
  - Run: `node --test tests/js/progress_aggregation.test.js tests/js/certificate_core.test.js tests/js/curriculum_checker.test.js`
  - Expected: FAIL.

- [ ] **Step 3: Implement `certificate-core.js`, `app.js` stage `unit` + Resume fix, and `curriculum-checker.js` refactor + `validateCurriculumV2`**
  - Implement shared single-pass aggregator helper inside `assets/ui/certificate-core.js`.
  - Update `getCurriculumStages` (`app.js:2580-2598`) to add `id: unit.id` on stage objects and `unit: unit.id` on lesson objects; update `updateResumeCard` (`app.js:1264-1291`) to use `progressMap` instead of raw reverse-history scanning.
  - Refactor `tests/js/helpers/curriculum-checker.js` cleanly (~140 lines duplication removed, `expandLigatures` removed) and export `validateCurriculumV2` alongside transitional `validateCurriculum` (to be retired in `CUR-05`).

- [ ] **Step 4: Run tests to verify pass & mark `CUR-02` passing**
  - Run: `node --test tests/js/*.test.js`
  - Expected: PASS (all suites green).

- [ ] **Step 5: Commit Task 2.2**
  - Mark `CUR-02` `"passing"` in `feature_list.json`.
  - `git commit -m "feat(cur-02): enforce 5/5 exercise gating in CertificateCore and add checker V2"`

---

## Feature CUR-03: Visual Numpad UI, Single-Open Accordion, Step Bar & Sequential Navigation

### Task 3.1: `#numpad-view` Grid, `#numlock-indicator`, `#exercise-step-bar`, & `.guide-section.numpad-mode` CSS

**Files:**
- Modify: `assets/ui/index.html:255-376, 440-460`
- Modify: `assets/ui/style.css:625-820, 1050-1200`
- Modify: `tests/ui_layout_direction_tests.rs`

- [ ] **Step 1: Write failing structural layout assertions in `tests/ui_layout_direction_tests.rs`**
  - Keep `<section class="guide-section" dir="ltr">` check intact.
  - Assert `#numpad-view` resides inside `#keyboard-view` before `#right-hand-card`, contains `Numpad0..9`, `NumpadDecimal`, `NumpadAdd`, `NumpadSubtract`, `NumpadMultiply`, `NumpadDivide`, `NumpadEnter`, `Numpad5` has `.home-anchor`, and `index.html` has strictly ONE `data-key="Space"` inside `#keyboard-view`.
  - Assert `#numlock-indicator` and `#exercise-step-bar` exist in `assets/ui/index.html`.

- [ ] **Step 2: Run test to verify failure**
  - Run: `cargo test --test ui_layout_direction_tests`
  - Expected: FAIL (`#numpad-view` / `#exercise-step-bar` / `#numlock-indicator` missing).

- [ ] **Step 3: Edit `assets/ui/index.html` and `assets/ui/style.css`**
  - Add `<span class="capslock-indicator numlock-warning" id="numlock-indicator" style="display: none;" data-i18n="guide.numlock_off">...</span>` next to `#capslock-indicator`.
  - Add `<div class="exercise-step-bar" id="exercise-step-bar" style="display: none;"></div>` right above `#text-display`.
  - Wrap QWERTY rows 1–4 inside `<div class="kbd-main-rows">`, insert `<div class="kbd-numpad" id="numpad-view">` (4-col grid; `.home-anchor` on `Numpad5`, `.numpad-tall` `grid-row: span 2` on `NumpadAdd`/`NumpadEnter`, `.numpad-wide` `grid-column: span 2` on `Numpad0`), keeping the single shared Row 5 Spacebar outside `.kbd-main-rows` inside `#keyboard-view`.
  - Add CSS in `assets/ui/style.css` for `.kbd-numpad`, `#keyboard-view.is-numpad .kbd-main-rows { display: none; }`, `#keyboard-view.is-numpad .kbd-numpad { display: grid; }`, `.guide-section.numpad-mode` (hiding `#left-hand-card` and centering Numpad + Right Hand cleanly), `.lesson-accordion-group`, `.lesson-accordion-trigger`, `.lesson-exercises-panel`, `.lesson-exercise-item`, `.lesson-ratio-badge`, `.exercise-step-bar`, and dark theme tokens.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `cargo test --test ui_layout_direction_tests && node --test tests/js/i18n_keys.test.js tests/js/i18n_independence.test.js`
  - Expected: PASS.

- [ ] **Step 5: Commit Task 3.1**
  - `git commit -m "feat(cur-03): add #numpad-view CSS grid, step bar, and accordion styling"`

---

### Task 3.2: Accordion Dropdown, Sequential Navigation, BiDi Override, NumLock, Startup Sync & UI Tests

**Files:**
- Modify: `assets/ui/app.js:15-30, 890-940, 1210-1445, 2064-2090, 2410-2715, 3021-3435, 3811-4090, 5284-5386, 5836-5847, 6160-6360, 6760-7026`
- Modify: `assets/ui/certificate-core.js:756` (update empty-catalog fallback count from `20` to `22`, `0..21` alongside `app.js` resume tally fallback)
- Modify: `tests/js/helpers/dom_vm_harness.js:66-100`
- Modify: `tests/js/keyboard_shift_visual_guide.test.js`, `tests/js/lesson_badges.test.js`, `tests/js/resume_card.test.js`, `tests/js/resume_card_2row_focus.test.js`, `tests/js/trainee_creation_and_cert_parity.test.js`, `tests/js/scripts_load_together.test.js:245-345`

**Interfaces:**
- Produces in `assets/ui/app.js`:
  - State: `currentExerciseIndex = 1`, `accordionOpenLessonId = null`, `lessonSearchQuery = ''`, `profileReadyPromise`, `profileLoaded = false`
  - `toggleLessonAccordion(lessonId)` -> single-open (`accordionOpenLessonId = accordionOpenLessonId === lessonId ? null : lessonId`, toggling `.is-open` without re-rendering container if open, `e.stopPropagation()` cleanly preventing outside click close).
  - `loadLesson(num, exerciseIdx = 1)` -> loads `lessonData.stages[exIdx - 1]` (or triggers `showAppDialog({ type: 'alert', ... })` + `return false` if missing, never silent Lesson-1 fallback); renders `#exercise-step-bar`; toggles `#keyboard-view.is-numpad` & `.guide-section.numpad-mode`; forces `#text-display.dir = 'ltr'` / `textAlign = 'left'` when `unit === 'numpad'` (resetting to language direction on `startExercise` for non-numpad); calls `updateVisualGuide()` using `NUMPAD_MAPPINGS` branch on `unit === 'numpad'`.
  - `goToNextLesson()` -> guards `weak-keys`/non-lesson; for `lesson`: if `currentExerciseIndex < 5` -> `loadLesson(currentLessonId, currentExerciseIndex + 1)`; else if next lesson exists in `allLessons` -> `loadLesson(nextLesson.id, 1)`; else (`Lesson 21`, Ex `5`) -> `loadTest(1)`. Updates `#btn-inline-next` / `#btn-modal-next` / `#btn-header-next` labels (`completed_bar.next_exercise` / `next_lesson` / `next_test`).

- [ ] **Step 1: Write failing JS tests**
  - Update `tests/js/scripts_load_together.test.js:252-335` for Accordion trigger click (`[data-lesson-id="2"]`) + sub-exercise click (`[data-lesson-id="2"][data-exercise="1"]`).
  - Add failing tests in `tests/js/keyboard_shift_visual_guide.test.js`, `tests/js/lesson_badges.test.js`, and `tests/js/resume_card.test.js` covering:
    - Single-open Accordion invariant (`x/5` ratio badge, opening Lesson 2 collapses Lesson 1).
    - Search preserving wrapper & query across `populateLessonsDropdown()`, and `ArrowDown`/`ArrowUp` skipping collapsed `.lesson-exercises-panel` items via `!panel.classList.contains('is-open')`.
    - Loading Numpad Lesson `19` in Arabic sets `#keyboard-view.is-numpad`, `.guide-section.numpad-mode`, `#text-display.dir === 'ltr'`, highlights `Numpad4`/`hand-r-index`, displays `#numlock-indicator` when `getModifierState('NumLock') === false` on a `Numpad*` press, and resets cleanly back to RTL + QWERTY when loading Lesson `1`.
    - Sequential `goToNextLesson()` (`Ex 1->2->...->5->Next Lesson Ex 1`) + `repeatCurrentLesson()` retaining active exercise index + `updateResumeCard` resuming `(nextLesson, nextExercise)`.
  - Update expected `22`-lesson counts in `resume_card.test.js`, `resume_card_2row_focus.test.js`, and `trainee_creation_and_cert_parity.test.js` (`2/22` -> `9%`).

- [ ] **Step 2: Run tests to verify failure**
  - Run: `node --test tests/js/scripts_load_together.test.js tests/js/keyboard_shift_visual_guide.test.js tests/js/lesson_badges.test.js tests/js/resume_card.test.js`
  - Expected: FAIL.

- [ ] **Step 3: Implement `app.js`, `certificate-core.js` (`22` fallback), and `dom_vm_harness.js` `:not()` / `contains` fix**
  - Implement Accordion rendering, single-open handler, `searchInput.value` preservation, visible-only arrow nav, `#exercise-step-bar`, Numpad guide + `#numlock-indicator` + RTL BiDi LTR override, `{ type: 'Lesson', number, exercise: currentExerciseIndex }` IPC save + failure handling, `renderSessionsTable` `Ex X/5` formatting, `TypingCore.ARABIC_SYMBOLS_MAP` reuse, delete dead `selectLesson`, pass `catalog` inside `checkAndShowProfileSelector`, and add synchronous fast-path `if (curriculumLoaded && profileLoaded)` alongside `Promise.all([profileReadyPromise, loadCurriculumBundle()])`.
  - Update `dom_vm_harness.js` CSS selector helper if needed so `.closest('.lesson-exercises-panel')` + `classList.contains('is-open')` behaves identically in Node VM and Chromium.

- [ ] **Step 4: Run tests to verify pass & mark `CUR-03` passing**
  - Run: `cargo test --test ui_layout_direction_tests && node --test tests/js/*.test.js`
  - Expected: PASS (all JS tests green).

- [ ] **Step 5: Commit Task 3.2**
  - Mark `CUR-03` `"passing"` in `feature_list.json`.
  - `git commit -m "feat(cur-03): wire single-open accordion, Numpad visual guide, BiDi fix, and sequential nav"`

---

## Feature CUR-04: Author Complete Arabic 22-Lesson x 5-Exercise Curriculum

### Task 4.1: Rewrite Arabic `beginner-00..18.json` + Author `numpad-19..21.json` + Retire Arabic Lesson 19 Review

**Files:**
- Modify: `assets/curriculum/arabic/index.json` (flat `{ language, units, test }` with `units = [intro, home-row, top-row, bottom-row, shift-symbols, numbers, numpad]`)
- Rewrite: `assets/curriculum/arabic/beginner-00.json` .. `assets/curriculum/arabic/beginner-18.json`
- Delete: `assets/curriculum/arabic/beginner-19.json`
- Create: `assets/curriculum/arabic/numpad-19.json`, `assets/curriculum/arabic/numpad-20.json`, `assets/curriculum/arabic/numpad-21.json`
- Modify: `assets/curriculum/arabic/beginner-test.json` (clean comprehensive text without `"level": "beginner"` visible claims)
- Modify: `assets/ui/i18n/ar.json`, `assets/ui/i18n/en.json` (delete `"lesson.ar-beginner-19.*"`)
- Modify: `tests/js/foundation_review_pedagogy.test.js`, `tests/js/intro_onboarding_guide.test.js`, `tests/js/lesson_01_middle_fingers_pedagogy.test.js`, `tests/js/curriculum_checker.test.js`, `tests/js/curriculum_bundle_parity.test.js`, `tests/js/i18n_keys.test.js`, `tests/embedded_assets_tests.rs`

- [ ] **Step 1: Write failing Arabic V2 validation assertions**
  - Enable `validateCurriculumV2` explicitly for the Arabic corpus (`arabic/index.json` + `00..18` + `numpad-19..21` + `beginner-test.json`) inside `tests/js/curriculum_checker.test.js` (keeping English on transitional V1 until Task 5.1).
  - Update `tests/js/foundation_review_pedagogy.test.js` (remove old `ar-beginner-19` test; validate Arabic L00 `80–95` char pure anchors + 5 distinct rhythmic drills and L01 `90–102` chars with `>= 72` pure `ن ي` lead-in, and `lesson_01_middle_fingers_pedagogy.test.js` `>= 70` pure lead-in + `[70, 105]` total).
  - Update `tests/embedded_assets_tests.rs`, `tests/js/curriculum_bundle_parity.test.js`, and `tests/js/i18n_keys.test.js` for Arabic `00..18` + `numpad-19..21` (22 lessons).

- [ ] **Step 2: Run tests to verify failure**
  - Run: `node --test tests/js/curriculum_checker.test.js tests/js/foundation_review_pedagogy.test.js && cargo test --test embedded_assets_tests`
  - Expected: FAIL (Arabic JSONs not rewritten yet).

- [ ] **Step 3: Author all 22 × 5 = 110 Arabic exercises & delete `arabic/beginner-19.json`**
  - Rewrite `assets/curriculum/arabic/beginner-00..18.json` cleanly: zero `"level": "beginner"` key, 5 authored stages `(introduce [70-105], reinforce [80-140], words [80-140], sentences [80-140], review [80-140])`, zero tashkeel, zero untaught keys, zero 4-word repeats or cross-stage duplicates; L00 uses 5 distinct rhythmic `ب ت` drills (`stages[0]` `80–95` chars matching `intro_onboarding_guide.test.js` `[80, 180]`); L01 `stages[0]` uses `>= 72` pure `ن ي` lead-in (`90–102` chars total) matching `lesson_01_middle_fingers_pedagogy.test.js`; L01–L18 use real Arabic words & coherent sentences.
  - Create `assets/curriculum/arabic/numpad-19.json` (`4 5 6`), `numpad-20.json` (`7 8 9 1 2 3 0`), `numpad-21.json` (`. + - * /`) with `i18n.key_tips` referencing `key.numpad.*` and strict numeric/math LTR strings (no `'='`).
  - Flatten `assets/curriculum/arabic/index.json` to `{ "language": "arabic", "units": [...], "test": "ar-beginner-test" }`, delete `assets/curriculum/arabic/beginner-19.json`, remove `lesson.ar-beginner-19.*` from `ar.json`/`en.json`.

- [ ] **Step 4: Run tests to verify pass & mark `CUR-04` passing**
  - Run: `node --test tests/js/*.test.js && cargo test --test embedded_assets_tests`
  - Expected: PASS.

- [ ] **Step 5: Commit Task 4.1**
  - Mark `CUR-04` `"passing"` in `feature_list.json`.
  - `git commit -m "feat(cur-04): author complete Arabic 22-lesson 5-exercise curriculum and Numpad unit"`

---

## Feature CUR-05: Author Symmetric English 22-Lesson x 5-Exercise Curriculum & Final Gates

### Task 5.1: Rewrite English `beginner-00..18.json`, Author English `numpad-19..21.json`, Prune Transitional Shims & Run Full Suite

**Files:**
- Modify: `assets/curriculum/english/index.json`
- Rewrite: `assets/curriculum/english/beginner-00.json` .. `assets/curriculum/english/beginner-18.json`
- Delete: `assets/curriculum/english/beginner-19.json`
- Create: `assets/curriculum/english/numpad-19.json`, `assets/curriculum/english/numpad-20.json`, `assets/curriculum/english/numpad-21.json`
- Modify: `assets/curriculum/english/beginner-test.json`
- Modify: `assets/ui/i18n/ar.json`, `assets/ui/i18n/en.json` (delete `"lesson.en-beginner-19.*"` and `"unit.review"`)
- Modify: `src/ui/assets_embed.rs`, `tests/js/helpers/dom_vm_harness.js`, `tests/js/helpers/curriculum-checker.js` (remove transitional V1/levels fallbacks so the unified 22-lesson × 5-stage schema is the sole active validator/loader)
- Modify: `tests/js/curriculum_checker.test.js`, `tests/js/curriculum_bundle_parity.test.js`, `tests/js/foundation_review_pedagogy.test.js`, `tests/js/i18n_keys.test.js`, `tests/embedded_assets_tests.rs`

- [ ] **Step 1: Write failing English V2 parity assertions**
  - Remove legacy V1 fallback branches in `tests/js/curriculum_checker.test.js` & `tests/js/foundation_review_pedagogy.test.js` so English must satisfy full 22-lesson × 5-stage + `numpad` parity (`00..03` pre-vowel progressive rhythmic drills with zero shared 3-token runs between L00 & L01; `04..18` natural words/sentences; `19..21` Numpad).
  - Assert `"unit.review"` and `"lesson.*-beginner-19.*"` are absent in `tests/js/i18n_keys.test.js`, and require `ar.json` & `en.json` parity with zero Arabic inside `en.json`.

- [ ] **Step 2: Run tests to verify failure**
  - Run: `node --test tests/js/curriculum_checker.test.js tests/js/foundation_review_pedagogy.test.js`
  - Expected: FAIL (English files still on old 20-lesson format).

- [ ] **Step 3: Author all 22 × 5 = 110 English exercises, delete `english/beginner-19.json`, & prune transitional code**
  - Rewrite `english/beginner-00..18.json` and create `english/numpad-19..21.json`, flatten `english/index.json`, delete `english/beginner-19.json`, delete `"lesson.en-beginner-19.*"` and `"unit.review"` from `ar.json`/`en.json`.
  - Remove legacy `"levels"` compatibility branches from `src/ui/assets_embed.rs`, `tests/js/helpers/dom_vm_harness.js`, and old V1 rule checks from `tests/js/helpers/curriculum-checker.js`.

- [ ] **Step 4: Execute Full End-to-End Verification, Build & Security Gates**
  - Run: `node --test tests/js/*.test.js` (expect 0 failures)
  - Run: `cargo clippy --all-targets -- -D warnings` (expect 0 errors, 0 warnings)
  - Run: `cargo test --all-targets` (expect 0 failures across all integration suites)
  - Run: `cargo build --release --target-dir target/rel` (clean optimized release build)
  - Run: `npx --yes ecc-agentshield scan --path .` (expect Grade A clean scan)

- [ ] **Step 5: Commit Task 5.1, mark `CUR-05` passing & update `progress.md`**
  - Mark `CUR-05` `"passing"` in `feature_list.json` with exact test/clippy/build/security evidence, update `progress.md`.
  - `git commit -m "feat(cur-05): author symmetric English 22-lesson 5-exercise curriculum and remove V1 shims"`
