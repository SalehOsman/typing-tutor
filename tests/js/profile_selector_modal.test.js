const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

test('test_profile_selector_shown_on_launch_with_one_trainee_preselected_and_enter_confirms', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    initialProfileStore: {
      active_user: 'المتدرب',
      profiles: [
        { name: 'المتدرب', language: 'arabic', level: 'مبتدئ', target_wpm: 30, history: [], is_default: true }
      ]
    }
  });

  const modal = sandbox.document.getElementById('modal-profile-selector');
  const cardsContainer = sandbox.document.getElementById('profile-selector-cards');
  const btnAdd = sandbox.document.getElementById('btn-selector-add-user');
  assert.ok(modal, '#modal-profile-selector must exist');
  assert.ok(btnAdd, '#btn-selector-add-user must exist');

  assert.equal(modal.style.display, 'flex', 'Profile selector must be shown at launch even with 1 trainee');
  assert.equal(cardsContainer.children.length, 1, 'One trainee card must be rendered');
  assert.ok(cardsContainer.children[0].classList.contains('selected'), 'Single trainee card must be preselected');

  // Typing a key while profile selector is open must not start exercise
  sandbox.dispatchWindowEvent('keydown', { key: 'ب', code: 'KeyF', target: modal });
  assert.equal(vm.runInContext('cursor', context), 0);
  assert.equal(vm.runInContext('startTime', context), null);

  // Enter confirms selection -> closes selector, shows resume card
  sandbox.dispatchWindowEvent('keydown', { key: 'Enter', code: 'Enter', target: modal });
  assert.equal(modal.style.display, 'none', 'Enter must confirm profile selector and close modal');

  const resumeCard = sandbox.document.getElementById('resume-card');
  assert.equal(resumeCard.style.display, 'flex', 'Resume card must be visible after confirming selector');
});

test('test_profile_selector_multi_trainee_arrow_nav_and_add_trainee_button', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    initialProfileStore: {
      active_user: 'Alice',
      profiles: [
        { name: 'Alice', language: 'english', level: 'beginner', target_wpm: 30, history: [], is_default: false },
        { name: 'Bob', language: 'arabic', level: 'beginner', target_wpm: 40, history: [], is_default: false }
      ]
    }
  });

  const modal = sandbox.document.getElementById('modal-profile-selector');
  const cardsContainer = sandbox.document.getElementById('profile-selector-cards');
  assert.equal(modal.style.display, 'flex');
  assert.equal(cardsContainer.children.length, 2);
  assert.ok(cardsContainer.children[0].classList.contains('selected'));

  // Navigate to second trainee with ArrowRight then confirm with Enter
  const modalListeners = modal._listeners.get('keydown') || [];
  assert.ok(modalListeners.length > 0, 'Profile selector keyboard listener must be attached');
  modal.dispatchEvent({ type: 'keydown', key: 'ArrowRight', preventDefault() {}, stopPropagation() {} });
  assert.ok(cardsContainer.children[1].classList.contains('selected'), 'ArrowRight must select second card');
  modal.dispatchEvent({ type: 'keydown', key: 'Enter', preventDefault() {}, stopPropagation() {} });

  assert.equal(modal.style.display, 'none');
  assert.equal(sandbox.profileStore.active_user, 'Bob', 'Enter must switch active user to Bob');
  assert.equal(vm.runInContext('currentLanguage', context), 'arabic');

  // Reopen selector and verify + New Trainee opens #modal-add-user
  vm.runInContext('checkAndShowProfileSelector()', context);
  assert.equal(modal.style.display, 'flex');
  const btnAdd = sandbox.document.getElementById('btn-selector-add-user');
  btnAdd.click();
  assert.equal(modal.style.display, 'none');
  assert.equal(sandbox.document.getElementById('modal-add-user').style.display, 'flex');
});

test('test_profile_selector_empty_profiles_error_path', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialProfileStore: { active_user: '', profiles: [] }
  });

  const modal = sandbox.document.getElementById('modal-profile-selector');
  assert.equal(modal.style.display, 'none', 'Empty profiles list must safely keep selector hidden');
  assert.doesNotThrow(() => vm.runInContext('checkAndShowProfileSelector()', context));
});

test('test_trainee_initials_and_names_escaped_in_dropdown_and_selector', () => {
  const xssName = '<img src=x onerror=alert(1)>';
  const { sandbox } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    initialProfileStore: {
      active_user: xssName,
      profiles: [
        { name: xssName, language: 'english', level: 'beginner', target_wpm: 30, history: [], is_default: false }
      ]
    }
  });

  const dropdownList = sandbox.document.getElementById('users-list-container');
  const selectorCards = sandbox.document.getElementById('profile-selector-cards');

  // Unescaped '<img' must never be parsed as an HTML child tag
  assert.equal(dropdownList.querySelectorAll('img').length, 0, 'Dropdown must escape initials/names so no <img> node is created');
  assert.equal(selectorCards.querySelectorAll('img').length, 0, 'Selector cards must escape initials/names so no <img> node is created');
  assert.ok(!dropdownList.innerHTML.includes('<img '), 'Dropdown innerHTML must not contain raw <img tag');
  assert.ok(!selectorCards.innerHTML.includes('<img '), 'Selector innerHTML must not contain raw <img tag');
});

test('test_startup_applies_english_training_preferences_before_first_lesson_load', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    enableIpc: true,
    initialUiLanguage: 'ar',
    initialProfileStore: {
      active_user: 'Sam',
      profiles: [
        {
          name: 'Sam',
          language: 'english',
          level: 'beginner',
          target_wpm: 35,
          history: [],
          is_default: false,
          preferences: {
            training_language: 'english',
            font_family: 'Consolas',
            font_size: 32,
            sound_theme: 'soft',
            sound_enabled: true
          }
        }
      ]
    }
  });

  assert.equal(vm.runInContext('currentLanguage', context), 'english', 'Training language preference must be applied at startup');
  const currentText = vm.runInContext('currentText', context);
  assert.match(currentText, /^[fj\s]+$/, 'First loaded lesson text must be English Lesson 00, not Arabic');

  const stream = sandbox.document.getElementById('text-display');
  assert.equal(stream.dir, 'ltr', 'Text stream direction must be LTR for English training language');
  assert.equal(stream.style.fontSize, '32px', 'Saved font size must be applied');
  assert.ok(stream.style.fontFamily.includes('Consolas'), 'Saved font family must be applied');
  assert.equal(vm.runInContext('currentSoundType', context), 'soft', 'Saved sound theme must be applied');

  // Verify initI18n did NOT clobber English training_language with Arabic via IPC
  const badPrefIpcs = sandbox.__ipcMessages.filter(
    m => m.action === 'UpdatePreferences' && m.payload && m.payload.preferences && m.payload.preferences.training_language !== 'english'
  );
  assert.equal(badPrefIpcs.length, 0, 'Startup i18n must never overwrite training_language preference');
});
