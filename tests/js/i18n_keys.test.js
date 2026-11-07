const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const uiDir = path.resolve(__dirname, '../../assets/ui');
const arJsonPath = path.join(uiDir, 'i18n', 'ar.json');
const enJsonPath = path.join(uiDir, 'i18n', 'en.json');
const indexHtmlPath = path.join(uiDir, 'index.html');
const appJsPath = path.join(uiDir, 'app.js');

test('test_i18n_dictionaries_files_exist_and_valid_json', () => {
  assert.ok(fs.existsSync(arJsonPath), 'assets/ui/i18n/ar.json must exist');
  assert.ok(fs.existsSync(enJsonPath), 'assets/ui/i18n/en.json must exist');

  const ar = JSON.parse(fs.readFileSync(arJsonPath, 'utf8'));
  const en = JSON.parse(fs.readFileSync(enJsonPath, 'utf8'));
  assert.equal(typeof ar, 'object', 'ar.json must be an object');
  assert.equal(typeof en, 'object', 'en.json must be an object');
});

test('test_i18n_dictionaries_key_parity', () => {
  const ar = JSON.parse(fs.readFileSync(arJsonPath, 'utf8'));
  const en = JSON.parse(fs.readFileSync(enJsonPath, 'utf8'));

  const arKeys = Object.keys(ar).sort();
  const enKeys = Object.keys(en).sort();

  assert.ok(arKeys.length > 50, `Expected at least 50 keys in ar.json, got ${arKeys.length}`);
  assert.deepStrictEqual(arKeys, enKeys, 'ar.json and en.json must contain identical key sets');
});

test('test_i18n_dictionaries_no_empty_values', () => {
  const ar = JSON.parse(fs.readFileSync(arJsonPath, 'utf8'));
  const en = JSON.parse(fs.readFileSync(enJsonPath, 'utf8'));

  for (const [key, val] of Object.entries(ar)) {
    assert.equal(typeof val, 'string', `ar.json[${key}] must be a string`);
    assert.ok(val.trim().length > 0, `ar.json[${key}] must not be empty or whitespace`);
  }

  for (const [key, val] of Object.entries(en)) {
    assert.equal(typeof val, 'string', `en.json[${key}] must be a string`);
    assert.ok(val.trim().length > 0, `en.json[${key}] must not be empty or whitespace`);
  }
});

test('test_curriculum_keys_all_exist_in_dictionaries', () => {
  const ar = JSON.parse(fs.readFileSync(arJsonPath, 'utf8'));
  const en = JSON.parse(fs.readFileSync(enJsonPath, 'utf8'));

  const languages = ['arabic', 'english'];
  for (const lang of languages) {
    // 4 stages
    for (let s = 1; s <= 4; s++) {
      const k = `curriculum.${lang}.stage.${s}.title`;
      assert.ok(k in ar, `Missing ${k} in ar.json`);
      assert.ok(k in en, `Missing ${k} in en.json`);
    }
    // 14 lessons
    for (let l = 1; l <= 14; l++) {
      const k = `curriculum.${lang}.lesson.${l}.title`;
      assert.ok(k in ar, `Missing ${k} in ar.json`);
      assert.ok(k in en, `Missing ${k} in en.json`);
    }
    // 6 tests
    for (let t = 1; t <= 6; t++) {
      const k = `curriculum.${lang}.test.${t}.title`;
      assert.ok(k in ar, `Missing ${k} in ar.json`);
      assert.ok(k in en, `Missing ${k} in en.json`);
    }
  }

  // Categories
  const categories = ['history', 'literat', 'science', 'sports', 'general'];
  for (const cat of categories) {
    const k = `category.${cat}`;
    assert.ok(k in ar, `Missing ${k} in ar.json`);
    assert.ok(k in en, `Missing ${k} in en.json`);
  }
});

test('test_index_html_data_i18n_keys_exist_in_dictionaries', () => {
  const ar = JSON.parse(fs.readFileSync(arJsonPath, 'utf8'));
  const en = JSON.parse(fs.readFileSync(enJsonPath, 'utf8'));
  const html = fs.readFileSync(indexHtmlPath, 'utf8');

  const attrRegex = /\bdata-i18n(?:-title|-placeholder|-aria-label)?=["']([^"']+)["']/g;
  const keysFound = new Set();
  let match;
  while ((match = attrRegex.exec(html)) !== null) {
    keysFound.add(match[1]);
  }

  assert.ok(keysFound.size >= 25, `Expected at least 25 data-i18n* keys in index.html, found ${keysFound.size}`);

  const missingInAr = [];
  const missingInEn = [];
  for (const key of keysFound) {
    if (!(key in ar)) missingInAr.push(key);
    if (!(key in en)) missingInEn.push(key);
  }

  assert.deepStrictEqual(missingInAr, [], `Keys in index.html missing from ar.json: ${missingInAr.join(', ')}`);
  assert.deepStrictEqual(missingInEn, [], `Keys in index.html missing from en.json: ${missingInEn.join(', ')}`);
});

test('test_app_js_t_calls_exist_in_dictionaries', () => {
  const ar = JSON.parse(fs.readFileSync(arJsonPath, 'utf8'));
  const en = JSON.parse(fs.readFileSync(enJsonPath, 'utf8'));
  const appCode = fs.readFileSync(appJsPath, 'utf8');

  // Match t('key') and t("key")
  const tCallRegex = /\bt\(\s*['"]([a-zA-Z0-9_.]+)['"]/g;
  const keysFound = new Set();
  let match;
  while ((match = tCallRegex.exec(appCode)) !== null) {
    keysFound.add(match[1]);
  }

  assert.ok(keysFound.size >= 10, `Expected at least 10 t('...') literal calls in app.js, found ${keysFound.size}`);

  const missingInAr = [];
  const missingInEn = [];
  for (const key of keysFound) {
    if (!(key in ar)) missingInAr.push(key);
    if (!(key in en)) missingInEn.push(key);
  }

  assert.deepStrictEqual(missingInAr, [], `Keys in app.js missing from ar.json: ${missingInAr.join(', ')}`);
  assert.deepStrictEqual(missingInEn, [], `Keys in app.js missing from en.json: ${missingInEn.join(', ')}`);
});
