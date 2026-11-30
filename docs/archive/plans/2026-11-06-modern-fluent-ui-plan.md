# Modern Fluent UI & Architecture Upgrade Implementation Plan
## مدرب الطباعة (Arabic Typing Tutor)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the Arabic Typing Tutor into a modern, production-grade Windows 11 application with complete rebranding (removing "صخر"), Google Fonts switching (Cairo, Amiri, Almarai, Tajawal), modern Fluent navigation with SVG icons, anatomical vector SVG hands with glowing fingers, non-destructive Arabic cursive shaping, embedded assets via `rust-embed`, bidirectional IPC with profile persistence, and an Inno Setup installer.

**Architecture:** Pure Rust core (TypingSession, Metrics, Profile, WordsWar) hosting an embedded WebView2 desktop frontend powered by `rust-embed` and custom protocol `app://`. UI styled with modern Windows 11 Fluent Design, SVG icons, and vector hand graphics. Single source of truth in Rust with responsive optimistic UI in JS.

**Tech Stack:** Rust 2024, tao 0.37, wry 0.57, rust-embed 8.5, serde/serde_json, Unicode segmentation, HTML5/CSS3/ES6, Google Fonts (WOFF2/TTF), Vector SVG.

**Spec:** `docs/modern-fluent-ui-design.md`

## Global Constraints
- Target OS: Windows 11 (64-bit).
- Zero instances of "صخر" or "Sakhr" in all user-facing strings, headers, titles, dialogs, and code comments.
- Zero network dependencies at runtime: all fonts, icons, lessons, and audio must be embedded or local.
- High accessibility: All keyboard text and legends must meet WCAG AA contrast (>4.5:1).
- Non-destructive Arabic shaping: Letters must remain cursive-connected, Tashkeel must not be displayed on dotted circles, and "لا" (KeyB) must be supported.

## Review Focus
1. Cursive breaking: Words must not split across line wraps or break cursive connections when the caret moves over them.
2. Backspace behavior: When an incorrect key is pressed, Backspace must clear the pending error without deleting the preceding correct character.
3. Multi-codepoint ligature: Pressing `KeyB` on Arabic keyboard layout (`\u0644\u0627` / "لا") must be accepted without being dropped.
4. Portability: Binary must run without crashing when moved away from the development directory `F:\arabictyping`.
5. Font switching: Changing fonts in the dropdown must update the text display instantaneously without resetting the session.

---

### Task 1: Complete Rebranding & "Sakhr" Elimination

**Files:**
- Modify: `assets/ui/index.html`
- Modify: `assets/ui/app.js`
- Modify: `assets/ui/style.css`
- Modify: `src/main.rs`
- Modify: `src/bin/cli.rs`
- Modify: `src/ui/window.rs`
- Test: `tests/rebranding_tests.rs`

**Interfaces:**
- Produces: Clean UI strings and window titles with "مدرب الطباعة" (Arabic Typing Tutor).

- [ ] **Step 1: Write the failing test for rebranding**

```rust
// tests/rebranding_tests.rs
use std::fs;
use std::path::PathBuf;

#[test]
fn test_rebranding_no_sakhr_in_ui() {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let html = fs::read_to_string(manifest.join("assets/ui/index.html")).unwrap();
    let js = fs::read_to_string(manifest.join("assets/ui/app.js")).unwrap();
    let main_rs = fs::read_to_string(manifest.join("src/main.rs")).unwrap();
    let window_rs = fs::read_to_string(manifest.join("src/ui/window.rs")).unwrap();

    assert!(!html.contains("صخر"), "index.html must not contain صخر");
    assert!(!html.contains("Sakhr"), "index.html must not contain Sakhr");
    assert!(!js.contains("صخر"), "app.js must not contain صخر");
    assert!(!js.contains("Sakhr"), "app.js must not contain Sakhr");
    assert!(!main_rs.contains("Sakhr"), "main.rs must not contain Sakhr");
    assert!(!window_rs.contains("صخر"), "window.rs must not contain صخر");
    assert!(html.contains("مدرب الطباعة"), "index.html must contain مدرب الطباعة");
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --test rebranding_tests --manifest-path F:\arabictyping\Cargo.toml`
Expected: FAIL with assertion failure on "صخر" / "Sakhr".

