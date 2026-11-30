const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const checker = require('./helpers/curriculum-checker.js');
const typingCore = require('../../assets/ui/typing-core.js');
const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

// ============================================================================
// 8 Broken-Fixture Tests (Red tests proving validator catches every violation)
// ============================================================================

test('test_rule_9_rejects_impure_lead_in_broken_fixture', () => {
  const brokenLessons = [
    {
      id: 'ar-beginner-01',
      order: 1,
      unit: 'home-row',
      new_keys: ['ب', 'ت', 'ن', 'ي'],
      stages: [
        { type: 'introduce', text: 'ب ب ت ت س س ن ن ي ي بت نب ين تي بن تب ينت بني تين يبت نبني تبني بيتي' }
      ]
    }
  ];
  const res = checker.checkRule9(brokenLessons, 'arabic', 4);
  assert.equal(res.ok, false);
  assert.equal(res.rule, 9);
  assert.equal(res.code, 'ERR_IMPURE_LEAD_IN');
});

test('test_rule_9_rejects_too_short_lead_in_broken_fixture', () => {
  const brokenLessons = [
    {
      id: 'ar-beginner-01',
      order: 1,
      unit: 'home-row',
      new_keys: ['ب', 'ت', 'ن', 'ي'],
      stages: [
        { type: 'introduce', text: 'ب ب ب ت ت ت ن ن ن ي ي ي بت بت نب نب ين ين تي تي بن بن بني بني تين تين ' }
      ]
    },
    {
      id: 'ar-beginner-02',
      order: 2,
      unit: 'home-row',
      new_keys: ['م', 'س', 'ك', 'ش'],
      stages: [
        // Pure for only 24 chars, then introduces learned 'ب' (from L1)
        { type: 'introduce', text: 'م م س س ك ك ش ش مس كم ب ت ن ي سكت كتب مسك شمس سكن سمك يكتب تمشي' }
      ]
    }
  ];
  const res = checker.checkRule9(brokenLessons, 'arabic', 4);
  assert.equal(res.ok, false);
  assert.equal(res.rule, 9);
  assert.equal(res.code, 'ERR_SHORT_LEAD_IN');
});

test('test_rule_9_accepts_valid_lead_in', () => {
  const validLessons = [
    {
      id: 'en-beginner-01',
      order: 1,
      unit: 'home-row',
      new_keys: ['f', 'j'],
      stages: [
        { type: 'introduce', text: 'f f f j j j ff jj fj jf fff jjj fjf jfj ff jj fj jf f f j j ff jj fj jf ff jj fj jf ' }
      ]
    }
  ];
  const res = checker.checkRule9(validLessons, 'english', 4);
  assert.equal(res.ok, true);
});

test('test_rule_5_introduce_max_bound_is_105_in_V2', () => {
  assert.equal(checker.STAGE_BOUNDS_V2.introduce.max, 105);
});

test('test_rule_10_rejects_identical_stages_broken_fixture', () => {
  const brokenLessons = [
    {
      id: 'ar-beginner-05',
      order: 5,
      stages: [
        { type: 'introduce', text: 'intro text here that meets sixty characters minimum length requirement test' },
        { type: 'reinforce', text: 'identical text between reinforce and sentences in this broken fixture test 150 chars required here at least for testing purposes.' },
        { type: 'sentences', text: 'identical text between reinforce and sentences in this broken fixture test 150 chars required here at least for testing purposes.' }
      ]
    }
  ];
  const res = checker.checkRule10(brokenLessons);
  assert.equal(res.ok, false);
  assert.equal(res.rule, 10);
  assert.equal(res.code, 'ERR_DUPLICATE_STAGE');
});

test('test_rule_10_rejects_subset_prefix_stage_broken_fixture', () => {
  const brokenLessons = [
    {
      id: 'ar-beginner-05',
      order: 5,
      stages: [
        { type: 'introduce', text: 'sample introduce text with sufficient characters' },
        { type: 'words', text: 'word1 word2 word3 word4 word5' },
        { type: 'reinforce', text: 'sample prefix: word1 word2 word3 word4 word5 with additional text appended' }
      ]
    }
  ];
  const res = checker.checkRule10(brokenLessons);
  assert.equal(res.ok, false);
  assert.equal(res.rule, 10);
  assert.equal(res.code, 'ERR_SUBSET_STAGE');
});

