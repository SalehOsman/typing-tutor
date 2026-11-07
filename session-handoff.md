# Session Handoff - مدرب الطباعة (Arabic Typing Tutor)

## Summary of Accomplishments & Newly Implemented Features

### 1. Comprehensive Settings & Content Hub (شاشة الإعدادات الشاملة وإدارة المحتوى)
- **Dedicated Settings Screen (`#modal-settings`)**:
  - Accessible via the new gear icon button in the header navigation or the trainee dropdown.
  - Multi-tab Fluent interface:
    - **Tab 1: إدارة المتدربين (Trainees Manager)**: View all registered trainees, switch active trainee, and delete trainees with complete record removal and safety invariants (disallowing deletion of the last trainee).
    - **Tab 2: إضافة مقال مخصص (Custom Articles)**: Add custom articles with title, category, and text that instantly integrate into the Articles library with a `✨ [مخصص]` badge.
    - **Tab 3: إضافة إملاء صوتي (Custom Audio Dictation)**: Upload custom audio files (MP3, WAV, OGG) with a 1.5MB size guard and accompanying text, with instant playback in the audio player.
    - **Tab 4: التفضيلات والخيارات (Preferences)**: Keystroke sound selector (Mechanical, Classic Typewriter, Soft Pop, Mute), Pace Ghost Racer visibility toggle, and auto-advance toggle.

### 2. Trainee Complete Deletion & Safety Bounds
- Safe deletion wired via Rust IPC (`{ action: "DeleteUser", payload: { name } }`).
- Deletion removes the learner and all historical records from `%APPDATA%\ArabicTyping\profiles.json`.
- Automatic active user failover to the first remaining learner if the deleted user was currently active.

### 3. Smart Weak-Keys Adaptive Practice (وضع معالجة نقاط الضعف الذكي)
- Tracks mistake frequency for each expected character during typing.
- "🎯 تمرين نقاط الضعف الذكي" button in the Lessons menu and Result Summary modal.
- Analyzes the top 3-5 mistyped keys and dynamically generates an intensive 4-line drill targeting those exact fingers and keys.

### 4. Timed Speed Tests (اختبارات السرعة الموقوتة: 1، 2، 3، 5 دقائق)
- Duration selector pills in the Tests dropdown: `1 دقيقة`, `2 دقيقة`, `3 دقائق`, `5 دقائق`, `مفتوح`.
- Real-time countdown clock in the stats bar.
- Continuous buffer looping: if typist finishes the text before time expires, the text seamlessly loops to allow continuous typing until the timer reaches 00:00.

### 5. Interactive Pace Ghost Racer (سباق الشبح ومؤشر السرعة المستهدفة)
- Real-time pace track bar comparing live Net WPM against the trainee's target WPM.
- Dynamic delta badge: displays `متقدم بـ +X ك/د 🚀` in green or `متأخر بـ -X ك/د ⏱️` in orange.
- 3-second warm-up window to avoid initial 0-WPM negative delta flash.

### 6. Printable & Exportable Achievement Certificate (شهادة إنجاز معتمدة)
- Triggers when a test is passed with Net WPM ≥ Target WPM and Accuracy ≥ 90%.
- Executive ornate certificate design with gold border, watermarked keyboard emblem, verified date, WPM, accuracy, and official seal.
- Direct print action (`printCertificate()`) with `@media print` rules configured to print only the certificate on A4 landscape.

### 7. Programming Symbols & Math Operators Drills (الدروس 13 و 14)
- Added Lesson 13 (الأقواس ورموز البرمجة: `{ } [ ] ( ) < > = + - * /`) and Lesson 14 (الرموز الحسابية والترقيم: `@ # $ % & ~ _ | \ : ; " ' ?`).
- Fully mapped all symbols and English digits in `ARABIC_MAPPINGS` and `ENGLISH_MAPPINGS`, illuminating exact physical keys, fingers, and Shift states.

### 8. Dropdown & Scrollbar Modernization
- Applied ultra-thin 6px Fluent scrollbars (`::-webkit-scrollbar` and `scrollbar-width: thin`) to all dropdowns and modals, eliminating legacy OS arrow scrollbars.

---

