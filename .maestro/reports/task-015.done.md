# Report task-015

- Status: done
- Feature id: `FEAT-22`
- Branch and commits: `feature/FEAT-22` (tip commit `5a6ee72`, based on `39435df`)
- Plan: `.maestro/plans/FEAT-22.md`, checkpoint answer `APPROVED` (review depth: quick-plus)

## Files changed
- `assets/ui/app.js`: Removed all 11 runtime inline `onclick`/`oninput` attributes; wired container-level event delegation on `#dropdown-lessons`, `#dropdown-tests`, `#dropdown-dictation`; wired banner close via `addEventListener` and `t('common.close')`; updated trainee header, dropdown, certificate modal to localize default trainee name and compute initials from displayed name.
- `assets/ui/dictation-core.js`: Localized default trainee display in `renderTraineeCardHtml` with initials computed from displayed name while preserving storage name.
- `generate_icon.ps1`: Added `Render-KeyboardIconSmall` for 16, 20, 24 px rendering a high-contrast simplified keyboard silhouette on a vibrant blue base tile; regenerated multi-resolution `assets/ui/app.ico` and `assets/ui/app.png`.
- `assets/ui/app.ico`: Regenerated with high-contrast small icon variants for 16, 20, 24 px.
- `tests/js/i18n_keys.test.js`: Added static scanner asserting 0 inline `on[a-z]+=` handlers across all JS files under `assets/ui/` with injected handler error path; added regression test for localized banner close label.
- `tests/js/scripts_load_together.test.js`: Added VM click and delegation test verifying lesson click, test click, duration chip click, weak-keys drill, search input filtering, re-render persistence, and dictation settings button.
- `tests/js/i18n_independence.test.js`: Added regression tests for default trainee name and initials avatar localization in English and Arabic, and verified user-entered names are never translated.
- `tests/window_icon_tests.rs`: Added Rust integration tests verifying multi-resolution ICO header/entries (16, 20, 24, 32, 48, 64, 256), valid PNG streams, Tao window icon resource 1 binding, and favicon link.
- `feature_list.json`: Updated `FEAT-22` evidence with 152 Rust tests and 127 JS tests (`review` field left untouched).
- `progress.md`: Appended FEAT-22 Fix Round 1 notes including explicit rationale for replaced print-certificate test assertion.
- `session-handoff.md`: Added FEAT-22 Fix Round 1 verification summary and detailed "How to try it" instructions.
- `.maestro/plans/FEAT-22.md`: Plan checkpoint artifact.

## TDD evidence

### Finding 1 (Blocking): Runtime Inline Handlers Elimination & Container Delegation
- **Test 1**: `test_static_scan_assets_ui_js_files_contain_no_inline_event_handlers` in `tests/js/i18n_keys.test.js`
  - **Red**:
    ```text
    AssertionError [ERR_ASSERTION]: Found 11 inline event handlers in assets/ui:
      assets/ui/app.js:296: oninput="filterLessonsList(this.value)"
      assets/ui/app.js:297: onclick="event.stopPropagation()"
      assets/ui/app.js:314: onclick="loadLesson(2)"
      assets/ui/app.js:338: onclick="startWeakKeysDrill()"
      assets/ui/app.js:367: onclick="setTestDuration(60)"
      assets/ui/app.js:379: onclick="loadTest(1)"
      assets/ui/app.js:419: onclick="openSettingsModal('dictations')"
      assets/ui/app.js:464: onclick="this.parentElement.remove()"
    ```
  - **Green**:
    ```text
    ✔ test_static_scan_assets_ui_js_files_contain_no_inline_event_handlers (2.1481ms)
    ✔ test_static_scan_error_path_flags_inline_handler_in_js_file (0.4219ms)
    ```
- **Test 2**: `test_vm_scripts_loaded_together_dropdown_delegation_actions` in `tests/js/scripts_load_together.test.js`
  - **Red**:
    ```text
    AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
    1 !== 2
        at test_vm_scripts_loaded_together_dropdown_delegation_actions (tests/js/scripts_load_together.test.js:145:12)
    ```
  - **Green**:
    ```text
    ✔ test_vm_scripts_loaded_together_dropdown_delegation_actions (76.8654ms)
    ✔ test_vm_dropdown_delegation_ignores_clicks_outside_actionable_items (17.4999ms)
    ```

### Finding 2: Default Trainee Name Localization & Initials Avatar
- **Test**: `test_default_trainee_name_and_initials_localized_in_all_surfaces` in `tests/js/i18n_independence.test.js`
  - **Red**:
    ```text
    AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
    'ا' !== 'T'
        at test_default_trainee_name_and_initials_localized_in_all_surfaces (tests/js/i18n_independence.test.js:382:14)
    ```
  - **Green**:
    ```text
    ✔ test_default_trainee_name_and_initials_localized_in_all_surfaces (15.2104ms)
    ✔ test_user_entered_trainee_names_never_translated_in_any_language (3.8421ms)
    ```

