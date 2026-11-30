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

  // Active curriculum units (unit.review retained temporarily until CUR-05 migrates English)
  for (const unit of ['intro', 'home-row', 'top-row', 'bottom-row', 'shift-symbols', 'numbers', 'numpad', 'review']) {
    const k = `unit.${unit}`;
    assert.ok(k in ar, `Missing ${k} in ar.json`);
    assert.ok(k in en, `Missing ${k} in en.json`);
  }

  // Arabic V2 lessons (00..18 beginner + 19..21 numpad; old ar-beginner-19.* removed in CUR-04)
  for (let i = 0; i <= 21; i++) {
    const num = i < 10 ? `0${i}` : `${i}`;
    for (const field of ['title', 'summary', 'tip']) {
      const k = i <= 18 ? `lesson.ar-beginner-${num}.${field}` : `lesson.ar-numpad-${num}.${field}`;
      assert.ok(k in ar, `Missing ${k} in ar.json`);
      assert.ok(k in en, `Missing ${k} in en.json`);
    }
  }
  assert.equal('lesson.ar-beginner-19.title' in ar, false, 'Dead lesson.ar-beginner-19.title must be removed in CUR-04');
  assert.equal('lesson.ar-beginner-19.title' in en, false, 'Dead lesson.ar-beginner-19.title must be removed in CUR-04');

  // English stays 00..19 until CUR-05
  for (let i = 0; i <= 19; i++) {
    const num = i < 10 ? `0${i}` : `${i}`;
    for (const field of ['title', 'summary', 'tip']) {
      const k = `lesson.en-beginner-${num}.${field}`;
      assert.ok(k in ar, `Missing ${k} in ar.json`);
      assert.ok(k in en, `Missing ${k} in en.json`);
    }
  }
  for (const prefix of ['ar', 'en']) {
    const testKey = `test.${prefix}-beginner-test.title`;
    assert.ok(testKey in ar, `Missing ${testKey} in ar.json`);
    assert.ok(testKey in en, `Missing ${testKey} in en.json`);
  }

  assert.ok('curriculum.default_exercise_title' in ar);
  assert.ok('curriculum.default_exercise_title' in en);

  // Dead legacy curriculum.* keys (48 per dict = 96 total) must be pruned
  const deadAr = Object.keys(ar).filter((k) => /^curriculum\.(arabic|english)\./.test(k));
  const deadEn = Object.keys(en).filter((k) => /^curriculum\.(arabic|english)\./.test(k));
  assert.deepStrictEqual(deadAr, [], `Dead legacy curriculum keys left in ar.json: ${deadAr.join(', ')}`);
  assert.deepStrictEqual(deadEn, [], `Dead legacy curriculum keys left in en.json: ${deadEn.join(', ')}`);

  // Categories
  const categories = ['history', 'literat', 'science', 'sports', 'general'];
  for (const cat of categories) {
    const k = `category.${cat}`;
    assert.ok(k in ar, `Missing ${k} in ar.json`);
    assert.ok(k in en, `Missing ${k} in en.json`);
  }
});

