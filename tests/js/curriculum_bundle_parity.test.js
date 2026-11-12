const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('test_curriculum_static_bundle_parity_with_disk_lessons_0_to_19', () => {
  const appJsPath = path.resolve(__dirname, '../../assets/ui/app.js');
  const curriculumDir = path.resolve(__dirname, '../../assets/curriculum');

  assert.ok(fs.existsSync(appJsPath), 'app.js exists');
  const appSource = fs.readFileSync(appJsPath, 'utf8');

  const match = appSource.match(/const CURRICULUM_DATA_STATIC = ({[\s\S]*?});\r?\n/);
  assert.ok(match, 'CURRICULUM_DATA_STATIC declaration found in app.js');

  let staticBundle;
  try {
    staticBundle = JSON.parse(match[1]);
  } catch (err) {
    assert.fail(`CURRICULUM_DATA_STATIC JSON parse failed: ${err.message}`);
  }

  assert.ok(staticBundle.lessons, 'staticBundle.lessons present');
  assert.ok(staticBundle.lessons.arabic, 'staticBundle.lessons.arabic present');
  assert.ok(staticBundle.lessons.english, 'staticBundle.lessons.english present');

  for (const lang of ['arabic', 'english']) {
    for (let order = 0; order <= 19; order++) {
      const num = order < 10 ? `0${order}` : `${order}`;
      const diskPath = path.join(curriculumDir, lang, `beginner-${num}.json`);
      assert.ok(fs.existsSync(diskPath), `Disk lesson file exists: ${diskPath}`);

      const diskJson = JSON.parse(fs.readFileSync(diskPath, 'utf8'));
      const staticLesson = staticBundle.lessons[lang][order.toString()] || staticBundle.lessons[lang][order];

      assert.ok(staticLesson, `Lesson order ${order} exists in static bundle for ${lang}`);
      assert.deepEqual(
        staticLesson,
        diskJson,
        `Parity mismatch for ${lang} lesson ${order} between app.js CURRICULUM_DATA_STATIC and ${diskPath}`
      );
    }
  }
});

test('test_curriculum_static_bundle_parity_with_level_tests_and_index_units', () => {
  const appJsPath = path.resolve(__dirname, '../../assets/ui/app.js');
  const curriculumDir = path.resolve(__dirname, '../../assets/curriculum');
  const appSource = fs.readFileSync(appJsPath, 'utf8');

  const dataMatch = appSource.match(/const CURRICULUM_DATA_STATIC = ({[\s\S]*?});\r?\n/);
  assert.ok(dataMatch, 'CURRICULUM_DATA_STATIC declaration found in app.js');
  const staticBundle = JSON.parse(dataMatch[1]);

  const indexMatch = appSource.match(/const CURRICULUM_INDEX_STATIC = ({[\s\S]*?});\r?\n/);
  assert.ok(indexMatch, 'CURRICULUM_INDEX_STATIC declaration found in app.js');
  const staticIndex = Function(`"use strict"; return (${indexMatch[1]});`)();

  assert.ok(staticBundle.tests, 'staticBundle.tests present');
  for (const lang of ['arabic', 'english']) {
    const diskTestPath = path.join(curriculumDir, lang, 'beginner-test.json');
    assert.ok(fs.existsSync(diskTestPath), `Disk level test exists: ${diskTestPath}`);
    const diskTest = JSON.parse(fs.readFileSync(diskTestPath, 'utf8'));
    assert.deepEqual(
      staticBundle.tests[lang],
      diskTest,
      `Parity mismatch for ${lang} level test between CURRICULUM_DATA_STATIC.tests and ${diskTestPath}`
    );

    const diskIndexPath = path.join(curriculumDir, lang, 'index.json');
    assert.ok(fs.existsSync(diskIndexPath), `Disk index.json exists: ${diskIndexPath}`);
    const diskIndex = JSON.parse(fs.readFileSync(diskIndexPath, 'utf8'));
    const beginnerLevel = (diskIndex.levels || []).find(lvl => lvl.id === 'beginner');
    assert.ok(beginnerLevel, `beginner level present in ${diskIndexPath}`);

    assert.equal(staticIndex[lang].language, diskIndex.language);
    assert.equal(staticIndex[lang].test, beginnerLevel.test);
    assert.deepEqual(
      staticIndex[lang].units,
      beginnerLevel.units,
      `Parity mismatch for ${lang} units between CURRICULUM_INDEX_STATIC and ${diskIndexPath}`
    );
  }
});
