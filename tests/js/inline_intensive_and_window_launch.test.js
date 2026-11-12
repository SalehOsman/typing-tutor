/**
 * tests/js/inline_intensive_and_window_launch.test.js
 * Test suite for FEAT-42:
 * 1. Fullscreen window launch, topmost focus, and maximized flags in src/ui/window.rs
 * 2. Inline intensive drill action (#btn-inline-intensive) in #exercise-completed-bar in assets/ui/index.html
 * 3. Dynamic display and click binding in assets/ui/app.js
 * 4. updateNavLabels() bilingual synchronization for #lbl-inline-intensive
 * 5. Keyboard listener does not hijack Space/Enter when document.activeElement is a button
 * 6. Removal of misleading resume-attempt-badge from #resume-next-info in assets/ui/app.js
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const INDEX_HTML = path.join(ROOT, 'assets/ui/index.html');
const APP_JS = path.join(ROOT, 'assets/ui/app.js');
const WINDOW_RS = path.join(ROOT, 'src/ui/window.rs');

test('test_completed_bar_contains_btn_inline_intensive_dom', () => {
  const html = fs.readFileSync(INDEX_HTML, 'utf8');

  assert.ok(
    html.includes('id="btn-inline-intensive"'),
    'index.html #exercise-completed-bar must contain #btn-inline-intensive'
  );
  assert.ok(
    html.includes('id="lbl-inline-intensive"'),
    'index.html #btn-inline-intensive must contain localized span #lbl-inline-intensive'
  );
  assert.ok(
    html.includes('data-i18n="summary.btn_intensive_drill"'),
    '#lbl-inline-intensive must have data-i18n="summary.btn_intensive_drill"'
  );
  assert.ok(
    html.includes('data-i18n-title="summary.btn_intensive_drill_title"'),
    '#btn-inline-intensive must have data-i18n-title="summary.btn_intensive_drill_title"'
  );
});

test('test_app_js_updates_inline_intensive_in_update_nav_labels', () => {
  const appJs = fs.readFileSync(APP_JS, 'utf8');

  assert.ok(
    appJs.includes('lbl-inline-intensive') || appJs.includes('btn-inline-intensive'),
    'app.js updateNavLabels must synchronize #lbl-inline-intensive / #btn-inline-intensive localization'
  );
});

test('test_app_js_set_exercise_completed_ui_controls_inline_intensive_visibility', () => {
  const appJs = fs.readFileSync(APP_JS, 'utf8');

  assert.ok(
    appJs.includes('btn-inline-intensive') || appJs.includes('btnInlineIntensive'),
    'setExerciseCompletedUi must reference #btn-inline-intensive'
  );
  assert.ok(
    appJs.includes('loadLesson(currentLessonId || 1, \'intensive\')') ||
    appJs.includes('loadLesson(1, \'intensive\')'),
    'Clicking #btn-inline-intensive must load lesson 1 in intensive mode'
  );
});

test('test_app_js_keyboard_listener_yields_when_button_active', () => {
  const appJs = fs.readFileSync(APP_JS, 'utf8');

  assert.ok(
    appJs.includes('tagName === \'BUTTON\'') ||
    appJs.includes('tagName === "BUTTON"') ||
    appJs.includes('closest(\'button\')') ||
    appJs.includes('closest("button")'),
    'Keyboard listener must yield to button elements so Space/Enter activates focused buttons'
  );
});

test('test_app_js_resume_next_info_omits_misleading_attempt_badge', () => {
  const appJs = fs.readFileSync(APP_JS, 'utf8');

  // Verify nextInfoEl does not append resume-attempt-badge
  assert.ok(
    !appJs.includes('nextInfoEl.innerHTML = `<span class="resume-next-title">${baseLabel}</span>${attemptBadge}`'),
    'app.js must not append misleading attemptBadge to nextInfoEl'
  );
});

test('test_window_rs_configures_fullscreen_and_topmost_focus', () => {
  const rs = fs.readFileSync(WINDOW_RS, 'utf8');

  assert.ok(
    rs.includes('WindowLaunchConfig') && rs.includes('maximized: true') && rs.includes('focused: true'),
    'src/ui/window.rs must configure WindowLaunchConfig defaults with maximized: true and focused: true'
  );
  assert.ok(
    rs.includes('.with_maximized(launch_config.maximized)') && rs.includes('.with_focused(launch_config.focused)'),
    'src/ui/window.rs must apply launch_config maximized and focused to WindowBuilder'
  );
  assert.ok(
    rs.includes('set_always_on_top(true)') && rs.includes('set_always_on_top(false)'),
    'src/ui/window.rs must elevate window to topmost then restore on startup to bring it above open windows'
  );
  assert.ok(
    rs.includes('set_focus()'),
    'src/ui/window.rs must explicitly call set_focus() on window launch'
  );
});