- [ ] **Step 3: Update files to replace all occurrences of صخر and Sakhr**

Replace "مدرب الطباعة صخر - Sakhr Typing Tutor" with "مدرب الطباعة - Arabic Typing Tutor" across all specified files.

- [ ] **Step 4: Run test to verify it passes**

Run: `cargo test --test rebranding_tests --manifest-path F:\arabictyping\Cargo.toml`
Expected: PASS.

---

### Task 2: Google Fonts Integration & Dynamic Font Switcher

**Files:**
- Create: `assets/ui/fonts/` (Cairo, Amiri, Almarai, Tajawal font files)
- Modify: `assets/ui/style.css`
- Modify: `assets/ui/index.html`
- Modify: `assets/ui/app.js`
- Test: `tests/font_assets_tests.rs`

**Interfaces:**
- Produces: CSS `@font-face` rules for `font-cairo`, `font-amiri`, `font-almarai`, `font-tajawal`, and JS `changeFont(fontName)` function.

- [ ] **Step 1: Write test for font assets availability**

```rust
// tests/font_assets_tests.rs
use std::path::PathBuf;

#[test]
fn test_font_assets_exist() {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let fonts_dir = manifest.join("assets/ui/fonts");
    assert!(fonts_dir.exists(), "fonts directory must exist");
    assert!(fonts_dir.join("Cairo-Regular.ttf").exists() || fonts_dir.join("Cairo-Regular.woff2").exists());
    assert!(fonts_dir.join("Amiri-Regular.ttf").exists() || fonts_dir.join("Amiri-Regular.woff2").exists());
    assert!(fonts_dir.join("Almarai-Regular.ttf").exists() || fonts_dir.join("Almarai-Regular.woff2").exists());
    assert!(fonts_dir.join("Tajawal-Regular.ttf").exists() || fonts_dir.join("Tajawal-Regular.woff2").exists());
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --test font_assets_tests --manifest-path F:\arabictyping\Cargo.toml`
Expected: FAIL because fonts directory or files are missing.

- [ ] **Step 3: Download/bundle fonts and configure CSS and HTML font selector**

Acquire fonts into `assets/ui/fonts/` using PowerShell or local stubs:
```powershell
New-Item -ItemType Directory -Force -Path "F:\arabictyping\assets\ui\fonts"
# Download Cairo, Amiri, Almarai, Tajawal
Invoke-WebRequest -Uri "https://github.com/google/fonts/raw/main/ofl/cairo/Cairo[slnt,wght].ttf" -OutFile "F:\arabictyping\assets\ui\fonts\Cairo-Regular.ttf"
Invoke-WebRequest -Uri "https://github.com/google/fonts/raw/main/ofl/amiri/Amiri-Regular.ttf" -OutFile "F:\arabictyping\assets\ui\fonts\Amiri-Regular.ttf"
Invoke-WebRequest -Uri "https://github.com/google/fonts/raw/main/ofl/almarai/Almarai-Regular.ttf" -OutFile "F:\arabictyping\assets\ui\fonts\Almarai-Regular.ttf"
Invoke-WebRequest -Uri "https://github.com/google/fonts/raw/main/ofl/tajawal/Tajawal-Regular.ttf" -OutFile "F:\arabictyping\assets\ui\fonts\Tajawal-Regular.ttf"
```
Declare `@font-face` rules in `style.css`.
Add `<select id="font-family-select">` and font-size zoom buttons (`#btn-font-smaller`, `#btn-font-larger`) in `index.html`.
Wire `changeFont(font)` in `app.js`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cargo test --test font_assets_tests --manifest-path F:\arabictyping\Cargo.toml`
Expected: PASS.

---

### Task 3: Modern Windows 11 Fluent Navigation & SVG Icons

**Files:**
- Modify: `assets/ui/index.html`
- Modify: `assets/ui/style.css`
- Modify: `assets/ui/app.js`
- Test: `tests/ui_fluent_nav_tests.rs`

**Interfaces:**
- Produces: Modern Fluent Header bar with clean SVG icons for Lessons, Tests, Articles, Dictation, Words War, Stats, and Settings. Clean in-app modal dialogs replacing browser `alert()`.

- [ ] **Step 1: Write test for modern Fluent header and SVG icons**

```rust
// tests/ui_fluent_nav_tests.rs
use std::fs;
use std::path::PathBuf;

