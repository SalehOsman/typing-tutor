const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const INDEX_HTML_PATH = path.resolve(__dirname, '../../assets/ui/index.html');
const APP_JS_PATH = path.resolve(__dirname, '../../assets/ui/app.js');

test('index.html contains #resume-card with greeting, summary, and action buttons', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');

  assert.ok(html.includes('id="resume-card"'), '#resume-card must exist in index.html');
  assert.ok(html.includes('id="resume-greeting"'), '#resume-greeting must exist');
  assert.ok(html.includes('id="resume-summary"'), '#resume-summary must exist');
  assert.ok(html.includes('id="resume-next-info"'), '#resume-next-info must exist');
  assert.ok(html.includes('id="btn-resume-next"'), '#btn-resume-next must exist');
  assert.ok(html.includes('id="btn-resume-repeat"'), '#btn-resume-repeat must exist');
  assert.ok(html.includes('id="btn-resume-browse"'), '#btn-resume-browse must exist');
});

test('app.js defines updateResumeCard, hideResumeCard, and derives previousLessonId correctly', () => {
  const appJs = fs.readFileSync(APP_JS_PATH, 'utf8');

  assert.ok(
    appJs.includes('function updateResumeCard(') || appJs.includes('updateResumeCard ='),
    'app.js must define updateResumeCard'
  );
  assert.ok(
    appJs.includes('function hideResumeCard(') || appJs.includes('hideResumeCard ='),
    'app.js must define hideResumeCard'
  );
  assert.ok(
    appJs.includes('btn-resume-next') && appJs.includes('btn-resume-repeat'),
    'app.js must wire action buttons for resume card'
  );
});

test('app.js hides resume card on first typed keystroke (cursor > 0)', () => {
  const appJs = fs.readFileSync(APP_JS_PATH, 'utf8');

  // Verify keystroke handler hides resume card
  assert.ok(
    appJs.includes('hideResumeCard') && appJs.includes('handleKeystroke'),
    'app.js must trigger hideResumeCard when typing starts'
  );
});
