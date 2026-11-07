# Plan: FEAT-22 Fix Round 1 (Task 015) — Runtime Inline Handlers, Default Trainee Name, Small Icon & CSP Hardening

## 1. Approach & Rejected Alternative

### Chosen Approach
1. **Elimination of Dynamic Markup Inline Handlers (Finding 1 / Blocking)**:
   - Remove all 11 occurrences of `onclick=` and `oninput=` in `assets/ui/app.js` and ensure zero `\son[a-z]+\s*=` attributes exist in any string or template literal in `assets/ui/*.js`:
     - **Lessons Dropdown (`populateLessonsDropdown`)**:
       - Remove `oninput` and `onclick` on `<input class="dropdown-search-input">`. Wire an event listener on `#dropdown-lessons` delegated to `.dropdown-search-input` for filtering on `input`, and stop click propagation.
       - Remove `onclick="loadLesson(${l.id})"` on `.nav-dropdown-item`. Retain `data-id="${l.id}"` and add a delegated `click` listener on `#dropdown-lessons` that checks `e.target.closest('.nav-dropdown-item[data-id]')`, parses `data-id`, and invokes `loadLesson(id)`.
       - Remove `onclick="startWeakKeysDrill()"` on `#btn-weak-keys-drill`. Add `data-action="weak-keys"` and delegate the click in `#dropdown-lessons`.
     - **Tests Dropdown (`populateTestsDropdown`)**:
       - Remove `onclick="setTestDuration(...)"` on `.chip-btn`. Replace with `data-duration="0|60|120|180|300"` and delegate click listener on `#dropdown-tests` to set test duration and update active chip state.
       - Remove `onclick="loadTest(${tItem.id})"` on `.nav-dropdown-item`. Retain `data-id="${tItem.id}"` and add a delegated click listener on `#dropdown-tests` that invokes `loadTest(id)`.
     - **Dictation Dropdown Empty-State (`populateDictationDropdown`)**:
       - Remove `onclick="openSettingsModal('dictations')"` on `<button class="btn btn-primary btn-sm">`. Add `data-action="open-dictation-settings"` and handle click via delegated listener on `#dropdown-dictation`.
     - **Migration Notice Banner (`showMigrationNotice`)**:
       - Remove `onclick="this.parentElement.remove()"`. Add `data-action="close-banner"`, label button with `t('common.close')`, and attach an explicit `addEventListener('click')` on the button when constructing the banner.
   - Attach delegated listeners once during initialization in `setupEventListeners()` so rebuilding `.innerHTML` during dropdown population dynamically binds new items without memory leaks or duplicate listeners.

2. **Default Trainee Name & Initials Avatar (Finding 2 / Should-Fix)**:
   - Identify built-in default trainee via `isDefaultTraineeName(name)` (`name === 'المتدرب' || name === 'Trainee'`).
   - For default trainee:
     - Header display (`updateUserDisplay`): `displayName = t('users.default_name')`, `initials = TypingCore.getInitials(displayName)`.
     - Trainee menu header (`populateUsersDropdown`): `activeDisplayName = t('users.default_name')`, `activeInitials = TypingCore.getInitials(activeDisplayName)`.
     - Trainee menu rows (`populateUsersDropdown`): `displayName = t('users.default_name')`, `rowInitials = TypingCore.getInitials(displayName)`.
     - Settings trainee cards (`dictation-core.js:renderTraineeCardHtml`): `displayName = t('users.default_name')`, `initials = TypingCore.getInitials(displayName)`. Retain original stored `p.name` in `data-trainee-name` for switching and deletion.
     - Certificates (`openCertificateModal`): display `t('users.default_name')` for the default trainee.
   - Real user-entered names (e.g. "سارة", "John Doe") are never matched as default and are displayed verbatim with their own initials. Stored profiles in `profiles.json` are never rewritten.

3. **Localized Error Banner Close Label (Finding 3 / Should-Fix)**:
   - In `showMigrationNotice()`, replace hardcoded "إغلاق" with `t('common.close')` (which resolves to "إغلاق" in Arabic and "Close" in English).

4. **Simplified High-Contrast Small Icon Variant (Finding 4 / Should-Fix)**:
   - In `generate_icon.ps1`, update `Render-KeyboardIcon`:
     - For small sizes (16, 20, 24 px): render a high-contrast simplified variant:
       - Vibrant blue squircle base tile (`#0078d4` gradient).
       - Light keyboard silhouette chassis (clean light slate / white `#f8fafc`).
       - Fewer, larger keys (3-4 keys per row, dark blue / slate cutouts `#0c2d69` / `#1e293b` with accent home row and amber spacebar) that are clearly distinct and readable at 16×16 px in the Windows title bar.
     - For larger sizes (32, 48, 64, 256 px): keep the full 5-row design.
   - Run `generate_icon.ps1` to regenerate `assets/ui/app.ico` and `assets/ui/app.png`.
   - Take and embed a 100% scale screenshot of the title-bar icon in the final report.