#[test]
fn test_fluent_nav_and_svg_icons() {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let html = fs::read_to_string(manifest.join("assets/ui/index.html")).unwrap();

    // Verify Win32 '&' markers are removed
    assert!(!html.contains("&ملف"));
    assert!(!html.contains("&دروس"));
    assert!(!html.contains("اختب&ارات"));

    // Verify modern navigation tabs exist
    assert!(html.contains("fluent-nav"));
    assert!(html.contains("nav-tab-lessons"));
    assert!(html.contains("nav-tab-tests"));
    assert!(html.contains("nav-tab-articles"));
    assert!(html.contains("nav-tab-dictation"));
    assert!(html.contains("nav-tab-game"));

    // Verify SVG icons exist
    assert!(html.contains("<svg"));
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --test ui_fluent_nav_tests --manifest-path F:\arabictyping\Cargo.toml`
Expected: FAIL.

- [ ] **Step 3: Implement Fluent header, modern SVG icons, and custom modal dialogs**

Implement `.fluent-nav` with SVG tab buttons in `index.html`. Add modern backdrop-filter blur, card elevations, and custom modal windows in `style.css`. Remove all `&` Win32 markers and replace `alert()` with modern notification banners in `app.js`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cargo test --test ui_fluent_nav_tests --manifest-path F:\arabictyping\Cargo.toml`
Expected: PASS.

---

### Task 4: Vector SVG Hands with Glowing Finger Silhouettes

**Files:**
- Modify: `assets/ui/index.html`
- Modify: `assets/ui/style.css`
- Modify: `assets/ui/app.js`
- Test: `tests/svg_hands_tests.rs`

**Interfaces:**
- Standardized SVG IDs across Spec, HTML, CSS, and JS:
  - Left Hand: `hand-l-pinky`, `hand-l-ring`, `hand-l-middle`, `hand-l-index`, `hand-l-thumb`
  - Right Hand: `hand-r-thumb`, `hand-r-index`, `hand-r-middle`, `hand-r-ring`, `hand-r-pinky`

- [ ] **Step 1: Write test for Vector SVG hands structure**

```rust
// tests/svg_hands_tests.rs
use std::fs;
use std::path::PathBuf;

#[test]
fn test_vector_svg_hands_present() {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let html = fs::read_to_string(manifest.join("assets/ui/index.html")).unwrap();

    assert!(html.contains("svg-hand-left"));
    assert!(html.contains("svg-hand-right"));
    assert!(html.contains("id=\"hand-l-pinky\""));
    assert!(html.contains("id=\"hand-l-ring\""));
    assert!(html.contains("id=\"hand-l-middle\""));
    assert!(html.contains("id=\"hand-l-index\""));
    assert!(html.contains("id=\"hand-l-thumb\""));
    assert!(html.contains("id=\"hand-r-thumb\""));
    assert!(html.contains("id=\"hand-r-index\""));
    assert!(html.contains("id=\"hand-r-middle\""));
    assert!(html.contains("id=\"hand-r-ring\""));
    assert!(html.contains("id=\"hand-r-pinky\""));
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --test svg_hands_tests --manifest-path F:\arabictyping\Cargo.toml`
Expected: FAIL.

- [ ] **Step 3: Implement SVG vector hands with glowing finger paths**

Build anatomical vector SVG hands in `index.html`. Add glowing gradient CSS classes (`.finger-path.active { fill: #3498db; filter: drop-shadow(0 0 8px #2980b9); }`) in `style.css`.
Update `updateVisualGuide()` in `app.js` to target `document.getElementById('hand-' + guide.hand[0] + '-' + guide.finger)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cargo test --test svg_hands_tests --manifest-path F:\arabictyping\Cargo.toml`
Expected: PASS.

---

### Task 5: Arabic Cursive Shaping, Tashkeel & KeyB Handling

**Files:**
- Modify: `assets/ui/index.html`
- Modify: `assets/ui/style.css`
- Modify: `assets/ui/app.js`
- Modify: `src/engine/session.rs`
- Modify: `src/engine/keyboard.rs`
- Test: `tests/typing_engine_tests.rs`

**Interfaces:**
- `TypingSession`:
  - `pub fn has_pending_error(&self) -> bool`
  - `pub fn handle_backspace(&mut self)`: If `self.pending_error`, clears `pending_error = false` and preserves cursor. If `!self.pending_error` and `cursor > 0`, decrements cursor.
  - `pub fn process_input(&mut self, ch: char) -> bool`: Sets `pending_error = true` on mistake.

- [ ] **Step 1: Write test for Backspace typo handling**

```rust
// in tests/typing_engine_tests.rs
use arabictyping::engine::session::TypingSession;

#[test]
fn test_backspace_clears_typo_without_deleting_correct_char() {
    let mut session = TypingSession::new("كمنت");
    // Type first char correctly
    session.process_input('ك');
    assert_eq!(session.cursor(), 1);
    assert_eq!(session.correct_count(), 1);
    assert_eq!(session.error_count(), 0);

    // Type second char wrong
    session.process_input('س'); // Expected 'م'
    assert_eq!(session.cursor(), 1); // Cursor stays at 1
    assert_eq!(session.error_count(), 1);
    assert!(session.has_pending_error());

    // Backspace should clear pending mistake without decrementing cursor
    session.handle_backspace();
    assert_eq!(session.cursor(), 1); // Cursor remains 1
    assert!(!session.has_pending_error());
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --test typing_engine_tests test_backspace_clears_typo --manifest-path F:\arabictyping\Cargo.toml`
Expected: FAIL (`has_pending_error` does not exist).

- [ ] **Step 3: Implement `pending_error` state machine in Rust and KeyB ligature in JS**

In `src/engine/session.rs`, add `pub pending_error: bool`, `has_pending_error()`, and update `handle_backspace()` and `process_input()`.
In `app.js`:
- For `KeyB` ("لا"): decompose and send `'ل'` then `'ا'`.
- Render continuous text stream without character span breakages.
- Add Left/Right Shift keys to the keyboard view with WCAG AA compliant contrast (>4.5:1).

- [ ] **Step 4: Run test to verify it passes**

Run: `cargo test --test typing_engine_tests --manifest-path F:\arabictyping\Cargo.toml`
Expected: PASS.

---

### Task 6: Embedded Assets via `rust-embed` & Portable URI Scheme

**Files:**
- Modify: `Cargo.toml` (add `rust-embed = "8.5"`)
- Create: `src/ui/assets_embed.rs`
- Modify: `src/ui/window.rs`
- Modify: `src/ui/mod.rs`
- Test: `tests/embedded_assets_tests.rs`

**Interfaces:**
- Produces: `Assets::get("index.html")` embedding all files inside binary, custom protocol `app://localhost/` in Wry.

- [ ] **Step 1: Write test for embedded assets retrieval**

```rust
// tests/embedded_assets_tests.rs
use arabictyping::ui::assets_embed::EmbeddedAssets;

#[test]
fn test_embedded_assets_load() {
    let index = EmbeddedAssets::get("index.html");
    assert!(index.is_some(), "index.html must be embedded");
    let css = EmbeddedAssets::get("style.css");
    assert!(css.is_some(), "style.css must be embedded");
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --test embedded_assets_tests --manifest-path F:\arabictyping\Cargo.toml`
Expected: FAIL (module not defined).

- [ ] **Step 3: Implement `EmbeddedAssets` and custom protocol in `window.rs`**

Add `rust-embed = "8.5"` to `Cargo.toml`.
Create `src/ui/assets_embed.rs`:
```rust
use rust_embed::RustEmbed;

#[derive(RustEmbed)]
#[folder = "assets/ui/"]
pub struct EmbeddedAssets;
```
Expose `assets_embed` in `src/ui/mod.rs`.
In `src/ui/window.rs`, configure `with_custom_protocol("app", ...)` serving embedded bytes with proper MIME types.

- [ ] **Step 4: Run test to verify it passes**

Run: `cargo test --test embedded_assets_tests --manifest-path F:\arabictyping\Cargo.toml`
Expected: PASS.

---

### Task 7: Bidirectional IPC & User Profile Persistence

**Files:**
- Create: `src/ui/ipc.rs`
- Modify: `src/ui/mod.rs`
- Modify: `src/ui/window.rs`
- Modify: `assets/ui/app.js`
- Test: `tests/ipc_profile_tests.rs`

**Interfaces:**
- Rust IPC Request/Response protocol:
```rust
#[derive(serde::Deserialize, serde::Serialize, Debug)]
#[serde(tag = "action", content = "payload")]
pub enum IpcRequest {
    GetProfile,
    SaveSessionResult {
        wpm: f64,
        net_wpm: f64,
        accuracy: f64,
        errors: usize,
        duration_seconds: f64,
        is_test: bool,
    },
}

#[derive(serde::Deserialize, serde::Serialize, Debug)]
#[serde(tag = "status", content = "data")]
pub enum IpcResponse {
    Ok(serde_json::Value),
    Error(String),
}
```

- [ ] **Step 1: Write integration test for IPC message parser & profile persistence**

```rust
// tests/ipc_profile_tests.rs
use arabictyping::model::profile::{UserProfile, SessionRecord};
use arabictyping::ui::ipc::{IpcRequest, handle_ipc_message};
use std::env;

#[test]
fn test_ipc_save_session_result() {
    let mut profile = UserProfile::new("User", "arabic", "beginner", 40);
    let request_json = r#"{
        "action": "SaveSessionResult",
        "payload": {
            "wpm": 45.0,
            "net_wpm": 42.0,
            "accuracy": 96.5,
            "errors": 3,
            "duration_seconds": 120.0,
            "is_test": true
        }
    }"#;
    let req: IpcRequest = serde_json::from_str(request_json).unwrap();
    let response = handle_ipc_message(&mut profile, req);
    assert_eq!(profile.history.len(), 1);
    assert_eq!(profile.history[0].net_wpm, 42.0);
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --test ipc_profile_tests --manifest-path F:\arabictyping\Cargo.toml`
Expected: FAIL (module `ipc` not defined).

- [ ] **Step 3: Implement `src/ui/ipc.rs`, wire `with_ipc_handler` in `window.rs`, and connect in `app.js`**

Implement `src/ui/ipc.rs` handling `SaveSessionResult` and `GetProfile`.
Wire Wry `.with_ipc_handler(move |window, req| ...)` in `window.rs`.
In `app.js`: when session completes, call `window.ipc.postMessage(JSON.stringify({ action: "SaveSessionResult", payload: { ... } }))`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cargo test --test ipc_profile_tests --manifest-path F:\arabictyping\Cargo.toml`
Expected: PASS.

---

### Task 8: Windows 11 Inno Setup Installer & Documentation

**Files:**
- Create: `installer.iss`
- Create: `README.md`
- Modify: `session-handoff.md`

- [ ] **Step 1: Create `installer.iss` for Inno Setup**

Define Windows 11 installer configuring Desktop shortcut ("مدرب الطباعة"), Start Menu entry, clean uninstaller, copying `assets/` alongside executable, and WebView2 detection.

- [ ] **Step 2: Create user-facing `README.md`**

Provide installation and quick start guide in Arabic and English with zero developer jargon.

- [ ] **Step 3: Run full verification build and tests**

Run:
```powershell
cargo test --manifest-path F:\arabictyping\Cargo.toml
cargo build --release --manifest-path F:\arabictyping\Cargo.toml
```
Expected: PASS, generating self-contained release executable `target/release/arabictyping.exe`.
