# FEAT-34 Implementation Plan: Introductory Onboarding Guide Visual Enhancement (Ergonomic Posture & Minimalist Touchpoint Badges)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enhance the visual clarity, ergonomics, and aesthetic elegance of the Introductory Onboarding Guide:
1. **Card 1 (Ergonomic Sitting Posture):** Fix geometric alignment so the monitor is on an ergonomic riser with its top edge precisely at eye level, horizontal sightline, forearm and elbow forming an exact 90° right angle, upright supported spine, and feet flat on the floor.
2. **Card 2 (Finger & Home Row Placement):** Replace the clumsy hand/finger outlines with Option 1 (Minimalist Touchpoint Badges & Clean Keyboard Matrix): elegant circular/capsular finger touch badges (Pinky, Ring, Middle, Index ★, Thumbs) over the 11 Arabic 101 Home Row keys (`ش` to `ط`) and Space bar, with glowing tactile bumps on `ب / F` and `ت / J`.
3. **Contrast & Theme Support:** Preserve high-contrast off-white (`#f1f5f9`) titles and text in dark mode (`[data-theme="dark"]`).
4. **Security & CSP Invariant:** Strict zero-remote-origin CSP (0 `http://` or `https://` URLs, no `xmlns="http://..."`).
5. **i18n Parity & Clean Suite:** Ensure all 225 JS tests pass by allowing `item.id === 'intro-card-placement' || id === 'intro-card-placement'` in `findArabicOffenders`.

---

## Global Constraints & Shared Class Contract

- **Zero Remote Origins:** Zero `http://` or `https://` occurrences anywhere in `index.html`.
- **Card 1 Ergonomics Contract:**
  - ViewBox: `0 0 240 160`.
  - Sightline: `<line class="posture-sightline" x1="165" y1="40" x2="95" y2="40" stroke-dasharray="3 3" />` (horizontal at `y=40`).
  - Monitor top edge at `y=40` on riser.
  - Elbow: Upper arm vertical from shoulder (`x=175, y=55`) to elbow (`x=175, y=88`); Forearm horizontal from elbow (`x=175, y=88`) to keyboard (`x=115, y=88`).
  - 90° Badge: `<text class="posture-elbow-badge" x="185" y="93">90°</text>` with right-angle corner marker `<path d="M 167 88 L 167 80 L 175 80" />`.
  - Spine: `<path class="posture-spine" d="M 175 55 L 175 105" />` resting upright against chair backrest.
  - Knee: `90°` bend with flat feet on floor line at `y=145`.
- **Card 2 Minimalist Touchpoint Badges Contract:**
  - ViewBox: `0 0 620 200`.
  - 11 Home Row keys: `ش | س | ي | ب | ل | ا | ت | ن | م | ك | ط` + Space bar.
  - Touchpoint Badges: `<g class="touchpoint-badge">` and `<text class="touchpoint-text">` identifying:
    - Left Hand: `خنصر L4` on `ش`, `بنصر L3` on `س`, `وسطى L2` on `ي`, `سبابة L1 ★` on `ب` (Anchor).
    - Reach: `ل G`, `ا H`.
    - Right Hand: `سبابة R1 ★` on `ت` (Anchor), `وسطى R2` on `ن`, `بنصر R3` on `م`, `خنصر R4` on `ك` (reach to `ط`).
    - Thumbs: `إبهام Thumb` on Space bar.
  - Tactile Bumps: `<line class="tactile-bump">` and `<circle class="tactile-pulse">` on `ب` and `ت`.
  - Clumsy Bézier hand curves (`hand-translucent` paths) are completely removed.
- **Single Source of Truth:** `feature_list.json` must be kept updated with evidence before marking passing.

---

### Task 1: Update Test Suite & i18n Scanner Parity

**Files:**
- Modify: `tests/js/intro_guide_visual_enhancement.test.js`
- Modify: `tests/js/i18n_keys.test.js`

- [ ] **Step 1: Update `tests/js/intro_guide_visual_enhancement.test.js` to assert Card 1 ergonomics & Card 2 touchpoint badges**
  - Verify Card 1 SVG contains `.posture-sightline` with horizontal `y1="40"` and `y2="40"`.
  - Verify Card 1 SVG contains `.posture-elbow-badge` with `90°` text.
  - Verify Card 1 SVG contains upright spine and monitor on stand.
  - Verify Card 2 SVG contains all 11 home row keys (`ش` to `ط`), tactile bumps on `ب` and `ت`, Space bar, and `.touchpoint-badge` elements.
  - Replace the old `hand-translucent` test with a test confirming clumsy freehand hand paths are removed in favor of clean touchpoint badges.
  - Verify dark mode contrast rules in `assets/ui/style.css`.
  - Verify zero `http://` or `https://` in `index.html`.
  - **Terminal command:** `node --test tests/js/intro_guide_visual_enhancement.test.js` (observe failing assertions on Card 1 & Card 2 before implementation).

