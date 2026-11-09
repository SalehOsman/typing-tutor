const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const arPath = path.join(__dirname, '../../assets/ui/i18n/ar.json');
const enPath = path.join(__dirname, '../../assets/ui/i18n/en.json');
const cssPath = path.join(__dirname, '../../assets/ui/style.css');
const appJsPath = path.join(__dirname, '../../assets/ui/app.js');
const certCorePath = path.join(__dirname, '../../assets/ui/certificate-core.js');

test('users.target_wpm_hint contains plain text without raw HTML tags', () => {
  const ar = JSON.parse(fs.readFileSync(arPath, 'utf8'));
  const en = JSON.parse(fs.readFileSync(enPath, 'utf8'));

  assert.ok(ar['users.target_wpm_hint'], 'ar.json must have users.target_wpm_hint');
  assert.ok(!ar['users.target_wpm_hint'].includes('<bdi>'), 'ar.json target_wpm_hint must not contain raw <bdi>');
  assert.ok(!ar['users.target_wpm_hint'].includes('</bdi>'), 'ar.json target_wpm_hint must not contain raw </bdi>');
  assert.ok(ar['users.target_wpm_hint'].includes('95%'), 'ar.json target_wpm_hint must mention 95%');

  assert.ok(en['users.target_wpm_hint'], 'en.json must have users.target_wpm_hint');
  assert.ok(!en['users.target_wpm_hint'].includes('<bdi>'), 'en.json target_wpm_hint must not contain raw <bdi>');
  assert.ok(en['users.target_wpm_hint'].includes('95%'), 'en.json target_wpm_hint must mention 95%');
});

test('modal-add-user has higher z-index than modal-settings in style.css', () => {
  const css = fs.readFileSync(cssPath, 'utf8');
  const addUserMatch = css.match(/#modal-add-user\s*\{[^}]*z-index:\s*(\d+)/);
  assert.ok(addUserMatch, 'style.css must explicitly style #modal-add-user with a z-index');
  const zVal = parseInt(addUserMatch[1], 10);
  assert.ok(zVal >= 10020, `#modal-add-user z-index must be at least 10020 (found ${zVal})`);
});

test('submitAddNewUser triggers switchActiveUser to reinitialize trainee state', () => {
  const code = fs.readFileSync(appJsPath, 'utf8');
  const fnMatch = code.match(/function submitAddNewUser\(\)[\s\S]*?\n\}/);
  assert.ok(fnMatch, 'submitAddNewUser must be defined');
  const fnBody = fnMatch[0];
  assert.ok(
    fnBody.includes('switchActiveUser(name)'),
    'submitAddNewUser must invoke switchActiveUser(name) to reset lessons dropdown and resume card'
  );
});

test('certificate texts in app.js specify 95% minimum accuracy instead of 90%', () => {
  const code = fs.readFileSync(appJsPath, 'utf8');
  assert.ok(
    !code.includes('minimum accuracy: 90%'),
    'app.js must not contain legacy "minimum accuracy: 90%"'
  );
  assert.ok(
    !code.includes('Min Accuracy: 90%'),
    'app.js must not contain legacy "Min Accuracy: 90%"'
  );
  assert.ok(
    code.includes('minimum accuracy: 95%'),
    'app.js must contain updated "minimum accuracy: 95%"'
  );
  assert.ok(
    code.includes('Min Accuracy: 95%'),
    'app.js must contain updated "Min Accuracy: 95%"'
  );
});

test('isPassingSession in certificate-core.js enforces 95% minimum accuracy with curriculum goals', () => {
  const CertCore = require(certCorePath);
  assert.equal(typeof CertCore.isPassingSession, 'function');

  const lessonGoal = { accuracy: 95, wpm: null };
  const testGoal = { accuracy: 95, wpm: 30 };

  // Passing lesson session with 95% accuracy
  assert.equal(
    CertCore.isPassingSession({ net_wpm: 15, accuracy: 95.0 }, 30, lessonGoal),
    true,
    'Lesson session with 95% accuracy must pass regardless of speed'
  );

  // Near-pass lesson session with 94.9% accuracy must fail
  assert.equal(
    CertCore.isPassingSession({ net_wpm: 50, accuracy: 94.9 }, 30, lessonGoal),
    false,
    'Lesson session with 94.9% accuracy must fail'
  );

  // Speed test with 30 WPM and 95% accuracy must pass
  assert.equal(
    CertCore.isPassingSession({ net_wpm: 30, accuracy: 95.0 }, 30, testGoal),
    true,
    'Speed test session with 30 WPM and 95% accuracy must pass'
  );

  // Speed test with 40 WPM but 94.9% accuracy must fail
  assert.equal(
    CertCore.isPassingSession({ net_wpm: 40, accuracy: 94.9 }, 30, testGoal),
    false,
    'Speed test session with 94.9% accuracy must fail'
  );
});
