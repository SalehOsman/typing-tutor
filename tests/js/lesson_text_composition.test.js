const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const typingCore = require('../../assets/ui/typing-core.js');
const curriculumDir = path.resolve(__dirname, '../../assets/curriculum');

test('test_compose_lesson_text_intro_and_home_row_contain_zero_newline', () => {
  assert.equal(typeof typingCore.composeLessonText, 'function', 'composeLessonText should be exported');

  const mockIntroLesson = {
    id: 'ar-beginner-00',
    order: 0,
    unit: 'intro',
    stages: [
      { type: 'introduce', text: 'ب ب ت ت' },
      { type: 'review', generated: true }
    ]
  };

  const composedIntro = typingCore.composeLessonText(mockIntroLesson, 0);
  assert.equal(composedIntro.includes('\n'), false, 'Intro lesson must not contain \\n');
  assert.equal(composedIntro, 'ب ب ت ت');

  const mockHomeRowLesson = {
    id: 'ar-beginner-01',
    order: 1,
    unit: 'home-row',
    stages: [
      { type: 'introduce', text: 'ب ب ت ت ن ن ي ي' },
      { type: 'reinforce', text: 'بت ين نب تي بني' },
      { type: 'words', text: 'بيت بنت تين بين' },
      { type: 'sentences', text: 'بنت تبني بيت بني' }
    ]
  };

  const composedHome = typingCore.composeLessonText(mockHomeRowLesson, 1);
  assert.equal(composedHome.includes('\n'), false, 'Home-row lesson must not contain \\n');
  assert.ok(composedHome.includes('ب ب ت ت ن ن ي ي بت ين نب تي بني بيت بنت تين بين بنت تبني بيت بني'));
});

test('test_compose_lesson_text_prevents_consecutive_spaces_between_stages', () => {
  const mockLessonWithPaddedStages = {
    id: 'ar-beginner-02',
    order: 2,
    unit: 'home-row',
    stages: [
      { type: 'introduce', text: 'م م س س   ' },
      { type: 'reinforce', text: '  مس سم كش  ' }
    ]
  };

  const composed = typingCore.composeLessonText(mockLessonWithPaddedStages, 2);
  assert.equal(composed.includes('  '), false, 'Composed text must not contain double spaces');
  assert.equal(composed, 'م م س س مس سم كش');
});

test('test_compose_lesson_text_subsequent_lessons_use_newline', () => {
  const mockTopRowLesson = {
    id: 'ar-beginner-06',
    order: 6,
    unit: 'top-row',
    stages: [
      { type: 'introduce', text: 'ف ف ق ق' },
      { type: 'reinforce', text: 'فق قف فم قم' }
    ]
  };

  const composedTop = typingCore.composeLessonText(mockTopRowLesson, 6);
  assert.equal(composedTop.includes('\n'), true, 'Top-row lesson (order 6) must use \\n stage separation');
  assert.equal(composedTop, 'ف ف ق ق\nفق قف فم قم');
});

test('test_real_curriculum_lessons_0_to_5_compose_with_zero_newline', () => {
  for (const lang of ['arabic', 'english']) {
    for (let order = 0; order <= 5; order++) {
      const num = order < 10 ? `0${order}` : `${order}`;
      const filePath = path.join(curriculumDir, lang, `beginner-${num}.json`);
      assert.ok(fs.existsSync(filePath), `Lesson file must exist: ${filePath}`);

      const lessonData = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const composed = typingCore.composeLessonText(lessonData, order);

      assert.equal(
        composed.includes('\n'),
        false,
        `Real curriculum ${lang} lesson ${order} (${lessonData.unit}) must compose with 0 newline characters`
      );
    }
  }
});
