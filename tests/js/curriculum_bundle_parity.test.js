const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadIndexHtmlScriptsInSingleContext } = require('./helpers/dom_vm_harness.js');

const ROOT_DIR = path.resolve(__dirname, '../..');
const CURRICULUM_DIR = path.join(ROOT_DIR, 'assets', 'curriculum');

test('test_app_js_removes_static_curriculum_duplication_and_dev_checker_excluded_from_ui', () => {
  const appJsPath = path.join(ROOT_DIR, 'assets', 'ui', 'app.js');
  const appSource = fs.readFileSync(appJsPath, 'utf8');

  assert.equal(
    appSource.includes('CURRICULUM_DATA_STATIC'),
    false,
    'app.js must not duplicate CURRICULUM_DATA_STATIC'
  );
  assert.equal(
    appSource.includes('CURRICULUM_INDEX_STATIC'),
    false,
    'app.js must not duplicate CURRICULUM_INDEX_STATIC'
  );
  assert.equal(
    fs.existsSync(path.join(ROOT_DIR, 'assets', 'ui', 'curriculum-checker.js')),
    false,
    'curriculum-checker.js must be moved out of production assets/ui/'
  );
  assert.equal(
    fs.existsSync(path.join(ROOT_DIR, 'tests', 'js', 'helpers', 'curriculum-checker.js')),
    true,
    'curriculum-checker.js must live under tests/js/helpers/'
  );
});

test('test_async_curriculum_bundle_fetch_matches_disk_lessons_tests_and_indexes', async () => {
  const { sandbox, context } = loadIndexHtmlScriptsInSingleContext({
    autoDismissStartupModals: true,
    preloadCurriculum: false
  });

  await vm.runInContext('loadCurriculumBundle()', context);

  assert.ok(
    sandbox.__fetchCalls.some((c) => typeof c.url === 'string' && c.url.includes('/api/curriculum')),
    'Must fetch /api/curriculum when preloaded bundle is absent'
  );

  const cache = vm.runInContext('curriculumCache', context);
  assert.ok(cache && cache.arabic && cache.english, 'curriculumCache populated for ar and en');

  // Arabic V2 (22 lessons: 0..18 + numpad 19..21, flat units)
  for (let order = 0; order <= 21; order++) {
    const num = order < 10 ? `0${order}` : `${order}`;
    const fname = order <= 18 ? `beginner-${num}.json` : `numpad-${num}.json`;
    const diskJson = JSON.parse(
      fs.readFileSync(path.join(CURRICULUM_DIR, 'arabic', fname), 'utf8')
    );
    const cachedLesson = cache.arabic.lessons[order.toString()] || cache.arabic.lessons[order];
    assert.deepEqual(
      cachedLesson,
      diskJson,
      `Fetched cache mismatch for arabic lesson ${order}`
    );
  }
  const arDiskTest = JSON.parse(
    fs.readFileSync(path.join(CURRICULUM_DIR, 'arabic', 'beginner-test.json'), 'utf8')
  );
  assert.deepEqual(cache.arabic.test, arDiskTest, 'Fetched test mismatch for arabic');
  const arDiskIndex = JSON.parse(
    fs.readFileSync(path.join(CURRICULUM_DIR, 'arabic', 'index.json'), 'utf8')
  );
  assert.equal(cache.arabic.index.language, arDiskIndex.language);
  assert.equal(cache.arabic.index.test, arDiskIndex.test);
  assert.deepEqual(cache.arabic.index.units, arDiskIndex.units);

  // English stays V1 until CUR-05
  for (let order = 0; order <= 19; order++) {
    const num = order < 10 ? `0${order}` : `${order}`;
    const diskJson = JSON.parse(
      fs.readFileSync(path.join(CURRICULUM_DIR, 'english', `beginner-${num}.json`), 'utf8')
    );
    const cachedLesson = cache.english.lessons[order.toString()] || cache.english.lessons[order];
    assert.deepEqual(
      cachedLesson,
      diskJson,
      `Fetched cache mismatch for english lesson ${order}`
    );
  }
  const enDiskTest = JSON.parse(
    fs.readFileSync(path.join(CURRICULUM_DIR, 'english', 'beginner-test.json'), 'utf8')
  );
  assert.deepEqual(cache.english.test, enDiskTest, 'Fetched test mismatch for english');
  const enDiskIndex = JSON.parse(
    fs.readFileSync(path.join(CURRICULUM_DIR, 'english', 'index.json'), 'utf8')
  );
  const enBeginnerLevel = (enDiskIndex.levels || []).find((lvl) => lvl.id === 'beginner');
  assert.equal(cache.english.index.language, enDiskIndex.language);
  assert.equal(cache.english.index.test, enBeginnerLevel.test);
  assert.deepEqual(cache.english.index.units, enBeginnerLevel.units);
});