5. **Document Replaced Print-Certificate Test Assertion (Finding 5 / Note)**:
   - Add the clear rationale to `progress.md`: `onclick="printCertificate()"` was migrated to CSP-compliant `id="btn-print-certificate"` with `addEventListener` in `app.js` under strict CSP `script-src 'self'`, and `tests/ui_settings_and_features_tests.rs` was updated to assert this modern binding.

### Rejected Alternative
- **Alternative**: Attaching individual `addEventListener` calls to each DOM node after setting `innerHTML` in every loader function (`populateLessonsDropdown`, `populateTestsDropdown`, etc.).
- **Reason rejected**: Re-querying and attaching individual listeners on dozens of elements every time a dropdown is opened or repopulated causes memory fragmentation, leaks if elements are replaced, and scatters event handling across multiple functions. Container-level event delegation (`data-action`, `data-id`, `data-duration`) registers one listener per container once at startup, handling all dynamically generated items cleanly and efficiently.

---

## 2. Files to Create or Change

1. `assets/ui/app.js` (Modify):
   - Remove inline `onclick` and `oninput` from `populateLessonsDropdown`, `populateTestsDropdown`, `populateDictationDropdown`, and `showMigrationNotice`.
   - Add container delegated listeners for `#dropdown-lessons`, `#dropdown-tests`, `#dropdown-dictation`, and notice banner in `setupEventListeners()`.
   - Compute `initials` from `displayName` in `updateUserDisplay`, `populateUsersDropdown`, and `openCertificateModal`.
   - Use `t('common.close')` on banner close button.
2. `assets/ui/dictation-core.js` (Modify):
   - In `renderTraineeCardHtml`: check default trainee name and compute `displayName = t('users.default_name')` and `initials = TypingCore.getInitials(displayName)` while preserving `p.name` in `data-trainee-name`.
3. `generate_icon.ps1` (Modify):
   - Add simplified high-contrast keyboard silhouette rendering for icon sizes <= 24 px (16, 20, 24 px).
4. `assets/ui/app.ico` & `assets/ui/app.png` (Regenerate):
   - Multi-resolution ICO and 256x256 PNG regenerated with the simplified small icon variant.
5. `tests/js/i18n_keys.test.js` (Modify):
   - Add static scan asserting zero `\son[a-z]+\s*=` inside string/template literals across all `.js` files in `assets/ui`.
   - Add error path test verifying the scanner flags an injected inline handler.
6. `tests/js/scripts_load_together.test.js` (Modify):
   - Add VM integration test loading all scripts together: populates lessons and tests menus, dispatches click on lesson item (`data-id`), test item (`data-id`), duration chip (`data-duration`), and input on lesson search, verifying `loadLesson`, `loadTest`, duration change, and search filtering work without inline handlers.
   - Add error path test verifying clicks on unmapped or non-item areas inside dropdowns do not trigger actions.
7. `tests/js/i18n_independence.test.js` (Modify):
   - Add unit tests verifying default trainee name is translated to "Trainee" in English UI with initials "T" across header, trainee menu header, trainee menu list, and settings list, while user-entered names remain unchanged with their original initials.
   - Add error path test for edge-case trainee profile objects.
8. `progress.md` (Modify):
   - Document the resolution for all 5 findings and the explicit rationale for the print-certificate test assertion replacement.
9. `feature_list.json` (Modify):
   - Update `FEAT-22` status and verification evidence.
10. `session-handoff.md` (Modify):
    - Update with verification steps and "How to try it".
11. `.maestro/reports/task-015.done.md` (Create):
    - Final completion report written last.

---

## 3. Tests to Write

### Requirement Tests
1. `test_static_scan_assets_ui_js_files_contain_no_inline_event_handlers` (`tests/js/i18n_keys.test.js`):
   - Scans every `.js` file in `assets/ui/` and asserts zero occurrences of `\son[a-z]+\s*=` in code/strings/templates.
2. `test_vm_scripts_loaded_together_dropdown_delegation_actions` (`tests/js/scripts_load_together.test.js`):
   - In combined VM environment, calls `populateLessonsDropdown` and `populateTestsDropdown`:
     - Dispatches click on lesson item `[data-id="2"]` and asserts `loadLesson(2)` was called.
     - Dispatches click on test item `[data-id="1"]` and asserts `loadTest(1)` was called.
     - Dispatches click on duration chip `[data-duration="120"]` and asserts `setTestDuration(120)` updated `testTimeLimitSeconds` to 120.
     - Dispatches input event on `.dropdown-search-input` with query and asserts items are filtered.
     - Dispatches click on `#btn-weak-keys-drill` and asserts `startWeakKeysDrill` was called.
     - Dispatches click on dictation empty-state button and asserts `openSettingsModal('dictations')` was called.
