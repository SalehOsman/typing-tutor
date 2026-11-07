# Review: FEAT-17, round 1 of 2

- Task: task-008 (Truthful certificates: lesson, stage, course, test, and achievements certificate)
- Depth: standard, verifying pure certificate logic (`certificate-core.js`), bilingual UI rendering, A4 landscape full-page print layout, authentic embedded WAV audio samples, and cross-layout physical key resolution.
- Reviewer: Maestro Review

## Checks run
| Check | Result |
|---|---|
| Verify command (re-run) | `cargo build --release && cargo test --all-targets`: 27 test suites, 129 passed, 0 failed (including 61 Node.js unit tests in `tests/js`) |
| Diff scope | `assets/ui/certificate-core.js`, `assets/ui/typing-core.js`, `assets/ui/app.js`, `assets/ui/index.html`, `assets/ui/style.css`, `assets/ui/sounds/*.wav`, `src/ui/window.rs`, `tests/**`, state files |
| `maestro testdiff` | none (exit 0; 0 existing tests removed or weakened) |
| Requirement → test mapping | `isPassingSession`, `computeAchievements`, `certificateFor` (`lesson`, `stage`, `course`, `test`, `achievements`), `resolveSummaryCertificateRequests`, Analytics modal `#btn-analytics-certificate` integration, and embedded WAV audio samples verified by 12 unit test suites in `tests/js/certificate_core.test.js` + `tests/embedded_assets_tests.rs` + `tests/ui_integration_tests.rs` (ALL PASS) |
| CSP & URL check | `tests/ui_security_tests.rs` (2/2 PASS) and `tests/ui_api_urls_tests.rs` (2/2 PASS); `certificate-core.js` loaded via standard `<script src="certificate-core.js"></script>` |

## Findings
| # | Severity | Where | Finding | Required change |
|---|---|---|---|---|
| — | — | — | None. All certificate kinds (`lesson`, `stage`, `course`, `test`, `achievements`) report only verified session data without invented grades or unmeasured claims, print cleanly on full A4 landscape, highlight the active character in red, map physical keys across Arabic/English OS layouts, and play embedded WAV keystroke/error/bell samples. | None |

## Verdict
accepted
