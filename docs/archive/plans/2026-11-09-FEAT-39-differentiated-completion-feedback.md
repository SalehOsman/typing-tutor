# FEAT-39 Implementation Plan: Differentiated Completion Feedback & Pedagogical Passing Criteria Transparency

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Provide clear, differentiated completion feedback between passed and unpassed attempts across lessons and tests, ensuring trainees clearly understand the pedagogical distinction between daily lesson accuracy (>= 95%) and official test target speed.

**Architecture:** Integrate criteria transparency across 3 user touchpoints:
1. `modal-add-user`: Informative hint under target WPM explaining lessons vs tests with `aria-describedby`.
2. `#modal-intro-guide`: Golden Rule 2 refinement reinforcing accuracy first (>= 95%) for lessons and target speed for tests.
3. `#modal-summary` & `#exercise-completed-bar`: Type-aware `#summary-status-banner` with Pass/Retry status, auto-focusing Repeat on failure and adapting Enter shortcut to prevent accidental lesson skipping.

**Tech Stack:** JavaScript (ES6), HTML5/CSS3 (Windows 11 Fluent Design), Node.js test runner (`node:test`), Rust backend.

---

## Global Constraints
- **Preserve Isolated Branch**: All work executed strictly on `feature/FEAT-38` (active feature branch).
- **Zero Layout Shift (CLS = 0)**: `#summary-status-banner` statically placed in markup; modal dimensions remain stable across states.
- **BiDi Safety**: All numbers, percentages, and comparison operators (`≥`) enclosed in `<bdi>` tags to prevent Arabic RTL glyph inversion.
- **Strict Accuracy Precision**: Unrounded accuracy < 95.0% must never round up to 95% in failure messages OR in `#summary-acc`. Use `safeAccuracyDisplay`.
- **Accessibility**: Hint linked via `aria-describedby="hint-target-wpm"`; status banner configured with `role="status" aria-live="polite"`.

---

## Exact Localization Dictionary Strings

### Arabic (`assets/ui/i18n/ar.json`):
```json
{
  "users.target_wpm_hint": "الهدف يُحدد معيار النجاح في اختبارات السرعة الرسمية، بينما تتطلب الدروس اليومية تحقيق دقة لا تقل عن <bdi>95%</bdi> للاجتياز.",
  "intro_guide.rule_accuracy": "الدقة أولاً وقبل كل شيء؛ تتطلب الدروس دقة <bdi>≥ 95%</bdi> للاجتياز، بينما تُبنى سرعة الهدف تدريجياً للاختبارات.",
  "summary.status_lesson_passed": "🎉 أحسنت! حققت دقة <bdi>{acc}%</bdi> (المطلوب <bdi>≥ 95%</bdi>). انتقل للدرس التالي.",
  "summary.status_lesson_retry": "🎯 دقة المحاولة <bdi>{acc}%</bdi>. يلزم تحقيق <bdi>95%</bdi> على الأقل لاجتياز الدرس. أعد المحاولة لتثبيت الحركات.",
  "summary.status_test_passed": "🏆 مبروك! اجتزت الاختبار بنجاح: سرعة <bdi>{wpm} ك/د</bdi> ودقة <bdi>{acc}%</bdi>.",
  "summary.status_test_speed_retry": "⚡ دقتك ممتازة (<bdi>{acc}%</bdi>)، لكن سرعتك (<bdi>{wpm} ك/د</bdi>) أقل من الهدف المطلوب (<bdi>{target} ك/د</bdi>). أعد الاختبار لتحقيق السرعة.",
  "summary.status_test_retry": "🎯 لم يتحقق شرط الاختبار (دقة <bdi>≥ 95%</bdi> وسرعة <bdi>≥ {target} ك/د</bdi>). كرر التمرين لرفع الأداء.",
  "completed_bar.retry_msg": "⚠️ انتهى التمرين دون اجتياز شرط الدقة (المطلوب ≥ 95%). اضغط Space أو Enter لإعادة التمرين:"
}
```

