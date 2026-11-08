const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');
const appJsPath = path.join(rootDir, 'assets', 'ui', 'app.js');
const curriculumDir = path.join(rootDir, 'assets', 'curriculum');

let appJsContent = fs.readFileSync(appJsPath, 'utf8');

const regex = /const CURRICULUM_DATA_STATIC = ({[\s\S]*?});\r?\n/;
const match = appJsContent.match(regex);
if (!match) {
  console.error('Could not find CURRICULUM_DATA_STATIC declaration in app.js');
  process.exit(1);
}

const bundle = JSON.parse(match[1]);

for (const lang of ['arabic', 'english']) {
  bundle.lessons[lang] = bundle.lessons[lang] || {};
  for (let i = 0; i <= 19; i++) {
    const num = i < 10 ? `0${i}` : `${i}`;
    const lessonPath = path.join(curriculumDir, lang, `beginner-${num}.json`);
    if (fs.existsSync(lessonPath)) {
      const lessonJson = JSON.parse(fs.readFileSync(lessonPath, 'utf8'));
      bundle.lessons[lang][i.toString()] = lessonJson;
    }
  }

  const testPath = path.join(curriculumDir, lang, 'beginner-test.json');
  if (fs.existsSync(testPath)) {
    bundle.tests[lang] = JSON.parse(fs.readFileSync(testPath, 'utf8'));
  }
}

const serialized = JSON.stringify(bundle);
const newline = appJsContent.includes('\r\n') ? '\r\n' : '\n';
const replacement = `const CURRICULUM_DATA_STATIC = ${serialized};${newline}`;

appJsContent = appJsContent.replace(regex, replacement);
fs.writeFileSync(appJsPath, appJsContent, 'utf8');
console.log('Successfully synchronized CURRICULUM_DATA_STATIC in app.js');
