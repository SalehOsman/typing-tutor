# Implementation Plan - FEAT-33: Introductory Onboarding Guide & Connected Syllable Drills for Lesson 00

- **Feature ID**: `FEAT-33`
- **Branch**: `feature/FEAT-33`
- **Objective**: Implement an illustrated, responsive onboarding modal for Lesson 00 displaying proper sitting posture, home-row resting position with tactile bump guidance on index fingers, and three golden typing rules. Enrich Lesson 00 curriculum with connected 2-letter and 3-letter syllable drills (`بت`, `تب`, `ببت`, `تبب` / `fj`, `jf`, `fjj`, `jff`) adhering to Rule 1 and $[60, 180]$ bounds.

---

## Proposed Changes

### 1. Test Suite (TDD)
- **File**: `tests/js/intro_onboarding_guide.test.js`
- Assertions:
  - `#modal-intro-guide` exists in `assets/ui/index.html` with posture, placement, and golden rules cards.
  - SVG vector illustrations for posture and hands are self-contained (zero remote asset dependency).
  - All `intro_guide.*` i18n keys exist in both `assets/ui/i18n/ar.json` and `assets/ui/i18n/en.json`.
  - `#btn-show-intro-guide` exists in toolbar to reopen the guide at any time.
  - `ar-beginner-00.json` contains connected syllables (`بت`, `تب`, `تبب`, `ببت`), length $\ge 80$ and $\le 180$, only `{ب, ت, ' '}`.
  - `en-beginner-00.json` contains connected syllables (`fj`, `jf`, `fjj`, `jff`), length $\ge 80$ and $\le 180$, only `{f, j, ' '}`.

### 2. UI Structure & Markup
- **File**: `assets/ui/index.html`
  - Add `#modal-intro-guide` with 3 illustrated cards:
    - Card 1: Ergonomic posture (upright spine, 90-degree elbows, feet flat, eye level).
    - Card 2: Hand resting placement (fingers curved over home row, index fingers on `F`/`J` - `ب`/`ت` tactile bumps).
    - Card 3: 3 Golden Rules (no looking at keyboard, accuracy before speed, steady rhythm).
  - Add toolbar button `#btn-show-intro-guide` with `data-i18n="intro_guide.btn_open"`.

### 3. Styling
- **File**: `assets/ui/style.css`
  - Define styles for `#modal-intro-guide`, `.intro-guide-grid`, `.intro-guide-card`, `.intro-guide-svg`, badges, and buttons matching light/dark themes.

### 4. Localization
- **Files**: `assets/ui/i18n/ar.json`, `assets/ui/i18n/en.json`
  - Add comprehensive translations under `intro_guide.*`.

### 5. Application Logic
- **File**: `assets/ui/app.js`
  - Wire `openIntroGuideModal()`, `closeIntroGuideModal()`.
  - When `loadLesson(0)` is invoked, display onboarding guide automatically if not previously viewed.
  - Support dismissal via `Space`, `Enter`, or `Escape`.

### 6. Curriculum Enhancement & Bundle Sync
- **Files**:
  - `assets/curriculum/arabic/beginner-00.json`
  - `assets/curriculum/english/beginner-00.json`
  - Update `stages[0].text` with connected syllables.
- Run `node scripts/sync_curriculum_bundle.js`.

---

## Verification Plan
1. Red Test: `node --test tests/js/intro_onboarding_guide.test.js` fails before markup/code.
2. Green Test: passes after implementation.
3. Regression: `node --test tests/js/*.test.js` (all 218+ tests pass).
4. Rust backend: `cargo test --all-targets` (29/29 suites pass).
5. Security: `npx --yes ecc-agentshield scan --path .` (Grade A 100/100).
6. Executable: Standalone `typing-tutor.exe` built and verified.
