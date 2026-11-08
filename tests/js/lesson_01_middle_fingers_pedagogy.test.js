/**
 * lesson_01_middle_fingers_pedagogy.test.js
 * Verifies the pedagogical realignment of Lesson 00 (Index anchors ب ت) and Lesson 01 (Middle fingers ن ي).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const L00_PATH = path.join(ROOT, 'assets/curriculum/arabic/beginner-00.json');
const L01_PATH = path.join(ROOT, 'assets/curriculum/arabic/beginner-01.json');
const AR_I18N_PATH = path.join(ROOT, 'assets/ui/i18n/ar.json');
const EN_I18N_PATH = path.join(ROOT, 'assets/ui/i18n/en.json');

test('test_lesson_00_arabic_anchor_keys_contract', () => {
  const l00 = JSON.parse(fs.readFileSync(L00_PATH, 'utf8'));
  assert.deepEqual(l00.new_keys, ['ب', 'ت'], 'Lesson 00 must explicitly introduce index finger anchors ب and ت');
  assert.ok(l00.i18n && l00.i18n.key_tips, 'Lesson 00 must define key_tips');
  assert.equal(l00.i18n.key_tips['ب'], 'key.ar.ب');
  assert.equal(l00.i18n.key_tips['ت'], 'key.ar.ت');
});

test('test_lesson_01_arabic_middle_fingers_contract', () => {
  const l01 = JSON.parse(fs.readFileSync(L01_PATH, 'utf8'));
  assert.deepEqual(l01.new_keys, ['ن', 'ي'], 'Lesson 01 new_keys must strictly be middle fingers ن and ي');
  assert.ok(l01.i18n && l01.i18n.key_tips, 'Lesson 01 must define key_tips');
  assert.equal(l01.i18n.key_tips['ن'], 'key.ar.ن');
  assert.equal(l01.i18n.key_tips['ي'], 'key.ar.ي');
  assert.equal(l01.i18n.key_tips['ب'], undefined, 'Lesson 01 should not reintroduce key_tip for ب');
  assert.equal(l01.i18n.key_tips['ت'], undefined, 'Lesson 01 should not reintroduce key_tip for ت');
});

test('test_lesson_01_introduce_stage_lead_in_and_bounds', () => {
  const l01 = JSON.parse(fs.readFileSync(L01_PATH, 'utf8'));
  const intro = (l01.stages || []).find(s => s.type === 'introduce');
  assert.ok(intro && intro.text, 'Lesson 01 must have an introduce stage with text');

  const text = intro.text;
  assert.ok(text.length >= 60 && text.length <= 180, `Introduce stage text length (${text.length}) must be in [60, 180]`);

  // Verify pure lead-in with only ن, ي and space
  const allowedPure = new Set(['ن', 'ي', ' ', '\n']);
  let pureCount = 0;
  for (let i = 0; i < text.length; i++) {
    if (allowedPure.has(text[i])) {
      pureCount++;
    } else {
      break;
    }
  }

  assert.ok(pureCount >= 70, `Pure lead-in for new keys ن and ي must be at least 70 chars, found ${pureCount}`);

  // After the pure lead-in, there should be integration with previously learned anchor keys (ب, ت)
  const remainder = text.slice(pureCount);
  assert.ok(remainder.includes('ب') || remainder.includes('ت'), 'Subsequent stage text must integrate anchor keys ب and ت');
});

test('test_lesson_00_and_01_i18n_titles_and_summaries', () => {
  const arDict = JSON.parse(fs.readFileSync(AR_I18N_PATH, 'utf8'));
  const enDict = JSON.parse(fs.readFileSync(EN_I18N_PATH, 'utf8'));

  assert.ok(arDict['lesson.ar-beginner-00.title'].includes('ب ت'), 'ar.json title for L00 must mention ب ت');
  assert.equal(arDict['lesson.ar-beginner-01.title'], 'الدرس 1: إصبعا الوسطى — ن ي', 'ar.json title for L01 must be clean without clutter');
  assert.ok(arDict['lesson.ar-beginner-01.summary'].includes('النون والياء'), 'ar.json summary for L01 must mention النون والياء');

  assert.ok(enDict['lesson.ar-beginner-00.title'].includes('Index Anchors'), 'en.json title for L00 must mention Index Anchors');
  assert.equal(enDict['lesson.ar-beginner-01.title'], 'Lesson 1: Middle Fingers (Noon & Yaa)', 'en.json title for L01 must be clean');
  assert.ok(enDict['lesson.ar-beginner-01.summary'].toLowerCase().includes('noon and yaa') || enDict['lesson.ar-beginner-01.summary'].toLowerCase().includes('middle'), 'en.json summary for L01 must mention middle fingers or keys');
});
