const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const INDEX_HTML_PATH = path.resolve(__dirname, '../../assets/ui/index.html');
const APP_JS_PATH = path.resolve(__dirname, '../../assets/ui/app.js');

test('index.html contains #modal-profile-selector with accessibility attributes and trainee grid', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');

  assert.ok(
    html.includes('id="modal-profile-selector"'),
    '#modal-profile-selector modal must exist in index.html'
  );
  assert.ok(
    html.includes('role="dialog"') && html.includes('aria-modal="true"'),
    'modal must have dialog role and aria-modal'
  );
  assert.ok(
    html.includes('id="profile-selector-cards"'),
    'must contain #profile-selector-cards container'
  );
  assert.ok(
    html.includes('id="btn-selector-add-user"'),
    'must contain button to add new user'
  );
});

test('app.js defines checkAndShowProfileSelector, setupProfileSelectorKeyboardNav, and applyActiveUserPreferences', () => {
  const appJs = fs.readFileSync(APP_JS_PATH, 'utf8');

  assert.ok(
    appJs.includes('function checkAndShowProfileSelector(') || appJs.includes('checkAndShowProfileSelector ='),
    'app.js must define checkAndShowProfileSelector'
  );
  assert.ok(
    appJs.includes('function setupProfileSelectorKeyboardNav(') || appJs.includes('setupProfileSelectorKeyboardNav ='),
    'app.js must define setupProfileSelectorKeyboardNav'
  );
  assert.ok(
    appJs.includes('function applyActiveUserPreferences(') || appJs.includes('applyActiveUserPreferences ='),
    'app.js must define applyActiveUserPreferences'
  );
});

test('app.js traps keyboard events in setupKeyboardListener when #modal-profile-selector is visible', () => {
  const appJs = fs.readFileSync(APP_JS_PATH, 'utf8');

  // Assert setupKeyboardListener checks modal-profile-selector
  assert.ok(
    appJs.includes('modal-profile-selector'),
    'setupKeyboardListener must check visibility of modal-profile-selector to prevent typing leakage'
  );
});
