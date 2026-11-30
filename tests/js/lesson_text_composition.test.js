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

test('test_compose_lesson_text_standard_mode_length_between_350_and_600', () => {
  const mockLesson = {
    id: 'ar-beginner-06',
    order: 6,
    unit: 'top-row',
    stages: [
      { type: 'introduce', text: 'ف ف ف ق ق ق فق قف فق قف فق قف فق قف فق قف فق قف فق قف فق قف فق قف فق قف فق قف فق قف' },
      { type: 'reinforce', text: 'فق قف فق قف فم قم فم قم فق قف فم قم فق قف فم قم فق قف فم قم فق قف فم قم فق قف فم قم فق قف فم قم فق قف فم قم فق قف فم قم فق قف فم قم فق قف فم قم فق قف فم قم فق قف فم قم فق قف فم قم فق قف فم قم' },
      { type: 'words', text: 'فهم فتح فاز فاق فوق وقف قفز قال قفل قلم قلب قبل فكر فرح فصل فرس فرع قمر قدر قارب قائد فريق فنان فضل فقير قفل قمر قدر قارب قائد فريق فنان فضل فقير قفل قمر قدر قارب قائد فريق فنان' },
      { type: 'sentences', text: 'وقف الطالب أمام الفصل\nقال المعلم اقرأ الدرس بفهم\nفتح الولد القفل بالقلم\nفاز الفريق بالسباق في القمر\nوقف المعلم يشرح الدرس للتلاميذ\nقال القائد تقدموا نحو الهدف بإصرار' }
    ]
  };

  const std = typingCore.composeLessonText(mockLesson, 6, 'standard');
  assert.ok(std.length >= 350 && std.length <= 600, `Standard text length (${std.length}) must be in [350, 600]`);

  const intensive = typingCore.composeLessonText(mockLesson, 6, 'intensive');
  assert.ok(intensive.length > std.length, 'Intensive mode must be longer than standard mode');
});

test('test_compose_lesson_text_standard_mode_does_not_repeat_introduce_words', () => {
  const mockLesson = {
    id: 'en-beginner-04',
    order: 4,
    unit: 'home-row',
    stages: [
      { type: 'introduce', text: 'a a a ; ; ; aa ;; a; ;a aaa ;;; a;a ;a; aa ;; a; ;a as ask all fall lad sad dad flask' },
      { type: 'reinforce', text: 'asdf jkl; fdsa ;lkj asdf jkl; fdsa ;lkj ask all lads alas a sad fall dad adds a flask' },
      { type: 'words', text: 'as ask all fall lad sad dad flask salad alas adds' },
      { type: 'sentences', text: 'a lad asks dad\na glass falls\nall lads add a salad' }
    ]
  };

  const std = typingCore.composeLessonText(mockLesson, 4, 'standard');
  assert.equal(std.includes('flask lad sad dad flask'), false, 'Standard text must not repeat introduce tail');
  assert.ok(std.includes('a lad asks dad'), 'Standard text must include sentences stage');
});

test('test_compose_lesson_text_intensive_mode_preserves_full_length', () => {
  const mockLesson = {
    id: 'ar-beginner-07',
    order: 7,
    unit: 'top-row',
    stages: [
      { type: 'introduce', text: 'introduce stage text that has enough length 100 characters'.repeat(2) },
      { type: 'reinforce', text: 'reinforce stage text that has enough length 200 characters'.repeat(3) },
      { type: 'words', text: 'words stage text that has enough length 200 characters'.repeat(3) },
      { type: 'sentences', text: 'sentences stage text that has enough length 250 characters'.repeat(3) }
    ]
  };

  const intensive = typingCore.composeLessonText(mockLesson, 7, 'intensive');
  const allJoined = mockLesson.stages.map(s => s.text).join('\n');
  assert.equal(intensive, allJoined);
});

test('test_compose_lesson_text_preserves_sentence_newlines_when_truncated_in_top_and_bottom_rows', () => {
  const longSingleWithTrailingBreak = {
    id: 'en-beginner-08',
    order: 8,
    unit: 'top-row',
    stages: [
      { type: 'introduce', text: 'e i e i ee ii ei ie '.repeat(5).trim() },
      { type: 'words', text: 'life fire site side tell feel hear read file tire rise ride tide free tree light skill still' },
      {
        type: 'sentences',
        text: 'these bright lights fill each side line with calm clarity\n' +
          'readers study files daily while skilled hands type right keys\n' +
          'high hills greet sunrise as fresh tides rise beside quiet reefs\n' +
          'clear thoughts guide every careful step at great speed'
      }
    ]
  };
  const std = typingCore.composeLessonText(longSingleWithTrailingBreak, 8, 'standard');
  const sentPart = std.split('\n').slice(2).join('\n');
  assert.ok(sentPart.includes('\n'), `Top-row sentences in standard mode must preserve newline breaks: ${JSON.stringify(std)}`);

  // Even if sentence 1 alone pushes past 420 and partial line 2 follows, newline must never be stripped into spaces for order >= 6
  const longFirstSent = {
    id: 'ar-beginner-10',
    order: 10,
    unit: 'bottom-row',
    stages: [
      { type: 'introduce', text: 'ج ج د د ذ ذ '.repeat(14).trim() },
      { type: 'words', text: 'جمل ذهب جديد جبل ذكي نجد لذيذ دجاج جلد جند مسجد جلال جناح دمج جاهد حداد أجداد مدن' },
      {
        type: 'sentences',
        text: 'سكن المجتهد في بيت جميل وواسع وسط الحديقة الهادئة القريبة من الجبل الكبير الذي يطل على البستان المثمر\n' +
          'ذهب الصديق صباحا لزيارة المسجد في المدينة ثم قرأ كتابا نافعا في المكتبة الحديثة'
      }
    ]
  };
  const stdLong = typingCore.composeLessonText(longFirstSent, 10, 'standard');
  assert.ok(stdLong.length <= 600, `Length ${stdLong.length} must stay <= 600`);
  assert.equal((stdLong.match(/\n/g) || []).length >= 2, true, `Composed order 10 must preserve newline boundaries: ${JSON.stringify(stdLong)}`);
});

test('test_all_real_lessons_standard_mode_has_zero_repeated_5_word_runs', () => {
  for (const lang of ['arabic', 'english']) {
    for (let i = 0; i < 20; i++) {
      const f = path.join(curriculumDir, lang, `beginner-${String(i).padStart(2, '0')}.json`);
      const lessonData = JSON.parse(fs.readFileSync(f, 'utf8'));
      const std = typingCore.composeLessonText(lessonData, i, 'standard');
      const words = std.trim().split(/\s+/).filter(Boolean);
      const seen = new Set();
      for (let k = 0; k <= words.length - 5; k++) {
        const run5 = words.slice(k, k + 5).join(' ');
        assert.equal(seen.has(run5), false, `Repeated 5-word run "${run5}" in standard mode of ${lessonData.id}`);
        seen.add(run5);
      }
    }
  }
});
