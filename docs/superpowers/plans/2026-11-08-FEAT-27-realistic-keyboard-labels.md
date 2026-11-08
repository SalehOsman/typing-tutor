# Realistic Keyboard Special Key Labels Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Standardize keyboard special control and navigation keys (`Backspace`, `Tab`, `CapsLock`, `ShiftLeft`, `ShiftRight`, `Enter`, `Space`) across HTML and i18n dictionaries to match real physical Arabic keyboards used across the Arab world (`⌫ Backspace`, `↹ Tab`, `⇪ Caps Lock`, `⇧ Shift`, `↵ Enter`, `Space`), eliminating archaic literal machine translations (`مسافة للخلف`, `علامة جدولة`, `تثبيت العالي`, `عالي`, `مسطرة المسافة`).

**Architecture:**
1. Update `assets/ui/index.html` initial DOM values for special keys to use physical keyboard labels: `⌫ Backspace`, `↹ Tab`, `⇪ Caps Lock`, `↵ Enter`, `⇧ Shift`, `Space`.
2. Update `assets/ui/i18n/ar.json` and `assets/ui/i18n/en.json` dictionaries for `keyboard.backspace`, `keyboard.tab`, `keyboard.caps`, `keyboard.enter`, `keyboard.shift_left`, `keyboard.shift_right`, and `keyboard.space`.
3. Author regression test `tests/js/keyboard_special_keys.test.js` proving exact labels and asserting zero occurrences of legacy literal translations.
4. Run full JS and Rust test suites, execute AgentShield security scan, and build updated release executable.

**Tech Stack:** HTML5, JSON (i18n), JavaScript (Node.js test runner), Rust (Cargo), AgentShield.

**Spec:** User specification for Option 1: Standard real-world physical keyboard terms with symbolic glyphs.

## Global Constraints

- Physical Arabic keyboard standard: Special keys must display `⌫ Backspace`, `↹ Tab`, `⇪ Caps Lock`, `⇧ Shift`, `↵ Enter`, and `Space`.
- Zero archaic phrases: No occurrences of `مسافة للخلف`, `علامة جدولة`, `تثبيت العالي`, or `مسطرة المسافة` anywhere in `assets/ui/`.
- Bilingual consistency: Both `ar.json` and `en.json` must map `keyboard.*` keys to the standard physical keyboard labels.
- Layout integrity: Key labels must fit neatly within the keycaps without visual truncation or text wrapping.

## Review Focus

1. **Stale DOM Strings on Language Switch:** Switching between Arabic and English dynamically in `setUiLanguage` must keep keyboard labels uniform and correct.
2. **Missing `data-i18n` Bindings:** Every special key must maintain its `data-key` and `data-i18n` attributes intact.
3. **Archaic String Reintroduction:** Legacy strings reappearing in tests or dictionaries — prevented by negative assertion tests.
4. **Encoding / Mojibake on Unicode Arrows:** Unicode symbols `⌫` (U+232B), `↹` (U+21B9), `⇪` (U+21EA), `⇧` (U+21E7), `↵` (U+21B5) preserved in strict UTF-8 without corruption.
5. **Full Regression Zero-Breakage:** All 202 existing JS tests and all Rust test targets continue to pass 100%.

---

### Task 1: Write Automated Test for Realistic Keyboard Labels

**Files:**
- Create: `tests/js/keyboard_special_keys.test.js`

- [ ] **Step 1: Write failing red tests**
  - Create `tests/js/keyboard_special_keys.test.js` containing:
    - `test_special_keys_html_labels_match_physical_keyboard`: reads `assets/ui/index.html` and asserts:
      - `data-key="Backspace"` contains `⌫ Backspace`
      - `data-key="Tab"` contains `↹ Tab`
      - `data-key="CapsLock"` contains `⇪ Caps Lock`
      - `data-key="Enter"` contains `↵ Enter`
      - `data-key="ShiftLeft"` contains `⇧ Shift`
      - `data-key="ShiftRight"` contains `⇧ Shift`
      - `data-key="Space"` contains `Space`
    - `test_special_keys_i18n_dictionaries_match_physical_keyboard`: reads `ar.json` and `en.json` and asserts:
      - `arDict['keyboard.backspace'] === '⌫ Backspace'`
      - `arDict['keyboard.tab'] === '↹ Tab'`
      - `arDict['keyboard.caps'] === '⇪ Caps Lock'`
      - `arDict['keyboard.enter'] === '↵ Enter'`
      - `arDict['keyboard.shift_left'] === '⇧ Shift'`
      - `arDict['keyboard.shift_right'] === '⇧ Shift'`
      - `arDict['keyboard.space'] === 'Space'`
      - Same for `enDict`.
    - `test_zero_archaic_keyboard_translations`: asserts that neither `index.html` nor `ar.json` nor `en.json` contains `مسافة للخلف`, `علامة جدولة`, `تثبيت العالي`, or `مسطرة المسافة`.

