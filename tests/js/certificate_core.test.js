const test = require('node:test');
const assert = require('node:assert/strict');

const {
  isPassingSession,
  computeAchievements,
  certificateFor,
  resolveSummaryCertificateRequests
} = require('../../assets/ui/certificate-core.js');

const SAMPLE_ARABIC_CATALOG = {
  stages: [
    {
      title: 'المرحلة الأولى: صف الارتكاز (الأساسيات)',
      lessons: [
        { id: 1, title: 'الدرس 1: صف الارتكاز (أصابع اليدين)' },
        { id: 2, title: 'الدرس 2: صف الارتكاز مضافاً لحرفي الألف واللام' }
      ]
    },
    {
      title: 'المرحلة الثانية: الصفان العلوي والسفلي (توسيع النطاق)',
      lessons: [
        { id: 3, title: 'الدرس 3: الصف العلوي (السبابة والوسطى)' },
        { id: 4, title: 'الدرس 4: الصف السفلي (السبابة والوسطى)' }
      ]
    },
    {
      title: 'المرحلة الثالثة: الحركات والترقيم والأرقام',
      lessons: [
        { id: 5, title: 'الدرس 5: الحركات والتنوين' }
      ]
    },
    {
      title: 'المرحلة الرابعة: الطلاقة الشاملة ورموز البرمجة',
      lessons: [
        { id: 6, title: 'الدرس 6: الأقواس ورموز البرمجة' }
      ]
    }
  ],
  tests: [
    { id: 1, title: 'اختبار 1: الارتكاز والأساسيات' },
    { id: 2, title: 'اختبار 2: الحروف المشتركة وبناء الجمل' }
  ]
};

const SAMPLE_ENGLISH_CATALOG = {
  stages: [
    {
      title: 'Stage 1: Home Row Fundamentals',
      lessons: [
        { id: 1, title: 'Lesson 1: Home Row (Basic Keys)' },
        { id: 2, title: 'Lesson 2: Home Row Extension' }
      ]
    }
  ],
  tests: [
    { id: 1, title: 'Test 1: Home Row Speed & Foundations' }
  ]
};

// 1. Pass rule boundaries
test('test_is_passing_session_exact_boundaries: passes when net_wpm >= targetWpm and accuracy >= 90', () => {
  assert.equal(isPassingSession({ net_wpm: 40, accuracy: 90 }, 40), true);
  assert.equal(isPassingSession({ net_wpm: 55, accuracy: 98.5 }, 40), true);
  assert.equal(isPassingSession({ net_wpm: 30, accuracy: 90 }, 30), true);
});

// 2. Pass rule below boundaries & malformed inputs
test('test_is_passing_session_below_boundaries_and_malformed: fails when below targetWpm or below 90 accuracy', () => {
  assert.equal(isPassingSession({ net_wpm: 39.9, accuracy: 90 }, 40), false);
  assert.equal(isPassingSession({ net_wpm: 40, accuracy: 89.9 }, 40), false);
  assert.equal(isPassingSession({ net_wpm: 80, accuracy: 85 }, 40), false);
  assert.equal(isPassingSession({ net_wpm: 25, accuracy: 100 }, 40), false);
  assert.equal(isPassingSession(null, 40), false);
  assert.equal(isPassingSession(undefined, 40), false);
  assert.equal(isPassingSession({}, 40), false);
  assert.equal(isPassingSession({ net_wpm: NaN, accuracy: 95 }, 40), false);
});

// 3. Lesson vs Test with the same number
test('test_compute_achievements_lesson_vs_test_same_number: separates Lesson 1 from Test 1 via exercise_type', () => {
  const history = [
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 42,
      accuracy: 93,
      date_iso: '2026-11-01T10:00:00Z'
    },
    {
      exercise_type: { type: 'Test', number: 1 },
      language: 'arabic',
      net_wpm: 50,
      accuracy: 96,
      date_iso: '2026-11-02T12:00:00Z'
    }
  ];

  const ach = computeAchievements(history, 40, SAMPLE_ARABIC_CATALOG, 'arabic');
  assert.equal(ach.lessons.length, 1);
  assert.equal(ach.lessons[0].id, 1);
  assert.equal(ach.lessons[0].stageIndex, 0);
  assert.deepEqual(ach.lessons[0].best, {
    net_wpm: 42,
    accuracy: 93,
    date_iso: '2026-11-01T10:00:00Z'
  });
  assert.equal(ach.lessons[0].bestNetWpm, undefined);
  assert.equal(ach.lessons[0].bestAccuracy, undefined);
  assert.equal(ach.lessons[0].firstPassDate, '2026-11-01T10:00:00Z');

  assert.equal(ach.tests.length, 1);
  assert.equal(ach.tests[0].id, 1);
  assert.deepEqual(ach.tests[0].best, {
    net_wpm: 50,
    accuracy: 96,
    date_iso: '2026-11-02T12:00:00Z'
  });
  assert.equal(ach.tests[0].bestNetWpm, undefined);
  assert.equal(ach.tests[0].bestAccuracy, undefined);
  assert.equal(ach.tests[0].firstPassDate, '2026-11-02T12:00:00Z');
});