test('test_no_phantom_legacy_shims_or_duplicate_js_tests_wrapper', () => {
  const harnessSrc = fs.readFileSync(path.resolve(__dirname, 'helpers/dom_vm_harness.js'), 'utf8');
  assert.equal(harnessSrc.includes("'btn-repeat'"), false, 'Phantom shim btn-repeat must be removed');
  assert.equal(harnessSrc.includes("'input-article-title'"), false, 'Phantom shim input-article-title must be removed');
  assert.equal(harnessSrc.includes("'custom-dictation-text'"), false, 'Phantom shim custom-dictation-text must be removed');
  assert.equal(fs.existsSync(path.resolve(__dirname, '../js_tests.rs')), false, 'Duplicate tests/js_tests.rs wrapper must be removed');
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

function findArabicOffenders(htmlContent) {
  const arabicRegex = /[\u0600-\u06FF]/;
  const offenders = [];

  const cleanHtml = htmlContent.replace(/<!--[\s\S]*?-->/g, (match) => ' '.repeat(match.length));
  const tagRegex = /<(\/)?([a-zA-Z0-9_-]+)((?:\s+[^>]*?)?)(\/?)>|([^<]+)/g;

  const stack = [];
  let match;

  while ((match = tagRegex.exec(cleanHtml)) !== null) {
    const [, isClosing, tagName, attrString, isSelfClosing, textNode] = match;

    if (textNode) {
      if (arabicRegex.test(textNode)) {
        const trimmed = textNode.trim();
        if (trimmed.length > 0) {
          const inIgnored = stack.some(item => item.id === 'keyboard-view' || item.id === 'text-display' || item.id === 'intro-card-placement');
          if (!inIgnored) {
            const parent = stack[stack.length - 1];
            if (!parent || !parent.hasDataI18n) {
              offenders.push({
                type: 'text',
                text: trimmed,
                parentTag: parent ? parent.tag : null,
                parentId: parent ? parent.id : null,
                line: cleanHtml.substring(0, match.index).split('\n').length
              });
            }
          }
        }
      }
    } else if (tagName) {
      const lowerTag = tagName.toLowerCase();
      if (isClosing) {
        for (let i = stack.length - 1; i >= 0; i--) {
          if (stack[i].tag === lowerTag) {
            stack.splice(i);
            break;
          }
        }
      } else {
        const attrs = {};
        const attrRegex = /([a-zA-Z0-9_-]+)(?:=("[^"]*"|'[^']*'|[^\s>]+))?/g;
        let attrMatch;
        while ((attrMatch = attrRegex.exec(attrString || '')) !== null) {
          const attrName = attrMatch[1].toLowerCase();
          let attrVal = attrMatch[2] || '';
          if ((attrVal.startsWith('"') && attrVal.endsWith('"')) || (attrVal.startsWith("'") && attrVal.endsWith("'"))) {
            attrVal = attrVal.slice(1, -1);
          }
          attrs[attrName] = attrVal;
        }

        const id = attrs['id'] || null;
        const hasDataI18n = Boolean(attrs['data-i18n']);
        const hasDataI18nTitle = Boolean(attrs['data-i18n-title']);
        const hasDataI18nPlaceholder = Boolean(attrs['data-i18n-placeholder']);
        const hasDataI18nAriaLabel = Boolean(attrs['data-i18n-aria-label']);

        const inIgnored = stack.some(item => item.id === 'keyboard-view' || item.id === 'text-display' || item.id === 'intro-card-placement') || id === 'keyboard-view' || id === 'text-display' || id === 'intro-card-placement';

        if (!inIgnored) {
          if (attrs['title'] && arabicRegex.test(attrs['title']) && !hasDataI18nTitle) {
            offenders.push({
              type: 'title',
              value: attrs['title'],
              tag: lowerTag,
              id,
              line: cleanHtml.substring(0, match.index).split('\n').length
            });
          }
          if (attrs['placeholder'] && arabicRegex.test(attrs['placeholder']) && !hasDataI18nPlaceholder) {
            offenders.push({
              type: 'placeholder',
              value: attrs['placeholder'],
              tag: lowerTag,
              id,
              line: cleanHtml.substring(0, match.index).split('\n').length
            });
          }
          if (attrs['aria-label'] && arabicRegex.test(attrs['aria-label']) && !hasDataI18nAriaLabel) {
            offenders.push({
              type: 'aria-label',
              value: attrs['aria-label'],
              tag: lowerTag,
              id,
              line: cleanHtml.substring(0, match.index).split('\n').length
            });
          }
        }

        const isVoid = ['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'].includes(lowerTag);
        if (!isClosing && !isSelfClosing && !isVoid) {
          stack.push({
            tag: lowerTag,
            id,
            hasDataI18n
          });
        }
      }
    }
  }

  return offenders;
}

test('test_i18n_dictionaries_titlebar_and_settings_title_parity', () => {
  const ar = JSON.parse(fs.readFileSync(arJsonPath, 'utf8'));
  const en = JSON.parse(fs.readFileSync(enJsonPath, 'utf8'));

  assert.equal(en['app.title'], 'Typing Tutor', 'en.json app.title must be "Typing Tutor"');
  assert.equal(en['titlebar.title'], 'Typing Tutor', 'en.json titlebar.title must be "Typing Tutor"');
  assert.equal(en['settings.preferences.ui_language_title'], 'Interface language:', 'en.json ui_language_title must be "Interface language:"');

  assert.equal(ar['app.title'], 'مدرب الطباعة', 'ar.json app.title must be "مدرب الطباعة"');
  assert.equal(ar['titlebar.title'], 'مدرب الطباعة', 'ar.json titlebar.title must be "مدرب الطباعة"');
  assert.equal(ar['settings.preferences.ui_language_title'], 'لغة الواجهة:', 'ar.json ui_language_title must be "لغة الواجهة:"');
});

test('test_index_html_no_unkeyed_arabic_text_or_attributes', () => {
  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  const offenders = findArabicOffenders(html);

  const formatted = offenders.map(o => `Line ${o.line} [${o.type}] parent=<${o.parentTag || o.tag} id="${o.parentId || o.id || ''}">: "${o.text || o.value}"`);
  assert.deepStrictEqual(
    offenders,
    [],
    `Found ${offenders.length} unkeyed Arabic nodes/attributes in index.html outside #keyboard-view and #text-display:\n` + formatted.join('\n')
  );
});

test('test_index_html_unkeyed_arabic_error_path_detects_injected_offenders', () => {
  const testHtml = `
    <div>
      <span data-i18n="valid.key">نص مترجم</span>
      <span>نص غير مترجم بدون مفتاح</span>
      <input type="text" placeholder="اكتب هنا" />
      <button title="زر بدون مفتاح"></button>
      <div id="keyboard-view"><span>كيبورد عربي مستثنى</span></div>
      <div id="text-display"><span>نص التدريب مستثنى</span></div>
    </div>
  `;
  const offenders = findArabicOffenders(testHtml);
  assert.equal(offenders.length, 3, 'Scanner must detect 3 unkeyed offenders');
  assert.equal(offenders[0].type, 'text');
  assert.equal(offenders[0].text, 'نص غير مترجم بدون مفتاح');
  assert.equal(offenders[1].type, 'placeholder');
  assert.equal(offenders[1].value, 'اكتب هنا');
  assert.equal(offenders[2].type, 'title');
  assert.equal(offenders[2].value, 'زر بدون مفتاح');
});

test('test_index_html_csp_script_src_no_unsafe_inline', () => {
  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  const cspMatch = html.match(/<meta\s+http-equiv=["']Content-Security-Policy["']\s+content="([^"]+)"/i);
  assert.ok(cspMatch, 'index.html must have a Content-Security-Policy meta tag');
  const csp = cspMatch[1];

  // Extract script-src directive
  const scriptSrcMatch = csp.match(/script-src\s+([^;]+)/i);
  assert.ok(scriptSrcMatch, 'CSP must contain script-src directive');
  const scriptSrc = scriptSrcMatch[1];

  assert.ok(scriptSrc.includes("'self'"), "script-src must include 'self'");
  assert.ok(
    !scriptSrc.includes("'unsafe-inline'"),
    "script-src must NOT contain 'unsafe-inline' for secure execution"
  );

  // style-src must retain 'unsafe-inline' because index.html and dynamic elements use inline style attributes (e.g. style="display: none;")
  const styleSrcMatch = csp.match(/style-src\s+([^;]+)/i);
  assert.ok(styleSrcMatch, 'CSP must contain style-src directive');
  assert.ok(
    styleSrcMatch[1].includes("'unsafe-inline'"),
    "style-src must retain 'unsafe-inline' for inline display:none attributes"
  );
});

test('test_index_html_zero_inline_event_handlers', () => {
  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  const inlineHandlerRegex = /\s(on[a-z]+)=["'][^"']*["']/gi;
  const matches = [];
  let m;
  while ((m = inlineHandlerRegex.exec(html)) !== null) {
    const line = html.substring(0, m.index).split('\n').length;
    matches.push({ line, attr: m[1], match: m[0].trim() });
  }

  assert.deepStrictEqual(
    matches,
    [],
    `Found ${matches.length} inline event handler(s) in index.html: ` +
      matches.map(x => `Line ${x.line}: ${x.match}`).join(', ')
  );
});

test('test_index_html_inline_event_handlers_error_path_detects_injected_handler', () => {
  const testHtml = '<button id="btn-test" onclick="handleClick()">Click</button>';
  const inlineHandlerRegex = /\s(on[a-z]+)=["'][^"']*["']/gi;
  const matches = [];
  let m;
  while ((m = inlineHandlerRegex.exec(testHtml)) !== null) {
    matches.push(m[1].toLowerCase());
  }
  assert.equal(matches.length, 1, 'Error path must catch injected onclick handler');
  assert.equal(matches[0], 'onclick');
});

function scanJsForInlineHandlers(content, fileName = 'test.js') {
  const lines = content.split('\n');
  const violations = [];
  const inlineAttrRegex = /\son[a-z]+\s*=/i;
  lines.forEach((line, idx) => {
    if (inlineAttrRegex.test(line)) {
      violations.push({
        file: fileName,
        line: idx + 1,
        text: line.trim()
      });
    }
  });
  return violations;
}

test('test_static_scan_assets_ui_js_files_contain_no_inline_event_handlers', () => {
  const jsFiles = fs.readdirSync(uiDir).filter(f => f.endsWith('.js'));
  assert.ok(jsFiles.length >= 4, `Expected at least 4 JS files in ${uiDir}, found: ${jsFiles.join(', ')}`);

  const allViolations = [];
  for (const jsFile of jsFiles) {
    const fullPath = path.join(uiDir, jsFile);
    const content = fs.readFileSync(fullPath, 'utf8');
    const violations = scanJsForInlineHandlers(content, jsFile);
    allViolations.push(...violations);
  }

  assert.deepStrictEqual(
    allViolations,
    [],
    `Found ${allViolations.length} inline event handler(s) in assets/ui/*.js:\n` +
      allViolations.map(v => `  ${v.file}:${v.line}: ${v.text}`).join('\n')
  );
});

test('test_static_scan_error_path_detects_injected_inline_handler', () => {
  const fakeJs = `
    function renderButton() {
      return '<button onclick="handleClick()">Click</button>';
    }
  `;
  const violations = scanJsForInlineHandlers(fakeJs, 'fake.js');
  assert.strictEqual(violations.length, 1, 'Scanner must detect injected inline handler');
  assert.strictEqual(violations[0].file, 'fake.js');
  assert.ok(violations[0].text.includes('onclick='));
});

test('test_migration_notice_banner_close_button_has_localized_t_label_and_no_inline_handler', () => {
  const appJs = fs.readFileSync(appJsPath, 'utf8');
  const bannerMatch = appJs.match(/function showMigrationNotice[\s\S]*?banner\.innerHTML\s*=\s*`([\s\S]*?)`/);
  assert.ok(bannerMatch, 'showMigrationNotice function must exist in app.js');
  const bannerMarkup = bannerMatch[1];

  assert.doesNotMatch(bannerMarkup, /\son[a-z]+\s*=/i, 'Banner markup must not contain inline event handlers');
  assert.ok(
    bannerMarkup.includes("t('common.close')") || bannerMarkup.includes('t("common.close")'),
    'Banner close button must use t("common.close")'
  );
  assert.ok(
    bannerMarkup.includes('data-action="close-banner"'),
    'Banner close button must have data-action="close-banner"'
  );
});

/* ==========================================================================
   FEAT-21: Static Audit - No Native Browser Dialogs (alert, confirm, prompt)
   ========================================================================== */

function scanJsForNativeDialogs(content, fileName) {
  const violations = [];
  const lines = content.split(/\r?\n/);
  const dialogRegex = /\b(alert|confirm|prompt)\s*\(/;

  lines.forEach((line, lineIdx) => {
    // Skip comments
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) {
      return;
    }
    if (dialogRegex.test(line)) {
      violations.push({
        file: fileName,
        line: lineIdx + 1,
        text: line.trim()
      });
    }
  });

  return violations;
}

test('test_static_no_native_dialogs_in_ui_js: asserts 0 alert/confirm/prompt in assets/ui/*.js', () => {
  const jsFiles = fs.readdirSync(uiDir).filter(f => f.endsWith('.js'));
  const allViolations = [];

  for (const f of jsFiles) {
    const fullPath = path.join(uiDir, f);
    const content = fs.readFileSync(fullPath, 'utf8');
    const violations = scanJsForNativeDialogs(content, f);
    allViolations.push(...violations);
  }

  assert.deepStrictEqual(
    allViolations,
    [],
    `Found ${allViolations.length} native browser dialog call(s) in assets/ui/*.js:\n` +
      allViolations.map(v => `  ${v.file}:${v.line}: ${v.text}`).join('\n')
  );
});

test('test_static_no_native_dialogs_scanner_detects_violation_error_path', () => {
  const fakeContent = `
    function checkDelete() {
      if (!confirm("Are you sure?")) return;
      alert("Deleted!");
    }
  `;
  const violations = scanJsForNativeDialogs(fakeContent, 'mock.js');
  assert.strictEqual(violations.length, 2, 'Scanner must detect injected alert and confirm');
  assert.ok(violations.some(v => v.text.includes('confirm(')));
  assert.ok(violations.some(v => v.text.includes('alert(')));
});

test('test_weak_keys_no_mistakes_dictionary_parity_and_lang_placeholder', () => {
  const ar = JSON.parse(fs.readFileSync(arJsonPath, 'utf8'));
  const en = JSON.parse(fs.readFileSync(enJsonPath, 'utf8'));

  assert.ok(ar['weak_keys.no_mistakes'], 'ar.json must contain weak_keys.no_mistakes');
  assert.ok(en['weak_keys.no_mistakes'], 'en.json must contain weak_keys.no_mistakes');

  assert.ok(ar['weak_keys.no_mistakes'].includes('{lang}'), 'ar.json weak_keys.no_mistakes must include {lang} placeholder');
  assert.ok(en['weak_keys.no_mistakes'].includes('{lang}'), 'en.json weak_keys.no_mistakes must include {lang} placeholder');

  assert.ok(ar['common.language_arabic'], 'ar.json must contain common.language_arabic');
  assert.ok(en['common.language_arabic'], 'en.json must contain common.language_arabic');
  assert.ok(ar['common.language_english'], 'ar.json must contain common.language_english');
  assert.ok(en['common.language_english'], 'en.json must contain common.language_english');
});

test('test_ar_beginner_test_i18n_keys_and_dropdown_guard', () => {
  const ar = JSON.parse(fs.readFileSync(arJsonPath, 'utf8'));
  const en = JSON.parse(fs.readFileSync(enJsonPath, 'utf8'));

  assert.strictEqual(
    ar['test.ar-beginner-test.title'],
    'الاختبار الشامل للمنهج',
    'ar.json must contain test.ar-beginner-test.title without Beginner framing'
  );
  assert.ok(
    ar['test.ar-beginner-test.summary'],
    'ar.json must contain test.ar-beginner-test.summary'
  );

  assert.strictEqual(
    en['test.ar-beginner-test.title'],
    'Comprehensive Curriculum Assessment (Arabic)',
    'en.json must contain test.ar-beginner-test.title without Beginner framing'
  );
  assert.ok(
    en['test.ar-beginner-test.summary'],
    'en.json must contain test.ar-beginner-test.summary'
  );

  for (const k of [
    'test.ar-beginner-test.title',
    'test.ar-beginner-test.summary',
    'test.en-beginner-test.title',
    'test.en-beginner-test.summary',
    'resume.no_completed'
  ]) {
    assert.equal(/مبتدئ/.test(ar[k]), false, `ar.json[${k}] must not mention مبتدئ: ${ar[k]}`);
    assert.equal(/beginner/i.test(en[k]), false, `en.json[${k}] must not mention Beginner: ${en[k]}`);
  }

  for (const requiredKey of [
    'unit.numpad',
    'exercise.role.1',
    'exercise.role.2',
    'exercise.role.3',
    'exercise.role.4',
    'exercise.role.5',
    'exercise.step_indicator',
    'exercise.short_badge',
    'guide.numlock_off',
    'lesson.not_found',
    'completed_bar.next_exercise',
    'completed_bar.next_lesson',
    'completed_bar.next_test',
    'lesson.ar-numpad-19.title',
    'lesson.ar-numpad-20.title',
    'lesson.ar-numpad-21.title',
    'lesson.en-numpad-19.title',
    'lesson.en-numpad-20.title',
    'lesson.en-numpad-21.title',
    'key.numpad.0',
    'key.numpad.5',
    'key.numpad.decimal',
    'key.numpad.add',
    'key.numpad.divide'
  ]) {
    assert.ok(ar[requiredKey] && ar[requiredKey].trim().length > 0, `ar.json missing ${requiredKey}`);
    assert.ok(en[requiredKey] && en[requiredKey].trim().length > 0, `en.json missing ${requiredKey}`);
    assert.equal(/[\u0600-\u06FF]/.test(en[requiredKey]), false, `en.json[${requiredKey}] must not contain Arabic script`);
  }

  const appJs = fs.readFileSync(path.join(uiDir, 'app.js'), 'utf8');
  assert.ok(
    appJs.includes('val !==') || appJs.includes('translated !=='),
    'app.js getCurriculumTests must guard against returning raw translation keys'
  );
  assert.ok(
    appJs.includes(".startsWith('test.')"),
    'app.js getCurriculumTests must guard against raw key prefixes'
  );

  assert.ok(ar['test.en-beginner-test.title'], 'ar.json must contain test.en-beginner-test.title');
  assert.ok(en['test.en-beginner-test.title'], 'en.json must contain test.en-beginner-test.title');
});





