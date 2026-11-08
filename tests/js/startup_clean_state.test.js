const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const APP_JS_PATH = path.resolve(__dirname, '../../assets/ui/app.js');

test('app.js initializes currentText and currentTextOriginal cleanly without legacy strings', () => {
  const content = fs.readFileSync(APP_JS_PATH, 'utf8');

  // Assert currentText is initialized to empty string
  const currentTextMatch = content.match(/let\s+currentText\s*=\s*("[^"]*")/);
  assert.ok(currentTextMatch, 'currentText declaration should exist');
  assert.equal(currentTextMatch[1], '""', 'currentText should be initialized to empty string');

  // Assert currentTextOriginal is initialized to empty string or currentText
  const currentTextOrigMatch = content.match(/let\s+currentTextOriginal\s*=\s*([^;]+);/);
  assert.ok(currentTextOrigMatch, 'currentTextOriginal declaration should exist');
  const origVal = currentTextOrigMatch[1].trim();
  assert.ok(
    origVal === '""' || origVal === "''" || origVal === 'currentText',
    'currentTextOriginal should be empty or point to currentText'
  );

  // Assert no occurrence of legacy placeholder phrase "كمنت شسيب" in initialization code (outside curriculum bundle)
  const codeWithoutCurriculum = content.replace(/const CURRICULUM_DATA_STATIC = [\s\S]*?;\r?\n/, '');
  assert.equal(
    codeWithoutCurriculum.includes('كمنت شسيب'),
    false,
    'app.js initialization code outside curriculum bundle must not contain legacy phrase "كمنت شسيب"'
  );
});

test('app.js lessonId extraction and completion checks support Lesson 0', () => {
  const content = fs.readFileSync(APP_JS_PATH, 'utf8');

  // Verify line 2648 pattern does not drop 0 via (currentLessonId || null)
  assert.equal(
    content.includes('currentLessonId || null'),
    false,
    'app.js should not use "currentLessonId || null" which drops Lesson 0'
  );

  // Verify line 2754 pattern allows lesson 0
  assert.equal(
    content.includes('currentLessonId > 0'),
    false,
    'app.js should use currentLessonId >= 0 instead of currentLessonId > 0'
  );
});
