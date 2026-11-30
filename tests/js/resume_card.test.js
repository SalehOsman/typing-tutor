const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

test('test_resume_card_tally_single_percent_and_default_trainee_name_in_both_ui_languages', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true,
    initialProfileStore: {
      active_user: 'المتدرب',
      profiles: [
        { name: 'المتدرب', language: 'arabic', level: 'مبتدئ', target_wpm: 30, history: [], is_default: true }
      ]
    }
  });

  const tallyEl = sandbox.document.getElementById('resume-tally-badge');
  const greetingEl = sandbox.document.getElementById('resume-greeting');
  const headerNameEl = sandbox.document.getElementById('user-display-name');

  assert.equal(tallyEl.textContent.trim(), '0 of 22 lessons (0%)', 'English tally for Arabic 22-lesson catalog must have exactly one % sign');
  assert.ok(!tallyEl.textContent.includes('%%'), 'English tally must not contain %%');
  assert.equal(headerNameEl.textContent, 'Trainee', 'Header default name in EN UI must be Trainee');
  assert.ok(greetingEl.textContent.includes('Trainee'), `Welcome greeting (${greetingEl.textContent}) must agree with header ("Trainee")`);

  vm.runInContext("setUiLanguage('ar', false)", context);
  assert.equal(tallyEl.textContent.trim(), '0 من 22 درساً (0%)', 'Arabic tally for 22-lesson catalog must have exactly one % sign');
  assert.ok(!tallyEl.textContent.includes('%%'), 'Arabic tally must not contain %%');
  assert.equal(headerNameEl.textContent, 'المتدرب', 'Header default name in AR UI must be المتدرب');
  assert.ok(greetingEl.textContent.includes('المتدرب'), `Welcome greeting (${greetingEl.textContent}) must agree with header ("المتدرب")`);
});

test('test_resume_card_and_lesson_menu_separate_arabic_and_english_completion', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true,
    initialProfileStore: {
      active_user: 'Ali',
      profiles: [
        {
          name: 'Ali',
          language: 'arabic',
          level: 'beginner',
          target_wpm: 30,
          completed_lessons: [1],
          history: [
            {
              exercise_type: { type: 'Lesson', number: 1 },
              language: 'arabic',
              net_wpm: 32,
              accuracy: 97.5,
              date_iso: '2026-11-12T10:00:00Z'
            }
          ],
          preferences: {
            training_language: 'english',
            font_family: 'Segoe UI Variable',
            font_size: 24,
            sound_theme: 'mechanical',
            sound_enabled: true
          },
          is_default: false
        }
      ]
    }
  });

  // Currently training in English -> Arabic lesson 1 pass must NOT count toward English lesson menu, unit counter, or tally!
  const dropdownLessons = sandbox.document.getElementById('dropdown-lessons');
  const enLesson1Group = dropdownLessons.querySelector('.lesson-accordion-group[data-lesson-id="1"]');
  assert.ok(enLesson1Group, 'Lesson 1 accordion group must exist in dropdown');
  assert.equal(enLesson1Group.querySelectorAll('.badge-passed').length, 0, 'English Lesson 1 must NOT show passed badge when only Arabic Lesson 1 passed');
  assert.ok(dropdownLessons.innerHTML.includes('0/5'), 'Home-row stage counter must stay 0/5 for English');

  const tallyEl = sandbox.document.getElementById('resume-tally-badge');
  assert.equal(tallyEl.textContent.trim(), '0 of 22 lessons (0%)', 'English resume tally must stay 0 of 22 lessons (0%)');

  // Switch training language to Arabic -> Arabic Lesson 1 IS passed
  vm.runInContext('toggleLanguage()', context);
  assert.equal(vm.runInContext('currentLanguage', context), 'arabic');
  vm.runInContext('updateResumeCard()', context);

  const arLesson1Group = dropdownLessons.querySelector('.lesson-accordion-group[data-lesson-id="1"]');
  assert.equal(arLesson1Group.querySelectorAll('.badge-passed').length, 1, 'Arabic Lesson 1 must show passed badge');
  assert.equal(tallyEl.textContent.trim(), '1 of 22 lessons (5%)');
});

test('test_resume_card_next_repeat_buttons_and_typing_hides_card', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true,
    initialProfileStore: {
      active_user: 'Ali',
      profiles: [
        {
          name: 'Ali',
          language: 'arabic',
          level: 'beginner',
          target_wpm: 30,
          history: [
            {
              exercise_type: { type: 'Lesson', number: 0 },
              language: 'arabic',
              net_wpm: 25,
              accuracy: 98,
              date_iso: '2026-11-12T10:00:00Z'
            }
          ],
          is_default: false
        }
      ]
    }
  });

  const card = sandbox.document.getElementById('resume-card');
  const btnNext = sandbox.document.getElementById('btn-resume-next');
  const btnRepeat = sandbox.document.getElementById('btn-resume-repeat');
  assert.equal(card.style.display, 'flex');
  assert.equal(btnRepeat.disabled, false);

  // Clicking repeat loads previous passed lesson (0) and hides card
  btnRepeat.click();
  assert.equal(vm.runInContext('currentLessonId', context), 0);
  assert.equal(card.style.display, 'none');

  // Re-show resume card and click Next -> loads lesson 1 and hides card
  vm.runInContext('updateResumeCard()', context);
  assert.equal(card.style.display, 'flex');
  btnNext.click();
  assert.equal(vm.runInContext('currentLessonId', context), 1);
  assert.equal(card.style.display, 'none');

  // Re-show resume card and type first char -> enters is-typing focus mode
  vm.runInContext('updateResumeCard()', context);
  assert.equal(card.style.display, 'flex');
  const ws = sandbox.document.getElementById('main-workspace');
  const firstChar = vm.runInContext('currentChars[0]', context);
  vm.runInContext(`handleKeystroke(${JSON.stringify(firstChar)}, false)`, context);
  assert.equal(ws.classList.contains('is-typing'), true, 'Typing first keystroke must activate focus mode (.is-typing)');
});

test('test_switchActiveUser_and_confirmProfileSelection_preserve_partial_nextExercise', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    initialProfileStore: {
      active_user: 'TrainerA',
      profiles: [
        {
          name: 'TrainerA',
          language: 'arabic',
          level: 'beginner',
          target_wpm: 30,
          history: [
            { exercise_type: { type: 'Lesson', number: 0, exercise: 1 }, language: 'arabic', net_wpm: 25, accuracy: 98, date_iso: '2026-11-30T10:01:00Z' },
            { exercise_type: { type: 'Lesson', number: 0, exercise: 2 }, language: 'arabic', net_wpm: 25, accuracy: 98, date_iso: '2026-11-30T10:02:00Z' }
          ],
          is_default: true
        }
      ]
    }
  });

  // Before startup modal confirmation: startup loaded Lesson 0 Ex 3
  assert.equal(vm.runInContext('currentLessonId', context), 0);
  assert.equal(vm.runInContext('currentExerciseIndex', context), 3);

  // Confirming profile selector calls switchActiveUser -> must preserve partial Lesson 0 Ex 3 (not reset to Ex 1!)
  sandbox.dispatchWindowEvent('keydown', { key: 'Enter', code: 'Enter' });
  assert.equal(vm.runInContext('currentLessonId', context), 0);
  assert.equal(vm.runInContext('currentExerciseIndex', context), 3, 'switchActiveUser/confirmProfileSelection must resume at partial nextExercise=3');
});
