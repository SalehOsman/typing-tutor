const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const styleCssPath = path.resolve(__dirname, '../../assets/ui/style.css');
const styleCss = fs.readFileSync(styleCssPath, 'utf8');

/**
 * Explicit documented allow-list of physical direction rules in assets/ui/style.css.
 * Each entry MUST have an architectural / hardware reason.
 */
const PHYSICAL_DIRECTION_ALLOW_LIST = [
  {
    selector: '.key .key-sub',
    property: 'left',
    reason: 'Hardware physical keyboard layout is strictly LTR (FEAT-09/19 invariance)'
  },
  {
    selector: '#text-display',
    property: 'text-align: right',
    reason: 'Exercise text stream direction is dynamically driven by training language'
  },
  {
    selector: '.cert-watermark',
    property: 'left: 50%',
    reason: 'Coordinate centering via transform: translate(-50%, -50%)'
  },
  {
    selector: '.fluent-slider:before',
    property: 'left',
    reason: 'Physical toggle switch thumb positioning'
  }
];

function isAllowListed(selector, propLine) {
  return PHYSICAL_DIRECTION_ALLOW_LIST.some(entry => {
    const selMatches = selector.includes(entry.selector);
    const propMatches = propLine.includes(entry.property);
    return selMatches && propMatches;
  });
}

function scanPhysicalDirectionRules(cssContent) {
  const violations = [];

  // Strip comments but preserve newlines
  const cleanContent = cssContent.replace(/\/\*[\s\S]*?\*\//g, m => '\n'.repeat((m.match(/\n/g) || []).length));
  const rawLines = cssContent.split('\n');
  const cleanLines = cleanContent.split('\n');

  let selectorBuffer = '';
  let inRule = false;
  let currentSelector = '';
  const physicalRegex = /(margin-(?:left|right)|padding-(?:left|right)|border-(?:left|right)(?:-(?:color|width|style))?|text-align\s*:\s*(?:left|right)|\b(?:left|right)\s*:)/i;

  for (let i = 0; i < cleanLines.length; i++) {
    const line = cleanLines[i].trim();
    if (!line) continue;

    if (!inRule) {
      if (line.includes('{')) {
        const parts = line.split('{');
        selectorBuffer += ' ' + parts[0];
        currentSelector = selectorBuffer.replace(/\s+/g, ' ').trim();
        selectorBuffer = '';
        inRule = true;

        // In case property is on the same line as {
        if (parts[1]) {
          const match = physicalRegex.exec(parts[1]);
          if (match && !isAllowListed(currentSelector, parts[1])) {
            violations.push({
              line: i + 1,
              selector: currentSelector,
              property: match[0],
              rawLine: rawLines[i].trim()
            });
          }
        }
      } else {
        selectorBuffer += ' ' + line;
      }
    } else {
      if (line.includes('}')) {
        const parts = line.split('}');
        if (parts[0]) {
          const match = physicalRegex.exec(parts[0]);
          if (match && !isAllowListed(currentSelector, parts[0])) {
            violations.push({
              line: i + 1,
              selector: currentSelector,
              property: match[0],
              rawLine: rawLines[i].trim()
            });
          }
        }
        inRule = false;
        currentSelector = '';
      } else {
        const match = physicalRegex.exec(line);
        if (match && !isAllowListed(currentSelector, line)) {
          violations.push({
            line: i + 1,
            selector: currentSelector,
            property: match[0],
            rawLine: rawLines[i].trim()
          });
        }
      }
    }
  }

  return violations;
}

test('test_style_css_contains_no_unauthorized_physical_direction_rules', () => {
  const violations = scanPhysicalDirectionRules(styleCss);
  assert.strictEqual(
    violations.length,
    0,
    `Found ${violations.length} unauthorized physical direction rules in assets/ui/style.css:\n` +
    violations.map(v => `  L${v.line}: [${v.selector}] -> ${v.rawLine}`).join('\n')
  );
});

test('test_layout_mirror_static_scanner_error_path_detects_injected_physical_rule', () => {
  const fakeCss = `
    .my-box {
      margin-left: 15px;
      padding: 10px;
    }
  `;
  const violations = scanPhysicalDirectionRules(fakeCss);
  assert.strictEqual(violations.length, 1);
  assert.strictEqual(violations[0].selector, '.my-box');
  assert.ok(violations[0].property.includes('margin-left'));
});