## Quality Gate Verification (FEAT-14 Round 1 Fixes)
- **Test Suite**: 23 test suites, 76/76 tests passing (100% green).
- **Binary**: Standalone release executable at `target/release/typing-tutor.exe` (27.2 MB).
- **Data Safety Fixes (FEAT-14 Round 1 / F1-F8)**:
  - F1: Quarantine `fs::rename` failure returns `LoadStatus::QuarantineFailed` and blocks session saves (with exact single-line stderr notice), preventing overwrite of un-quarantined corrupted data.
  - F2: Missing `profiles.json` with valid `profiles.json.bak` returns `LoadStatus::RecoveredFromBakOnly`; subsequent save writes `profiles.json` without overwriting `.bak`.
  - F3 & F4: `isTest` strictly tied to `currentExerciseType === 'test'` without DOM tab fallback; deleted dead `selectDictation` and `selectArticle`.
  - F5: Same-path destination lock test verifies target bytes survive replace failure and no `.tmp` files are left.
  - F6: Added comprehensive tests for TransientIoError with .bak recovery, save rewrite after quarantine, temp .bak cleanup on failure, meaningful disk `load_or_create`, and injected roots asset resolver isolation.
  - F7: Sweeps stale `.profiles.json.tmp.*` and `.profiles.json.bak.tmp.*` files upon load.
  - F8: Legacy same-folder `profile.json` renamed to `profile.json.bak` only if `save_atomic` succeeds.
- **Rebranding Compliance**: Zero occurrences of legacy brand names across all code, UI, installer, and launchers (except migration constants in `src/storage.rs`).

## Quality Gate Verification (FEAT-15 Round 1 Fixes: Task 006)
- **Test Suite**: 26 test suites, 122/122 tests passing (100% green).
- **Node.js Test Suite**: 17/17 unit tests in `tests/js/dictation_core.test.js` passing.
- **Binary**: Standalone release executable at `target/release/typing-tutor.exe` (2.88 MB).
- **FEAT-15 Round 1 Resolutions (Findings 1-12)**:
  - F1: Fixed empty-state button to call `openSettingsModal('dictations')`. Regression tested in `tests/ui_security_tests.rs`.
  - F2: Replaced all unescaped user string interpolations and dynamic inline `onclick` attributes with `escapeHtml` / `textContent` and `data-*` listeners. Added strict app-origin Content-Security-Policy meta tag in `index.html`.
  - F3: Non-quarantining read-only mode for `DictationStore` on transient read I/O errors; quarantine rename failures also set read-only. Read-only mutations return clear 500 JSON errors.
  - F4: Validated `id` (`^[a-z0-9_]+$`) and `file_name` (`^[a-z0-9_]+\.(wav|mp3|ogg|webm)$`) dropping tampered/traversal entries on load.
  - F5: Save index first before deleting audio file from disk; preserves audio file if index save fails.
  - F6: Formatted `created_at` as true ISO 8601 UTC (`YYYY-MM-DDTHH:MM:SSZ`) via shared `current_timestamp_iso`.
  - F7: Formatted all API route errors via `serde_json::json!`; removed redundant CORS headers and OPTIONS preflight branch.
  - F8: Stopped microphone tracks on all exit paths (modal close, stop, reset, auto-stop, constructor/runtime errors); distinguished mic error states; revoked blob preview URLs.
  - F9: Handled permanently rejected legacy migrations (4xx) with non-blocking UI notice and prevented infinite retries; tested `atob` fallback and `legacy_id` dedup.
  - F10: Updated validator to return programmatic error codes mapped in UI; preset training language selector on opening tab.
  - F11: Fixed duplicate display style in preview player container.
  - F12: Updated `tests/js_tests.rs` with `CARGO_MANIFEST_DIR`.

## How to try it

> **IMPORTANT**: Always set `APPDATA` and `LOCALAPPDATA` to an isolated temp folder when running the desktop app to safeguard the real user profile.

1. **Run the Full Test Suite**:
   ```powershell
   cargo test --all-targets
   ```
   All 26 test suites and 122 tests will pass (100% green).

2. **Verify Dictation Store Tests**:
   ```powershell
   cargo test --test dictation_store_tests
   ```
   All 26 tests (read I/O error read-only mode, quarantine failure, traversal validation, delete ordering, ISO 8601 format, and magic-byte detection) will pass.

3. **Verify Protocol Route Tests**:
   ```powershell
   cargo test --test dictation_route_tests
   ```
   All 18 GET/POST/DELETE/audio streaming, read-only 500 error, and CORS-free route tests will pass.

4. **Verify JavaScript Core Unit Tests**:
   ```powershell
   node --test tests/js
   cargo test --test js_tests
   ```
   All 17 Node.js unit tests (escapeHtml, validator error codes, atob fallback, legacy_id dedup, XSS escaping) and the Rust integration wrapper will pass.

5. **Verify UI Security Tests**:
   ```powershell
   cargo test --test ui_security_tests
   ```
   All 2 tests (openSettingsModal handler verification and CSP meta tag) will pass.

