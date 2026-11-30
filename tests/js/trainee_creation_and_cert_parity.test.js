const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

const arPath = path.join(__dirname, '../../assets/ui/i18n/ar.json');
const enPath = path.join(__dirname, '../../assets/ui/i18n/en.json');
const certCorePath = path.join(__dirname, '../../assets/ui/certificate-core.js');

test('users.target_wpm_hint renders plain text without HTML tags in both UI languages', () => {
  const { sandbox } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true
  });
  const hint = sandbox.document.getElementById('hint-target-wpm');
  assert.ok(hint, '#hint-target-wpm must exist');
  assert.ok(!hint.textContent.includes('<bdi>'), 'Rendered hint must not contain raw <bdi>');
  assert.ok(hint.textContent.includes('95%'), 'Rendered hint must state 95%');

  const ar = JSON.parse(fs.readFileSync(arPath, 'utf8'));
  const en = JSON.parse(fs.readFileSync(enPath, 'utf8'));
  assert.ok(!ar['users.target_wpm_hint'].includes('<bdi>'));
  assert.ok(!en['users.target_wpm_hint'].includes('<bdi>'));
});

test('submit_add_new_user_switches_user_resets_progress_and_preserves_typed_name', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true,
    initialProfileStore: {
      active_user: 'المتدرب',
      profiles: [
        {
          name: 'المتدرب',
          language: 'arabic',
          level: 'مبتدئ',
          target_wpm: 30,
          history: [
            { exercise_type: { type: 'Lesson', number: 0 }, language: 'arabic', net_wpm: 25, accuracy: 98, date_iso: '2026-11-12T10:00:00Z' },
            { exercise_type: { type: 'Lesson', number: 1 }, language: 'arabic', net_wpm: 30, accuracy: 97, date_iso: '2026-11-12T10:05:00Z' }
          ],
          is_default: true
        }
      ]
    }
  });

  // Before adding user, tally reflects 2 passed lessons of 22 (Arabic V2)
  assert.equal(sandbox.document.getElementById('resume-tally-badge').textContent.trim(), '2 of 22 lessons (9%)');

  // Create new trainee whose typed name literally equals "المتدرب الجديد" (user-typed -> shown as typed!)
  sandbox.document.getElementById('input-user-name').value = 'المتدرب الجديد';
  sandbox.document.getElementById('select-user-level').value = 'مبتدئ';
  sandbox.document.getElementById('input-target-wpm').value = '40';

  vm.runInContext('submitAddNewUser()', context);

  assert.equal(sandbox.profileStore.active_user, 'المتدرب الجديد');
  assert.equal(sandbox.document.getElementById('user-display-name').textContent, 'المتدرب الجديد', 'User-typed name must be shown exactly as typed');
  assert.equal(sandbox.document.getElementById('resume-tally-badge').textContent.trim(), '0 of 22 lessons (0%)', 'New trainee must start at 0/22');
  assert.equal(vm.runInContext('currentLessonId', context), 0, 'New trainee must start on Lesson 00');
});

test('submit_add_new_user_rejects_empty_and_duplicate_names', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true,
    initialProfileStore: {
      active_user: 'Alice',
      profiles: [
        { name: 'Alice', language: 'english', level: 'beginner', target_wpm: 30, history: [], is_default: false }
      ]
    }
  });

  const errorEl = sandbox.document.getElementById('add-user-error');
  sandbox.document.getElementById('input-user-name').value = '   ';
  vm.runInContext('submitAddNewUser()', context);
  assert.equal(errorEl.style.display, 'block');
  assert.equal(sandbox.profileStore.profiles.length, 1);

  sandbox.document.getElementById('input-user-name').value = 'alice';
  vm.runInContext('submitAddNewUser()', context);
  assert.equal(errorEl.style.display, 'block');
  assert.equal(sandbox.profileStore.profiles.length, 1);
});

test('isPassingSession in certificate-core.js enforces 95% unrounded accuracy with curriculum goals', () => {
  const CertCore = require(certCorePath);
  const lessonGoal = { accuracy: 95, wpm: null };
  const testGoal = { accuracy: 95, wpm: 30 };

  assert.equal(CertCore.isPassingSession({ net_wpm: 15, accuracy: 95.0 }, 30, lessonGoal), true);
  assert.equal(CertCore.isPassingSession({ net_wpm: 50, accuracy: 94.99 }, 30, lessonGoal), false);
  assert.equal(CertCore.isPassingSession({ net_wpm: 30, accuracy: 95.0 }, 30, testGoal), true);
  assert.equal(CertCore.isPassingSession({ net_wpm: 40, accuracy: 94.99 }, 30, testGoal), false);
});
