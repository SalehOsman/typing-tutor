# Plan: FEAT-23 Header Font Picker Readable in Dark Mode

- Feature id: `FEAT-23`
- Task: Task 017
- Methodology: `standard` (rules: `.maestro/EXECUTOR_RULES.md`)

---

## 1. Approach & Rejected Alternative

### Chosen Approach

1. **CSS `color-scheme` declarations**:
   - In `assets/ui/style.css`, declare `color-scheme: light` on `:root` and `[data-theme="light"]`.
   - In `assets/ui/style.css`, declare `color-scheme: dark` on `[data-theme="dark"]`.
   - This instructs the browser/WebView2 engine to render native controls, scrollbars, and select popups using the active theme's native color scheme.

2. **Themed background and text color for `.font-select option`**:
   - In `assets/ui/style.css`, add:
     ```css
     .font-select option {
       background-color: var(--card-bg);
       color: var(--text-main);
     }
     ```
   - In light mode:
     - `background-color` resolves to `--card-bg` (`rgba(255, 255, 255, 0.85)` / light surface).
     - `color` resolves to `--text-main` (`#1f1f1f` / dark text).
   - In dark mode:
     - `background-color` resolves to `--card-bg` (`rgba(32, 32, 32, 0.9)` / dark surface).
     - `color` resolves to `--text-main` (`#f0f0f0` / light text).
   - The closed control `.font-select` keeps its existing `background: transparent`, `color: var(--text-main)`, and `border: none`, preserving its seamless look in the header `.control-group`.

3. **Invariance for Other Selects**:
   - `.pref-select` (used across 6 settings selects) already has `background: var(--card-bg); color: var(--text-main);` and remains untouched.
   - `.dictation-speed-select` already has `background: var(--card-bg); color: var(--text-main);` and remains untouched.
   - `.form-group select` already has dark theme overrides and remains untouched.
   - Zero regressions across light and dark modes for any select.

### Rejected Alternative

- **Alternative Rejected**: Replacing native `<select id="font-family-select">` with a custom JavaScript/HTML dropdown menu (similar to `#dropdown-lessons` or `#dropdown-users`).
- **Reason Rejected**:
  1. Over-engineering and violation of YAGNI: the task is a targeted CSS fix for the native option popup in dark mode.
  2. Introducing custom DOM elements would break standard `<select>` accessibility, keyboard navigation (Arrow keys, space, enter), and screen reader support.
  3. Violates task constraints prioritizing minimal, robust CSS changes within `assets/ui/style.css`. Setting `color-scheme` and `.font-select option` styling natively solves the issue in 5 lines of CSS.

---

## 2. Files to Create or Change

- `assets/ui/style.css` (Modify: add `color-scheme: light` to `:root` / `[data-theme="light"]`, `color-scheme: dark` to `[data-theme="dark"]`, and add `.font-select option { background-color: var(--card-bg); color: var(--text-main); }`)
- `tests/ui_font_picker_theme_tests.rs` (Create: static CSS test suite in Rust covering `color-scheme` declarations, `.font-select option` theme tokens, closed control transparency preservation, other select invariance, and error path)
- `tests/js/font_picker_theme.test.js` (Create: static CSS and DOM test suite in Node.js testing token matching, theme contrast, and error path)

---

## 3. Tests to Write

### Requirement 1: Themed Background and Color for Font Picker Options
1. `test_font_select_option_has_non_transparent_themed_background_and_color`:
   - Checks `style.css` contains rule for `.font-select option` with `background` or `background-color` referencing `var(--card-bg)` and `color` referencing `var(--text-main)`.

### Requirement 2: Color-Scheme Declared per Theme
2. `test_color_scheme_declared_for_light_and_dark_themes`:
   - Checks `:root` / `[data-theme="light"]` specifies `color-scheme: light` and `[data-theme="dark"]` specifies `color-scheme: dark`.

### Requirement 3: Closed Control Look Preserved
3. `test_font_select_closed_control_retains_transparent_background`:
   - Checks `.font-select` itself preserves `background: transparent` and `color: var(--text-main)` so the header appearance remains unchanged.

### Requirement 4: Invariance for Other Selects
4. `test_other_selects_unaffected`:
   - Verifies `.pref-select` preserves `background: var(--card-bg)` and `color: var(--text-main)`, and `.dictation-speed-select` preserves `background: var(--card-bg)`.

### Requirement 5: Error Path Tests
5. `test_css_scanner_rejects_missing_or_transparent_option_background_error_path`:
   - Verifies the validator scanner rejects CSS missing `.font-select option` or using `background: transparent` on options.
6. `test_font_picker_theme_error_path_missing_selector`:
   - Verifies the JS CSS scanner catches missing `color-scheme` or missing option styles on corrupted CSS input.

---

## 4. Steps in Order

1. **Step 1 - Plan Checkpoint**:
   - Write `.maestro/plans/FEAT-23.md`.
   - Call `maestro_checkpoint` with `task_id: "017"` and wait for `APPROVED`.
2. **Step 2 - TDD Red Phase**:
   - Create `tests/ui_font_picker_theme_tests.rs` and `tests/js/font_picker_theme.test.js`.
   - Run `cargo test --test ui_font_picker_theme_tests` and `node --test tests/js/font_picker_theme.test.js`.
   - Record failing (red) test output showing missing `.font-select option` and `color-scheme`.
3. **Step 3 - TDD Green Phase**:
   - Update `assets/ui/style.css` with `color-scheme: light` on `:root` / `[data-theme="light"]`, `color-scheme: dark` on `[data-theme="dark"]`, and `.font-select option { background-color: var(--card-bg); color: var(--text-main); }`.
   - Re-run `cargo test --test ui_font_picker_theme_tests` and `node --test tests/js/font_picker_theme.test.js`.
   - Confirm all tests pass (green).
4. **Step 4 - Self-Verification & Quality Gate**:
   - Run `cargo build --release && cargo test --all-targets`.
   - Run `cargo clippy --all-targets` and confirm 0 errors and no new warnings.
   - Run Node.js tests: `node --test tests/js/*.test.js`.
5. **Step 5 - Real WebView2 Manual Check**:
   - Launch release binary with isolated temporary `APPDATA` / `LOCALAPPDATA`.
   - Verify computed `background-color` and `color` of `#font-family-select option` in light mode and dark mode.
   - Capture screenshot of the open font picker in dark mode.
6. **Step 6 - Report**:
   - Update `feature_list.json` with `status: "passing"` and evidence.
   - Update `progress.md` and `session-handoff.md`.
   - Write `.maestro/reports/task-017.done.md` as the very last step.