// 4. Record without recognisable exercise_type never counts
test('test_compute_achievements_ignores_missing_or_unrecognised_exercise_type: no guessing from lesson_id', () => {
  const history = [
    // Missing exercise_type, even with lesson_id: 1
    {
      lesson_id: 1,
      language: 'arabic',
      net_wpm: 60,
      accuracy: 99,
      date_iso: '2026-11-01T10:00:00Z'
    },
    // Free practice / article / weak-keys saved with number: 0
    {
      exercise_type: { type: 'Lesson', number: 0 },
      language: 'arabic',
      lesson_id: null,
      net_wpm: 55,
      accuracy: 98,
      date_iso: '2026-11-01T11:00:00Z'
    },
    // Article, Dictation, WordsWarGame types
    {
      exercise_type: { type: 'Article', category: 'history', filename: '1' },
      language: 'arabic',
      net_wpm: 65,
      accuracy: 97,
      date_iso: '2026-11-01T12:00:00Z'
    },
    {
      exercise_type: { type: 'Dictation', id: 'dict_1' },
      language: 'arabic',
      net_wpm: 50,
      accuracy: 95,
      date_iso: '2026-11-01T13:00:00Z'
    },
    {
      exercise_type: { type: 'WordsWarGame', score: 1000, level: 3 },
      language: 'arabic',
      net_wpm: 70,
      accuracy: 100,
      date_iso: '2026-11-01T14:00:00Z'
    }
  ];

  const ach = computeAchievements(history, 40, SAMPLE_ARABIC_CATALOG, 'arabic');
  assert.equal(ach.lessons.length, 0);
  assert.equal(ach.tests.length, 0);
  assert.equal(ach.courseCompleted, false);
  assert.equal(certificateFor(ach, { kind: 'achievements' }, SAMPLE_ARABIC_CATALOG), null);
});

// 5. Best-of-several passes and failing retry after a pass
test('test_compute_achievements_best_of_several_passes_and_failing_retry: tracks earliest pass date and single best passing session', () => {
  const history = [
    // Initial failing attempt (should not set firstPassDate or best metrics)
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 90,
      accuracy: 85, // failed accuracy
      date_iso: '2026-11-01T08:00:00Z'
    },
    // First pass
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 41,
      accuracy: 92,
      date_iso: '2026-11-02T09:00:00Z'
    },
    // Second pass with highest passing WPM (48 WPM, 97% accuracy)
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 48,
      accuracy: 97,
      date_iso: '2026-11-03T10:00:00Z'
    },
    // Third pass with lower WPM (43) but higher accuracy (99%) — must NOT mix 99% into the 48 WPM session!
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 43,
      accuracy: 99,
      date_iso: '2026-11-04T10:00:00Z'
    },
    // Failing retry after passes (high speed but 80% accuracy; or 100% accuracy but 20 WPM)
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 75,
      accuracy: 80,
      date_iso: '2026-11-05T10:00:00Z'
    },
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 20,
      accuracy: 100,
      date_iso: '2026-11-05T11:00:00Z'
    }
  ];

  const ach = computeAchievements(history, 40, SAMPLE_ARABIC_CATALOG, 'arabic');
  assert.equal(ach.lessons.length, 1);
  assert.equal(ach.lessons[0].id, 1);
  assert.equal(ach.lessons[0].firstPassDate, '2026-11-02T09:00:00Z');
  assert.deepEqual(ach.lessons[0].best, {
    net_wpm: 48,
    accuracy: 97,
    date_iso: '2026-11-03T10:00:00Z'
  });
  assert.equal(ach.lessons[0].bestNetWpm, undefined);
  assert.equal(ach.lessons[0].bestAccuracy, undefined);
});

// 5b. Split best speed and best accuracy across sessions + tie-breakers
test('test_compute_achievements_split_best_speed_and_best_accuracy_keeps_one_real_session: never mixes two sessions and breaks ties by accuracy then earlier date', () => {
  const history = [
    // Session A: 50 WPM, 91% accuracy on day 1 (first pass)
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 50,
      accuracy: 91,
      date_iso: '2026-11-01T10:00:00Z'
    },
    // Session B: 44 WPM, 99% accuracy on day 2 (higher accuracy, lower speed)
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 44,
      accuracy: 99,
      date_iso: '2026-11-02T10:00:00Z'
    },
    // Session C: 50 WPM, 96% accuracy on day 3 (ties Session A speed, higher accuracy)
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 50,
      accuracy: 96,
      date_iso: '2026-11-03T10:00:00Z'
    },
    // Session D: 50 WPM, 96% accuracy on day 4 (ties Session C speed & accuracy, later date)
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 50,
      accuracy: 96,
      date_iso: '2026-11-04T10:00:00Z'
    }
  ];

  const ach = computeAchievements(history, 30, SAMPLE_ARABIC_CATALOG, 'arabic');
  assert.equal(ach.lessons[0].firstPassDate, '2026-11-01T10:00:00Z');
  assert.deepEqual(ach.lessons[0].best, {
    net_wpm: 50,
    accuracy: 96,
    date_iso: '2026-11-03T10:00:00Z'
  });

  const cert = certificateFor(ach, { kind: 'lesson', id: 1 }, SAMPLE_ARABIC_CATALOG);
  assert.ok(cert);
  assert.deepEqual(cert.rows[0].best, {
    net_wpm: 50,
    accuracy: 96,
    date_iso: '2026-11-03T10:00:00Z'
  });
  assert.equal(cert.rows[0].firstPassDate, '2026-11-01T10:00:00Z');
});

