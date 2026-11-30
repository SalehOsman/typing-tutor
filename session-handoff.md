# Session Handoff — Wave 2 Transport Unification, Browser Persistence & Robustness (`GAP-17` .. `GAP-19`)

## Branch & Implementation Status
- **Git Branch**: `feature/wave2-transport-persistence` (branched from `feature/wave1-critical-fixes` `d6289a7`)
- **Completed Wave**: Wave 2 (`GAP-17`, `GAP-18`, `GAP-19`)
- **Status**: Complete & Verified (`feature_list.json` `GAP-17`..`GAP-19` marked `"passing"`; `GAP-20`..`GAP-25` remain `"not-started"`)
- **Blockers**: None

---

## Summary of Delivered Work

1. **`GAP-17` (`eba99d6`) — Unified `/api/profile` + `/api/ipc` Transport, Windows Rename Retry & Shutdown Flush**:
   - Unified desktop WebView2 and Universal Browser Mode behind `handle_unified_api_request` in [src/ui/ipc.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/ipc.rs), wired in both [src/ui/window.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/window.rs) and [src/ui/browser_server.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/browser_server.rs).
   - Removed legacy one-way `window.ipc.postMessage` (`.with_ipc_handler`) in favor of strict FIFO `fetch('/api/ipc')` in [assets/ui/app.js](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/app.js) with synchronous error propagation to `#save-error-banner`, desktop reload `/api/profile` hydration, and updated test harness in [tests/js/helpers/dom_vm_harness.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/helpers/dom_vm_harness.js).
   - Added bounded Windows sharing-violation `rename_with_retry` backoff (`[15, 30, 60, 120] ms`) in [src/storage.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/storage.rs) across profile, dictation, and storage atomic writes.
   - Added persistence flush hooks for desktop `CloseRequested`/`Destroyed`/`Event::LoopDestroyed` (`WM_ENDSESSION`) and console/shutdown request draining in [src/ui/window.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/window.rs) and [src/ui/browser_server.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/browser_server.rs).
2. **`GAP-18` (`55de4ce`) — Disk-Backed Durable User State & `LOCALAPPDATA` WebView2 Cache Relocation**:
   - Extended [src/model/profile.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/model/profile.rs) and [src/ui/ipc.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/ipc.rs) with validated `CustomArticle`, `AppSettings`, `UserProfile::weak_keys`, and `UserProfile::words_war_high_scores` (`UpdateAppSettings`, `SaveCustomArticle`, `DeleteCustomArticle`, `MigrateCustomArticles`, `UpdateWeakKeys`, `UpdateWordsWarHighScore`).
   - Updated [assets/ui/app.js](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/app.js) to hydrate and persist durable state through `ProfileStore` across ephemeral browser ports (`127.0.0.1:0`), migrate legacy `localStorage` data, and added [tests/js/durable_backend_state.test.js](file:///f:/TypingTutorWorkspace/typing-tutor/tests/js/durable_backend_state.test.js).
   - Added `resolve_webview2_cache_dir` and `resolve_app_storage_paths` in [src/storage.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/storage.rs) (called from [src/ui/window.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/window.rs)) to relocate `WebView2` cache to `%LOCALAPPDATA%\TypingTutor\WebView2` with safe migration while keeping `profiles.json` and `dictations/` in Roaming `%APPDATA%\TypingTutor`.
3. **`GAP-19` (`2da9d9d`) — Server Hardening, `HTTP Range` / `.m4a` / `.bak` & Tab Reactivation Channel**:
   - Bounded concurrency (`MAX_CONCURRENT_CONNECTIONS = 32` with immediate `503`), validated `Content-Length` / rejected `chunked`, enforced `check_request_allowed` before allocation, and applied endpoint caps (`25 MB` dictation uploads, `2 MB` `/api/*`, `64 KB` static) in [src/ui/browser_server.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/browser_server.rs).
   - Added HTTP `Range` (`206 Partial Content`, `416 Range Not Satisfiable`) via `Seek`/`Read::take` in [src/ui/window.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/window.rs) and header/range forwarding in [src/ui/browser_server.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/ui/browser_server.rs).
   - Added `.m4a` ISO BMFF (`ftyp`) support, `index.json.bak` atomic backup/recovery in [src/dictations.rs](file:///f:/TypingTutorWorkspace/typing-tutor/src/dictations.rs), `get_mime_type` updates, and UI/i18n `.m4a` updates ([assets/ui/index.html](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/index.html), [assets/ui/i18n/ar.json](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/i18n/ar.json), [assets/ui/i18n/en.json](file:///f:/TypingTutorWorkspace/typing-tutor/assets/ui/i18n/en.json)).
   - Added local `.browser_session.json` + authenticated `POST /api/activate` tab reactivation (`try_reactivate_browser_session`) replacing the headless browser-mode lockout.

---

## Verification Table (Run After Final Code Edit `2da9d9d`)

| Check / Command | Scope | Result | Status |
|---|---|---|---|
| `node --test tests/js/*.test.js` | All JS test files | `318 passed, 0 failed` (`4517.28ms`) | PASS |
| `cargo test --all-targets` | 32 integration suites + 3 unit harnesses | `199 passed, 0 failed` | PASS |
| `cargo clippy --all-targets` | Rust crate & tests | `0 errors`, 11 pre-existing warnings in `src/` (`0` new) | PASS |
| `cargo build --release` | Release desktop executable | Built cleanly in `1m 48s` | PASS |
| `npx --yes ecc-agentshield scan --path .` | Security & config audit | `Grade A (100/100)`, `0` findings | PASS |

---

## Files Changed (`d6289a7..HEAD`)
- **Production code**: `assets/ui/app.js`, `assets/ui/i18n/ar.json`, `assets/ui/i18n/en.json`, `assets/ui/index.html`, `src/dictations.rs`, `src/model/profile.rs`, `src/storage.rs`, `src/ui/browser_server.rs`, `src/ui/ipc.rs`, `src/ui/window.rs`
- **Tests**: `tests/browser_server_tests.rs`, `tests/dictation_route_tests.rs`, `tests/dictation_store_tests.rs`, `tests/js/durable_backend_state.test.js`, `tests/js/helpers/dom_vm_harness.js`, `tests/js/scripts_load_together.test.js`, `tests/profile_store_tests.rs`, `tests/storage_tests.rs`, `tests/support_url_tests.rs`, `tests/user_ipc_tests.rs`
- **Project state**: `feature_list.json`, `progress.md`, `session-handoff.md`

---

## Next Session Startup Steps (**Wave 3**: `GAP-20` .. `GAP-21`)
1. Obtain user approval to proceed with **Wave 3** (`GAP-20`, `GAP-21`) on an isolated branch from `feature/wave2-transport-persistence`.
2. Follow `feature_list.json` strictly (**One Active Feature at a Time**):
   - **`GAP-20`**: Resolve FEAT-24 round 2 escalated curriculum findings (checker Rule 13 forbidding 5+ consecutive shared words between stages, stage duplication in lessons 02–18 & standard track, AR/EN grammar/sentence rewrites, family-safe vocabulary, preserved `\n` breaks).
   - **`GAP-21`**: Replace orphaned `assets/articles/all_articles.json` with original bilingual practice articles free of untaught diacritics and wire them cleanly into the runtime UI.
