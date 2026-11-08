const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const uiDir = path.resolve(__dirname, '../../assets/ui');
const curriculumDir = path.resolve(__dirname, '../../assets/curriculum');

test('FEAT-33: index.html contains modal-intro-guide with posture, placement, and rules cards', () => {
  const html = fs.readFileSync(path.join(uiDir, 'index.html'), 'utf8');

  assert.ok(html.includes('id="modal-intro-guide"'), 'modal-intro-guide element must exist in index.html');
  assert.ok(html.includes('id="btn-show-intro-guide"'), 'btn-show-intro-guide button must exist in index.html');
  assert.ok(html.includes('id="intro-card-posture"'), 'intro-card-posture card must exist');
  assert.ok(html.includes('id="intro-card-placement"'), 'intro-card-placement card must exist');
  assert.ok(html.includes('id="intro-card-rules"'), 'intro-card-rules card must exist');
  assert.ok(html.includes('id="btn-start-intro-typing"'), 'btn-start-intro-typing action button must exist');

  // Verify embedded SVGs
  assert.ok(html.includes('class="intro-guide-svg"'), 'At least one intro-guide-svg vector illustration must exist');
});

test('FEAT-33: i18n dictionaries contain comprehensive intro_guide translation keys', () => {
  const ar = JSON.parse(fs.readFileSync(path.join(uiDir, 'i18n/ar.json'), 'utf8'));
  const en = JSON.parse(fs.readFileSync(path.join(uiDir, 'i18n/en.json'), 'utf8'));

  const requiredKeys = [
    'intro_guide.modal_title',
    'intro_guide.btn_open',
    'intro_guide.btn_start',
    'intro_guide.posture_title',
    'intro_guide.posture_desc',
    'intro_guide.placement_title',
    'intro_guide.placement_desc',
    'intro_guide.rules_title',
    'intro_guide.rule_no_look',
    'intro_guide.rule_accuracy',
    'intro_guide.rule_rhythm'
  ];

  requiredKeys.forEach(k => {
    assert.ok(ar[k], `Arabic translation missing for key "${k}"`);
    assert.ok(en[k], `English translation missing for key "${k}"`);
  });
});

test('FEAT-33: ar-beginner-00 contains connected syllables بت تب بب تت تبب ببت', () => {
  const lesson = JSON.parse(fs.readFileSync(path.join(curriculumDir, 'arabic/beginner-00.json'), 'utf8'));
  const text = lesson.stages[0].text;

  assert.ok(text.includes('بت'), 'ar-beginner-00 must contain connected syllable "بت"');
  assert.ok(text.includes('تب'), 'ar-beginner-00 must contain connected syllable "تب"');
  assert.ok(text.includes('تبب'), 'ar-beginner-00 must contain connected syllable "تبب"');
  assert.ok(text.includes('ببت'), 'ar-beginner-00 must contain connected syllable "ببت"');

  // Must only contain ب, ت, space
  const invalid = [...text].filter(c => c !== 'ب' && c !== 'ت' && c !== ' ');
  assert.strictEqual(invalid.length, 0, `ar-beginner-00 contains forbidden chars: ${invalid.join(',')}`);

  // Must be within [60, 180]
  assert.ok(text.length >= 80 && text.length <= 180, `ar-beginner-00 length ${text.length} outside bounds [80, 180]`);
});

test('FEAT-33: en-beginner-00 contains connected syllables fj jf ff jj fjj jff', () => {
  const lesson = JSON.parse(fs.readFileSync(path.join(curriculumDir, 'english/beginner-00.json'), 'utf8'));
  const text = lesson.stages[0].text;

  assert.ok(text.includes('fj'), 'en-beginner-00 must contain connected bigram "fj"');
  assert.ok(text.includes('jf'), 'en-beginner-00 must contain connected bigram "jf"');
  assert.ok(text.includes('fjj'), 'en-beginner-00 must contain connected trigram "fjj"');
  assert.ok(text.includes('jff'), 'en-beginner-00 must contain connected trigram "jff"');

  // Must only contain f, j, space
  const invalid = [...text].filter(c => c !== 'f' && c !== 'j' && c !== ' ');
  assert.strictEqual(invalid.length, 0, `en-beginner-00 contains forbidden chars: ${invalid.join(',')}`);

  // Must be within [60, 180]
  assert.ok(text.length >= 80 && text.length <= 180, `en-beginner-00 length ${text.length} outside bounds [80, 180]`);
});