// 6. Stage with one lesson missing vs completed stage date
test('test_compute_achievements_stage_partial_and_completion_date: stage completes on date last missing lesson was first passed', () => {
  const historyPartial = [
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 42,
      accuracy: 95,
      date_iso: '2026-11-01T10:00:00Z'
    }
  ];

  const achPartial = computeAchievements(historyPartial, 40, SAMPLE_ARABIC_CATALOG, 'arabic');
  assert.equal(achPartial.stages[0].index, 0);
  assert.equal(achPartial.stages[0].total, 2);
  assert.equal(achPartial.stages[0].passed, 1);
  assert.equal(achPartial.stages[0].completed, false);
  assert.equal(achPartial.stages[0].completedDate, null);
  assert.equal(certificateFor(achPartial, { kind: 'stage', id: 0 }, SAMPLE_ARABIC_CATALOG), null);

  // Now pass lesson 2 on 2026-11-04, and then re-pass lesson 1 on 2026-11-06.
  // Stage 0 completion date must be 2026-11-04 (when the last missing lesson was FIRST passed), not 2026-11-06!
  const historyCompleteStage = [
    ...historyPartial,
    {
      exercise_type: { type: 'Lesson', number: 2 },
      language: 'arabic',
      net_wpm: 44,
      accuracy: 94,
      date_iso: '2026-11-04T15:00:00Z'
    },
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 50,
      accuracy: 98,
      date_iso: '2026-11-06T12:00:00Z'
    }
  ];

  const achComplete = computeAchievements(historyCompleteStage, 40, SAMPLE_ARABIC_CATALOG, 'arabic');
  assert.equal(achComplete.stages[0].completed, true);
  assert.equal(achComplete.stages[0].completedDate, '2026-11-04T15:00:00Z');
  assert.equal(achComplete.courseCompleted, false);
  assert.equal(achComplete.courseCompletedDate, null);
});

// 7. Course completion date when all stages are completed
test('test_compute_achievements_course_completion_and_dates: completes when all 4 stages complete', () => {
  const history = [
    { exercise_type: { type: 'Lesson', number: 1 }, language: 'arabic', net_wpm: 40, accuracy: 91, date_iso: '2026-11-01T10:00:00Z' },
    { exercise_type: { type: 'Lesson', number: 2 }, language: 'arabic', net_wpm: 42, accuracy: 92, date_iso: '2026-11-02T10:00:00Z' },
    { exercise_type: { type: 'Lesson', number: 3 }, language: 'arabic', net_wpm: 43, accuracy: 93, date_iso: '2026-11-03T10:00:00Z' },
    { exercise_type: { type: 'Lesson', number: 4 }, language: 'arabic', net_wpm: 44, accuracy: 94, date_iso: '2026-11-04T10:00:00Z' },
    { exercise_type: { type: 'Lesson', number: 5 }, language: 'arabic', net_wpm: 45, accuracy: 95, date_iso: '2026-11-07T10:00:00Z' },
    { exercise_type: { type: 'Lesson', number: 6 }, language: 'arabic', net_wpm: 46, accuracy: 96, date_iso: '2026-11-05T10:00:00Z' }
  ];

  const ach = computeAchievements(history, 40, SAMPLE_ARABIC_CATALOG, 'arabic');
  assert.equal(ach.courseCompleted, true);
  // Stage 2 (Lesson 5) finished last on 2026-11-07T10:00:00Z
  assert.equal(ach.courseCompletedDate, '2026-11-07T10:00:00Z');
  assert.equal(ach.firstSessionDate, '2026-11-01T10:00:00Z');
  assert.equal(ach.lastSessionDate, '2026-11-07T10:00:00Z');
});

// 8. Empty history
test('test_compute_achievements_empty_history: returns empty lists and null dates', () => {
  const ach = computeAchievements([], 40, SAMPLE_ARABIC_CATALOG, 'arabic');
  assert.deepEqual(ach.lessons, []);
  assert.deepEqual(ach.tests, []);
  assert.equal(ach.stages.length, 4);
  assert.equal(ach.stages.every(s => s.passed === 0 && !s.completed && s.completedDate === null), true);
  assert.equal(ach.courseCompleted, false);
  assert.equal(ach.courseCompletedDate, null);
  assert.equal(ach.firstSessionDate, null);
  assert.equal(ach.lastSessionDate, null);
});

// 9. certificateFor returns null for unearned requests
test('test_certificate_for_unearned_returns_null: returns null when lesson, stage, course, test, or achievements not earned', () => {
  const history = [
    { exercise_type: { type: 'Lesson', number: 1 }, language: 'arabic', net_wpm: 42, accuracy: 95, date_iso: '2026-11-01T10:00:00Z' }
  ];
  const ach = computeAchievements(history, 40, SAMPLE_ARABIC_CATALOG, 'arabic');

  // Lesson 2 not passed
  assert.equal(certificateFor(ach, { kind: 'lesson', id: 2 }, SAMPLE_ARABIC_CATALOG), null);
  // Stage 0 incomplete (needs Lesson 1 and 2)
  assert.equal(certificateFor(ach, { kind: 'stage', id: 0 }, SAMPLE_ARABIC_CATALOG), null);
  // Course incomplete
  assert.equal(certificateFor(ach, { kind: 'course' }, SAMPLE_ARABIC_CATALOG), null);
  // Test 1 not passed
  assert.equal(certificateFor(ach, { kind: 'test', id: 1 }, SAMPLE_ARABIC_CATALOG), null);
  // Empty achievements
  const emptyAch = computeAchievements([], 40, SAMPLE_ARABIC_CATALOG, 'arabic');
  assert.equal(certificateFor(emptyAch, { kind: 'achievements' }, SAMPLE_ARABIC_CATALOG), null);
});