- [ ] **Step 2: Run test to verify it fails (Red)**
  - Run `node --test tests/js/keyboard_special_keys.test.js`.
  - Expect failure because existing files still have the old phrases.

---

### Task 2: Update HTML and i18n Dictionaries

**Files:**
- Modify: `assets/ui/index.html:376,381,399,411,416,427,432`
- Modify: `assets/ui/i18n/ar.json:457-463`
- Modify: `assets/ui/i18n/en.json:457-463`

- [ ] **Step 1: Update `assets/ui/index.html`**
  - Line 376: `<div class="key backspace-key" data-key="Backspace" data-i18n="keyboard.backspace">⌫ Backspace</div>`
  - Line 381: `<div class="key tab-key" data-key="Tab" data-i18n="keyboard.tab">↹ Tab</div>`
  - Line 399: `<div class="key capslock-key" data-key="CapsLock" data-i18n="keyboard.caps">⇪ Caps Lock</div>`
  - Line 411: `<div class="key enter-key" data-key="Enter" data-i18n="keyboard.enter">↵ Enter</div>`
  - Line 416: `<div class="key shift-key" data-key="ShiftLeft" data-i18n="keyboard.shift_left">⇧ Shift</div>`
  - Line 427: `<div class="key shift-key" data-key="ShiftRight" data-i18n="keyboard.shift_right">⇧ Shift</div>`
  - Line 432: `<div class="key space-key" data-key="Space" data-i18n="keyboard.space">Space</div>`

- [ ] **Step 2: Update `assets/ui/i18n/ar.json`**
  - Update `keyboard.backspace`: `"⌫ Backspace"`
  - Update `keyboard.tab`: `"↹ Tab"`
  - Update `keyboard.caps`: `"⇪ Caps Lock"`
  - Update `keyboard.enter`: `"↵ Enter"`
  - Update `keyboard.shift_left`: `"⇧ Shift"`
  - Update `keyboard.shift_right`: `"⇧ Shift"`
  - Update `keyboard.space`: `"Space"`

- [ ] **Step 3: Update `assets/ui/i18n/en.json`**
  - Ensure `keyboard.*` matches Option 1:
    - `keyboard.backspace`: `"⌫ Backspace"`
    - `keyboard.tab`: `"↹ Tab"`
    - `keyboard.caps`: `"⇪ Caps Lock"`
    - `keyboard.enter`: `"↵ Enter"`
    - `keyboard.shift_left`: `"⇧ Shift"`
    - `keyboard.shift_right`: `"⇧ Shift"`
    - `keyboard.space`: `"Space"`

- [ ] **Step 4: Run test to verify it passes (Green)**
  - Run `node --test tests/js/keyboard_special_keys.test.js`.

- [ ] **Step 5: Commit changes**
  - `git commit -am "feat(ui): standardize keyboard special keys to physical keyboard layout (⌫ Backspace, ↹ Tab, ⇪ Caps Lock, ⇧ Shift, ↵ Enter, Space)"`

---

### Task 3: Full Verification, Security Gate & Release Build

**Files:**
- Modify: `feature_list.json`
- Modify: `progress.md`
- Output: `typing-tutor.exe`

- [ ] **Step 1: Run complete test suites**
  - Run `node --test tests/js/*.test.js` (all JS tests).
  - Run `cargo test --all-targets` (all Rust tests).

- [ ] **Step 2: Execute AgentShield security audit**
  - Run `npx --yes ecc-agentshield scan --path .`.
  - Verify Grade A (100/100).

- [ ] **Step 3: Build release binary**
  - Run `cargo build --release --target-dir target_build`.
  - Copy `target_build\release\typing-tutor.exe` to `typing-tutor.exe`.

- [ ] **Step 4: Update Harness state & commit**
  - Mark `FEAT-27` as `"passing"` with evidence in `feature_list.json`.
  - Update `progress.md`.
  - Commit all changes.
