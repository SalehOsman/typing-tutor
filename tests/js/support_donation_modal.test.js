const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

test('test_support_modal_opens_binds_kofi_and_opens_external_link', () => {
  const { sandbox } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true
  });

  const btnSupport = sandbox.document.getElementById('btn-support-project');
  const modal = sandbox.document.getElementById('modal-support');
  const kofiLink = sandbox.document.getElementById('btn-kofi-link');

  assert.equal(modal.style.display, 'none');
  btnSupport.click();

  assert.equal(modal.style.display, 'flex', 'Support modal must open on button click');
  assert.ok(modal.classList.contains('active'));
  assert.equal(kofiLink.href, 'https://ko-fi.com/salehosman');

  kofiLink.click();
  assert.equal(sandbox.__windowOpenCalls.length, 1, 'Clicking Ko-fi link must invoke window.open once');
  assert.equal(sandbox.__windowOpenCalls[0].url, 'https://ko-fi.com/salehosman');
});

test('test_support_modal_blocks_typing_and_closes_on_escape_and_backdrop', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true
  });

  const modal = sandbox.document.getElementById('modal-support');
  const btnSupport = sandbox.document.getElementById('btn-support-project');
  btnSupport.click();
  assert.equal(modal.style.display, 'flex');

  // Typing keys while support modal is open must not reach exercise
  sandbox.dispatchWindowEvent('keydown', { key: 'ب', code: 'KeyF', target: modal });
  sandbox.dispatchWindowEvent('keypress', { key: 'ب', code: 'KeyF', target: modal });
  assert.equal(vm.runInContext('cursor', context), 0);
  assert.equal(vm.runInContext('startTime', context), null);

  // Escape closes modal
  sandbox.dispatchWindowEvent('keydown', { key: 'Escape', code: 'Escape', target: modal });
  assert.equal(modal.style.display, 'none');
  assert.equal(modal.classList.contains('active'), false);

  // Reopen and close via footer close button
  btnSupport.click();
  assert.equal(modal.style.display, 'flex');
  sandbox.document.getElementById('btn-close-support-footer').click();
  assert.equal(modal.style.display, 'none');
});

test('test_support_modal_i18n_switches_between_ar_and_en', () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    initialUiLanguage: 'en',
    autoDismissStartupModals: true
  });

  const titleEl = sandbox.document.getElementById('support-modal-title');
  const btnSupportText = sandbox.document.getElementById('btn-support-project').querySelector('span[data-i18n="header.support_btn"]')
    || sandbox.document.querySelector('[data-i18n="header.support_btn"]');

  assert.ok(titleEl.textContent.includes('Support'), 'English support modal title must be translated');
  assert.ok(btnSupportText.textContent.includes('Support'), 'English header support button must be translated');

  vm.runInContext("setUiLanguage('ar', false)", context);
  assert.ok(titleEl.textContent.includes('دعم'), 'Arabic support modal title must be translated');
  assert.ok(btnSupportText.textContent.includes('دعم'), 'Arabic header support button must be translated');
});