test('test_rule_10_accepts_distinct_stages', () => {
  const validLessons = [
    {
      id: 'en-beginner-01',
      order: 1,
      stages: [
        { type: 'introduce', text: 'f f j j ff jj fj jf' },
        { type: 'reinforce', text: 'fj jf fjj jff ff jj' },
        { type: 'words', text: 'distinct word list' },
        { type: 'sentences', text: 'distinct sentences here' }
      ]
    }
  ];
  const res = checker.checkRule10(validLessons);
  assert.equal(res.ok, true);
});

test('test_rule_11_rejects_repeated_4_word_run_broken_fixture', () => {
  const brokenLessons = [
    {
      id: 'en-beginner-04',
      order: 4,
      stages: [
        {
          type: 'words',
          text: 'all ask fall lad sad dad flask salad alas adds all ask fall lad sad dad flask salad alas adds'
        }
      ]
    }
  ];
  const res = checker.checkRule11(brokenLessons);
  assert.equal(res.ok, false);
  assert.equal(res.rule, 11);
  assert.equal(res.code, 'ERR_REPEATED_WORD_RUN');
  assert.equal(res.run, 'all ask fall lad');
});

test('test_rule_11_rejects_repeated_4_token_run_in_introduce_stage', () => {
  const brokenLessons = [
    {
      id: 'en-beginner-00',
      order: 0,
      stages: [
        {
          type: 'introduce',
          text: 'f j f j ff jj f j f j other tokens'
        }
      ]
    }
  ];
  const res = checker.checkRule11(brokenLessons);
  assert.equal(res.ok, false);
  assert.equal(res.rule, 11);
  assert.equal(res.code, 'ERR_REPEATED_WORD_RUN');
  assert.equal(res.run, 'f j f j');
});

test('test_rule_11_accepts_varied_tokens', () => {
  const validLessons = [
    {
      id: 'en-beginner-01',
      order: 1,
      stages: [
        {
          type: 'introduce',
          text: 'f f f j j j ff jj fj jf fff jjj fjf jfj'
        }
      ]
    }
  ];
  const res = checker.checkRule11(validLessons);
  assert.equal(res.ok, true);
});

test('test_rule_12_rejects_previous_lesson_duplicate_stage_broken_fixture', () => {
  const brokenLessons = [
    {
      id: 'en-beginner-00',
      order: 0,
      stages: [
        { type: 'reinforce', text: 'exact reinforce text in lesson 0' }
      ]
    },
    {
      id: 'en-beginner-01',
      order: 1,
      stages: [
        { type: 'reinforce', text: 'exact reinforce text in lesson 0' }
      ]
    }
  ];
  const res = checker.checkRule12(brokenLessons);
  assert.equal(res.ok, false);
  assert.equal(res.rule, 12);
  assert.equal(res.code, 'ERR_PREVIOUS_LESSON_STAGE_DUPLICATE');
});

test('test_rule_12_rejects_cross_lesson_6_word_run_broken_fixture', () => {
  const brokenLessons = [
    {
      id: 'ar-beginner-02',
      order: 2,
      stages: [
        { type: 'reinforce', text: 'كمنت شسيب تنمك بيسش سالم كتب مع كلمات أخرى في التمرين' }
      ]
    },
    {
      id: 'ar-beginner-03',
      order: 3,
      stages: [
        { type: 'reinforce', text: 'نص إضافي هنا مع كمنت شسيب تنمك بيسش سالم كتب مكرر من الدرس السابق' }
      ]
    }
  ];
  const res = checker.checkRule12(brokenLessons);
  assert.equal(res.ok, false);
  assert.equal(res.rule, 12);
  assert.equal(res.code, 'ERR_CROSS_LESSON_WORD_RUN');
  assert.equal(res.run, 'كمنت شسيب تنمك بيسش سالم كتب');
});

test('test_rule_12_enforces_cross_lesson_run_uniqueness_on_numpad_19', () => {
  const brokenLessons = [
    {
      id: 'ar-beginner-02',
      order: 2,
      stages: [
        { type: 'words', text: 'شمس سكن سمك كتب مسك كشك مشمش' }
      ]
    },
    {
      id: 'ar-numpad-19',
      order: 19,
      unit: 'numpad',
      stages: [
        { type: 'words', text: 'إضافة أخرى شمس سكن سمك كتب مسك كشك مشمش' }
      ]
    }
  ];
  const res = checker.checkRule12(brokenLessons);
  assert.equal(res.ok, false);
  assert.equal(res.code, 'ERR_CROSS_LESSON_WORD_RUN');
});

