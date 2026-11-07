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

## How to try it

> **IMPORTANT**: Always set `APPDATA` and `LOCALAPPDATA` to an isolated temp folder when running the desktop app to safeguard the real user profile.

1. **Run the Full Test Suite**:
   ```powershell
   cargo test --all-targets
   ```
   All 23 test suites and 76 tests will pass (100% green).

2. **Verify Profile Store & Data Safety Tests**:
   ```powershell
   cargo test --test profile_store_tests
   ```
   All 18 atomic save, backup creation, corrupted quarantine, quarantine failure, stale temp sweeping, and I/O error tests will pass.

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
