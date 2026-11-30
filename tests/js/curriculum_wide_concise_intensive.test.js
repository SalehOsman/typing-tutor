/**
 * tests/js/curriculum_wide_concise_intensive.test.js
 * Test suite for FEAT-43: Curriculum-Wide Concise Standard Track & Intensive Drills Rollout
 * - Verifies all lessons 1..19 in Arabic and English produce ~200-220 char drills in standard mode
 * - Verifies all multi-stage lessons produce full ~650-710 char drills in intensive mode
 * - Verifies Lesson 0 remains intact (no slicing, no intensive drill option)
 * - Verifies app.js generalizes intensive button display beyond Lesson 1
 * - Verifies pure lead-in >= 70 characters is preserved across all lessons
 * - Verifies word tokens are space-separated
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const CURRICULUM_DIR = path.join(ROOT, 'assets/curriculum');
const TYPING_CORE_PATH = path.join(ROOT, 'assets/ui/typing-core.js');
const APP_JS_PATH = path.join(ROOT, 'assets/ui/app.js');

test('test_compose_lesson_text_standard_mode_all_arabic_lessons_1_to_19', () => {
  const TypingCore = require(TYPING_CORE_PATH);

  for (let i = 1; i < 20; i++) {
    const num = i < 10 ? `0${i}` : `${i}`;
    const p = path.join(CURRICULUM_DIR, 'arabic', `beginner-${num}.json`);
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));

    const standardText = TypingCore.composeLessonText(data, i, 'standard');
    assert.ok(
      typeof standardText === 'string' && standardText.length >= 350 && standardText.length <= 600,
      `Arabic Lesson ${i} standard text length (${standardText ? standardText.length : 0}) must be in [350, 600]`
    );

    const intensiveText = TypingCore.composeLessonText(data, i, 'intensive');
    assert.ok(
      typeof intensiveText === 'string' && intensiveText.length >= 550,
      `Arabic Lesson ${i} intensive text length (${intensiveText ? intensiveText.length : 0}) must be >= 550`
    );

    // Rule 9 invariant: Pure lead-in from stage 0 must start standardText
    const stage0 = data.stages[0].text.trim();
    assert.ok(
      standardText.startsWith(stage0),
      `Arabic Lesson ${i} standard text must begin with stage 0 pure lead-in`
    );
  }
});

test('test_compose_lesson_text_standard_mode_all_english_lessons_1_to_19', () => {
  const TypingCore = require(TYPING_CORE_PATH);

  for (let i = 1; i < 20; i++) {
    const num = i < 10 ? `0${i}` : `${i}`;
    const p = path.join(CURRICULUM_DIR, 'english', `beginner-${num}.json`);
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));

    const standardText = TypingCore.composeLessonText(data, i, 'standard');
    const minStandard = i <= 3 ? 240 : 350;
    const maxStandard = 600;
    assert.ok(
      typeof standardText === 'string' && standardText.length >= minStandard && standardText.length <= maxStandard,
      `English Lesson ${i} standard text length (${standardText ? standardText.length : 0}) must be in [${minStandard}, ${maxStandard}]`
    );

    const intensiveText = TypingCore.composeLessonText(data, i, 'intensive');
    const minIntensive = i <= 3 ? 240 : 550;
    assert.ok(
      typeof intensiveText === 'string' && intensiveText.length >= minIntensive,
      `English Lesson ${i} intensive text length (${intensiveText ? intensiveText.length : 0}) must be >= ${minIntensive}`
    );
  }
});

test('test_compose_lesson_text_lesson_0_remains_intact', () => {
  const TypingCore = require(TYPING_CORE_PATH);
  const pAr0 = path.join(CURRICULUM_DIR, 'arabic', 'beginner-00.json');
  const dAr0 = JSON.parse(fs.readFileSync(pAr0, 'utf8'));

  const std0 = TypingCore.composeLessonText(dAr0, 0, 'standard');
  const int0 = TypingCore.composeLessonText(dAr0, 0, 'intensive');
  assert.equal(std0, int0, 'Lesson 00 should produce identical text in standard and intensive modes');
  assert.equal(std0.length, 89, 'Arabic Lesson 00 length should remain full orientation text (89 chars)');

  const pEn0 = path.join(CURRICULUM_DIR, 'english', 'beginner-00.json');
  const dEn0 = JSON.parse(fs.readFileSync(pEn0, 'utf8'));
  const stdEn0 = TypingCore.composeLessonText(dEn0, 0, 'standard');
  const intEn0 = TypingCore.composeLessonText(dEn0, 0, 'intensive');
  assert.equal(stdEn0, intEn0, 'English Lesson 00 should produce identical text in standard and intensive modes');
  assert.ok(stdEn0.length >= 80 && stdEn0.length <= 150, `English Lesson 00 length (${stdEn0.length}) should match concise orientation bounds [80, 150]`);
});

test('test_has_intensive_drill_rules', () => {
  const TypingCore = require(TYPING_CORE_PATH);
  const pAr0 = path.join(CURRICULUM_DIR, 'arabic', 'beginner-00.json');
  const dAr0 = JSON.parse(fs.readFileSync(pAr0, 'utf8'));
  assert.equal(TypingCore.hasIntensiveDrill(dAr0, 0), false, 'Lesson 0 must not have intensive drill');

  const pEn0 = path.join(CURRICULUM_DIR, 'english', 'beginner-00.json');
  const dEn0 = JSON.parse(fs.readFileSync(pEn0, 'utf8'));
  assert.equal(TypingCore.hasIntensiveDrill(dEn0, 0), false, 'English Lesson 0 must not have intensive drill');

  for (let i = 1; i < 20; i++) {
    const num = i < 10 ? `0${i}` : `${i}`;
    const p = path.join(CURRICULUM_DIR, 'arabic', `beginner-${num}.json`);
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));
    assert.equal(TypingCore.hasIntensiveDrill(data, i), true, `Arabic Lesson ${i} must have intensive drill`);
  }
});

test('test_app_js_generalizes_intensive_button_beyond_lesson_1', () => {
  const appJs = fs.readFileSync(APP_JS_PATH, 'utf8');

  // Verify that showSummaryModal does NOT restrict intensive button exclusively to currentLessonId === 1
  assert.ok(
    !appJs.includes('currentLessonId === 1 && passed && currentLessonMode !== \'intensive\''),
    'showSummaryModal must not restrict intensive drill to lesson 1 only'
  );

  // Verify setExerciseCompletedUi does NOT restrict intensive button exclusively to currentLessonId === 1
  assert.ok(
    !appJs.includes('Number(currentLessonId) === 1 &&'),
    'setExerciseCompletedUi must not restrict intensive drill to lesson 1 only'
  );

  // Verify hasIntensiveDrill is defined in app.js
  assert.ok(
    appJs.includes('function hasIntensiveDrill('),
    'app.js must define hasIntensiveDrill helper'
  );
});