test('test_rule_1_rejects_unlearned_character_broken_fixture', () => {
  const brokenLessons = [
    {
      id: 'ar-beginner-01',
      order: 1,
      unit: 'home-row',
      new_keys: ['ب', 'ت', 'ن', 'ي'],
      stages: [
        { type: 'introduce', text: 'ب ت ن ي ص' } // 'ص' not introduced yet!
      ]
    }
  ];
  const res = checker.checkRule1(brokenLessons, 'arabic');
  assert.equal(res.ok, false);
  assert.equal(res.rule, 1);
  assert.equal(res.code, 'ERR_UNALLOWED_CHAR');
  assert.equal(res.char, 'ص');
});

test('test_rule_2_rejects_unmapped_new_key_broken_fixture', () => {
  const mockFingerMap = {
    'ب': { code: 'KeyF', hand: 'left', finger: 'index' }
  };
  const brokenLessons = [
    {
      id: 'ar-beginner-01',
      new_keys: ['ب', '€'] // '€' is unmapped!
    }
  ];
  const res = checker.checkRule2(brokenLessons, mockFingerMap);
  assert.equal(res.ok, false);
  assert.equal(res.rule, 2);
  assert.equal(res.code, 'ERR_UNMAPPED_KEY');
  assert.equal(res.key, '€');
});

test('test_rule_3_rejects_duplicate_new_keys_broken_fixture', () => {
  const brokenLessons = [
    {
      id: 'ar-beginner-01',
      new_keys: ['ب', 'ت']
    },
    {
      id: 'ar-beginner-03',
      new_keys: ['ا', 'ب'] // 'ب' duplicated!
    }
  ];
  const res = checker.checkRule3(brokenLessons);
  assert.equal(res.ok, false);
  assert.equal(res.rule, 3);
  assert.equal(res.code, 'ERR_DUPLICATE_KEY');
  assert.equal(res.key, 'ب');
  assert.equal(res.lessonId, 'ar-beginner-03');
  assert.equal(res.previousLessonId, 'ar-beginner-01');
});

test('test_rule_4_rejects_missing_alphabet_letters_broken_fixture', () => {
  const brokenLessons = [
    {
      id: 'en-beginner-01',
      unit: 'home-row',
      // Omits 'z' and 'q'
      new_keys: 'abcdefghijklmnoprstuvwxy'.split('')
    },
    {
      id: 'en-beginner-18',
      unit: 'numbers',
      new_keys: '0123456789'.split('')
    }
  ];
  const res = checker.checkRule4(brokenLessons, 'english');
  assert.equal(res.ok, false);
  assert.equal(res.rule, 4);
  assert.equal(res.code, 'ERR_INCOMPLETE_ALPHABET');
  assert.ok(res.missing.includes('z'));
  assert.ok(res.missing.includes('q'));
});

test('test_rule_5_rejects_out_of_bounds_stage_length_broken_fixture', () => {
  const brokenLessons = [
    {
      id: 'ar-beginner-01',
      stages: [
        { type: 'introduce', text: 'ب ت' } // Length 3 < 60!
      ]
    }
  ];
  const res = checker.checkRule5(brokenLessons);
  assert.equal(res.ok, false);
  assert.equal(res.rule, 5);
  assert.equal(res.code, 'ERR_STAGE_LENGTH');
  assert.equal(res.length, 3);
});

test('test_rule_6_rejects_missing_i18n_key_broken_fixture', () => {
  const brokenLessons = [
    {
      id: 'ar-beginner-01',
      i18n: {
        title: 'lesson.ar-beginner-01.title',
        summary: 'lesson.missing.nonexistent.key'
      }
    }
  ];
  const arDict = { 'lesson.ar-beginner-01.title': 'العنوان' };
  const enDict = { 'lesson.ar-beginner-01.title': 'Title' };
  const res = checker.checkRule6(brokenLessons, arDict, enDict);
  assert.equal(res.ok, false);
  assert.equal(res.rule, 6);
  assert.equal(res.code, 'ERR_MISSING_I18N');
  assert.equal(res.key, 'lesson.missing.nonexistent.key');
});

