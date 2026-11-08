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

test('FEAT-32: L19 review lessons must have structured rhythmic lead-in within [60, 180] chars', () => {
  const ar19 = loadLesson('arabic', '19');
  const en19 = loadLesson('english', '19');

  const arText = ar19.stages[0].text;
  const enText = en19.stages[0].text;

  assert.ok(arText.length >= 70 && arText.length <= 180, `ar-beginner-19 length ${arText.length} out of bounds`);
  assert.ok(enText.length >= 70 && enText.length <= 180, `en-beginner-19 length ${enText.length} out of bounds`);
});
