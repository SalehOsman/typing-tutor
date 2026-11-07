# Review: FEAT-13, round 1 of 2

- Task: task-001
- Depth: full, because it touches stored user data (profile + WebView2 migration), src/ui/window.rs, Cargo.toml, installer.iss.
- Reviewer: Claude (Maestro)

## Checks run
| Check | Result |
|---|---|
| Verify command (re-run) | `cargo build --release` OK; `cargo test --all-targets` 44 passed, 0 failed |
| Diff scope (`git diff`) | 31 files, all within the brief's scope; no secrets; `.maestro/` only plan + report |
| `maestro testdiff` (removed/weakened tests) | none found (exit 0) |
| Requirement → test mapping | prepare_data_dir rules covered; rename-failure branch, window.rs fallback, copy_dir_all and WebView2 migration untested (finding 6) |
| Mutation score (full review) | not available: cargo-mutants not installed (needs user approval) |
| Held-out tests (full review) | PASS 5/5 |
| Fresh-context code review (full review) | done; findings 1–9 below, finding 1 re-verified by Claude in profile.rs `load_or_create` |
| Security review (when the risk calls for it) | no secrets/network/untrusted input in the change; data-loss risks covered by findings 1–3 |
| How to try it | isolated APPDATA copy + copied exe and legacy WebView2 folder: window title "Typing Tutor", TypingTutor/profiles.json byte-identical to legacy, WebView2 folder migrated, real %APPDATA% untouched (hash unchanged, no TypingTutor created) |

## Findings
| # | Severity | Where | Finding | Required change |
|---|---|---|---|---|
| 1 | blocking | src/ui/window.rs:24-31 + src/model/profile.rs `load_or_create` | When prepare_data_dir fails (legacy file locked by old instance/AV), the app falls back to the empty TypingTutor dir and load_or_create persists an empty store there; on next start the migration is skipped forever and the user's profiles are stranded. | On migration failure, do not persist a default store over a missing/unmigrated profiles.json (keep it in memory until the first real save that happens after a successful load, or skip the initial save), so the next start retries. Test it. |
| 2 | should-fix (fix now) | src/storage.rs:23,38 | `fs::rename` replaces an existing target on Windows; exists()→rename is a TOCTOU window (two instances) and exists() is false on permission errors → overwrite. | Publish without replacing (e.g. `OpenOptions::create_new` on the target, or hard_link + AlreadyExists = success), then remove temp. Test the pre-existing-target race path. |
| 3 | should-fix (fix now) | src/ui/window.rs:36-51, src/storage.rs copy_dir_all | WebView2 copy writes straight into the final dir; a halfway failure leaves a partial folder that blocks retries and may corrupt localStorage. | Copy into a sibling temp dir, rename to `WebView2` only on success, delete temp on failure. Test success (nested) and failure (no final dir). |
| 4 | should-fix (fix now) | src/ui/window.rs:39 | Migration only looks next to the current exe; an installed new build (`{autopf}\TypingTutor`) never sits next to the old `{autopf}\ArabicTyping\arabictyping.exe.WebView2`, so installer users lose theme/custom articles/dictations. | Also probe the old install dirs: `%LOCALAPPDATA%\Programs\ArabicTyping\` and `%ProgramFiles%\ArabicTyping\` (constants with LEGACY in the name). Make the candidate-list logic a testable function. |
| 5 | should-fix (fix now) | src/model/profile.rs:56-60 | Record with neither date_iso nor timestamp is silently accepted with empty date; date_iso-only record gains a timestamp it never had. | Error `missing_field("date_iso")` when both are absent; leave timestamp as stored. Test both. |
| 6 | should-fix (fix now) | tests/storage_tests.rs | "no partial file" test passes without the cleanup code; rename-failure branch, fallback, copy_dir_all, WebView2 migration untested. | Tests per findings 1–5, temp dirs only. |
| 7 | note | tests/storage_tests.rs | Legacy-untouched test checks bytes only; stale `.profiles.json.tmp.<pid>` never cleaned. | Optional: also assert no extra files in ArabicTyping; clean stale temp files at start. |
| 8 | note | tests/rebranding_tests.rs | LEGACY exemption covers any line in storage.rs. | Acceptable. |
| 9 | note | release | Old shortcuts to arabictyping.exe / deleted .bat break; old install not removed (new AppId). | Mention in v1.0.0 release notes (later feature). |

## Verdict
changes-requested