test('test_rule_7_rejects_test_with_unlearned_keys_or_invalid_length_broken_fixture', () => {
  const lessons = [
    { id: 'ar-beginner-01', new_keys: ['ب', 'ت'] }
  ];
  // Too short (< 300)
  const shortTest = { text: 'ب ت' };
  const res1 = checker.checkRule7(shortTest, lessons, 'arabic');
  assert.equal(res1.ok, false);
  assert.equal(res1.rule, 7);
  assert.equal(res1.code, 'ERR_INVALID_TEST');

  // Valid length but contains unlearned char 'ص'
  const unlearnedCharTest = { text: 'ب ت '.repeat(100) + 'ص' };
  const res2 = checker.checkRule7(unlearnedCharTest, lessons, 'arabic');
  assert.equal(res2.ok, false);
  assert.equal(res2.rule, 7);
  assert.equal(res2.code, 'ERR_UNALLOWED_CHAR');
  assert.equal(res2.char, 'ص');
});

test('test_rule_8_rejects_structural_divergence_broken_fixture', () => {
  const validArIndex = {
    test: 'ar-beginner-test',
    units: [
      { id: 'intro' }, { id: 'home-row' }, { id: 'top-row' },
      { id: 'bottom-row' }, { id: 'shift-symbols' }, { id: 'numbers' }, { id: 'numpad' }
    ]
  };
  const brokenEnIndex = {
    test: 'en-beginner-test',
    units: [
      { id: 'intro' }, { id: 'top-row' } // Out of order!
    ]
  };
  const res = checker.checkRule8(validArIndex, brokenEnIndex);
  assert.equal(res.ok, false);
  assert.equal(res.rule, 8);
  assert.equal(res.code, 'ERR_INDEX_MISMATCH');
});

// ============================================================================
// Real Curriculum Files Verification (Executes once files exist on disk)
// ============================================================================

const curriculumDir = path.resolve(__dirname, '../../assets/curriculum');
const uiDir = path.resolve(__dirname, '../../assets/ui');

