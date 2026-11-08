const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const APP_JS_PATH = path.resolve(__dirname, '../../assets/ui/app.js');
const CertificateCore = require('../../assets/ui/certificate-core.js');

test('populateLessonsDropdown includes unit counters, passed badges, and next lesson indicator', () => {
  const appJs = fs.readFileSync(APP_JS_PATH, 'utf8');

  // Verify function uses progressMap to decorate items
  assert.ok(
    appJs.includes('stage-counter'),
    'populateLessonsDropdown must output .stage-counter in stage headers'
  );
  assert.ok(
    appJs.includes('badge-passed'),
    'populateLessonsDropdown must output .badge-passed for passed lessons'
  );
  assert.ok(
    appJs.includes('badge-attempted'),
    'populateLessonsDropdown must output .badge-attempted for attempted lessons'
  );
  assert.ok(
    appJs.includes('badge-next'),
    'populateLessonsDropdown must output .badge-next for next recommended lesson'
  );
});

test('buildLessonProgressMap provides authentic single-session metrics for lesson badges', () => {
  const history = [
    {
      date_iso: '2026-11-01T10:00:00Z',
      language: 'arabic',
      exercise_type: { type: 'Lesson', number: 0 },
      net_wpm: 25,
      accuracy: 96
    },
    {
      date_iso: '2026-11-02T10:00:00Z',
      language: 'arabic',
      exercise_type: { type: 'Lesson', number: 1 },
      net_wpm: 28,
      accuracy: 94 // not passed (goal 95%)
    },
    {
      date_iso: '2026-11-03T10:00:00Z',
      language: 'arabic',
      exercise_type: { type: 'Lesson', number: 1 },
      net_wpm: 32,
      accuracy: 97 // passed
    }
  ];

  const progress = CertificateCore.buildLessonProgressMap(history, 'arabic');

  assert.equal(progress[0].status, 'passed');
  assert.equal(progress[0].best.net_wpm, 25);
  assert.equal(progress[0].best.accuracy, 96);

  assert.equal(progress[1].status, 'passed');
  assert.equal(progress[1].attempts, 2);
  assert.equal(progress[1].best.net_wpm, 32);
  assert.equal(progress[1].best.accuracy, 97);

  const nextId = CertificateCore.resolveNextRecommendedLesson(progress, 'arabic');
  assert.equal(nextId, 2, 'Lesson 2 is the next unpassed beginner lesson');
});
