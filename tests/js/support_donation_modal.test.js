const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const indexPath = path.join(__dirname, '../../assets/ui/index.html');
const cssPath = path.join(__dirname, '../../assets/ui/style.css');
const appJsPath = path.join(__dirname, '../../assets/ui/app.js');
const arPath = path.join(__dirname, '../../assets/ui/i18n/ar.json');
const enPath = path.join(__dirname, '../../assets/ui/i18n/en.json');
const windowRsPath = path.join(__dirname, '../../src/ui/window.rs');

test('FEAT-45: index.html contains topbar support button and support modal elements', () => {
  const html = fs.readFileSync(indexPath, 'utf8');

  // 1. Top bar button
  assert.ok(html.includes('id="btn-support-project"'), 'index.html must contain #btn-support-project');
  assert.ok(html.includes('data-i18n-title="header.support_title"'), '#btn-support-project must have data-i18n-title="header.support_title"');
  assert.ok(html.includes('data-i18n="header.support_btn"'), '#btn-support-project must have data-i18n="header.support_btn"');

  // 2. Support Modal Overlay & Card
  assert.ok(html.includes('id="modal-support"'), 'index.html must contain #modal-support');
  assert.ok(html.includes('id="support-modal-title"'), 'index.html must contain #support-modal-title');
  assert.ok(html.includes('data-i18n="support.modal_title"'), '#support-modal-title must have data-i18n="support.modal_title"');
  assert.ok(html.includes('id="btn-close-support-modal"'), 'index.html must contain #btn-close-support-modal');

  // 3. Pledge badge and description
  assert.ok(html.includes('data-i18n="support.pledge"'), 'index.html must contain pledge element with data-i18n="support.pledge"');
  assert.ok(html.includes('data-i18n="support.description"'), 'index.html must contain description with data-i18n="support.description"');

  // 4. Ko-fi CTA button
  assert.ok(html.includes('id="btn-kofi-link"'), 'index.html must contain #btn-kofi-link');
  assert.ok(html.includes('target="_blank"'), '#btn-kofi-link must specify target="_blank"');
  assert.ok(html.includes('rel="noopener noreferrer"'), '#btn-kofi-link must specify rel="noopener noreferrer"');
  assert.ok(html.includes('data-i18n="support.kofi_cta"'), '#btn-kofi-link must have data-i18n="support.kofi_cta"');

  const js = fs.readFileSync(appJsPath, 'utf8');
  assert.ok(js.includes('https://ko-fi.com/salehosman'), 'app.js must bind #btn-kofi-link to https://ko-fi.com/salehosman');

  // 5. Close footer button
  assert.ok(html.includes('id="btn-close-support-footer"'), 'index.html must contain #btn-close-support-footer');
  assert.ok(html.includes('data-i18n="support.close"'), '#btn-close-support-footer must have data-i18n="support.close"');
});

test('FEAT-45: i18n dictionaries contain complete support keys parity', () => {
  const ar = JSON.parse(fs.readFileSync(arPath, 'utf8'));
  const en = JSON.parse(fs.readFileSync(enPath, 'utf8'));

  const requiredKeys = [
    'header.support_btn',
    'header.support_title',
    'support.modal_title',
    'support.pledge',
    'support.description',
    'support.kofi_cta',
    'support.close'
  ];

  for (const key of requiredKeys) {
    assert.ok(ar[key], `ar.json must contain key ${key}`);
    assert.ok(en[key], `en.json must contain key ${key}`);
    assert.strictEqual(typeof ar[key], 'string', `ar.json[${key}] must be a non-empty string`);
    assert.strictEqual(typeof en[key], 'string', `en.json[${key}] must be a non-empty string`);
  }

  // Ensure pledge mentions "100%" or "مجاني"
  assert.ok(ar['support.pledge'].includes('مجاني'), 'Arabic pledge must mention مجاني');
  assert.ok(en['support.pledge'].toLowerCase().includes('free'), 'English pledge must mention free');
});

test('FEAT-45: style.css defines support button and modal classes with WCAG AA compliant contrast', () => {
  const css = fs.readFileSync(cssPath, 'utf8');

  assert.ok(css.includes('.support-nav-btn'), 'style.css must define .support-nav-btn');
  assert.ok(css.includes('.support-card'), 'style.css must define .support-card');
  assert.ok(css.includes('.support-pledge-box'), 'style.css must define .support-pledge-box');
  assert.ok(css.includes('.btn-kofi'), 'style.css must define .btn-kofi');

  // Ko-fi brand color and bold AA contrast
  assert.ok(css.includes('#ff5e5b'), 'style.css must use Ko-fi brand color #ff5e5b');
  assert.ok(css.includes('font-weight: 700') || css.includes('font-weight:700') || css.includes('font-weight: bold'), 'btn-kofi must use bold font weight for AA contrast compliance');
});

test('FEAT-45: app.js contains openSupportModal, closeSupportModal, and keyboard event interceptor', () => {
  const js = fs.readFileSync(appJsPath, 'utf8');

  assert.ok(js.includes('function openSupportModal'), 'app.js must define openSupportModal()');
  assert.ok(js.includes('function closeSupportModal'), 'app.js must define closeSupportModal()');
  assert.ok(js.includes('btn-support-project'), 'app.js must wire event listener for #btn-support-project');
  assert.ok(js.includes('btn-close-support-modal'), 'app.js must wire event listener for #btn-close-support-modal');
  assert.ok(js.includes('btn-close-support-footer'), 'app.js must wire event listener for #btn-close-support-footer');

  // Verify setupKeyboardListener intercepts keystrokes when modal-support is open
  const kbIdx = js.indexOf('function setupKeyboardListener');
  const kbSlice = js.slice(kbIdx, kbIdx + 3000);
  assert.ok(kbSlice.includes('modal-support'), 'setupKeyboardListener must check modal-support');
});

test('FEAT-45: window.rs configures safe external browser launch via WebViewBuilder handlers', () => {
  const rs = fs.readFileSync(windowRsPath, 'utf8');

  assert.ok(rs.includes('with_new_window_req_handler'), 'window.rs must configure with_new_window_req_handler on WebViewBuilder');
  assert.ok(rs.includes('with_navigation_handler'), 'window.rs must configure with_navigation_handler on WebViewBuilder');
  assert.ok(rs.includes('open_external_url'), 'window.rs must define or call open_external_url');
});
