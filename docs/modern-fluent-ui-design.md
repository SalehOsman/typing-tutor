# Modern Fluent UI & Architecture Upgrade Design Document
## مدرب الطباعة (Arabic Typing Tutor)

**Date:** 2026-11-06  
**Status:** Approved by User  
**Target Architecture:** Windows 11 Fluent Design + Pure Rust Core + Embedded Webview2 Assets  
**Root Path:** `F:\arabictyping`

---

## 1. Intent & Requirements Summary
Transform the Arabic Typing Tutor application into a modern, production-grade Windows 11 desktop application with:
1. **Complete Rebranding**: Total elimination of "صخر" and "Sakhr" from all user-facing copy, window headers, menus, dialogs, source code, and metadata, standardizing on **«مدرب الطباعة» (Arabic Typing Tutor)**.
2. **Google Fonts Switching**: Bundle high-quality Arabic web fonts (Cairo, Amiri, Almarai, Tajawal) in WOFF2 format with an in-app selector for instantaneous font and size switching.
3. **Modern Fluent Interface & SVG Icons**: Replace the 1990s Win32 menubar with a sleek Windows 11 Fluent navigation header featuring clean SVG vector icons, glassmorphism/acrylic accents, and responsive modal dialogs.
4. **Anatomical Vector Hands & Glowing Fingers**: Replace basic dot indicators with detailed vector SVG illustrations of hands where each finger (خنصر، بنصر، وسطى، سبابة، إبهام) is an articulated, stylable path that lights up and glows when targeted.
5. **Non-Destructive Arabic Text Shaping**: Fix letter disconnection and diacritics detachment by rendering intact text streams with Grapheme Clusters and non-destructive caret positioning.
6. **Embedded Assets & Portability**: Embed all UI files, fonts, and assets into the single executable using `rust-embed` and a custom URI protocol (`app://`), eliminating `CARGO_MANIFEST_DIR` machine dependencies.
7. **Bidirectional IPC & Data Persistence**: Connect Wry IPC to Rust backend so keystrokes, metrics, and finished sessions persist cleanly in `%APPDATA%\ArabicTyping\profile.json`.
8. **Windows 11 One-Click Installer**: Provide an Inno Setup script (`installer.iss`) and a portable zip package for frictionless installation.

---

## 2. Technical Architecture & Components

```mermaid
graph TD
    subgraph Frontend ["Modern Fluent UI Layer (Embedded)"]
        Nav["Fluent Header & SVG Nav (دروس, اختبارات, مقالات, إملاء, حرب الكلمات)"]
        FontSelector["Google Fonts Switcher (Cairo, Amiri, Almarai, Tajawal)"]
        TextStream["Non-Destructive Arabic Text Stream (Cursive Shaping & Tashkeel)"]
        SVGKeyboard["Responsive Keyboard (WCAG AA Contrast + Shift Keys)"]
        SVGHands["Vector SVG Hands (Anatomical Glowing Finger Silhouettes)"]
    end

    subgraph IPCBridge ["IPC & Custom Protocol Handler"]
        CustomProtocol["app:// Protocol (Powered by rust-embed)"]
        IPCHandler["Wry IPC Bridge (JSON Commands & Events)"]
    end

    subgraph RustCore ["Pure Rust Engine (Single Source of Truth)"]
        Engine["TypingSession & Grapheme Iterator"]
        Metrics["Metrics Engine (QPC Monotonic Timer)"]
        ProfileManager["UserProfile Persistence (%APPDATA%\\ArabicTyping\\profile.json)"]
        Curriculum["AssetRegistry (72 Lessons, 80 Articles, 10 Audio Dictations)"]
        Minigame["WordsWarGame Engine"]
    end

    Nav --> IPCHandler
    TextStream --> IPCHandler
    IPCHandler --> Engine
    Engine --> Metrics
    Metrics --> ProfileManager
    CustomProtocol --> Frontend
```

---

## 3. Detailed Component Specifications

### 3.1 Rebranding & Terminology Scrub
- Remove all instances of "صخر" and "Sakhr" across:
  - `Cargo.toml`, `src/**/*.rs`, `tests/**/*.rs`
  - `assets/ui/index.html`, `style.css`, `app.js`
  - Documentation and handoff files
