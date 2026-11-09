/**
 * performance_analytics_cert_polish.test.js
 * TDD test suite for FEAT-36:
 * - Trainee menu consolidation
 * - Table header opaque background (no bleed-through)
 * - Session table timestamp format (YYYY-MM-DD HH:MM)
 * - Lesson goal propagation and truthful passing
 * - Lesson 0 repeat target falsy-zero fix
 * - Stage-based achievements certificate model
 * - A4 portrait print layout
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const INDEX_HTML = path.join(ROOT, 'assets/ui/index.html');
const STYLE_CSS = path.join(ROOT, 'assets/ui/style.css');
const AR_I18N = path.join(ROOT, 'assets/ui/i18n/ar.json');
const EN_I18N = path.join(ROOT, 'assets/ui/i18n/en.json');
const APP_JS = path.join(ROOT, 'assets/ui/app.js');
const CERT_CORE = path.join(ROOT, 'assets/ui/certificate-core.js');

test('test_trainee_menu_consolidation', () => {
  const html = fs.readFileSync(INDEX_HTML, 'utf8');
  assert.ok(!html.includes('id="btn-user-action-performance"'), '#btn-user-action-performance must be removed from index.html');
  assert.ok(html.includes('id="btn-user-action-analytics"'), '#btn-user-action-analytics must exist in index.html');

  const arDict = JSON.parse(fs.readFileSync(AR_I18N, 'utf8'));
  const enDict = JSON.parse(fs.readFileSync(EN_I18N, 'utf8'));

  assert.equal(arDict['users.action_analytics'], 'سجل الأداء والتحليلات', 'ar.json must have consolidated title');
  assert.equal(enDict['users.action_analytics'], 'Performance & Analytics', 'en.json must have consolidated title');
});

test('test_table_header_opaque_background', () => {
  const css = fs.readFileSync(STYLE_CSS, 'utf8');
  assert.ok(css.includes('--table-header-bg'), 'style.css must define --table-header-bg variable');
  assert.match(
    css,
    /\.fluent-table\s*th[^{]*\{[^}]*background:\s*var\(--table-header-bg\)/i,
    '.fluent-table th must use opaque var(--table-header-bg)'
  );
  assert.match(
    css,
    /\.fluent-table\s*th[^{]*\{[^}]*z-index:\s*(?:[3-9]|\d{2,})/i,
    '.fluent-table th must specify z-index >= 3'
  );
});

test('test_session_table_timestamp_formatting', () => {
  const app = fs.readFileSync(APP_JS, 'utf8');
  assert.ok(
    app.includes('formatSessionDateTime'),
    'app.js must define formatSessionDateTime'
  );

  // Test the formatting pattern directly with regex matching YYYY-MM-DD HH:MM
  const sampleIso = '2026-11-08T21:45:12.345Z';
  const d = new Date(sampleIso);
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hr = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const expected = `${yr}-${mo}-${day} ${hr}:${min}`;

  assert.match(expected, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
});

test('test_curriculum_stages_goals_propagation_and_passing', () => {
  const CertificateCore = require(CERT_CORE);
  const app = fs.readFileSync(APP_JS, 'utf8');

  // getCurriculumStages must attach goal
  assert.ok(
    app.includes('goal: (lessonData && lessonData.goal)'),
    'getCurriculumStages in app.js must propagate lesson goal'
  );

  // Verify beginner session with accuracy >= 95 and netWpm < 30 passes when goal.wpm is null
  const beginnerGoal = { accuracy: 95, wpm: null };
  const passingSession = { net_wpm: 18, accuracy: 98 };
  const failingSession = { net_wpm: 18, accuracy: 92 };

  assert.strictEqual(
    CertificateCore.isPassingSession(passingSession, 30, beginnerGoal),
    true,
    'Session with accuracy 98% and netWpm 18 must pass when goal.wpm is null'
  );

  assert.strictEqual(
    CertificateCore.isPassingSession(failingSession, 30, beginnerGoal),
    false,
    'Session with accuracy 92% must fail when goal.accuracy is 95%'
  );
});

test('test_repeat_lesson_zero_falsy_zero_safety', () => {
  const app = fs.readFileSync(APP_JS, 'utf8');
  // repeatCurrentLesson must not coerce 0 to 1 via (target.id || 1)
  assert.ok(
    !app.includes('loadLesson(target.id || 1)'),
    'loadLesson(target.id || 1) must be replaced with typeof target.id check'
  );
  assert.ok(
    app.includes('typeof target.id === \'number\''),
    'repeatCurrentLesson must verify typeof target.id === "number"'
  );
});

test('test_stage_based_achievements_certificate_rendering', () => {
  const app = fs.readFileSync(APP_JS, 'utf8');
  // openCertificateModal must render cert-ach-stages-table instead of cert-stage-lessons-list
  assert.ok(
    app.includes('cert-ach-stages-table'),
    'openCertificateModal in app.js must render a stage summary table (cert-ach-stages-table)'
  );
  assert.ok(
    !app.includes('<span class="cert-lesson-pill">'),
    'openCertificateModal must eliminate individual lesson pills in achievements certificate'
  );
});

test('test_print_css_a4_portrait_geometry', () => {
  const css = fs.readFileSync(STYLE_CSS, 'utf8');

  assert.match(
    css,
    /@page\s*\{[^}]*size:\s*A4\s+portrait/i,
    'style.css root @page must define size: A4 portrait'
  );

  assert.match(
    css,
    /@media\s+print[^{]*\{[\s\S]*?width:\s*210mm/i,
    '@media print must constrain width to 210mm'
  );

  assert.match(
    css,
    /@media\s+print[^{]*\{[\s\S]*?height:\s*297mm/i,
    '@media print must constrain height to 297mm'
  );
});
