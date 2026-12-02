<div align="center">

🌐 **Language:** [**🇸🇦 العربية**](README.md) &nbsp;|&nbsp; **🇬🇧 English**

<br/>

<img src="assets/ui/app.png" alt="Typing Tutor Logo" width="88" />

# Typing Tutor

**Free, offline, open-source Arabic & English touch-typing tutor for Windows — built with Rust & WebView2 in a modern Fluent UI**

[![GitHub Release](https://img.shields.io/github/v/release/SalehOsman/typing-tutor?display_name=tag&style=flat-square)](https://github.com/SalehOsman/typing-tutor/releases/latest)
[![CI Status](https://img.shields.io/github/actions/workflow/status/SalehOsman/typing-tutor/ci.yml?style=flat-square)](https://github.com/SalehOsman/typing-tutor/actions/workflows/ci.yml)
![Platform](https://img.shields.io/badge/Platform-Windows-0078D4?style=flat-square)
![Built with Rust](https://img.shields.io/badge/Built%20with-Rust-DEA584?style=flat-square)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=flat-square)](LICENSE)

[⬇️ Quick Download](#quick-download) • [📸 Visual Showcase](#visual-showcase) • [✨ Features](#features) • [🛠️ Build & Test](#developers)

</div>

---

<a id="quick-download"></a>

<div align="center">

### ⬇️ Quick Download

| Standard Windows Installer | Portable ZIP Edition |
|---|---|
| Official setup wizard with automatic VC++ 2015–2022 (x64) & WebView2 Runtime installation when needed | Extract anywhere or run straight from a USB drive (`portable.txt` included; requires VC++ Redistributable x64) |
| [**⬇️ Download `TypingTutor-Setup.exe`**](https://github.com/SalehOsman/typing-tutor/releases/latest/download/TypingTutor-Setup.exe) | [**📦 Download `TypingTutor-v1.0.2-Portable.zip`**](https://github.com/SalehOsman/typing-tutor/releases/latest) |

> **100% Free & Offline (`~5 MB`)** — all lessons, Arabic & Latin typefaces, audio samples, and 80 articles live inside one lightweight executable with zero ads or subscriptions.

</div>

---

<a id="visual-showcase"></a>

## 📸 Visual Showcase

<table>
  <tr>
    <th width="50%">🇸🇦 Arabic Interface — Light Theme</th>
    <th width="50%">🇬🇧 English Interface — Dark Theme</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/arabic-lesson-light.png" alt="Typing Tutor Arabic Light Mode Lesson" /></td>
    <td><img src="docs/screenshots/english-lesson-dark.png" alt="Typing Tutor English Dark Mode Lesson" /></td>
  </tr>
  <tr>
    <td align="center"><em>Full Arabic curriculum with crisp connected shaping and live two-hand finger guidance</em></td>
    <td align="center"><em>Instant bilingual UI &amp; dark theme switching with QWERTY finger guidance</em></td>
  </tr>
</table>

<table>
  <tr>
    <th width="34%">🔢 Right-Hand Numpad (19–21)</th>
    <th width="33%">📈 Daily Analytics &amp; Certificates</th>
    <th width="33%">🎮 Words War Arcade Mode</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/numpad-right-hand.png" alt="Right-Hand Numpad Visual Guide" /></td>
    <td><img src="docs/screenshots/analytics-dashboard.png" alt="Daily Analytics and Progress Chart" /></td>
    <td><img src="docs/screenshots/words-war.png" alt="Words War Typing Game Mode" /></td>
  </tr>
  <tr>
    <td align="center"><em>Dedicated right-hand keypad overlay + NumLock warning indicator</em></td>
    <td align="center"><em>Daily net WPM &amp; accuracy trends with printable A4 Portrait certificates</em></td>
    <td align="center"><em>Three difficulty tiers + adaptive curriculum word pools</em></td>
  </tr>
</table>

---

<a id="features"></a>

## ✨ Why Typing Tutor?

| Feature | What You Actually Get |
|---|---|
| ⚡ **Tiny & 100% Offline** | Single `~5 MB` executable built in **Rust** (`tao` / `wry` WebView2 + `rust-embed`) with automatic **Universal Browser Mode** fallback. |
| 📚 **Structured `22` × `5` Curriculum** | `110` Arabic exercises + `110` English exercises = **`220` progressive exercises** across `7` focused units with zero filler. |
| 🔢 **Dedicated Numpad Unit (`19–21`)** | Real right-hand keypad training (`4–6`, `7–9 / 1–3 / 0`, operators) with visual hand mapping, `NumLock` alerts, and laptop fallback. |
| 📝 **Articles, Voice Dictation & Games** | **`80` built-in articles** (`40` AR + `40` EN) + custom articles, AI-voiced dictation studio & mic recording, plus **Words War**. |
| 🏆 **Profiles & `A4 Portrait` Certificates** | Multi-user trainee profiles, daily WPM/accuracy charts, weak-key targeting, and print-ready **A4 Portrait** certificates. |

### Key Highlights

* **Accordion Lesson Navigation:** Single-open accordion menu tracking per-lesson completion (`X/5`), real-time keyboard and two-hand finger overlays, and `95%` accuracy gating per exercise.
* **Assessments & Free Practice:** Bilingual comprehensive curriculum assessments plus timed speed tests (`open`, `1`, `2`, `3`, `5` minutes) and custom user articles.
* **Voice Dictation Studio:** Includes `2` bundled AI-generated dictation tracks (`ar-sample-01.mp3`, `en-sample-01.mp3`), custom audio import (`MP3` / `WAV` / `OGG` / `WebM` / `M4A`), and in-app microphone recording.
* **Bundled Typography & Themes:** Instant font switching across `Cairo`, `Amiri`, `Almarai`, and `Tajawal` with live font scaling and Light/Dark themes.

<details>
<summary><b>⚙️ Windows SmartScreen, Browser Mode, Data Paths &amp; Portable Mode</b></summary>

<br/>

1. **Windows SmartScreen:** Because the binary is not yet signed with a paid Authenticode certificate, Windows may show *"Windows protected your PC"* on first launch. Click **More info** → **Run anyway**, or build directly from source.
2. **Portable ZIP Prerequisite:** On clean Windows systems without Microsoft Visual C++ 2015–2022 Redistributable (x64), install [`vc_redist.x64.exe`](https://aka.ms/vs/17/release/vc_redist.x64.exe) once (`TypingTutor-Setup.exe` checks and installs it automatically).
3. **Universal Browser Mode (`--browser`):** If WebView2 Runtime is unavailable or restricted, Typing Tutor automatically opens in your default browser on localhost (`127.0.0.1`) with per-session token protection. You can also launch browser mode explicitly via:
   ```cmd
   typing-tutor.exe --browser
   ```
4. **Storage &amp; Portable Mode:**
   * **Standard Mode:** User profiles, custom articles, dictations, logs, and browser session state reside in `%APPDATA%\TypingTutor`; WebView2 cache lives in `%LOCALAPPDATA%\TypingTutor\WebView2`.
   * **Portable Mode (`portable.txt`):** Place an empty `portable.txt` file beside `typing-tutor.exe` (automatically bundled inside the Portable ZIP release). All data—`profiles.json`, `dictations/`, `WebView2/`, `typing-tutor.log`, and `.browser_session.json`—stays isolated under `<exe_dir>\data`.

</details>

<a id="developers"></a>

<details>
<summary><b>🛠️ Build from Source &amp; Run Tests</b></summary>

<br/>

Requirements: **Rust (`stable`)** and **Node.js `21+`** (or **Node.js `20+`** via Git Bash on Windows).

```bash
git clone https://github.com/SalehOsman/typing-tutor.git
cd typing-tutor

cargo build --release
cargo test --all-targets
cargo clippy --all-targets -- -D warnings
node --test tests/js/*.test.js
```

</details>

<details>
<summary><b>📄 Licensing &amp; Third-Party Attribution</b></summary>

<br/>

* **Source Code:** [MIT License](LICENSE) — Copyright (c) 2026 Saleh Osman.
* **Bundled Google Fonts (`Almarai`, `Amiri`, `Cairo`, `Tajawal`):** **SIL Open Font License 1.1** ([`assets/ui/fonts/OFL.txt`](assets/ui/fonts/OFL.txt)).
* **Bundled Audio (`assets/ui/sounds/*.wav` &amp; `assets/ui/dictation-samples/*.mp3`):** AI-generated audio assets provided by the project owner (**Saleh Osman**) and dedicated under **CC0 1.0 Universal**. Full details in [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).

</details>
