# FEAT-31 Implementation Plan: Luminous Shift Key Illumination & Dual-Hand Finger Badges

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Illuminate the required Shift key (`ShiftLeft` or `ShiftRight`) on the visual keyboard with the glowing blue active style (`.key.shift-active`) whenever the current exercise character requires Shift (`info.shift: true`), conforming to touch-typing opposite-hand rules. Update dual-hand finger badge indicators so both the active typing finger and the shift-holding pinky (`خنصر (⇧ Shift)`) are displayed simultaneously.

**Architecture:** Pure UI/UX and visual guide enhancement conforming to `docs/curriculum-spec.md` and touch-typing standards. Scope is strictly fenced to `assets/ui/style.css` (defining `.key.shift-active` with luminous blue glow and subtle pulse), `assets/ui/app.js` (updating `updateVisualGuide()` to illuminate the Shift key and populate dual-hand badges), and a new deterministic regression test suite `tests/js/keyboard_shift_visual_guide.test.js`.

**Tech Stack:** JavaScript (ES6), CSS3, HTML5, Node.js (`node:test`), Cargo, AgentShield.

## Global Constraints
- **Opposite-Hand Touch-Typing Rule**:
  - If target key is typed with Left Hand (`info.hand === 'left'`), the Right Shift key (`ShiftRight`) and right pinky must be illuminated.
  - If target key is typed with Right Hand (`info.hand === 'right'`), the Left Shift key (`ShiftLeft`) and left pinky must be illuminated.
- **Visual Distinction**:
  - The target alphanumeric key has `.key.active` (solid glowing blue).
  - The required Shift key has `.key.shift-active` (luminous glowing blue with `pulse-shift-key` animation).
- **Dual-Hand Badge Display**:
  - For shifted characters, the active hand shows `${fingerName} (${charLabel})` and the opposite hand shows `${shiftPinkyName} (⇧ Shift)`.
  - For unshifted characters, the active hand shows `${fingerName} (${charLabel})` and the opposite hand displays `-`.
- **Zero Regressions**:
  - All existing 209 JavaScript tests must continue to pass without changes.
  - All 29 Rust backend test suites must pass.
  - AgentShield security grade must remain A (100/100).

---

### Task 1: Red Unit & Regression Tests Setup

- [x] **Step 1: Create test file `tests/js/keyboard_shift_visual_guide.test.js`**
  - Path: `tests/js/keyboard_shift_visual_guide.test.js`
  - Tests:
    1. `test_style_css_defines_key_shift_active`: Verifies that `assets/ui/style.css` defines `.key.shift-active` with `var(--primary-color)` and glowing `box-shadow`.
    2. `test_keyboard_html_contains_both_shift_keys`: Verifies that `assets/ui/index.html` contains `.key.shift-key` for both `data-key="ShiftLeft"` and `data-key="ShiftRight"`.
    3. `test_opposite_hand_shift_key_selection_arabic`: Verifies that Arabic shifted keys (`أ`, `إ`, `آ`, `لأ`, `لإ`, `لآ`, `،`, `؛`, `؟`, `:`, `"`) correctly route to the opposite Shift key.
    4. `test_opposite_hand_shift_key_selection_english`: Verifies that English shifted keys (all uppercase `A`..`Z`, `!`, `?`, etc.) correctly route to the opposite Shift key.
    5. `test_visual_guide_dual_hand_badges_logic`: Verifies the dual-hand badge label generation for both shifted and unshifted characters.

- [x] **Step 2: Run test to confirm Red state**
  - Command: `node --test tests/js/keyboard_shift_visual_guide.test.js`
  - Verify: Test fails because `style.css` does not yet define `.key.shift-active`.

- [x] **Step 3: Commit Red state test suite**
  - Command: `git commit -am "test(ui): add test suite for Shift key visual illumination and dual-hand badges (Red state)"`

---

### Task 2: Style Implementation in style.css

- [x] **Step 1: Add `.key.shift-active` and animation to `assets/ui/style.css`**
  - File: `assets/ui/style.css`
  - Insert right after `.key.active`:
    ```css
    .key.shift-active {
      background: var(--primary-color) !important;
      color: #ffffff !important;
      border-color: #005a9e !important;
      box-shadow: 0 0 14px rgba(0, 120, 212, 0.85);
      transform: translateY(-2px);
      animation: pulse-shift-key 1.5s infinite alternate;
    }

    .key.shift-active .key-sub {
      color: #ffffff !important;
    }

    @keyframes pulse-shift-key {
      0% {
        box-shadow: 0 0 8px rgba(0, 120, 212, 0.6);
      }
      100% {
        box-shadow: 0 0 18px rgba(0, 120, 212, 0.95), 0 0 4px #ffffff;
      }
    }
    ```

- [x] **Step 2: Verify CSS test passes**
  - Command: `node --test tests/js/keyboard_shift_visual_guide.test.js`

---

### Task 3: Dual-Hand Finger Badges in app.js

- [x] **Step 1: Update `updateVisualGuide()` in `assets/ui/app.js`**
  - File: `assets/ui/app.js`
  - When `info.shift` is true:
    - Target hand shows `${fingerName} (${charLabel})`.
    - Opposite hand badge (`badgeRight` if left-hand key, `badgeLeft` if right-hand key) shows `${shiftFingerName} (⇧ Shift)`.
    - Retrieve `${shiftFingerName}` from `t('guide.finger_pinky')` or fallback to `الخنصر` / `Pinky`.

- [x] **Step 2: Run unit and regression test suite**
  - Command: `node --test tests/js/keyboard_shift_visual_guide.test.js`
  - Verify: All tests pass with 0 failures (Green state).

- [x] **Step 3: Commit implementation**
  - Command: `git commit -am "feat(ui): illuminate Shift key in luminous blue and display dual-hand badges"`

---

### Task 4: Full Regression, Rust Build & Security Verification

- [x] **Step 1: Run all JavaScript tests**
  - Command: `node --test tests/js/*.test.js`
  - Verify: All 210+ tests pass.

- [x] **Step 2: Run all Rust backend tests**
  - Command: `cargo test --all-targets`
  - Verify: All 29 test suites pass.

- [x] **Step 3: Rebuild release binary**
  - Command: `cargo build --release --target-dir target_build`
  - Copy binary: `powershell -Command "Copy-Item target_build\release\typing-tutor.exe .\typing-tutor.exe -Force"`

- [x] **Step 4: Execute AgentShield security audit**
  - Command: `npx --yes ecc-agentshield scan --path .`
  - Verify: Grade A (100/100).

- [x] **Step 5: Update documentation & handoff**
  - Update `feature_list.json` status to `"passing"` with evidence.
  - Update `progress.md` and `session-handoff.md`.
  - Commit release.
