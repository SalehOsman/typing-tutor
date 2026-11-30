const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

test('test_resume_card_tally_and_goal_badge_behavioural', () => {
  const { sandbox } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true,
    initialProfileStore: {
      active_user: 'Tester',
      profiles: [
        {
          name: 'Tester',
          language: 'arabic',
          level: 'beginner',
          target_wpm: 30,
          history: [
            { exercise_type: { type: 'Lesson', number: 0 }, language: 'arabic', net_wpm: 20, accuracy: 96, date_iso: '2026-11-12T09:00:00Z' },
            { exercise_type: { type: 'Lesson', number: 1 }, language: 'arabic', net_wpm: 22, accuracy: 94.9, date_iso: '2026-11-12T09:05:00Z' }
          ],
          is_default: false
        }
      ]
    }
  });

  const tally = sandbox.document.getElementById('resume-tally-badge');
  const goal = sandbox.document.getElementById('resume-goal-badge');
  const summary = sandbox.document.getElementById('resume-summary');

  assert.equal(tally.textContent.trim(), '1 of 22 lessons (5%)', 'Only 1 passed lesson of 22 (94.9% must not count)');
  assert.ok(goal.textContent.includes('95%'), 'Goal badge must state 95% accuracy requirement');
  assert.ok(!summary.textContent.includes('%%'), 'Summary must not double % sign');
  assert.ok(!summary.textContent.includes('ك/د'), 'English summary must not hardcode Arabic ك/د unit');
});

test('test_typing_adds_is_typing_focus_mode_and_completion_restores_card', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true
  });

  const ws = sandbox.document.getElementById('main-workspace');
  const resumeCard = sandbox.document.getElementById('resume-card');
  assert.equal(ws.classList.contains('is-typing'), false);

  const firstChar = vm.runInContext('currentChars[0]', context);
  vm.runInContext(`handleKeystroke(${JSON.stringify(firstChar)}, false)`, context);
  assert.equal(ws.classList.contains('is-typing'), true, 'handleKeystroke must enable .is-typing focus mode');

  vm.runInContext('setExerciseCompletedUi(true)', context);
  assert.equal(ws.classList.contains('is-typing'), false, 'Completing exercise must exit .is-typing mode');
  assert.equal(resumeCard.style.display, 'flex', 'Resume card must reappear after lesson completion');
});
