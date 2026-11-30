const test = require('node:test');
const assert = require('node:assert/strict');

const {
  isPassingSession,
  computeAchievements,
  buildLessonProgressMap,
  resolveNextRecommendedLesson
} = require('../../assets/ui/certificate-core.js');

test('isPassingSession supports beginner goal (accuracy >= 95, wpm null)', () => {
  const goal = { accuracy: 95, wpm: null };

  // Passes with >= 95% accuracy regardless of low WPM
  assert.equal(
    isPassingSession({ net_wpm: 12.0, accuracy: 95.0 }, 30, goal),
    true,
    'Should pass with 95% accuracy and 12 WPM when goal.wpm is null'
  );

  // Fails with < 95% accuracy even if high WPM
  assert.equal(
    isPassingSession({ net_wpm: 60.0, accuracy: 94.9 }, 30, goal),
    false,
    'Should fail with 94.9% accuracy even with 60 WPM'
  );

  // Backward compatibility when goal is omitted
  assert.equal(
    isPassingSession({ net_wpm: 30.0, accuracy: 90.0 }),
    true,
    'Should pass standard rule with default 30 WPM and 90% accuracy'
  );
  assert.equal(
    isPassingSession({ net_wpm: 29.5, accuracy: 95.0 }),
    false,
    'Should fail standard rule when WPM < target'
  );
});

test('computeAchievements awards completion for Lesson 0 and recognizes beginner goal', () => {
  const catalog = {
    stages: [
      {
        title: 'Stage 1',
        lessons: [
          { id: 0, title: 'الدرس 0: التمهيدي', goal: { accuracy: 95, wpm: null } },
          { id: 1, title: 'الدرس 1: ك ت', goal: { accuracy: 95, wpm: null } }
        ]
      }
    ],
    tests: []
  };

  const history = [
    {
      exercise_type: { type: 'Lesson', number: 0 },
      lesson_id: 0,
      lesson_title: 'الدرس 0: التمهيدي',
      language: 'arabic',
      date_iso: '2026-11-01T10:00:00Z',
      net_wpm: 14.0,
      accuracy: 96.0
    }
  ];

  const ach = computeAchievements(history, 30, catalog, 'arabic');
  assert.equal(ach.lessons.map(l => l.id).includes(0), true, 'Lesson 0 must be completed when passed');
  assert.equal(ach.lessons.length, 1);
});

test('buildLessonProgressMap aggregates history in single pass with authentic single-session metrics', () => {
  const history = [
    {
      exercise_type: { type: 'Lesson', number: 0 },
      lesson_id: 0,
      lesson_title: 'الدرس 0',
      language: 'arabic',
      date_iso: '2026-11-01T10:00:00Z',
      net_wpm: 15.0,
      accuracy: 96.0
    },
    {
      exercise_type: { type: 'Lesson', number: 0 },
      lesson_id: 0,
      lesson_title: 'الدرس 0',
      language: 'arabic',
      date_iso: '2026-11-01T11:00:00Z',
      net_wpm: 25.0,
      accuracy: 97.0
    },
    {
      exercise_type: { type: 'Lesson', number: 1 },
      lesson_id: 1,
      lesson_title: 'الدرس 1',
      language: 'arabic',
      date_iso: '2026-11-02T10:00:00Z',
      net_wpm: 20.0,
      accuracy: 85.0 // Attempted but failed (< 95%)
    }
  ];

  const map = buildLessonProgressMap(history, 'arabic');

  // Lesson 0 passed
  assert.equal(map[0].status, 'passed');
  assert.equal(map[0].attempts, 2);
  assert.equal(map[0].best.net_wpm, 25.0);
  assert.equal(map[0].best.accuracy, 97.0);

  // Lesson 1 attempted
  assert.equal(map[1].status, 'attempted');
  assert.equal(map[1].attempts, 1);
  assert.equal(map[1].best.accuracy, 85.0);

  // Lesson 2 unstarted
  assert.equal(map[2].status, 'unstarted');
  assert.equal(map[2].attempts, 0);
  assert.equal(map[2].best, null);
});