### English (`assets/ui/i18n/en.json`):
```json
{
  "users.target_wpm_hint": "Target speed defines passing in official tests, whereas daily lessons require achieving at least <bdi>95%</bdi> accuracy to pass.",
  "intro_guide.rule_accuracy": "Accuracy comes first; lessons require <bdi>≥ 95%</bdi> accuracy to pass, while target speed is mastered for tests.",
  "summary.status_lesson_passed": "🎉 Great job! You achieved <bdi>{acc}%</bdi> accuracy (required <bdi>≥ 95%</bdi>). Proceed to next lesson.",
  "summary.status_lesson_retry": "🎯 Attempt accuracy: <bdi>{acc}%</bdi>. At least <bdi>95%</bdi> is required to pass. Retry to build muscle memory.",
  "summary.status_test_passed": "🏆 Congratulations! Test passed: speed <bdi>{wpm} WPM</bdi> and accuracy <bdi>{acc}%</bdi>.",
  "summary.status_test_speed_retry": "⚡ Excellent accuracy (<bdi>{acc}%</bdi>), but speed (<bdi>{wpm} WPM</bdi>) is below target (<bdi>{target} WPM</bdi>). Retry to hit target speed.",
  "summary.status_test_retry": "🎯 Test criteria not met (<bdi>≥ 95%</bdi> accuracy and <bdi>≥ {target} WPM</bdi>). Retry to boost performance.",
  "completed_bar.retry_msg": "⚠️ Exercise finished below passing accuracy (≥ 95% required). Press Space or Enter to retry:"
}
```

---

## Tasks Breakdown

### Task 1: TDD Unit Test Suite (`tests/js/completion_feedback_criteria.test.js`)
- [ ] Create `tests/js/completion_feedback_criteria.test.js`:
  - Assert `modal-add-user` in `index.html` contains `#hint-target-wpm` with `aria-describedby="hint-target-wpm"` on `#input-target-wpm`.
  - Assert `index.html` contains `#summary-status-banner` inside `#modal-summary .modal-body`.
  - Assert `ar.json` and `en.json` contain all new keys with 100% key parity.
  - Assert `showSummaryModal` sets `#summary-status-banner` with `.status-passed` when acc >= 95% on lessons, and `.status-retry` when acc < 95%.
  - Assert `safeAccuracyDisplay` prevents 94.7% from displaying as 95% on `#summary-acc` and `#summary-status-banner`.
  - Assert `lastExercisePassed` state controls Enter key behavior in `#modal-summary` and `#exercise-completed-bar`.
- [ ] Run test to verify failure on baseline (Red phase).

### Task 2: HTML & Localization Updates
- [ ] In `assets/ui/index.html`:
  - In `modal-add-user` (line 608): add `<p class="form-hint" id="hint-target-wpm" data-i18n="users.target_wpm_hint"></p>` and add `aria-describedby="hint-target-wpm"` to `#input-target-wpm`.
  - In `modal-summary` (line 505): add `<div class="summary-status-banner" id="summary-status-banner" role="status" aria-live="polite" style="display: none;"></div>` directly above `.modal-grid`.
  - In `modal-intro-guide`: update Golden Rule 2 to reference `intro_guide.rule_accuracy`.
- [ ] In `assets/ui/i18n/ar.json` & `en.json`:
  - Insert the 8 exact keys specified above ensuring identical key parity.