5. **Launch Desktop GUI with Isolated Temp Profile & Test Microphone Recording / Upload**:
   ```powershell
   $tempAppDir = Join-Path $env:TEMP ("TypingTutor_TryIt_" + [System.Guid]::NewGuid().ToString())
   New-Item -ItemType Directory -Force -Path $tempAppDir
   $env:APPDATA = $tempAppDir
   $env:LOCALAPPDATA = $tempAppDir
   .\target\release\typing-tutor.exe
   ```
   - **Check Dictations Dropdown**: Click on "الإملاء الصوتي" in the top navigation. Since no dictations exist yet, notice the clean empty placeholder message and the "+ إضافة إملاء صوتي" button.
   - **Add via Microphone Recording**:
     1. Click "+ إضافة إملاء صوتي" (opens Settings -> Dictations tab).
     2. Enter Title (e.g. "تسجيل تجريبي 1") and text (at least 10 characters).
     3. Click "تسجيل من الميكروفون", then click "بدء التسجيل".
     4. Note: On first access, Windows / WebView2 prompts for microphone permission; once granted, the live elapsed timer (`00:01 / 10:00`) starts with a pulsing red recording dot. (If no microphone is connected or permission is denied, an informative Arabic alert appears while keeping the "رفع ملف صوتي" button active).
     5. Click "إيقاف التسجيل". An audio player preview appears allowing instant playback or re-recording.
     6. Click "حفظ الإملاء الصوتي". The audio file is written directly to `$tempAppDir\TypingTutor\dictations\<id>.webm` and registered in `index.json`.
   - **Add via File Upload**:
     1. Switch mode to "رفع ملف صوتي".
     2. Select any MP3, WAV, OGG, or WebM file (up to 20MB), enter title and text, and click "حفظ الإملاء الصوتي".
   - **Practice Dictation**:
     1. Open the "الإملاء الصوتي" dropdown and select your newly saved dictation.
     2. The dictation loads into the typing area with the audio player bar displayed.
     3. Play, pause, and replay work with real-time timer tracking (`00:00 / 01:23`).
   - **Verify File Deletion**:
     1. In Settings -> Dictations tab, click "حذف" next to any entry and confirm.
     2. The item is deleted from the index and the physical audio file is permanently deleted from the disk.

3. **Verify Asset Resolver & Traversal Protection**:
   ```powershell
   cargo test --test asset_resolver_tests
   ```
   All 5 release isolation, percent-decoded traversal rejection, and debug/injected root tests will pass.

4. **Verify Real Session Records & IPC Tests**:
   ```powershell
   cargo test --test ipc_profile_tests
   ```
   All 4 IPC session record tests (real lesson id, test id, null id with number 0) will pass.

5. **Run the Desktop GUI with Isolated Temp Profile**:
   ```powershell
   $tempAppDir = Join-Path $env:TEMP "TypingTutor_TryIt"
   New-Item -ItemType Directory -Force -Path $tempAppDir
   $env:APPDATA = $tempAppDir
   $env:LOCALAPPDATA = $tempAppDir
   .\target\release\typing-tutor.exe
   ```
   - The application starts with an in-memory default profile without writing anything until practice completes.
   - Practicing a lesson saves real `lesson_id` and title to `%APPDATA%\TypingTutor\profiles.json`.
   - Subsequent saves atomically update `profiles.json` and create `profiles.json.bak`.
   - Practicing an article, dictation, or weak-keys drill records the session with its real title and `lesson_id: null` / `number: 0`, leaving lesson curriculum tracking unpolluted.
   - History table displays the real date and title for all exercises.

6. **Test Missing Profiles.json with .bak Fallback (F2)**:
   ```powershell
   # Remove profiles.json, leaving only profiles.json.bak:
   Remove-Item "$tempAppDir\TypingTutor\profiles.json"
   # Launch the app again:
   .\target\release\typing-tutor.exe
   # Notice profiles load seamlessly from .bak (RecoveredFromBakOnly) without overwriting .bak!
   ```

7. **Test Corrupted Profile Recovery (F1)**:
   ```powershell
   # In the temp APPDATA directory, simulate profile corruption:
   Set-Content -Path "$tempAppDir\TypingTutor\profiles.json" -Value "NOT_VALID_JSON"
   # Launch the app again:
   .\target\release\typing-tutor.exe
   # Inspect the directory:
   Get-ChildItem "$tempAppDir\TypingTutor"
   ```
   Notice that `profiles.json.corrupted.<timestamp>` contains the corrupted bytes intact, while the app safely recovers from `profiles.json.bak`!