// 10. certificateFor exact titles and rows for Lesson, Stage, Course, Test, Achievements (Arabic & English)
test('test_certificate_for_earned_kinds_arabic_and_english: builds truthful titles and rows', () => {
  const history = [
    { exercise_type: { type: 'Lesson', number: 1 }, language: 'arabic', net_wpm: 42, accuracy: 93, date_iso: '2026-11-01T10:00:00Z' },
    { exercise_type: { type: 'Lesson', number: 2 }, language: 'arabic', net_wpm: 45, accuracy: 96, date_iso: '2026-11-02T10:00:00Z' },
    { exercise_type: { type: 'Lesson', number: 3 }, language: 'arabic', net_wpm: 43, accuracy: 94, date_iso: '2026-11-03T10:00:00Z' },
    { exercise_type: { type: 'Lesson', number: 4 }, language: 'arabic', net_wpm: 44, accuracy: 95, date_iso: '2026-11-04T10:00:00Z' },
    { exercise_type: { type: 'Lesson', number: 5 }, language: 'arabic', net_wpm: 46, accuracy: 97, date_iso: '2026-11-05T10:00:00Z' },
    { exercise_type: { type: 'Lesson', number: 6 }, language: 'arabic', net_wpm: 48, accuracy: 98, date_iso: '2026-11-06T10:00:00Z' },
    { exercise_type: { type: 'Test', number: 1 }, language: 'arabic', net_wpm: 52, accuracy: 97, date_iso: '2026-11-06T15:00:00Z' }
  ];

  const ach = computeAchievements(history, 40, SAMPLE_ARABIC_CATALOG, 'arabic');

  // 1) Lesson 1 certificate
  const lessonCert = certificateFor(ach, { kind: 'lesson', id: 1 }, SAMPLE_ARABIC_CATALOG);
  assert.ok(lessonCert);
  assert.equal(lessonCert.kind, 'lesson');
  assert.ok(lessonCert.title.includes('شهادة اجتياز الدرس 1:'));
  assert.ok(lessonCert.title.includes('صف الارتكاز (أصابع اليدين)'));
  assert.ok(lessonCert.title.includes('—'));
  assert.equal(lessonCert.targetText, 'الهدف: 40 ك/د');
  assert.equal(lessonCert.rows.length, 1);
  assert.deepEqual(lessonCert.rows[0].best, {
    net_wpm: 42,
    accuracy: 93,
    date_iso: '2026-11-01T10:00:00Z'
  });
  assert.equal(lessonCert.rows[0].firstPassDate, '2026-11-01T10:00:00Z');

  // 2) Stage 0 certificate
  const stageCert = certificateFor(ach, { kind: 'stage', id: 0 }, SAMPLE_ARABIC_CATALOG);
  assert.ok(stageCert);
  assert.equal(stageCert.kind, 'stage');
  assert.equal(stageCert.title, 'شهادة إتمام المرحلة الأولى كاملة: صف الارتكاز (الأساسيات)');
  assert.equal(stageCert.targetText, 'الهدف: 40 ك/د');
  assert.equal(stageCert.rows.length, 2);
  assert.equal(stageCert.rows[0].id, 1);
  assert.equal(stageCert.rows[1].id, 2);

  // 3) Course certificate
  const courseCert = certificateFor(ach, { kind: 'course' }, SAMPLE_ARABIC_CATALOG);
  assert.ok(courseCert);
  assert.equal(courseCert.kind, 'course');
  assert.equal(courseCert.title, 'شهادة إتمام دورة الطباعة باللمس');
  assert.equal(courseCert.targetText, 'الهدف: 40 ك/د');
  assert.equal(courseCert.rows.length, 4);

  // 4) Speed test certificate
  const testCert = certificateFor(ach, { kind: 'test', id: 1 }, SAMPLE_ARABIC_CATALOG);
  assert.ok(testCert);
  assert.equal(testCert.kind, 'test');
  assert.equal(testCert.title, 'شهادة اجتياز اختبار السرعة 1: الارتكاز والأساسيات');
  assert.equal(testCert.targetText, 'الهدف: 40 ك/د');
  assert.equal(testCert.rows.length, 1);
  assert.equal(testCert.rows[0].best.net_wpm, 52);

  // 5) English lesson & stage certificates
  const enHistory = [
    { exercise_type: { type: 'Lesson', number: 1 }, language: 'english', net_wpm: 42, accuracy: 93, date_iso: '2026-11-01T10:00:00Z' },
    { exercise_type: { type: 'Lesson', number: 2 }, language: 'english', net_wpm: 45, accuracy: 96, date_iso: '2026-11-02T10:00:00Z' }
  ];
  const enAch = computeAchievements(enHistory, 40, SAMPLE_ENGLISH_CATALOG, 'english');
  const enLessonCert = certificateFor(enAch, { kind: 'lesson', id: 1 }, SAMPLE_ENGLISH_CATALOG);
  assert.ok(enLessonCert.title.includes('Lesson 1'));
  assert.ok(enLessonCert.title.includes('Home Row (Basic Keys)'));
  assert.equal(enLessonCert.targetText, 'Target: 40 WPM');
  const enStageCert = certificateFor(enAch, { kind: 'stage', id: 0 }, SAMPLE_ENGLISH_CATALOG);
  assert.ok(enStageCert.title.includes('Stage 1'));
  assert.equal(enStageCert.targetText, 'Target: 40 WPM');
});

