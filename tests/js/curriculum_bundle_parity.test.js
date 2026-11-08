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
