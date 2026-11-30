const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const DictationCore = require('../../assets/ui/dictation-core.js');
const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

const ROOT = path.resolve(__dirname, '../..');
const CSS_PATH = path.join(ROOT, 'assets/ui/style.css');
const HTML_PATH = path.join(ROOT, 'assets/ui/index.html');
const AR_PATH = path.join(ROOT, 'assets/ui/i18n/ar.json');
const EN_PATH = path.join(ROOT, 'assets/ui/i18n/en.json');

test('test_css_text_stream_ltr_and_hand_guide_direction_rules', () => {
  const css = fs.readFileSync(CSS_PATH, 'utf8');
  assert.ok(
    /\.text-stream-container\[dir=["']ltr["']\]\s*\{[^}]*direction:\s*ltr\s*;/.test(css),
    'style.css must explicitly set direction: ltr on .text-stream-container[dir="ltr"]'
  );
  // .text-stream-container base rule must not unconditionally override dir="ltr" with direction: rtl
  const baseBlockMatch = css.match(/\.text-stream-container\s*\{([^}]*)\}/);
  assert.ok(baseBlockMatch, '.text-stream-container block must exist');
  assert.ok(
    !/direction:\s*rtl/.test(baseBlockMatch[1]),
    '.text-stream-container base rule must not hardcode direction: rtl'
  );
});

test('test_all_data_i18n_keys_contain_no_raw_html_tags_and_fix_known_i18n_defects', () => {
  const html = fs.readFileSync(HTML_PATH, 'utf8');
  const ar = JSON.parse(fs.readFileSync(AR_PATH, 'utf8'));
  const en = JSON.parse(fs.readFileSync(EN_PATH, 'utf8'));

  const attrRegex = /\bdata-i18n(?:-title|-placeholder|-aria-label)?=["']([^"']+)["']/g;
  let match;
  while ((match = attrRegex.exec(html)) !== null) {
    const key = match[1];
    assert.ok(!/<[a-z][\s\S]*?>/i.test(ar[key] || ''), `ar.json[${key}] rendered via textContent must not contain raw HTML tags`);
    assert.ok(!/<[a-z][\s\S]*?>/i.test(en[key] || ''), `en.json[${key}] rendered via textContent must not contain raw HTML tags`);
  }

  // key.ar.ى must say يساراً (down-left), not يمينا
  assert.ok(ar['key.ar.ى'].includes('يسار'), `key.ar.ى must teach down-left (يسار), got: ${ar['key.ar.ى']}`);
  assert.ok(!ar['key.ar.ى'].includes('يمين'), `key.ar.ى must not say يمين, got: ${ar['key.ar.ى']}`);

  // Arabic gender agreement on left/right index and middle titles
  assert.equal(ar['guide.l_index_title'], 'سبابة يسرى');
  assert.equal(ar['guide.l_middle_title'], 'وسطى يسرى');
  assert.equal(ar['guide.r_index_title'], 'سبابة يمنى');
  assert.equal(ar['guide.r_middle_title'], 'وسطى يمنى');

  // Dictation row must not leak missing common.lang_ar key
  const rowHtml = DictationCore.renderCustomDictationRowHtml(
    { id: 'd1', title: 'Track 1', language: 'arabic', size_bytes: 2048 },
    (k) => en[k] || k
  );
  assert.ok(!rowHtml.includes('common.lang_ar'), `Must not leak common.lang_ar, got: ${rowHtml}`);
  assert.ok(rowHtml.includes('Arabic'), `Must resolve Arabic label in EN UI, got: ${rowHtml}`);
});

test('test_dictation_player_and_weak_keys_respect_ui_language_en', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true
  });

  vm.runInContext("updateDictationPlayButton(true);", context);
  assert.ok(!/[\u0600-\u06FF]/.test(sandbox.document.getElementById('label-dictation-toggle').textContent));
  vm.runInContext("updateDictationPlayButton(false);", context);
  assert.ok(!/[\u0600-\u06FF]/.test(sandbox.document.getElementById('label-dictation-toggle').textContent));

  // Weak keys drill title in English UI even when training language is Arabic
  sandbox.localStorage.setItem('user_mistakes_المتدرب', JSON.stringify({ 'ب': 5 }));
  vm.runInContext("startWeakKeysDrill(true);", context);
  const titleText = sandbox.document.getElementById('exercise-title').textContent;
  assert.ok(titleText.includes('Weak Keys'), `Expected English UI weak keys title, got: ${titleText}`);
});

test('test_modal_app_dialog_enter_on_cancel_cancels_instead_of_confirming', async () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({ autoDismissStartupModals: true });

  const promise = vm.runInContext("showAppDialog({ type: 'confirm', message: 'Delete item?' })", context);
  const btnCancel = sandbox.document.getElementById('btn-dialog-cancel');
  btnCancel.focus();

  sandbox.dispatchWindowEvent('keydown', { key: 'Enter', code: 'Enter', target: btnCancel });
  const result = await promise;
  assert.strictEqual(result, false, 'Pressing Enter while Cancel button is focused must return false (cancel), NOT confirm');
});

test('test_modal_escape_works_inside_inputs_and_closes_only_topmost_modal', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({ autoDismissStartupModals: true });

  vm.runInContext('openSettingsModal(); openAddUserModal();', context);
  const modalSettings = sandbox.document.getElementById('modal-settings');
  const modalAdd = sandbox.document.getElementById('modal-add-user');
  const inputName = sandbox.document.getElementById('input-user-name');
  assert.equal(modalSettings.style.display, 'flex');
  assert.equal(modalAdd.style.display, 'flex');

  // Escape inside #input-user-name must close ONLY #modal-add-user, keeping #modal-settings open
  sandbox.dispatchWindowEvent('keydown', { key: 'Escape', code: 'Escape', target: inputName });
  assert.equal(modalAdd.style.display, 'none', 'Escape inside input must close #modal-add-user');
  assert.equal(modalSettings.style.display, 'flex', 'Closing topmost modal must leave #modal-settings open');

  // Second Escape closes #modal-settings
  sandbox.dispatchWindowEvent('keydown', { key: 'Escape', code: 'Escape', target: modalSettings });
  assert.equal(modalSettings.style.display, 'none', 'Second Escape must close #modal-settings');
});

test('test_submit_add_new_user_rejects_names_longer_than_32_chars_and_sets_maxlength', () => {
  const html = fs.readFileSync(HTML_PATH, 'utf8');
  assert.ok(/id=["']input-user-name["'][^>]*maxlength=["']32["']/.test(html), '#input-user-name must have maxlength="32"');

  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true,
    initialProfileStore: {
      active_user: 'Alice',
      profiles: [{ name: 'Alice', language: 'arabic', level: 'مبتدئ', target_wpm: 30, history: [], is_default: false }]
    }
  });

  sandbox.document.getElementById('input-user-name').value = 'A'.repeat(33);
  vm.runInContext('submitAddNewUser();', context);

  assert.equal(sandbox.profileStore.profiles.length, 1, '33-char name must NOT be added optimistically to profileStore');
  assert.equal(sandbox.profileStore.active_user, 'Alice', 'active_user must remain Alice');
  const errEl = sandbox.document.getElementById('add-user-error');
  assert.equal(errEl.style.display, 'block', 'Error message must be displayed for >32-char name');
});
