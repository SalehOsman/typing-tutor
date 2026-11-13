const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

const curriculumDir = path.resolve(__dirname, '../../assets/curriculum');

test('test_intro_guide_opens_on_lesson_0_and_blocks_all_typing_keys_until_dismissed', async () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    initialProfileStore: {
      active_user: 'Learner',
      profiles: [{ name: 'Learner', language: 'arabic', level: 'beginner', target_wpm: 30, history: [], is_default: false }]
    }
  });

  const selectorModal = sandbox.document.getElementById('modal-profile-selector');
  const initialGuideModal = sandbox.document.getElementById('modal-intro-guide');
  assert.equal(selectorModal.style.display, 'flex', 'Profile selector must be shown at launch');
  assert.equal(initialGuideModal.style.display, 'none', 'Intro guide must NOT open on top of profile selector at launch');

  // Dismiss startup profile selector so Lesson 00 opens intro guide
  sandbox.dispatchWindowEvent('keydown', { key: 'Enter', code: 'Enter' });
  await new Promise(r => setTimeout(r, 70));

  const modal = sandbox.document.getElementById('modal-intro-guide');
  assert.equal(modal.style.display, 'flex', 'Intro guide modal must open on Lesson 00');

  // Press non-dismissal keys (Arabic, English, Backspace) across keydown/keypress/keyup
  for (const ev of [
    { key: 'ب', code: 'KeyF' },
    { key: 'a', code: 'KeyA' },
    { key: 'x', code: 'KeyX' },
    { key: 'Backspace', code: 'Backspace' }
  ]) {
    sandbox.dispatchWindowEvent('keydown', { ...ev, target: modal });
    sandbox.dispatchWindowEvent('keypress', { ...ev, target: modal });
    sandbox.dispatchWindowEvent('keyup', { ...ev, target: modal });
  }

  assert.equal(vm.runInContext('cursor', context), 0, 'Cursor must stay 0 while intro guide is open');
  assert.equal(vm.runInContext('startTime', context), null, 'Timer must not start while intro guide is open');
  assert.equal(vm.runInContext('errorKeystrokes', context), 0, 'No error must be counted while intro guide is open');
  assert.equal(sandbox.document.getElementById('val-time').textContent, '00:00', 'Timer display must stay 00:00');
});

test('test_intro_guide_dismisses_on_space_enter_escape_and_allows_typing_afterward', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true
  });

  vm.runInContext('openIntroGuideModal()', context);
  const modal = sandbox.document.getElementById('modal-intro-guide');
  assert.equal(modal.style.display, 'flex');

  // Dismiss with Space
  sandbox.dispatchWindowEvent('keydown', { key: ' ', code: 'Space', target: modal });
  assert.equal(modal.style.display, 'none', 'Space must close intro guide');

  // Now typing first char advances cursor
  const expected = vm.runInContext('currentChars[0]', context);
  sandbox.dispatchWindowEvent('keydown', { key: expected, code: 'KeyF' });
  assert.equal(vm.runInContext('cursor', context), 1, 'Typing must work normally after intro guide closes');

  // Reopen and verify Escape & Enter also close it
  vm.runInContext('openIntroGuideModal()', context);
  assert.equal(modal.style.display, 'flex');
  sandbox.dispatchWindowEvent('keydown', { key: 'Escape', code: 'Escape', target: modal });
  assert.equal(modal.style.display, 'none');

  vm.runInContext('openIntroGuideModal()', context);
  assert.equal(modal.style.display, 'flex');
  sandbox.dispatchWindowEvent('keydown', { key: 'Enter', code: 'Enter', target: modal });
  assert.equal(modal.style.display, 'none');
});