test('test_real_curriculum_satisfies_all_spec_rules', (t) => {
  const arIndexPath = path.join(curriculumDir, 'arabic', 'index.json');
  const enIndexPath = path.join(curriculumDir, 'english', 'index.json');
  if (!fs.existsSync(arIndexPath) || !fs.existsSync(enIndexPath)) {
    t.skip('Curriculum files not created yet on disk');
    return;
  }

  const arIndex = JSON.parse(fs.readFileSync(arIndexPath, 'utf8'));
  const enIndex = JSON.parse(fs.readFileSync(enIndexPath, 'utf8'));
  const arDict = JSON.parse(fs.readFileSync(path.join(uiDir, 'i18n', 'ar.json'), 'utf8'));
  const enDict = JSON.parse(fs.readFileSync(path.join(uiDir, 'i18n', 'en.json'), 'utf8'));
  const arTestPath = path.join(curriculumDir, 'arabic', 'beginner-test.json');
  const enTestPath = path.join(curriculumDir, 'english', 'beginner-test.json');
  assert.ok(fs.existsSync(arTestPath), `Missing Arabic test ${arTestPath}`);
  assert.ok(fs.existsSync(enTestPath), `Missing English test ${enTestPath}`);
  const arTest = JSON.parse(fs.readFileSync(arTestPath, 'utf8'));
  const enTest = JSON.parse(fs.readFileSync(enTestPath, 'utf8'));

  // Load runtime physical keymaps for Rule 2 QWERTY + Numpad zone checks
  const { context } = loadIndexHtmlScriptsInSingleContext({ autoDismissStartupModals: true });
  const arQwertyMap = vm.runInContext(
    'Object.assign({}, ARABIC_MAPPINGS, ARABIC_SYMBOLS_MAP, COMMON_SYMBOLS_MAP, ENGLISH_DIGITS_MAP)',
    context
  );
  const enQwertyMap = vm.runInContext(
    'Object.assign({}, ENGLISH_MAPPINGS, COMMON_SYMBOLS_MAP, ENGLISH_DIGITS_MAP)',
    context
  );

  // Rule 8: V2 flat index structural parity across both languages
  const r8 = checker.checkRule8(arIndex, enIndex);
  assert.ok(r8.ok, `V2 Rule 8 structural parity failed: ${r8.message}`);

  const loadV2Lessons = (lang) => {
    assert.equal(
      fs.existsSync(path.join(curriculumDir, lang, 'beginner-19.json')),
      false,
      `${lang}/beginner-19.json must be deleted in V2`
    );
    const list = [];
    for (let i = 0; i <= 21; i++) {
      const num = i < 10 ? `0${i}` : `${i}`;
      const fname = i <= 18 ? `beginner-${num}.json` : `numpad-${num}.json`;
      const p = path.join(curriculumDir, lang, fname);
      assert.ok(fs.existsSync(p), `Missing ${lang} V2 lesson file ${p}`);
      list.push(JSON.parse(fs.readFileSync(p, 'utf8')));
    }
    return list;
  };

  const arLessons = loadV2Lessons('arabic');
  const enLessons = loadV2Lessons('english');

  const v2ArRes = checker.validateCurriculumV2({
    lessons: arLessons,
    index: arIndex,
    testObj: arTest,
    lang: 'arabic',
    arDict,
    enDict,
    qwertyMap: arQwertyMap,
    numpadMap: typingCore.NUMPAD_MAPPINGS
  });
  assert.ok(v2ArRes.ok, `Arabic V2 validation failed: ${v2ArRes.message}`);

  const v2EnRes = checker.validateCurriculumV2({
    lessons: enLessons,
    index: enIndex,
    testObj: enTest,
    lang: 'english',
    arDict,
    enDict,
    qwertyMap: enQwertyMap,
    numpadMap: typingCore.NUMPAD_MAPPINGS
  });
  assert.ok(v2EnRes.ok, `English V2 validation failed: ${v2EnRes.message}`);

  // Clean pedagogical vocabulary & zero diacritics across all 44 lessons, tests, articles, and Words War
  const forbiddenAr = new Set([
    'كس', 'بز', 'زب', 'نيك', 'طيز', 'عير', 'سكس', 'شرموطة', 'عاهرة', 'قحبة', 'جنس', 'جنسي', 'جنسية',
    'عري', 'عاري', 'عارية', 'شهوة', 'فرج', 'قضيب', 'مهبل', 'عر', 'مز',
    'شتم', 'ميت', 'نمش', 'علقم', 'طلاسم', 'أنياب', 'جحيم', 'صليب', 'صلبان', 'مصابين', 'أفاعي',
    'تبيني', 'يبيني', 'تبنيت', 'سم', 'شر', 'دم', 'دماء', 'قتل', 'ذبح', 'حرب', 'سلاح', 'قنبلة',
    'عنف', 'انتحار', 'موت', 'مخالب', 'جهاد', 'جند', 'جلد', 'ذئب', 'هجوم', 'جريمة', 'إرهاب'
  ]);
  const forbiddenEn = /\b(gay|shag|hag|gag|fat|shoot|faff|skald|daff|sex|sexual|sexy|porn|nude|naked|kiss|lust|fuck|shit|ass|dick|cock|cunt|bitch|slut|whore|cum|boob|butt|anus|penis|vagina|rape|bj|kill|killed|killing|murder|blood|war|wars|weapon|gun|knife|bomb|violence|violent|attack|dead|death|die|suicide|terror|crime|hell|damn|hate|drug|drugs)\b/i;

  const assertCleanText = (sourceLabel, rawText) => {
    const text = String(rawText || '');
    const tokens = text.trim().split(/[\s.,،؛:؟!"'\-\(\)\[\]\/\\+*]+/).filter(Boolean);
    for (const tok of tokens) {
      assert.equal(forbiddenAr.has(tok), false, `Inappropriate AR token "${tok}" in ${sourceLabel}`);
    }
    assert.equal(forbiddenEn.test(text), false, `Forbidden/inappropriate EN token in ${sourceLabel}`);
  };

  for (const lesson of arLessons) {
    for (const st of (lesson.stages || [])) {
      if (!st.text) continue;
      assert.equal(/[\u064B-\u065F\u0670]/.test(st.text), false, `Untaught Arabic diacritics in ${lesson.id} (${st.type})`);
      assertCleanText(`${lesson.id} (${st.type})`, st.text);
    }
  }
  for (const lesson of enLessons) {
    for (const st of (lesson.stages || [])) {
      if (st.text) assertCleanText(`${lesson.id} (${st.type})`, st.text);
    }
  }
  assertCleanText('ar-beginner-test', arTest.text);
  assertCleanText('en-beginner-test', enTest.text);

  const articles = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../assets/articles/all_articles.json'), 'utf8'));
  for (const art of articles) {
    assertCleanText(`article ${art.filename}`, `${art.title || ''} ${art.content || ''}`);
  }
  for (const [langKey, tiers] of Object.entries(typingCore.CURATED_GAME_TIER_WORDS || {})) {
    for (const [tierName, words] of Object.entries(tiers || {})) {
      assertCleanText(`WordsWar ${langKey}.${tierName}`, (words || []).join(' '));
    }
  }
});

test('test_rule_13_forbids_5_consecutive_shared_words_between_stages_within_lesson', () => {
  const broken = [
    {
      id: 'en-beginner-04',
      order: 4,
      stages: [
        { type: 'introduce', text: 'aa ;; aa ;; as ask all fall lad' },
        { type: 'reinforce', text: 'as ask all fall lad salad adds flask' },
        { type: 'words', text: 'alpha beta gamma delta epsilon zeta' }
      ]
    }
  ];
  const failRes = checker.checkRule13(broken);
  assert.equal(failRes.ok, false);
  assert.equal(failRes.rule, 13);
  assert.equal(failRes.code, 'ERR_INTRA_LESSON_STAGE_WORD_RUN');

  const valid = [
    {
      id: 'en-beginner-04',
      order: 4,
      stages: [
        { type: 'introduce', text: 'aa ;; aa ;; as ask all fall' },
        { type: 'reinforce', text: 'as ask all fall flask dad lad alas' },
        { type: 'words', text: 'salad adds fall dad lad flask alas' }
      ]
    }
  ];
  const passRes = checker.checkRule13(valid);
  assert.equal(passRes.ok, true, `4 shared words should pass Rule 13: ${passRes.message}`);
});

test('test_validateCurriculumV2_enforces_5_stages_numpad_isolation_and_zone_scoped_keys', () => {
  assert.equal(typeof checker.validateCurriculumV2, 'function', 'validateCurriculumV2 must be exported');

  const validNumpadLesson19 = {
    id: 'ar-numpad-19',
    language: 'arabic',
    order: 19,
    unit: 'numpad',
    new_keys: ['4', '5', '6'],
    stages: [
      { type: 'introduce', text: '4 4 4 5 5 5 6 6 6 45 54 56 65 46 64 456 654 45 56 46 54 65 456 546 645 456' },
      { type: 'reinforce', text: '45 54 56 65 46 64 445 556 664 456 564 645 654 546 465 44 55 66 456 546 654 465 456 546' },
      { type: 'words', text: '454 565 646 456 654 545 656 464 4456 5564 6645 4565 5646 6454 4564 5645 6546 4566' },
      { type: 'sentences', text: '45 56 64 456\n54 65 46 654\n456 564 645\n445 556 664 456\n546 645 465 654\n456 654 45 56' },
      { type: 'review', text: '45 65 54 46 456 654 564 645 44 55 66 455 566 644 4565 5646 6454 4566 5464 6545 456' }
    ]
  };
  const brokenNumpadEqual = {
    ...validNumpadLesson19,
    stages: [
      validNumpadLesson19.stages[0],
      validNumpadLesson19.stages[1],
      validNumpadLesson19.stages[2],
      validNumpadLesson19.stages[3],
      { type: 'review', text: '45 = 56 64 456 654 564 645 44 55 66 455 566 644 4565 5646 6454 4566 5464 6545 456' }
    ]
  };

  const passNumpad = checker.checkNumpadLessonV2(validNumpadLesson19, ['4', '5', '6']);
  assert.equal(passNumpad.ok, true, `Valid numpad lesson should pass: ${passNumpad.message}`);

  const failEqual = checker.checkNumpadLessonV2(brokenNumpadEqual, ['4', '5', '6']);
  assert.equal(failEqual.ok, false, 'Numpad drill containing "=" must fail strict V2 Numpad charset check');
});
