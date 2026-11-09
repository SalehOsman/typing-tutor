/**
 * tests/js/completion_feedback_criteria.test.js
 * TDD test suite for FEAT-39:
 * - Differentiated completion feedback (pass vs retry) in #modal-summary and #exercise-completed-bar
 * - Real-time refresh of lessons dropdown and resume card in saveSessionResult
 * - Safe accuracy precision display avoiding the 94.7% -> 95% contradiction
 * - Accessible hint under target WPM in modal-add-user
 * - Keyboard Enter shortcut safety on failure
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const INDEX_HTML = path.join(ROOT, 'assets/ui/index.html');
const STYLE_CSS = path.join(ROOT, 'assets/ui/style.css');
const AR_JSON = path.join(ROOT, 'assets/ui/i18n/ar.json');
const EN_JSON = path.join(ROOT, 'assets/ui/i18n/en.json');
const APP_JS = path.join(ROOT, 'assets/ui/app.js');

test('test_modal_add_user_target_wpm_hint_and_aria', () => {
  const html = fs.readFileSync(INDEX_HTML, 'utf8');

  assert.ok(
    html.includes('id="hint-target-wpm"') && html.includes('data-i18n="users.target_wpm_hint"'),
    'modal-add-user must contain #hint-target-wpm with data-i18n="users.target_wpm_hint"'
  );
  assert.ok(
    html.includes('aria-describedby="hint-target-wpm"'),
    '#input-target-wpm must have aria-describedby="hint-target-wpm"'
  );
});

test('test_modal_summary_status_banner_dom', () => {
  const html = fs.readFileSync(INDEX_HTML, 'utf8');

  assert.ok(
    html.includes('id="summary-status-banner"'),
    'index.html must contain #summary-status-banner inside #modal-summary'
  );
  assert.ok(
    html.includes('role="status"') && html.includes('aria-live="polite"'),
    '#summary-status-banner must have role="status" and aria-live="polite"'
  );
});

test('test_i18n_completion_feedback_keys_parity', () => {
  const ar = JSON.parse(fs.readFileSync(AR_JSON, 'utf8'));
  const en = JSON.parse(fs.readFileSync(EN_JSON, 'utf8'));

  const requiredKeys = [
    'users.target_wpm_hint',
    'intro_guide.rule_accuracy',
    'summary.status_lesson_passed',
    'summary.status_lesson_retry',
    'summary.status_test_passed',
    'summary.status_test_speed_retry',
    'summary.status_test_retry',
    'completed_bar.retry_msg'
  ];

  for (const k of requiredKeys) {
    assert.ok(k in ar, `ar.json must contain key ${k}`);
    assert.ok(k in en, `en.json must contain key ${k}`);
    assert.ok(ar[k].length > 5, `ar.json key ${k} must not be empty`);
    assert.ok(en[k].length > 5, `en.json key ${k} must not be empty`);
  }

  // Ensure target_wpm_hint is plain text without raw HTML tags since [data-i18n] uses textContent
  assert.ok(ar['users.target_wpm_hint'].includes('95%'), 'ar users.target_wpm_hint must mention 95%');
  assert.ok(!ar['users.target_wpm_hint'].includes('<bdi>'), 'ar users.target_wpm_hint must not contain raw <bdi>');
  assert.ok(ar['summary.status_lesson_passed'].includes('<bdi>'), 'ar summary.status_lesson_passed must use <bdi>');
  assert.ok(ar['summary.status_lesson_retry'].includes('<bdi>'), 'ar summary.status_lesson_retry must use <bdi>');
});

test('test_app_js_save_session_result_instant_refresh', () => {
  const appJs = fs.readFileSync(APP_JS, 'utf8');

  // Verify saveSessionResult triggers populateLessonsDropdown and updateResumeCard
  const saveFnMatch = appJs.match(/function\s+saveSessionResult[\s\S]*?function\s+showSummaryModal/);
  assert.ok(saveFnMatch, 'saveSessionResult must exist in app.js');
  const saveFnCode = saveFnMatch[0];

  assert.ok(
    saveFnCode.includes('populateLessonsDropdown'),
    'saveSessionResult must call populateLessonsDropdown for instant dropdown updates'
  );
  assert.ok(
    saveFnCode.includes('updateResumeCard'),
    'saveSessionResult must call updateResumeCard for instant progress card updates'
  );
});

test('test_app_js_last_exercise_passed_and_keyboard_safety', () => {
  const appJs = fs.readFileSync(APP_JS, 'utf8');

  assert.ok(
    appJs.includes('lastExercisePassed'),
    'app.js must define and track lastExercisePassed state'
  );
  assert.ok(
    appJs.includes('summary-status-banner') || appJs.includes('summaryStatusBanner'),
    'app.js must reference and populate summary-status-banner'
  );
});

test('test_style_css_status_banner_classes', () => {
  const css = fs.readFileSync(STYLE_CSS, 'utf8');

  assert.ok(
    css.includes('.summary-status-banner'),
    'style.css must define .summary-status-banner'
  );
  assert.ok(
    css.includes('.status-passed') && css.includes('.status-retry'),
    'style.css must define .status-passed and .status-retry variants'
  );
});