test('test_intro_guide_svg_labels_and_space_keycap_translate_by_ui_language', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true
  });

  // Even when training language is Arabic, EN UI must translate SVG finger labels & space keycap to English
  assert.equal(vm.runInContext('currentLanguage', context), 'arabic');
  const svgTexts = sandbox.document.querySelectorAll('text[data-i18n]');
  assert.ok(svgTexts.length >= 11, `Expected >= 11 translated SVG labels in onboarding guide, found ${svgTexts.length}`);

  for (const node of svgTexts) {
    assert.ok(!/[\u0600-\u06FF]/.test(node.textContent), `English UI SVG label "${node.textContent}" (${node.getAttribute('data-i18n')}) must not contain Arabic text`);
  }

  const spaceKeycap = sandbox.document.querySelector('[data-i18n="intro_guide.space_keycap"]');
  assert.ok(spaceKeycap, 'Onboarding space keycap must have data-i18n="intro_guide.space_keycap"');
  assert.equal(spaceKeycap.textContent, 'Space');

  // Switch to Arabic UI -> translated to Arabic
  vm.runInContext("setUiLanguage('ar', false)", context);
  assert.ok(spaceKeycap.textContent.includes('مسافة'), 'Arabic UI space keycap must include مسافة');
});

test('test_lesson_00_curriculum_syllables_and_character_bounds', () => {
  const ar00 = JSON.parse(fs.readFileSync(path.join(curriculumDir, 'arabic/beginner-00.json'), 'utf8'));
  const arText = ar00.stages[0].text;
  assert.ok(arText.includes('بت') && arText.includes('تب') && arText.includes('تبب') && arText.includes('ببت'));
  assert.equal([...arText].filter(c => c !== 'ب' && c !== 'ت' && c !== ' ').length, 0);
  assert.ok(arText.length >= 80 && arText.length <= 180);

  const en00 = JSON.parse(fs.readFileSync(path.join(curriculumDir, 'english/beginner-00.json'), 'utf8'));
  const enText = en00.stages[0].text;
  assert.ok(enText.includes('fj') && enText.includes('jf') && enText.includes('fjj') && enText.includes('jff'));
  assert.equal([...enText].filter(c => c !== 'f' && c !== 'j' && c !== ' ').length, 0);
  assert.ok(enText.length >= 80 && enText.length <= 180);
});

test('test_profile_selector_enter_confirms_trainee_and_opens_intro_guide_only_after_lesson_starts', async () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    initialProfileStore: {
      active_user: 'Trainee',
      profiles: [{ name: 'Trainee', language: 'arabic', level: 'beginner', target_wpm: 30, history: [], is_default: true }]
    }
  });

  const selectorModal = sandbox.document.getElementById('modal-profile-selector');
  const introModal = sandbox.document.getElementById('modal-intro-guide');

  // Initial state at launch
  assert.equal(selectorModal.style.display, 'flex', 'Profile selector must be displayed on launch');
  assert.equal(introModal.style.display, 'none', 'Intro guide must not be displayed while selector is active');
  assert.equal(vm.runInContext('sessionIntroGuideSeen', context), false, 'sessionIntroGuideSeen must be false before confirmation');

  // Press Enter on the profile selector: confirms trainee, closes selector
  sandbox.dispatchWindowEvent('keydown', { key: 'Enter', code: 'Enter', target: selectorModal });
  assert.equal(selectorModal.style.display, 'none', 'Selector must close on Enter');
  assert.equal(introModal.style.display, 'none', 'Enter on selector must NOT dismiss guide (guide not yet open)');
  assert.equal(vm.runInContext('sessionIntroGuideSeen', context), false, 'sessionIntroGuideSeen must remain false on selector confirmation');

  // Now wait for lesson 0 to start and open guide
  await new Promise(r => setTimeout(r, 70));
  assert.equal(introModal.style.display, 'flex', 'Intro guide must open cleanly once lesson 0 starts for confirmed trainee');

  // Now Enter or Space dismisses the guide
  sandbox.dispatchWindowEvent('keydown', { key: 'Enter', code: 'Enter', target: introModal });
  assert.equal(introModal.style.display, 'none', 'Enter on intro guide modal dismisses it');
  assert.equal(vm.runInContext('sessionIntroGuideSeen', context), true, 'sessionIntroGuideSeen is set true after guide dismissal');
});