3. `test_default_trainee_name_and_initials_localized_in_all_surfaces` (`tests/js/i18n_independence.test.js`):
   - In UI=en, verifies default trainee "المتدرب" displays as "Trainee" with initials "T" in header, trainee menu header, trainee rows, and settings trainee cards.
   - In UI=ar, verifies default trainee displays as "المتدرب" with initials "ا".
   - Verifies user-entered names (e.g. "سارة", "John Doe") are never translated and retain initials ("س", "JD").
4. `test_migration_notice_banner_close_button_has_localized_t_label_and_no_inline_handler` (`tests/js/i18n_keys.test.js`):
   - Asserts banner button uses `t('common.close')` and has `data-action="close-banner"` with zero `onclick`.
5. `test_app_icon_ico_contains_all_required_resolutions_including_simplified_small_sizes` (`tests/window_icon_tests.rs` or node test):
   - Asserts `assets/ui/app.ico` exists and contains 16, 20, 24, 32, 48, 64, 256 pixel images with valid headers.

### Error Path Tests
6. `test_static_scan_error_path_detects_injected_inline_handler` (`tests/js/i18n_keys.test.js`):
   - Injects fake JS string with `onclick="run()"` and asserts scanner detects and reports line and property.
7. `test_vm_dropdown_delegation_ignores_clicks_outside_actionable_items` (`tests/js/scripts_load_together.test.js`):
   - Dispatches clicks on divider, stage header, or empty dropdown space and asserts no unhandled exceptions or state changes occur.
8. `test_trainee_card_error_path_handles_null_or_empty_profile_name` (`tests/js/i18n_independence.test.js`):
   - Passes profile with empty/null name to `renderTraineeCardHtml` and verifies safe fallback without crashing.

---

## 4. Steps in Order

1. **Stop Point 1: Plan Checkpoint**:
   - Call `maestro_checkpoint` (`kind: "plan"`, `project: "F:\\arabictyping"`, `task_id: "015"`) and wait for `APPROVED`.
2. **Branch Check**:
   - Confirm branch `feature/FEAT-22` is active and clean.
3. **TDD Phase 1: Dynamic Markup Handlers & Static Scanner (Red -> Green -> Refactor)**:
   - Red: Write `test_static_scan_assets_ui_js_files_contain_no_inline_event_handlers` and `test_static_scan_error_path_detects_injected_inline_handler` in `tests/js/i18n_keys.test.js`. Run to confirm Red.
   - Red: Write `test_vm_scripts_loaded_together_dropdown_delegation_actions` and `test_vm_dropdown_delegation_ignores_clicks_outside_actionable_items` in `tests/js/scripts_load_together.test.js`.
   - Green: In `assets/ui/app.js`, remove inline handlers from `populateLessonsDropdown`, `populateTestsDropdown`, `populateDictationDropdown`, and `showMigrationNotice`. Implement container event delegation in `setupEventListeners()`.
   - Green: Verify all tests pass (Green).
4. **TDD Phase 2: Default Trainee Name & Initials Avatar (Red -> Green -> Refactor)**:
   - Red: Write `test_default_trainee_name_and_initials_localized_in_all_surfaces` and error path in `tests/js/i18n_independence.test.js`.
   - Green: Update `updateUserDisplay`, `populateUsersDropdown`, and `openCertificateModal` in `assets/ui/app.js`, and `renderTraineeCardHtml` in `assets/ui/dictation-core.js` to compute `initials` from `displayName`.
   - Green: Verify all tests pass (Green).
5. **Phase 3: Simplified High-Contrast Small Icon Variant**:
   - Update `Render-KeyboardIcon` in `generate_icon.ps1` for sizes <= 24 px to draw light keyboard silhouette on blue tile with larger, fewer keys.
   - Execute `generate_icon.ps1` to regenerate `assets/ui/app.ico` and `assets/ui/app.png`.
   - Verify `cargo test --test window_icon_tests`.
6. **Phase 4: Document Rationale in `progress.md`**:
   - Add explicit reason for `tests/ui_settings_and_features_tests.rs` assertion replacement to `progress.md`.
7. **Phase 5: Full Verification & Manual Real WebView2 Check**:
   - Run `node --test tests/js/*.test.js`.
   - Run `cargo build --release && cargo test --all-targets`.
   - Run `cargo clippy --all-targets`.
   - Launch release app in real WebView2 with isolated temporary profile; verify 0 CSP console errors when clicking lesson, test, duration chip, weak-keys drill, and dictation button.
   - Capture 100% title-bar screenshot.
8. **Phase 6: Update State & Stop Point 2**:
   - Update `feature_list.json` status to `passing` with real verification output (never set review).
   - Update `progress.md` and `session-handoff.md`.
   - Write `.maestro/reports/task-015.done.md` LAST.
