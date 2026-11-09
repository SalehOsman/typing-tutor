# Implementation Plan: FEAT-42 Fullscreen Window Launch, Topmost Focus, Inline Intensive Drill & Resume Card Badge Clarification

## Context & Objectives
User requests addressed in this feature:
1. **Application Launch UX (Rust Engine)**:
   - When launched, the application must appear on top / in the foreground above other open windows (currently it opened underneath them).
   - The application must open maximized across the entire screen.
2. **Inline Completed Bar Intensive Action**:
   - In `#exercise-completed-bar`, add `#btn-inline-intensive` (`[🎯 خوض التمرين المكثف]`) so trainees can jump directly into the intensive drill without having to open `#modal-summary`.
3. **Resume Card Next Lesson Badge Clarification**:
   - Remove the misleading `🎯 محاولة سابقة X%` badge from `#resume-next-info` in `#resume-card` to eliminate confusion where trainees thought the ribbon was misreporting their current passing score.

---

## Technical Specifications

### 1. Window Initialization & Focus in Rust (`src/ui/window.rs`)
- In `src/ui/window.rs`:
  - Update `WindowBuilder`:
    ```rust
    let mut window_builder = WindowBuilder::new()
        .with_title("Typing Tutor")
        .with_maximized(true)
        .with_focused(true)
        .with_inner_size(tao::dpi::LogicalSize::new(1240.0, 840.0));
    ```
  - After `let window = match window_builder.build(&event_loop)`:
    ```rust
    Ok(w) => {
        w.set_always_on_top(true);
        w.set_always_on_top(false);
        w.set_focus();
        w
    }
    ```
  - Ensures the desktop window manager elevates the window above other applications upon startup and gives it active keyboard focus.

### 2. Completed Bar HTML & Localization (`assets/ui/index.html` & `assets/ui/app.js`)
- In `assets/ui/index.html`:
  - Inside `#exercise-completed-bar .completed-bar-actions`:
    ```html
    <button type="button" class="btn btn-outline btn-sm" id="btn-inline-intensive" style="display: none;" title="تمرين شامل ومكثف على نفس الحروف لتثبيت الذاكرة العضلية" data-i18n-title="summary.btn_intensive_drill_title">
      <span id="lbl-inline-intensive" data-i18n="summary.btn_intensive_drill">🎯 خوض التمرين المكثف</span>
    </button>
    ```
- In `assets/ui/app.js`:
  - In `updateNavLabels()`:
    ```javascript
    const btnInlineIntensive = document.getElementById('btn-inline-intensive');
    if (btnInlineIntensive) {
      btnInlineIntensive.setAttribute('title', t('summary.btn_intensive_drill_title') || 'تمرين شامل ومكثف على نفس الحروف لتثبيت الذاكرة العضلية');
    }
    const lblInlineIntensive = document.getElementById('lbl-inline-intensive');
    if (lblInlineIntensive) {
      lblInlineIntensive.textContent = t('summary.btn_intensive_drill');
    }
    ```
  - In `checkCompletion()`:
    1. Compute `elapsedSecs` and `finalMetrics` (`grossWpm`, `netWpm`, `accuracy`).
    2. Determine passing status:
       ```javascript
       const activeProf = getActiveProfile();
       const currentTargetWpm = (activeProf && typeof activeProf.target_wpm === 'number') ? activeProf.target_wpm : 30;
       const isLessonCheck = currentExerciseType === 'lesson';
       const isTestCheck = currentExerciseType === 'test';
       let evalGoal = null;
       if (isLessonCheck) {
         evalGoal = { accuracy: 95, wpm: null };
       } else if (isTestCheck) {
         evalGoal = { accuracy: 95, wpm: currentTargetWpm };
       }
       const isPassed = (window.CertificateCore && window.CertificateCore.isPassingSession)
         ? window.CertificateCore.isPassingSession({ net_wpm: netWpm, accuracy: accuracy }, currentTargetWpm, evalGoal)
         : (isLessonCheck ? accuracy >= 95 : (netWpm >= currentTargetWpm && accuracy >= 95));
       lastExercisePassed = Boolean(isPassed);
       ```
    3. Call `setExerciseCompletedUi(true);`.
    4. Call `saveSessionResult(elapsedSecs, netWpm, grossWpm, accuracy);`.
    5. Call `showSummaryModal(elapsedSecs, netWpm, grossWpm, accuracy);`.
  - In `setExerciseCompletedUi(completed)`:
    Show `#btn-inline-intensive` if and only if:
    ```javascript
    const btnInlineIntensive = document.getElementById('btn-inline-intensive');
    if (btnInlineIntensive) {
      const showIntensive = isExerciseCompleted &&
        currentExerciseType === 'lesson' &&
        Number(currentLessonId) === 1 &&
        Boolean(lastExercisePassed) &&
        currentLessonMode !== 'intensive';
      btnInlineIntensive.style.display = showIntensive ? 'inline-flex' : 'none';
    }
    ```
  - In `init()` click listeners:
    ```javascript
    bindClick('btn-inline-intensive', () => {
      loadLesson(currentLessonId || 1, 'intensive');
    });
    ```
  - In `setupKeyboardListener` (Section 7, `if (isExerciseCompleted)`):
    ```javascript
    if (isExerciseCompleted) {
      if (document.activeElement && (document.activeElement.tagName === 'BUTTON' || (typeof document.activeElement.closest === 'function' && document.activeElement.closest('button')))) {
        return; // Allow native button click activation on Space / Enter
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        lastExercisePassed ? goToNextLesson() : repeatCurrentLesson();
        return;
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        repeatCurrentLesson();
        return;
      }
      return;
    }
    ```

### 3. Resume Card Next Lesson Badge Clarification (`assets/ui/app.js`)
- In `updateResumeCard(username)`:
  - Remove `attemptBadge` calculation and string interpolation from `nextInfoEl.innerHTML`.
  - Set `nextInfoEl.innerHTML = `<span class="resume-next-title">${baseLabel}</span>`;`.

---

## Verification Plan
1. JS Unit tests in `tests/js/inline_intensive_and_window_launch.test.js`:
   - Checks `#btn-inline-intensive` in `index.html`.
   - Checks `setExerciseCompletedUi` toggling logic and `updateNavLabels` synchronization in `app.js`.
   - Checks keyboard listener yields to button elements.
   - Checks `updateResumeCard` in `app.js` does not append `resume-attempt-badge`.
2. Rust unit tests in `tests/window_launch_tests.rs`:
   - Validates `src/ui/window.rs` source parameters for `with_maximized(true)`, `with_focused(true)`, `set_always_on_top`, and `set_focus`.
3. Full regression suites: `node --test tests/js/*.test.js` and `cargo test --all-targets`.
4. AgentShield security scan: `npx --yes ecc-agentshield scan --path .`.
5. Standalone release binary compilation and test.