test('resolveNextRecommendedLesson returns earliest uncompleted lesson in 0..19 and null when all completed', () => {
  // Case 1: fresh user, no passes -> returns 0
  const emptyMap = buildLessonProgressMap([], 'arabic');
  assert.equal(resolveNextRecommendedLesson(emptyMap, 'arabic'), 0);

  // Case 2: Lesson 0 passed -> returns 1
  const historyWith0 = [
    {
      exercise_type: { type: 'Lesson', number: 0 },
      lesson_id: 0,
      language: 'arabic',
      date_iso: '2026-11-01T10:00:00Z',
      net_wpm: 18.0,
      accuracy: 96.0
    }
  ];
  const mapWith0 = buildLessonProgressMap(historyWith0, 'arabic');
  assert.equal(resolveNextRecommendedLesson(mapWith0, 'arabic'), 1);

  // Case 3: All 20 lessons (0..19) passed via 5 exercises each -> returns null
  const allHistory = [];
  for (let i = 0; i < 20; i++) {
    for (let ex = 1; ex <= 5; ex++) {
      allHistory.push({
        exercise_type: { type: 'Lesson', number: i, exercise: ex },
        lesson_id: i,
        language: 'arabic',
        date_iso: `2026-11-01T${String(i).padStart(2, '0')}:0${ex}:00Z`,
        net_wpm: 20.0,
        accuracy: 96.0
      });
    }
  }
  const allMap = buildLessonProgressMap(allHistory, 'arabic');
  assert.equal(resolveNextRecommendedLesson(allMap, 'arabic'), null);
});

test('buildLessonProgressMap requires 5 distinct exercises and blocks legacy Lesson 19 credit on Numpad', () => {
  const catalogWithNumpad = {
    stages: [
      { id: 'home-row', title: 'صف الارتكاز', lessons: [{ id: 2, unit: 'home-row', title: 'الدرس 2', goal: { accuracy: 95, wpm: null } }] },
      { id: 'numpad', title: 'لوحة الأرقام', lessons: [{ id: 19, unit: 'numpad', title: 'الدرس 19: Numpad', goal: { accuracy: 95, wpm: null } }] }
    ],
    tests: []
  };

  // Repeating Exercise 1 five times on Lesson 2 stays 1/5 attempted, nextExercise = 2
  const repeatedHistory = Array.from({ length: 5 }, (_, idx) => ({
    exercise_type: { type: 'Lesson', number: 2, exercise: 1 },
    lesson_id: 2,
    language: 'arabic',
    date_iso: `2026-11-30T10:0${idx}:00Z`,
    net_wpm: 80,
    accuracy: 100
  }));

  // Legacy Review pass on Lesson 19 (exercise omitted) MUST NOT credit new Numpad 19
  repeatedHistory.push({
    exercise_type: { type: 'Lesson', number: 19 },
    lesson_id: 19,
    lesson_title: 'الدرس 19: المراجعة الشاملة للمستوى المبتدئ',
    language: 'arabic',
    date_iso: '2026-11-12T10:00:00Z',
    net_wpm: 45,
    accuracy: 98
  });

  const partialMap = buildLessonProgressMap(repeatedHistory, 'arabic', catalogWithNumpad);
  assert.equal(partialMap[2].status, 'attempted');
  assert.equal(partialMap[2].passedCount, 1);
  assert.deepStrictEqual(partialMap[2].passedExercises, [1]);
  assert.equal(partialMap[2].nextExercise, 2);
  assert.equal(partialMap[19].status, 'unstarted', 'Legacy Lesson 19 Review must not mark Numpad 19 attempted/passed');
  assert.equal(partialMap[19].passedCount, 0);

  // Completing exercises 2..5 on Lesson 2 switches status to passed with mean best metrics across 1..5
  for (let ex = 2; ex <= 5; ex++) {
    repeatedHistory.push({
      exercise_type: { type: 'Lesson', number: 2, exercise: ex },
      lesson_id: 2,
      language: 'arabic',
      date_iso: `2026-11-30T11:0${ex}:00Z`,
      net_wpm: 30,
      accuracy: 96
    });
  }
  const doneMap = buildLessonProgressMap(repeatedHistory, 'arabic', catalogWithNumpad);
  assert.equal(doneMap[2].status, 'passed');
  assert.equal(doneMap[2].passedCount, 5);
  assert.deepStrictEqual(doneMap[2].passedExercises, [1, 2, 3, 4, 5]);
  assert.equal(doneMap[2].best.net_wpm, 40, 'Mean of bests (80+30*4)/5 = 40 WPM, not 80 WPM isolation inflation');
  assert.equal(doneMap[2].best.accuracy, 96.8);
  assert.equal(doneMap[2].firstPassDate, '2026-11-30T11:05:00Z');
});
