/**
 * tests/js/resume_card_2row_focus.test.js
 * TDD test suite for FEAT-38:
 * - 2-row layout in #resume-card (.resume-card-row-top, .resume-card-row-bottom)
 * - Tally badge (#resume-tally-badge) and Goal badge (#resume-goal-badge)
 * - Dynamic previous attempt score for next lesson if attempted
 * - Small-screen (@media max-height: 820px) floating overlay & zero layout shift
 * - Focus mode .is-typing transitions out #resume-card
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

test('test_resume_card_2row_dom_structure', () => {
  const html = fs.readFileSync(INDEX_HTML, 'utf8');

  assert.ok(html.includes('class="resume-card"'), '#resume-card must exist in index.html');
  assert.ok(
    html.includes('resume-card-row-top') && html.includes('resume-card-row-bottom'),
    'index.html must structure #resume-card into two rows: .resume-card-row-top and .resume-card-row-bottom'
  );
  assert.ok(
    html.includes('id="resume-tally-badge"'),
    'index.html must contain #resume-tally-badge for overall completed count'
  );
  assert.ok(
    html.includes('id="resume-goal-badge"'),
    'index.html must contain #resume-goal-badge for explicit passing criteria statement'
  );
});

test('test_resume_card_i18n_localization_keys', () => {
  const ar = JSON.parse(fs.readFileSync(AR_JSON, 'utf8'));
  const en = JSON.parse(fs.readFileSync(EN_JSON, 'utf8'));

  assert.ok(ar['resume.tally'], 'ar.json must contain resume.tally');
  assert.ok(en['resume.tally'], 'en.json must contain resume.tally');
  assert.ok(ar['resume.tally'].includes('{passed}') && ar['resume.tally'].includes('{total}'));

  assert.ok(ar['resume.goal_statement'], 'ar.json must contain resume.goal_statement');
  assert.ok(en['resume.goal_statement'], 'en.json must contain resume.goal_statement');
  assert.ok(ar['resume.goal_statement'].includes('95%'));

  assert.ok(ar['resume.previous_attempt'], 'ar.json must contain resume.previous_attempt');
  assert.ok(en['resume.previous_attempt'], 'en.json must contain resume.previous_attempt');
});

test('test_app_js_computes_tally_and_goal_badge', () => {
  const appJs = fs.readFileSync(APP_JS, 'utf8');

  assert.ok(
    appJs.includes('resume-tally-badge') || appJs.includes('resumeTallyBadge'),
    'app.js must reference and update #resume-tally-badge'
  );
  assert.ok(
    appJs.includes('resume-goal-badge') || appJs.includes('resumeGoalBadge'),
    'app.js must reference and update #resume-goal-badge'
  );
  assert.ok(
    appJs.includes("classList.add('is-typing')") || appJs.includes('is-typing'),
    'app.js must trigger is-typing class when user begins typing'
  );
});

test('test_style_css_responsive_floating_focus_mode', () => {
  const css = fs.readFileSync(STYLE_CSS, 'utf8');

  assert.match(
    css,
    /@media[^{]*max-height:\s*820px/i,
    'style.css must define responsive rules for viewport height <= 820px'
  );
  assert.match(
    css,
    /\.is-typing[^{]*\.resume-card/i,
    'style.css must define transition rules when .is-typing is active'
  );
});