// 11. Achievements certificate with unfinished stages neutral wording
test('test_certificate_for_achievements_neutral_unfinished_stage_line: includes neutral progress line for unfinished stages', () => {
  const history = [
    { exercise_type: { type: 'Lesson', number: 1 }, language: 'arabic', net_wpm: 42, accuracy: 93, date_iso: '2026-11-01T10:00:00Z' },
    { exercise_type: { type: 'Lesson', number: 2 }, language: 'arabic', net_wpm: 45, accuracy: 96, date_iso: '2026-11-02T10:00:00Z' },
    { exercise_type: { type: 'Lesson', number: 3 }, language: 'arabic', net_wpm: 43, accuracy: 94, date_iso: '2026-11-03T10:00:00Z' }
  ];

  const ach = computeAchievements(history, 40, SAMPLE_ARABIC_CATALOG, 'arabic');
  const cert = certificateFor(ach, { kind: 'achievements' }, SAMPLE_ARABIC_CATALOG);
  assert.ok(cert);
  assert.equal(cert.kind, 'achievements');
  assert.equal(cert.targetText, 'الهدف: 40 ك/د');
  // Stage 0 is completed
  assert.equal(cert.stages[0].completed, true);
  assert.equal(cert.stages[0].completedDate, '2026-11-02T10:00:00Z');
  // Stage 1 has 1 of 2 lessons passed -> neutral line «اجتاز 1 من 2 دروس»
  assert.equal(cert.stages[1].completed, false);
  assert.equal(cert.stages[1].statusText, 'اجتاز 1 من 2 دروس');
  // Stage 2 has 0 of 1 lessons passed -> neutral line «اجتاز 0 من 1 دروس»
  assert.equal(cert.stages[2].statusText, 'اجتاز 0 من 1 دروس');
  assert.equal(cert.firstSessionDate, '2026-11-01T10:00:00Z');
  assert.equal(cert.lastSessionDate, '2026-11-03T10:00:00Z');
});

// 12. Summary certificate hierarchy resolution (Course > Stage > Lesson)
test('test_resolve_summary_certificate_requests: selects highest earned certificate and offers narrower options', () => {
  const historyStageComplete = [
    { exercise_type: { type: 'Lesson', number: 1 }, language: 'arabic', net_wpm: 42, accuracy: 93, date_iso: '2026-11-01T10:00:00Z' },
    { exercise_type: { type: 'Lesson', number: 2 }, language: 'arabic', net_wpm: 45, accuracy: 96, date_iso: '2026-11-02T10:00:00Z' }
  ];
  const ach = computeAchievements(historyStageComplete, 40, SAMPLE_ARABIC_CATALOG, 'arabic');
  const res = resolveSummaryCertificateRequests(ach, { exerciseType: 'lesson', id: 2, passed: true });
  assert.ok(res);
  // Highest earned is stage 0, and options include stage 0 and lesson 2
  assert.deepEqual(res.defaultRequest, { kind: 'stage', id: 0 });
  assert.equal(res.options.length, 2);
  assert.deepEqual(res.options[0], { kind: 'stage', id: 0 });
  assert.deepEqual(res.options[1], { kind: 'lesson', id: 2 });

  // Non-passing session or article session returns null
  assert.equal(resolveSummaryCertificateRequests(ach, { exerciseType: 'lesson', id: 2, passed: false }), null);
  assert.equal(resolveSummaryCertificateRequests(ach, { exerciseType: 'article', id: 1, passed: true }), null);
});

// 13. Session language separation: English pass does not complete an Arabic stage (and vice versa)
test('test_compute_achievements_filters_by_language_and_prevents_cross_language_stage_completion: English pass does not complete Arabic stage', () => {
  const mixedHistory = [
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 42,
      accuracy: 95,
      date_iso: '2026-11-01T10:00:00Z'
    },
    {
      exercise_type: { type: 'Lesson', number: 2 },
      language: 'english',
      net_wpm: 50,
      accuracy: 98,
      date_iso: '2026-11-02T10:00:00Z'
    }
  ];

  const arAch = computeAchievements(mixedHistory, 30, SAMPLE_ARABIC_CATALOG, 'arabic');
  assert.equal(arAch.lessons.length, 1);
  assert.equal(arAch.lessons[0].id, 1);
  assert.equal(arAch.stages[0].passed, 1);
  assert.equal(arAch.stages[0].completed, false);
  assert.equal(certificateFor(arAch, { kind: 'stage', id: 0 }, SAMPLE_ARABIC_CATALOG), null);

  const enAch = computeAchievements(mixedHistory, 30, SAMPLE_ENGLISH_CATALOG, 'english');
  assert.equal(enAch.lessons.length, 1);
  assert.equal(enAch.lessons[0].id, 2);
  assert.equal(enAch.stages[0].passed, 1);
  assert.equal(enAch.stages[0].completed, false);
});