### Task 3: JavaScript Core Logic in `assets/ui/app.js`
- [ ] Module-level state: declare `let lastExercisePassed = true;` near line 2560.
- [ ] In `showSummaryModal(elapsedSecs, netWpm, grossWpm, accuracy)` (line 3278):
  - Compute `safeAccuracyDisplay`:
    ```javascript
    const safeAccuracyDisplay = (accuracy < 95.0 && accuracy >= 94.5)
      ? (Math.floor(accuracy * 10) / 10).toFixed(1)
      : formatAccuracyDisplay(accuracy);
    ```
  - Use `safeAccuracyDisplay` for `document.getElementById('summary-acc').textContent = `${safeAccuracyDisplay}%`;`.
  - Evaluate `passed` truthfully using `CertificateCore.isPassingSession`:
    - For lessons: `goal = { accuracy: 95, wpm: null }`.
    - For tests: `goal = { accuracy: 95, wpm: targetWpm }`.
    - `lastExercisePassed = Boolean(passed);`
  - For non-lesson/test types (articles, dictations):
    - Hide `#summary-status-banner` (`style.display = 'none'`).
    - Keep standard Next and Repeat styling.
  - For lessons/tests:
    - Display `#summary-status-banner` (`style.display = 'flex'`).
    - If `passed`:
      - Set banner className: `summary-status-banner status-passed`.
      - Render localized text (`summary.status_lesson_passed` or `summary.status_test_passed`).
      - Style `btn-modal-next` with `btn-primary`, auto-focus `btn-modal-next`.
      - Style `btn-modal-repeat` with `btn-secondary`.
      - Set button badge: `#btn-modal-repeat .kbd-badge` = `Space ␣`, `#btn-modal-next .kbd-badge` = `Enter ↵`.
    - If `!passed`:
      - Set banner className: `summary-status-banner status-retry`.
      - Render localized text:
        - If test with acc >= 95 but wpm < target: `summary.status_test_speed_retry`.
        - If test with acc < 95: `summary.status_test_retry`.
        - If lesson: `summary.status_lesson_retry`.
      - Style `btn-modal-repeat` with `btn-primary`, auto-focus `btn-modal-repeat`.
      - Style `btn-modal-next` with `btn-outline`.
      - Set button badge: `#btn-modal-repeat .kbd-badge` = `Space ␣ / Enter ↵`, `#btn-modal-next .kbd-badge` = ``.
      - Strictly hide `btnCert` (`btn-modal-certificate.style.display = 'none'`).
  - In `setExerciseCompletedUi(completed)`:
    - Update `#lbl-completed-bar-msg`:
      - If `lastExercisePassed`: `t('completed_bar.msg')`.
      - If `!lastExercisePassed`: `t('completed_bar.retry_msg')`.
- [ ] In keyboard listener:
  - In lines 5204–5220 (`#modal-summary` open):
    - If `e.key === 'Enter'`:
      - If `lastExercisePassed`: `goToNextLesson()`.
      - If `!lastExercisePassed`: `repeatCurrentLesson()`.
    - If `e.key === ' ' || e.code === 'Space'`: `repeatCurrentLesson()`.
  - In lines 5294–5307 (`#exercise-completed-bar` open):
    - If `e.key === 'Enter'`:
      - If `lastExercisePassed`: `goToNextLesson()`.
      - If `!lastExercisePassed`: `repeatCurrentLesson()`.

### Task 4: CSS Styles in `assets/ui/style.css`
- [ ] Style `.form-hint`:
  - `font-size: 11.5px; color: var(--text-secondary); margin-top: 4px; line-height: 1.4;`.
- [ ] Style `.summary-status-banner`:
  - `display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 8px; margin-bottom: 12px; font-size: 13px; font-weight: 600; line-height: 1.4;`.
  - `.status-passed`: `background: rgba(16, 124, 65, 0.1); border: 1px solid rgba(16, 124, 65, 0.3); color: var(--correct-color, #107c41);`.
  - `.status-retry`: `background: rgba(216, 59, 1, 0.1); border: 1px solid rgba(216, 59, 1, 0.3); color: var(--error-color, #d83b01);`.
  - Dark mode variants with high-contrast text and glowing subtle borders.

### Task 5: Verification, Security Gate, and Binary Build
- [ ] Run `node --test tests/js/completion_feedback_criteria.test.js`.
- [ ] Run `node --test tests/js/*.test.js` (confirm all 242+ pass).
- [ ] Run `cargo test --all-targets` (confirm 29 suites pass).
- [ ] Run `npx --yes ecc-agentshield scan --path .` (confirm Grade A 100/100).
- [ ] Compile `cargo build --release` and update `./typing-tutor.exe`.
- [ ] Update `feature_list.json` status to `passing` with evidence.
- [ ] Update `progress.md` and `session-handoff.md`.
- [ ] Commit to `feature/FEAT-38`.
