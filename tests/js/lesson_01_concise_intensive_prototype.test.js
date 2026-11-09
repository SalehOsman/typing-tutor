const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const L01_PATH = path.join(ROOT, 'assets/curriculum/arabic/beginner-01.json');
const TYPING_CORE_PATH = path.join(ROOT, 'assets/ui/typing-core.js');
const INDEX_HTML_PATH = path.join(ROOT, 'assets/ui/index.html');
const AR_I18N_PATH = path.join(ROOT, 'assets/ui/i18n/ar.json');
const EN_I18N_PATH = path.join(ROOT, 'assets/ui/i18n/en.json');
const APP_JS_PATH = path.join(ROOT, 'assets/ui/app.js');

test('test_lesson_01_compose_lesson_text_standard_mode_length_and_pedagogy', () => {
  const TypingCore = require(TYPING_CORE_PATH);
  const l01 = JSON.parse(fs.readFileSync(L01_PATH, 'utf8'));

  const text = TypingCore.composeLessonText(l01, 1, 'standard');
  assert.ok(typeof text === 'string', 'Text must be string');
  assert.ok(
    text.length >= 180 && text.length <= 250,
    `Standard mode text length (${text.length}) must be in [180, 250] for swift 1.5-min mastery`
  );

  // Pure lead-in of new keys U+ and US must be at least 70 characters
  const allowedPure = new Set(['ن', 'ي', ' ', '\n']);
  let pureCount = 0;
  for (let i = 0; i < text.length; i++) {
    if (allowedPure.has(text[i])) {
      pureCount++;
    } else {
      break;
    }
  }
  assert.ok(pureCount >= 70, `Standard text pure lead-in must be at least 70 chars, found ${pureCount}`);

  // Only allowed characters: ن, ي, ب, ت, and space
  const allowedAll = new Set(['ن', 'ي', 'ب', 'ت', ' ']);
  for (const ch of text) {
    assert.ok(allowedAll.has(ch), `Character '${ch}' is not learned yet in Lesson 1!`);
  }

  // Must contain real Arabic words
  assert.ok(text.includes('بيت') && text.includes('بنت'), 'Standard text must include real words like بيت and بنت');
});

test('test_lesson_01_compose_lesson_text_intensive_mode_length', () => {
  const TypingCore = require(TYPING_CORE_PATH);
  const l01 = JSON.parse(fs.readFileSync(L01_PATH, 'utf8'));

  const intensiveText = TypingCore.composeLessonText(l01, 1, 'intensive');
  assert.ok(typeof intensiveText === 'string', 'Intensive text must be string');
  assert.ok(
    intensiveText.length >= 650,
    `Intensive mode text length (${intensiveText.length}) must retain full comprehensive drill (>= 650 chars)`
  );
});

test('test_modal_summary_has_btn_modal_intensive', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  assert.ok(
    html.includes('id="btn-modal-intensive"'),
    'modal-summary must contain button with id="btn-modal-intensive"'
  );
  assert.ok(
    html.includes('data-i18n="summary.btn_intensive_drill"'),
    'btn-modal-intensive must use data-i18n="summary.btn_intensive_drill"'
  );
});

test('test_i18n_keys_exist_for_intensive_drill', () => {
  const ar = JSON.parse(fs.readFileSync(AR_I18N_PATH, 'utf8'));
  const en = JSON.parse(fs.readFileSync(EN_I18N_PATH, 'utf8'));

  assert.ok(ar['summary.btn_intensive_drill'], 'ar.json must have summary.btn_intensive_drill');
  assert.ok(en['summary.btn_intensive_drill'], 'en.json must have summary.btn_intensive_drill');
  assert.ok(ar['lesson.badge_intensive'], 'ar.json must have lesson.badge_intensive');
  assert.ok(en['lesson.badge_intensive'], 'en.json must have lesson.badge_intensive');
});

test('test_app_js_wires_intensive_mode_and_button_visibility', () => {
  const appJs = fs.readFileSync(APP_JS_PATH, 'utf8');
  assert.ok(
    appJs.includes('btn-modal-intensive'),
    'app.js must wire up #btn-modal-intensive'
  );
  assert.ok(
    appJs.includes("loadLesson(currentLessonId || 1, 'intensive')") || appJs.includes("loadLesson(1, 'intensive')"),
    'app.js must load intensive drill when #btn-modal-intensive is clicked'
  );
});