// 14. Legacy records without language count only when lesson_title equals a catalog title in that language
test('test_compute_achievements_legacy_records_without_language_match_by_catalog_title_only: ignores unknown or other-language legacy titles', () => {
  const legacyHistory = [
    // Matches Arabic Lesson 1 title exactly -> counts for Arabic, ignored for English
    {
      exercise_type: { type: 'Lesson', number: 1 },
      lesson_title: 'الدرس 1: صف الارتكاز (أصابع اليدين)',
      net_wpm: 35,
      accuracy: 92,
      date_iso: '2026-11-01T10:00:00Z'
    },
    // Matches English Lesson 2 title -> counts for English, ignored for Arabic
    {
      exercise_type: { type: 'Lesson', number: 2 },
      lesson_title: 'Lesson 2: Home Row Extension',
      net_wpm: 38,
      accuracy: 94,
      date_iso: '2026-11-02T10:00:00Z'
    },
    // Legacy record with generic/unknown title ("درس مخصص") -> ignored for both certificates
    {
      exercise_type: { type: 'Lesson', number: 2 },
      lesson_title: 'درس مخصص',
      net_wpm: 60,
      accuracy: 99,
      date_iso: '2026-11-03T10:00:00Z'
    },
    // Legacy record without language and without lesson_title -> ignored for certificates
    {
      exercise_type: { type: 'Test', number: 1 },
      net_wpm: 60,
      accuracy: 99,
      date_iso: '2026-11-04T10:00:00Z'
    }
  ];

  const arAch = computeAchievements(legacyHistory, 30, SAMPLE_ARABIC_CATALOG, 'arabic');
  assert.equal(arAch.lessons.length, 1);
  assert.equal(arAch.lessons[0].id, 1);
  assert.equal(arAch.tests.length, 0);

  const enAch = computeAchievements(legacyHistory, 30, SAMPLE_ENGLISH_CATALOG, 'english');
  assert.equal(enAch.lessons.length, 1);
  assert.equal(enAch.lessons[0].id, 2);
  assert.equal(enAch.tests.length, 0);
});

// 15. Scoring rules: default target is 30 and unrounded accuracy 89.5% or unrounded net WPM 29.5 fails
test('test_default_target_wpm_is_30_and_unrounded_89_point_5_or_29_point_5_wpm_fails: default target 30 and strict unrounded comparisons', () => {
  const { calculateTypingMetrics } = require('../../assets/ui/typing-core.js');
  const metrics295 = calculateTypingMetrics({
    totalKeystrokes: 295,
    correctKeystrokes: 295,
    errorKeystrokes: 0,
    elapsedSecs: 120
  });
  assert.equal(metrics295.netWpm, 29.5);
  assert.equal(isPassingSession({ net_wpm: metrics295.netWpm, accuracy: metrics295.accuracy }, 30), false);
  assert.equal(isPassingSession({ net_wpm: 30, accuracy: 90 }), true);
  assert.equal(isPassingSession({ net_wpm: 29.5, accuracy: 99 }, 30), false);
  assert.equal(isPassingSession({ net_wpm: 29.9, accuracy: 95 }), false);
  assert.equal(isPassingSession({ net_wpm: 45, accuracy: 89.5 }, 30), false);

  const ach = computeAchievements([
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 30,
      accuracy: 90,
      date_iso: '2026-11-01T10:00:00Z'
    }
  ], undefined, SAMPLE_ARABIC_CATALOG, 'arabic');
  assert.equal(ach.targetWpm, 30);
  const cert = certificateFor(ach, { kind: 'lesson', id: 1 }, SAMPLE_ARABIC_CATALOG);
  assert.equal(cert.targetText, 'الهدف: 30 ك/د');
});

// 16. A3: Achievements certificate stage rows must come from ONE real session in history
test('test_achievements_certificate_stage_rows_match_one_real_history_session', () => {
  const history = [
    // Stage 0, Lesson 1: fast session (55 WPM, 95.5%) vs super accurate slower session (38 WPM, 99.8%)
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 55,
      accuracy: 95.5,
      date_iso: '2026-11-01T10:00:00Z'
    },
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 38,
      accuracy: 99.8,
      date_iso: '2026-11-02T10:00:00Z'
    },
    // Stage 0, Lesson 2: 41 WPM, 97.0%
    {
      exercise_type: { type: 'Lesson', number: 2 },
      language: 'arabic',
      net_wpm: 41,
      accuracy: 97.0,
      date_iso: '2026-11-03T10:00:00Z'
    }
  ];

  const ach = computeAchievements(history, 30, SAMPLE_ARABIC_CATALOG, 'arabic');
  const cert = certificateFor(ach, { kind: 'achievements' }, SAMPLE_ARABIC_CATALOG, { uiLanguage: 'en' });
  assert.ok(cert, 'Achievements certificate must be generated');
  assert.ok(Array.isArray(cert.stages) && cert.stages.length >= 2);

  // Stage 0 has a real best session (55 WPM, 95.5%, 2026-11-01) — never mixed avg (48) + max (99.8)!
  const stage0 = cert.stages[0];
  assert.equal(stage0.avgNetWpm, undefined, 'Mixed avgNetWpm must be removed');
  assert.equal(stage0.maxAccuracy, undefined, 'Mixed maxAccuracy must be removed');
  assert.ok(stage0.best, 'Completed/progressed stage must expose single real best session');

  const matchingRealSession = history.find(
    h =>
      h.net_wpm === stage0.best.net_wpm &&
      h.accuracy === stage0.best.accuracy &&
      h.date_iso === stage0.best.date_iso
  );
  assert.ok(
    matchingRealSession,
    `Stage row (${stage0.best.net_wpm}, ${stage0.best.accuracy}, ${stage0.best.date_iso}) must match one real session in history`
  );

  // Unstarted stage 1 must have best: null
  assert.equal(cert.stages[1].best, null, 'Stage with no passed lessons must have best === null');
});

