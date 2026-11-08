const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const HTML_PATH = path.resolve(__dirname, '../../assets/ui/index.html');
const CSS_PATH = path.resolve(__dirname, '../../assets/ui/style.css');

test('FEAT-34 Task 1: Dark Mode Contrast Polish & Semantic CSS Selectors', () => {
  const css = fs.readFileSync(CSS_PATH, 'utf8');

  // Verify dark theme rules for onboarding modal headings and titles
  assert.ok(
    css.includes('[data-theme="dark"] .intro-card-content h4') ||
    css.includes('.intro-card-content h4'),
    'Should have selector for .intro-card-content h4'
  );

  // Must ensure dark mode explicitly styles h4 and exercise title with high-contrast off-white
  const darkH4Match = css.match(/\[data-theme=["']dark["']\][^{}]*\.intro-card-content h4[\s\S]*?color:\s*([^;]+);/);
  assert.ok(darkH4Match, 'Must define explicit high-contrast color for .intro-card-content h4 in dark mode');
  const h4Color = darkH4Match[1].trim();
  assert.ok(
    h4Color.includes('#f1f5f9') || h4Color.includes('#f0f0f0') || h4Color.includes('#ffffff') || h4Color.includes('var(--text-main)'),
    `Dark mode h4 color must be high-contrast off-white, got: ${h4Color}`
  );

  // Verify dark mode exercise title
  const darkExTitleMatch = css.match(/\[data-theme=["']dark["']\][^{}]*\.exercise-title[\s\S]*?color:\s*([^;]+);/);
  assert.ok(darkExTitleMatch, 'Must define explicit high-contrast color for .exercise-title in dark mode');
  const exTitleColor = darkExTitleMatch[1].trim();
  assert.ok(
    exTitleColor.includes('#f1f5f9') || exTitleColor.includes('#f0f0f0') || exTitleColor.includes('#ffffff') || exTitleColor.includes('var(--text-main)'),
    `Dark mode .exercise-title color must be high-contrast, got: ${exTitleColor}`
  );

  // Verify dark mode guide title
  const darkGuideTitleMatch = css.match(/\[data-theme=["']dark["']\][^{}]*(?:#intro-guide-title|\.intro-guide-header h3)[\s\S]*?color:\s*([^;]+);/);
  assert.ok(darkGuideTitleMatch, 'Must define explicit high-contrast color for #intro-guide-title in dark mode');

  // Verify dark mode card description text contrast
  const darkPMatch = css.match(/\[data-theme=["']dark["']\][^{}]*\.intro-card-content p[\s\S]*?color:\s*([^;]+);/);
  assert.ok(darkPMatch, 'Must define balanced high-legibility color for .intro-card-content p in dark mode');
});

test('FEAT-34 Task 1: Card 1 SVG Ergonomic Posture Alignment (Eye-level & 90-degree Elbow)', () => {
  const html = fs.readFileSync(HTML_PATH, 'utf8');

  // Extract Card 1
  const card1Match = html.match(/<div class=["']intro-card["'] id=["']intro-card-posture["']>([\s\S]*?)<\/div>\s*<!-- Card 2/);
  assert.ok(card1Match, 'Card 1 (#intro-card-posture) must exist in index.html');
  const card1Html = card1Match[1];

  // Sight line must be horizontal from eye level to top edge of monitor (y1=40, y2=40)
  assert.ok(
    card1Html.includes('posture-sightline') || card1Html.includes('sightline'),
    'Card 1 must contain a sightline element (.posture-sightline)'
  );
  assert.ok(
    card1Html.includes('y1="40"') && card1Html.includes('y2="40"'),
    'Sight line must be horizontal at eye level (y1="40" y2="40")'
  );

  // Elbow must have explicit 90° right-angle indicator badge
  assert.ok(
    card1Html.includes('posture-elbow-badge') || card1Html.includes('90°'),
    'Card 1 must feature an explicit 90° indicator badge (.posture-elbow-badge)'
  );

  // Spine must be upright and supported
  assert.ok(
    card1Html.includes('posture-spine') || card1Html.includes('spine'),
    'Card 1 must depict upright spine supported by ergonomic chair'
  );
});

test('FEAT-34 Task 1: Card 2 SVG Minimalist Touchpoint Badges (Option 1) for 11 Home Row Keys', () => {
  const html = fs.readFileSync(HTML_PATH, 'utf8');

  // Extract Card 2
  const card2Match = html.match(/<div class=["']intro-card["'] id=["']intro-card-placement["']>([\s\S]*?)<\/div>\s*<!-- Card 3/);
  assert.ok(card2Match, 'Card 2 (#intro-card-placement) must exist in index.html');
  const card2Html = card2Match[1];

  // Arabic Home Row: ش, س, ي, ب, ل, ا, ت, ن, م, ك, ط (11 keys)
  const requiredArabicKeys = ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط'];
  for (const key of requiredArabicKeys) {
    assert.ok(
      card2Html.includes(key),
      `Card 2 SVG must include Arabic Home Row key "${key}"`
    );
  }

  // Latin counterparts: A, S, D, F, G, H, J, K, L, ;, '
  const requiredLatinKeys = ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'];
  for (const key of requiredLatinKeys) {
    assert.ok(
      card2Html.includes(key),
      `Card 2 SVG must include Latin sub-key "${key}"`
    );
  }

  // Space Bar indicator
  assert.ok(
    card2Html.includes('space-bar') || card2Html.includes('Space') || card2Html.includes('مسافة'),
    'Card 2 SVG must include a clearly depicted Space Bar'
  );

  // Tactile bumps on anchor keys (ب and ت)
  assert.ok(
    card2Html.includes('tactile-bump') || card2Html.includes('tactile-pulse'),
    'Card 2 SVG must include prominent tactile bump indicators on anchor keys'
  );

  // Minimalist Touchpoint Badges: must feature touchpoint badge elements
  assert.ok(
    card2Html.includes('touchpoint-badge'),
    'Card 2 SVG must feature clean touchpoint badges for fingers'
  );

  // Clumsy Bézier freehand hand paths must be removed
  assert.equal(
    card2Html.includes('hand-translucent'),
    false,
    'Clumsy freehand hand paths (.hand-translucent) must be eliminated in favor of clean touchpoint badges'
  );
});

test('FEAT-34 Task 1: Zero Remote Origin CSP Invariant (0 http:// or https:// in index.html)', () => {
  const html = fs.readFileSync(HTML_PATH, 'utf8');
  assert.equal(
    html.includes('http://'),
    false,
    'index.html must not contain any "http://" string (strict CSP compliance)'
  );
  assert.equal(
    html.includes('https://'),
    false,
    'index.html must not contain any "https://" string (strict CSP compliance)'
  );
  assert.equal(
    html.includes('xmlns="http://www.w3.org/2000/svg"'),
    false,
    'Inline SVGs must not include xmlns attribute with http url'
  );
});