- [ ] **Step 2: Update `findArabicOffenders` in `tests/js/i18n_keys.test.js`**
  - In `tests/js/i18n_keys.test.js` at line 151 and line 194, update the ignored check to include:
    `item.id === 'keyboard-view' || item.id === 'text-display' || item.id === 'intro-card-placement' || id === 'intro-card-placement'`.
  - **Terminal command:** `node --test tests/js/i18n_keys.test.js` (confirm passes cleanly).

---

### Task 2: Implement Ergonomic Redesign of Card 1 SVG (`assets/ui/index.html`)

**Files:**
- Modify: `assets/ui/index.html` (`#intro-card-posture`)
- Modify: `assets/ui/style.css`

- [ ] **Step 1: Replace Card 1 SVG with accurate ergonomic posture geometry**
  - Calibrated `viewBox="0 0 240 160"`.
  - Monitor on ergonomic stand: top edge aligned at `y=40`, eye level at `y=40`.
  - Horizontal dashed sight line `.posture-sightline` from eye (`x=165, y=40`) to top bezel of monitor (`x=95, y=40`).
  - Upper arm vertical from shoulder (`x=175, y=55`) to elbow (`x=175, y=88`).
  - Forearm horizontal from elbow (`x=175, y=88`) to keyboard (`x=115, y=88`).
  - 90° right-angle indicator badge `.posture-elbow-badge` with `90°` text and corner marker.
  - Ergonomic chair with lumbar backrest supporting upright spine `.posture-spine` (`x=175, y=55` to `y=105`).
  - Thigh horizontal (`y=105`), lower leg vertical down to floor (`y=145`), feet flat on floor.
  - Add CSS classes in `assets/ui/style.css` for `.posture-sightline`, `.posture-elbow-badge`, and `.posture-spine`.
  - **Terminal command:** `node --test tests/js/intro_guide_visual_enhancement.test.js` (Card 1 assertions pass).

---

### Task 3: Implement Minimalist Touchpoint Badges for Card 2 SVG (`assets/ui/index.html`)

**Files:**
- Modify: `assets/ui/index.html` (`#intro-card-placement`)
- Modify: `assets/ui/style.css`

- [ ] **Step 1: Replace Card 2 SVG with Option 1: Minimalist Touchpoint Badges**
  - Calibrated `viewBox="0 0 620 200"`.
  - Keyboard frame housing all 11 keys (`ش س ي ب ل ا ت ن م ك ط`) + Space bar.
  - Clean touchpoint badges above/on each key:
    - Left Hand: `خنصر L4`, `بنصر L3`, `وسطى L2`, `سبابة L1 ★` (Anchor on `ب`).
    - Reach: `ل G`, `ا H`.
    - Right Hand: `سبابة R1 ★` (Anchor on `ت`), `وسطى R2`, `بنصر R3`, `خنصر R4` (Anchor on `ك` with reach to `ط`).
    - Thumbs: `إبهام Thumb` on Space bar.
  - Tactile bump line and accent halo on `ب` and `ت`.
  - Eliminate the old messy Bézier hand paths entirely.
  - Add CSS styling in `assets/ui/style.css` for `.touchpoint-badge`, `.touchpoint-pill`, `.touchpoint-text`, `.touchpoint-anchor`.
  - **Terminal command:** `node --test tests/js/intro_guide_visual_enhancement.test.js` (Card 2 assertions pass).

---

### Task 4: Complete Test Verification, AgentShield Security Scan & Release Build

**Files:**
- Modify: `feature_list.json`
- Modify: `progress.md`
- Modify: `session-handoff.md`

- [ ] **Step 1: Run complete test suite**
  - **Terminal command:** `node --test tests/js/intro_guide_visual_enhancement.test.js`
  - **Terminal command:** `node --test tests/js/*.test.js` (all 225 tests passing)
  - **Terminal command:** `cargo test --all-targets` (all 29 suites passing)
- [ ] **Step 2: Run AgentShield Security Gate**
  - **Terminal command:** `npx --yes ecc-agentshield scan --path .` (Confirm 100/100 Grade A)
- [ ] **Step 3: Build release executable and update records**
  - **Terminal command:** `cargo build --release --target-dir target_build`
  - **Terminal command:** Copy `target_build\release\typing-tutor.exe` to `typing-tutor.exe` and remove `target_build`.
  - Update `feature_list.json` with concrete test output evidence and mark `passing`.
  - Update `progress.md` and `session-handoff.md`.