test('test_open_certificate_modal_achievements_renders_real_session_values_and_ui_language_headers', () => {
  const vm = require('node:vm');
  const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

  const history = [
    {
      exercise_type: { type: 'Lesson', number: 0 },
      language: 'arabic',
      net_wpm: 35,
      accuracy: 96.2,
      date_iso: '2026-11-05T10:00:00Z'
    },
    {
      exercise_type: { type: 'Lesson', number: 1 },
      language: 'arabic',
      net_wpm: 52,
      accuracy: 95.1,
      date_iso: '2026-11-06T11:00:00Z'
    },
    {
      exercise_type: { type: 'Lesson', number: 2 },
      language: 'arabic',
      net_wpm: 40,
      accuracy: 99.4,
      date_iso: '2026-11-07T12:00:00Z'
    }
  ];

  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true,
    initialProfileStore: {
      active_user: 'Nora',
      profiles: [
        { name: 'Nora', language: 'arabic', level: 'beginner', target_wpm: 30, history, is_default: false }
      ]
    }
  });

  vm.runInContext("openCertificateModal({ kind: 'achievements' })", context);
  const rowsHtml = sandbox.document.getElementById('cert-rows-container').innerHTML;

  // Home row stage best session is (52 WPM, 95.1%, 2026-11-06), NOT mixed (46 WPM, 99.4%)
  assert.ok(rowsHtml.includes('52 WPM'), `Achievements table must show real best session speed 52 WPM, got:\n${rowsHtml}`);
  assert.ok(rowsHtml.includes('95.1%'), 'Achievements table must show the same real session accuracy 95.1%');
  assert.ok(rowsHtml.includes('2026-11-06'), 'Achievements table must show that real session date 2026-11-06');
  assert.ok(!rowsHtml.includes('99.4%'), 'Achievements table must not pull accuracy 99.4% from a different session');
  assert.ok(!/[\u0600-\u06FF]/.test(rowsHtml.replace(/Nora/g, '')), 'English UI achievements table headers/labels must not leak Arabic');
});

test('test_resolve_summary_certificate_requests_includes_lesson_0', () => {
  const catalogWithLesson0 = {
    lang: 'arabic',
    stages: [
      {
        title: 'الوحدة التمهيدية',
        lessons: [{ id: 0, title: 'الدرس 0: التمهيد', goal: { accuracy: 95, wpm: null } }]
      }
    ],
    tests: []
  };
  const history = [
    { exercise_type: { type: 'Lesson', number: 0 }, language: 'arabic', net_wpm: 20, accuracy: 96, date_iso: '2026-11-10T10:00:00Z' }
  ];
  const ach = computeAchievements(history, 30, catalogWithLesson0, 'arabic');
  const res = resolveSummaryCertificateRequests(ach, { exerciseType: 'lesson', id: 0, passed: true });
  assert.ok(res, 'Lesson 0 must receive summary certificate request when passed');
  assert.ok(res.options.some(o => o.kind === 'lesson' && o.id === 0), 'Options must include Lesson 0 certificate');
});

test('test_speed_test_goal_enforces_95_percent_accuracy_and_target_wpm_parity', () => {
  const catalog = {
    lang: 'english',
    stages: [],
    tests: [{ id: 1, title: 'Beginner Level Test (English)', goal: { accuracy: 95, wpm: 'target' } }]
  };

  // 92% accuracy (>= 90% legacy default, < 95% speed test pass rule) must NOT earn test certificate
  const failAccAch = computeAchievements(
    [{ exercise_type: { type: 'Test', number: 1 }, language: 'english', net_wpm: 50, accuracy: 92, date_iso: '2026-11-10T10:00:00Z' }],
    30,
    catalog,
    'english'
  );
  assert.equal(failAccAch.tests.length, 0, '92% accuracy must fail speed test achievement');

  // 29 WPM (< 30 target) with 98% accuracy must NOT earn test certificate
  const failWpmAch = computeAchievements(
    [{ exercise_type: { type: 'Test', number: 1 }, language: 'english', net_wpm: 29, accuracy: 98, date_iso: '2026-11-10T10:00:00Z' }],
    30,
    catalog,
    'english'
  );
  assert.equal(failWpmAch.tests.length, 0, '29 WPM below 30 target must fail speed test achievement');

  // 35 WPM >= 30 and 95% >= 95% must PASS
  const passAch = computeAchievements(
    [{ exercise_type: { type: 'Test', number: 1 }, language: 'english', net_wpm: 35, accuracy: 95, date_iso: '2026-11-10T10:00:00Z' }],
    30,
    catalog,
    'english'
  );
  assert.equal(passAch.tests.length, 1);
});

