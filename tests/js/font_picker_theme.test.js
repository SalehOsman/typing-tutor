const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const styleCssPath = path.resolve(__dirname, '../../assets/ui/style.css');
const styleCss = fs.readFileSync(styleCssPath, 'utf8');

function parseCssRules(cssText) {
  const clean = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = {};
  const blockRegex = /([^{}]+)\{([^{}]+)\}/g;
  let match;
  while ((match = blockRegex.exec(clean)) !== null) {
    const selector = match[1].trim().replace(/\s+/g, ' ');
    const body = match[2].trim();
    rules[selector] = body;
  }
  return rules;
}

test('test_static_css_color_scheme_rules: style.css declares color-scheme for light and dark themes', () => {
  const hasLightScheme = /(:root|\[data-theme=["']?light["']?\])[^{}]*\{[^{}]*color-scheme:\s*light/s.test(styleCss);
  const hasDarkScheme = /\[data-theme=["']?dark["']?\][^{}]*\{[^{}]*color-scheme:\s*dark/s.test(styleCss);

  assert.ok(hasLightScheme, 'style.css must declare color-scheme: light on :root or [data-theme="light"]');
  assert.ok(hasDarkScheme, 'style.css must declare color-scheme: dark on [data-theme="dark"]');
});

test('test_static_css_font_select_option_tokens: .font-select option has themed background and text color matching pref-select', () => {
  const optionRuleMatch = /\.font-select\s+option\s*\{([^}]+)\}/s.exec(styleCss);
  assert.ok(optionRuleMatch, '.font-select option rule must exist in style.css');

  const ruleBody = optionRuleMatch[1];
  assert.ok(
    ruleBody.includes('var(--card-bg)'),
    `.font-select option must use var(--card-bg), found: ${ruleBody}`
  );
  assert.ok(
    ruleBody.includes('var(--text-main)'),
    `.font-select option must use var(--text-main), found: ${ruleBody}`
  );
  assert.ok(
    !ruleBody.includes('transparent'),
    `.font-select option must not have transparent background, found: ${ruleBody}`
  );
});

test('test_font_select_closed_control_retains_transparent_look: .font-select remains transparent for header bar', () => {
  const selectRuleMatch = /(?:^|\})\s*\.font-select\s*\{([^}]+)\}/s.exec(styleCss);
  assert.ok(selectRuleMatch, '.font-select rule must exist');
  const ruleBody = selectRuleMatch[1];
  assert.ok(ruleBody.includes('background: transparent'), '.font-select must keep background: transparent');
  assert.ok(ruleBody.includes('color: var(--text-main)'), '.font-select must keep color: var(--text-main)');
});

test('test_other_selects_unaffected_regression_guard: .pref-select keeps its styling', () => {
  const prefRuleMatch = /\.pref-select\s*\{([^}]+)\}/s.exec(styleCss);
  assert.ok(prefRuleMatch, '.pref-select rule must exist');
  const ruleBody = prefRuleMatch[1];
  assert.ok(ruleBody.includes('var(--card-bg)'), '.pref-select must use var(--card-bg)');
  assert.ok(ruleBody.includes('var(--text-main)'), '.pref-select must use var(--text-main)');
});

test('test_font_picker_theme_error_path_missing_selector: detects missing rules on invalid css', () => {
  const invalidCss = `
    .font-select { background: transparent; }
  `;
  const rules = parseCssRules(invalidCss);
  assert.strictEqual(rules['.font-select option'], undefined, 'Missing option rule correctly reported as undefined');
  const hasDarkScheme = /\[data-theme=["']?dark["']?\][^{}]*\{[^{}]*color-scheme:\s*dark/s.test(invalidCss);
  assert.strictEqual(hasDarkScheme, false, 'Missing dark color-scheme correctly detected as false');
});