- Unified application title:
  - Arabic: **«مدرب الطباعة»**
  - English: **Arabic Typing Tutor**

### 3.2 Arabic Google Fonts Integration
- Local bundled fonts in `assets/ui/fonts/`:
  - `Cairo` (Modern geometric sans-serif for high legibility)
  - `Amiri` (Traditional Naskh for classical literature and Tashkeel precision)
  - `Almarai` (Clean, balanced UI font)
  - `Tajawal` (Modern Arabic display font)
- UI Control: Modern dropdown in the toolbar with live preview and a font size slider (A- / A+).

### 3.3 Modern Fluent Navigation & SVG Icons
- Header layout:
  - App Logo & Title with Windows 11 Mica/Acrylic styling.
  - Primary tabs with crisp SVG icons:
    - 📖 **الدروس** (Lessons)
    - ⏱️ **الاختبارات** (Speed Tests)
    - 📰 **المقالات** (Articles)
    - 🎧 **الإملاء** (Audio Dictation)
    - 🚀 **حرب الكلمات** (Words War Arcade)
    - 📊 **الإحصائيات** (Statistics & History)
    - ⚙️ **الإعدادات** (Settings & Fonts)
- Clean, non-intrusive floating dialogs and toasts replacing browser `alert()`.

### 3.4 Vector SVG Hands with Glowing Finger Silhouettes
- Instead of circles over a static background:
  - Left Hand SVG with distinct path IDs: `#hand-left-pinky`, `#hand-left-ring`, `#hand-left-middle`, `#hand-left-index`, `#hand-left-thumb`.
  - Right Hand SVG with distinct path IDs: `#hand-right-thumb`, `#hand-right-index`, `#hand-right-middle`, `#hand-right-ring`, `#hand-right-pinky`.
  - Palm base in subtle translucent tone.
  - Active finger transitions smoothly with glowing gradient, elevation, and distinct color accents.
  - Text badge indicating hand and finger name (e.g. "اليد اليمنى - السبابة").

### 3.5 Arabic Text Cursive Preservation
- Text rendering container:
  - Continuous stream without breaking individual characters into disjointed inline boxes.
  - Grapheme cluster-based caret indexing.
  - Proper line-wrapping that never splits words in half.
  - Dedicated Shift key indicators (Left Shift / Right Shift) lighting up when shifted characters are expected.

### 3.6 Rust Embed & IPC Wiring
- `rust-embed` crate added to `Cargo.toml`.
- All web assets compiled directly into the binary.
- Wry registered with `.with_custom_protocol("app", ...)` or embedded resource handler.
- Wry `.with_ipc_handler(...)` handles:
  - `start_session`: loads lesson/text from Rust registry.
  - `key_typed`: passes character/scancode to Rust `TypingSession`.
  - `finish_session`: calculates definitive metrics and appends to `UserProfile`.
  - `get_profile`: returns user stats and lesson progress history.

### 3.7 Windows 11 Packaging
- Inno Setup script `installer.iss`:
  - Output: `ArabicTyping_Setup.exe`.
  - Desktop shortcut + Start Menu shortcut: **مدرب الطباعة**.
  - Auto-detection of WebView2 Runtime.
- Single portable zip `ArabicTyping_Portable.zip` containing `arabictyping.exe`.

---

## 4. Acceptance Criteria & Verification Commands
1. **Rebranding Verification**: Grep search confirms zero occurrences of "صخر" or "Sakhr" in user-facing UI or manifests.
2. **Font Switching**: Changing font in dropdown changes font family across exercise and UI without reload.
3. **SVG Hands**: Targeting characters correctly lights up corresponding finger SVG path on both hands.
4. **Arabic Cursive Shaping**: Text drills render intact connected letters without gaps, and Tashkeel marks align on base letters.
5. **IPC Persistence**: Completing a drill creates or updates `%APPDATA%\ArabicTyping\profile.json`.
6. **Self-Contained Executable**: Executable runs from any directory without requiring the development folder.
7. **Test Suites**: All existing unit and integration tests pass (20/20).