test('test_arabic_stage_7_ordinal_and_authored_tests_count_and_no_4_stages_claim', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

  const sevenStageCatalog = {
    lang: 'arabic',
    stages: Array.from({ length: 7 }, (_, i) => ({
      title: `وحدة ${i + 1}`,
      lessons: [{ id: i, title: `درس ${i}`, goal: { accuracy: 95, wpm: null } }]
    })),
    tests: []
  };
  const history = Array.from({ length: 7 }, (_, i) => ({
    exercise_type: { type: 'Lesson', number: i },
    language: 'arabic',
    net_wpm: 35,
    accuracy: 96,
    date_iso: '2026-11-10T10:00:00Z'
  }));
  const ach = computeAchievements(history, 30, sevenStageCatalog, 'arabic');
  const stage7Cert = certificateFor(ach, { kind: 'stage', id: 6 }, sevenStageCatalog, { uiLanguage: 'ar' });
  assert.ok(stage7Cert);
  assert.ok(stage7Cert.title.includes('المرحلة السابعة'), `Expected المرحلة السابعة, got: ${stage7Cert.title}`);

  const { context } = loadIndexHtmlScriptsInSingleContext({ autoDismissStartupModals: true });
  const arTests = vm.runInContext("getCurriculumTests('arabic')", context);
  const enTests = vm.runInContext("getCurriculumTests('english')", context);
  assert.equal(arTests.length, 1, 'Only authored Arabic beginner test must appear in Tests menu');
  assert.equal(enTests.length, 1, 'Only authored English beginner test must appear in Tests menu');
  assert.equal(arTests[0].goal.accuracy, 95);
  assert.equal(arTests[0].goal.wpm, 'target');

  const ar = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../assets/ui/i18n/ar.json'), 'utf8'));
  const en = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../assets/ui/i18n/en.json'), 'utf8'));
  assert.ok(!ar['cert.subtitle_course'].includes('الأربع'), 'ar cert.subtitle_course must not claim 4 stages');
  assert.ok(!ar['cert.praise_course'].includes('الأربع'), 'ar cert.praise_course must not claim 4 stages');
  assert.ok(!en['cert.subtitle_course'].includes('4'), 'en cert.subtitle_course must not claim 4 stages');
  assert.ok(!en['cert.praise_course'].toLowerCase().includes('four'), 'en cert.praise_course must not claim four stages');
});

test('test_five_exercise_certificate_gating_and_legacy_19_exclusion', () => {
  const { resolveSummaryCertificateRequests } = require('../../assets/ui/certificate-core.js');
  const catalog = {
    lang: 'arabic',
    stages: [
      {
        id: 'home-row',
        title: 'صف الارتكاز',
        lessons: [
          { id: 1, unit: 'home-row', title: 'الدرس 1', goal: { accuracy: 95, wpm: null } }
        ]
      },
      {
        id: 'numpad',
        title: 'لوحة الأرقام',
        lessons: [
          { id: 19, unit: 'numpad', title: 'الدرس 19: Numpad', goal: { accuracy: 95, wpm: null } }
        ]
      }
    ],
    tests: []
  };

  // Passing only exercises 1..4 on Lesson 1 + legacy Lesson 19 Review must earn ZERO certificates
  const partialHistory = [
    ...[1, 2, 3, 4].map(ex => ({
      exercise_type: { type: 'Lesson', number: 1, exercise: ex },
      language: 'arabic',
      net_wpm: 45,
      accuracy: 98,
      date_iso: `2026-11-30T10:0${ex}:00Z`
    })),
    {
      exercise_type: { type: 'Lesson', number: 19 },
      language: 'arabic',
      net_wpm: 50,
      accuracy: 99,
      date_iso: '2026-11-12T10:00:00Z'
    }
  ];
  const achPartial = computeAchievements(partialHistory, 30, catalog, 'arabic');
  assert.equal(achPartial.lessons.length, 0, 'Incomplete 4/5 lesson and legacy Lesson 19 must earn no certificates');
  assert.equal(resolveSummaryCertificateRequests(achPartial, { exerciseType: 'lesson', id: 1, passed: true }), null);

  // Passing exercise 5 unlocks Lesson 1 + Stage 1 certificates
  partialHistory.push({
    exercise_type: { type: 'Lesson', number: 1, exercise: 5 },
    language: 'arabic',
    net_wpm: 35,
    accuracy: 97,
    date_iso: '2026-11-30T10:15:00Z'
  });
  const achPassed1 = computeAchievements(partialHistory, 30, catalog, 'arabic');
  assert.deepStrictEqual(achPassed1.lessons.map(l => l.id), [1]);
  assert.equal(achPassed1.courseCompleted, false, 'Numpad stage is not passed via legacy Lesson 19');
  const req1 = resolveSummaryCertificateRequests(achPassed1, { exerciseType: 'lesson', id: 1, passed: true });
  assert.ok(req1 && req1.options.some(o => o.kind === 'lesson' && o.id === 1));
});
