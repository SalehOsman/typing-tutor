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

test('single-open accordion dropdown shows ratios, preserves search query, and navigates sequentially', () => {
  const vm = require('node:vm');
  const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'ar',
    autoDismissStartupModals: true
  });

  const dropdownLessons = sandbox.document.getElementById('dropdown-lessons');
  assert.ok(dropdownLessons.querySelector('.lesson-ratio-badge'), 'Each lesson trigger must display an X/5 ratio badge');

  // Ensure lessons 2 and 3 expose 5 non-generated stages during CUR-03 before CUR-04 converts disk JSONs
  vm.runInContext(`
    [2, 3].forEach((lid) => {
      const l = curriculumCache.arabic && curriculumCache.arabic.lessons && curriculumCache.arabic.lessons[lid];
      if (l) {
        const validCount = Array.isArray(l.stages) ? l.stages.filter(s => s && s.text && !s.generated).length : 0;
        if (validCount < 5) {
          l.stages = [
            { type: 'introduce', text: 'تست تمرين 1' },
            { type: 'reinforce', text: 'تست تمرين 2' },
            { type: 'words', text: 'تست تمرين 3' },
            { type: 'sentences', text: 'تست تمرين 4' },
            { type: 'review', text: 'تست تمرين 5' }
          ];
        }
      }
    });
    populateLessonsDropdown('arabic');
  `, context);

  // Open Lesson 2 via accordion trigger -> expands Lesson 2 and closes previous open lesson
  const trigger2 = dropdownLessons.querySelector('.lesson-accordion-trigger[data-lesson-id="2"]');
  const trigger1 = dropdownLessons.querySelector('.lesson-accordion-trigger[data-lesson-id="1"]');
  assert.ok(trigger1 && trigger2);
  trigger2.click();

  assert.equal(
    dropdownLessons.querySelectorAll('.lesson-accordion-group.is-open').length,
    1,
    'Only ONE lesson accordion group may remain expanded at a time'
  );
  assert.ok(
    dropdownLessons.querySelector('.lesson-accordion-group[data-lesson-id="2"]').classList.contains('is-open'),
    'Lesson 2 accordion group must be open'
  );

  // Clicking sub-exercise 3 loads lesson 2 at exercise 3 with step bar & sequential Next
  dropdownLessons.querySelector('.lesson-exercise-item[data-lesson-id="2"][data-exercise="3"]').click();
  assert.equal(vm.runInContext('currentLessonId', context), 2);
  assert.equal(vm.runInContext('currentExerciseIndex', context), 3);

  const stepBar = sandbox.document.getElementById('exercise-step-bar');
  assert.equal(stepBar.style.display, 'flex');
  assert.ok(stepBar.textContent.includes('3') && stepBar.textContent.includes('5'), `Step bar must show 3/5: ${stepBar.textContent}`);

  // Next advances 3 -> 4 -> 5 -> Lesson 3 Ex 1
  vm.runInContext('goToNextLesson()', context);
  assert.equal(vm.runInContext('currentLessonId', context), 2);
  assert.equal(vm.runInContext('currentExerciseIndex', context), 4);

  vm.runInContext('goToNextLesson()', context);
  assert.equal(vm.runInContext('currentLessonId', context), 2);
  assert.equal(vm.runInContext('currentExerciseIndex', context), 5);

  vm.runInContext('goToNextLesson()', context);
  assert.equal(vm.runInContext('currentLessonId', context), 3);
  assert.equal(vm.runInContext('currentExerciseIndex', context), 1);

  // Repeat keeps active exercise 2
  vm.runInContext('loadLesson(3, 2)', context);
  vm.runInContext('repeatCurrentLesson()', context);
  assert.equal(vm.runInContext('currentLessonId', context), 3);
  assert.equal(vm.runInContext('currentExerciseIndex', context), 2);

  // Search filter keeps stage headers visible for matching lessons & survives re-render
  const searchInput = dropdownLessons.querySelector('.dropdown-search-input');
  searchInput.value = 'الوسطى';
  vm.runInContext("filterDropdownItems('dropdown-lessons', 'الوسطى')", context);
  assert.ok(
    Array.from(dropdownLessons.querySelectorAll('.stage-header')).some(h => h.style.display === 'flex'),
    'Matching stage header must remain visible when filtering accordion'
  );
  vm.runInContext("populateLessonsDropdown('arabic')", context);
  assert.equal(dropdownLessons.querySelector('.dropdown-search-input').value, 'الوسطى', 'Search query must persist across dropdown re-renders');
});
