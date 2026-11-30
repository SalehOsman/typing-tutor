const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const curriculumDir = path.resolve(__dirname, '../../assets/curriculum');

function loadLesson(lang, id) {
  const file = path.join(curriculumDir, lang, `beginner-${id}.json`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

test('FEAT-32: L00 intro anchor drills must be >= 80 characters of pure anchor keys in AR and EN', () => {
  const ar00 = loadLesson('arabic', '00');
  const en00 = loadLesson('english', '00');

  const arText = ar00.stages[0].text;
  const enText = en00.stages[0].text;

  // Arabic L00 must be >= 80 chars and only contain 'ب', 'ت', ' '
  assert.ok(arText.length >= 80, `Arabic L00 length is ${arText.length}, expected >= 80`);
  assert.ok(arText.length <= 180, `Arabic L00 length is ${arText.length}, expected <= 180`);
  const arInvalid = [...arText].filter(ch => ch !== 'ب' && ch !== 'ت' && ch !== ' ');
  assert.strictEqual(arInvalid.length, 0, `Arabic L00 contains invalid chars: ${arInvalid.join(',')}`);

  // English L00 must be >= 80 chars and only contain 'f', 'j', ' '
  assert.ok(enText.length >= 80, `English L00 length is ${enText.length}, expected >= 80`);
  assert.ok(enText.length <= 180, `English L00 length is ${enText.length}, expected <= 180`);
  const enInvalid = [...enText].filter(ch => ch !== 'f' && ch !== 'j' && ch !== ' ');
  assert.strictEqual(enInvalid.length, 0, `English L00 contains invalid chars: ${enInvalid.join(',')}`);
});

test('FEAT-32: ar-beginner-01 must have >= 75 chars of pure syllables before introducing real words', () => {
  const lesson = loadLesson('arabic', '01');
  const introText = lesson.stages[0].text;
  assert.ok(introText.length >= 60 && introText.length <= 180, `ar-beginner-01 length ${introText.length} out of bounds [60, 180]`);

  const words = ['بني', 'تين', 'بيت', 'بنت', 'بين', 'نبت', 'يبني', 'تبني', 'بيتي', 'بنتي'];
  const tokens = introText.split(' ');
  let pureDrillTokens = [];
  let firstWord = null;

  for (const tok of tokens) {
    if (words.includes(tok)) {
      firstWord = tok;
      break;
    }
    pureDrillTokens.push(tok);
  }

  const pureDrillText = pureDrillTokens.join(' ');
  assert.ok(
    pureDrillText.length >= 75,
    `ar-beginner-01 pure lead-in before word "${firstWord}" is only ${pureDrillText.length} chars (expected >= 75)`
  );
});

test('FEAT-32: ar-beginner-02 must have >= 80 chars of pure syllables before introducing real words', () => {
  const lesson = loadLesson('arabic', '02');
  const introText = lesson.stages[0].text;
  assert.ok(introText.length >= 60 && introText.length <= 180, `ar-beginner-02 length ${introText.length} out of bounds [60, 180]`);

  const words = ['شمس', 'مشمش', 'كشك', 'كمنت', 'شسيب', 'تنمك', 'بيسش', 'سكت', 'كتب', 'مسك', 'سمك', 'يكتب', 'تمشي'];
  const tokens = introText.split(' ');
  let pureDrillTokens = [];
  let firstWord = null;

  for (const tok of tokens) {
    if (words.includes(tok)) {
      firstWord = tok;
      break;
    }
    pureDrillTokens.push(tok);
  }

  const pureDrillText = pureDrillTokens.join(' ');
  assert.ok(
    pureDrillText.length >= 80,
    `ar-beginner-02 pure lead-in before word "${firstWord}" is only ${pureDrillText.length} chars (expected >= 80)`
  );
});

test('FEAT-32 + V2: Arabic Numpad 19..21 (5 stages) replace old L19 Review; EN L19 retains structured lead-in until CUR-05', () => {
  assert.strictEqual(fs.existsSync(path.join(curriculumDir, 'arabic/beginner-19.json')), false, 'arabic/beginner-19.json must not exist in V2');
  for (const id of [19, 20, 21]) {
    const arNumpad = JSON.parse(fs.readFileSync(path.join(curriculumDir, 'arabic', `numpad-${id}.json`), 'utf8'));
    assert.strictEqual(arNumpad.unit, 'numpad');
    assert.strictEqual(arNumpad.stages.length, 5);
    assert.ok(arNumpad.stages[0].text.length >= 70 && arNumpad.stages[0].text.length <= 105, `ar-numpad-${id} introduce length out of [70, 105]`);
  }

  const en19 = loadLesson('english', '19');
  const enText = en19.stages[0].text;
  assert.ok(enText.length >= 70 && enText.length <= 180, `en-beginner-19 length ${enText.length} out of bounds`);
});

test('Option 2: en-beginner-00 and en-beginner-01 must be radically distinct in structure, drills, and metadata', () => {
  const en00 = loadLesson('english', '00');
  const en01 = loadLesson('english', '01');

  const nonReview00 = (en00.stages || []).filter(s => s && s.type !== 'review');
  const nonReview01 = (en01.stages || []).filter(s => s && s.type !== 'review');

  // L00 matches Arabic L00 concise single-stage orientation format; L01 delivers multi-stage speed cadence
  assert.strictEqual(nonReview00.length, 1, 'en-beginner-00 must be concise single-stage orientation (introduce only)');
  assert.ok(nonReview01.length >= 2, 'en-beginner-01 must expand into multi-stage cadence practice');

  const text00 = nonReview00.map(s => s.text).join(' ');
  const text01 = nonReview01.map(s => s.text).join(' ');
  assert.ok(text00.length >= 80 && text00.length <= 150, `en-beginner-00 length ${text00.length} expected in [80, 150]`);
  assert.ok(text01.length >= 350, `en-beginner-01 combined cadence text (${text01.length}) expected >= 350 chars`);

  // Must share ZERO 3-word consecutive sequences between L00 and L01
  const words00 = text00.trim().split(/\s+/);
  const words01 = text01.trim().split(/\s+/);
  const runs00 = new Set();
  for (let i = 0; i <= words00.length - 3; i++) {
    runs00.add(words00.slice(i, i + 3).join(' '));
  }
  for (let i = 0; i <= words01.length - 3; i++) {
    const run3 = words01.slice(i, i + 3).join(' ');
    assert.strictEqual(runs00.has(run3), false, `3-word run "${run3}" repeated between en-beginner-00 and en-beginner-01`);
  }

  // Distinct i18n titles & summaries in ar.json and en.json
  const arDict = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../assets/ui/i18n/ar.json'), 'utf8'));
  const enDict = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../assets/ui/i18n/en.json'), 'utf8'));
  assert.ok(arDict['lesson.en-beginner-01.title'].includes('إيقاع'), 'ar L01 title must distinguish rhythm/cadence focus');
  assert.ok(enDict['lesson.en-beginner-01.title'].toLowerCase().includes('alternation') || enDict['lesson.en-beginner-01.title'].toLowerCase().includes('rhythm'), 'en L01 title must distinguish rhythm/alternation focus');
});