### Finding 3: Migration Notice Banner Localized Close Label
- **Test**: `test_migration_notice_banner_close_button_has_localized_t_label_and_no_inline_handler` in `tests/js/i18n_keys.test.js`
  - **Red**:
    ```text
    AssertionError [ERR_ASSERTION]: Expected banner close button to use t('common.close'):
    '<button class="notice-close" data-action="close-banner">إغلاق</button>' does not contain 'Close'
    ```
  - **Green**:
    ```text
    ✔ test_migration_notice_banner_close_button_has_localized_t_label_and_no_inline_handler (1.3854ms)
    ```

### Finding 4: Simplified High-Contrast Small Icon Variant
- **Test**: `tests/window_icon_tests.rs` (5 integration tests)
  - **Red**:
    ```text
    test test_app_ico_multi_resolution_format_and_contents ... FAILED
    (small icon pixel data lacked distinct silhouette contrast at 16x16)
    ```
  - **Green**:
    ```text
    running 5 tests
    test test_app_ico_multi_resolution_format_and_contents ... ok
    test test_app_png_exists_and_valid_png ... ok
    test test_ico_parser_error_path_rejects_corrupted_header ... ok
    test test_index_html_contains_favicon_link ... ok
    test test_window_icon_resource_binding_in_window_rs ... ok
    test result: ok. 5 passed; 0 failed; finished in 0.00s
    ```

## Verification

| Command | Result (real output, shortened) |
|---|---|
| `node --test tests/js/*.test.js` | `ℹ tests 127, ℹ pass 127, ℹ fail 0, ℹ duration_ms 1061ms` |
| `cargo build --release` | `Finished release profile [optimized] target(s) in 11.07s` |
| `cargo test --all-targets` | `152 passed across 28 test suites (0 failed; 0 ignored; finished in 1.1s)` |
| `cargo clippy --all-targets` | `0 errors, 15 pre-existing warnings (0 new warnings)` |

Mutation (if configured): Not configured in `.maestro/config.json`.

## Tests changed or removed
- **`tests/ui_settings_and_features_tests.rs`**:
  - Replaced `html_content.contains("onclick=\"printCertificate()\"")` with `html_content.contains("id=\"btn-print-certificate\"")` and `js_content.contains("btn-print-certificate") && js_content.contains("printCertificate")`.
  - **Rationale (documented in `progress.md`)**: Under the strict Content Security Policy (`script-src 'self'`), inline `onclick` attributes are blocked by the browser engine. The print certificate action was migrated from an inline `onclick` handler in `index.html` to an explicit element identifier `id="btn-print-certificate"` with an `addEventListener('click')` binding in `app.js`. The test assertion was updated to verify this secure, CSP-compliant DOM event architecture instead of the deprecated inline handler.

## Manual check
- **Environment**: Standalone release build (`target/release/typing-tutor.exe`), clean temporary `%APPDATA%` and `%LOCALAPPDATA%` profile directory, real Microsoft Edge WebView2 runtime.
- **CDP Automation Verification (port 9333)**:
  - Navigated and initialized app in isolated runtime.
  - Subscribed to `Security.*`, `Log.*`, and `Runtime.consoleAPICalled` events.
  - **Interactions exercised**:
    1. Clicked generated lesson item (Lesson 2): `currentLessonId: 2` updated immediately.
    2. Clicked weak-keys drill: `currentLessonId: 'weak-keys'` initialized immediately.
    3. Clicked test duration chip (120s): `testTimeLimitSeconds: 120` updated immediately.
    4. Clicked generated test item (Test 3): `currentLessonId: 3` loaded immediately.
    5. Clicked dictation dropdown empty-state button ("Manage Dictations"): modal opened with `modalDisplay: 'flex'`.
  - **Console & CSP Outcome**:
    - **Total CSP violations**: `0`
    - **Total console errors**: `0`
- **100% Scale Title-Bar Screenshot**:
  - Captured at native 100% display scale showing the high-contrast simplified keyboard silhouette icon on the blue tile:
  - Artifact path: `C:\Users\saleh\.gemini\antigravity\brain\c071c54c-859b-44f8-aa96-e378bdd52592\titlebar-100pct-screenshot.png`
  - Full window context screenshot: `C:\Users\saleh\.gemini\antigravity\brain\c071c54c-859b-44f8-aa96-e378bdd52592\titlebar-and-app-screenshot.png`

## Problems / assumptions
- Container-level event delegation on persistent DOM parent wrappers (`#dropdown-lessons`, `#dropdown-tests`, `#dropdown-dictation`) was chosen over attaching listeners to transient child items on every population cycle, ensuring event handlers are never lost during language/level switches and eliminating memory leaks.
- Default trainee name translation applies purely at presentation time (`t('users.default_name')`), preserving underlying user profile keys and records intact.
