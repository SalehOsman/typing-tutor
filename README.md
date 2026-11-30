<div dir="rtl">

# مدرب الطباعة — Typing Tutor

[النسخة العربية](#النسخة-العربية) | [English Version](#english-version)

<a id="النسخة-العربية"></a>

**مدرب الطباعة (Typing Tutor)** تطبيق تعليمي مجاني ومفتوح المصدر لسطح مكتب Windows 11 لتعلّم الطباعة باللمس باللغتين **العربية والإنجليزية** بتصميم Fluent حديث، مبني بلغة **Rust** وتقنية **WebView2** مع وضع متصفح مدمج يعمل دون أي اعتماد خارجي.

* المستودع الرسمي: <https://github.com/SalehOsman/typing-tutor>
* الإصدار الحالي: `1.0.0` — الترخيص: `MIT` للكود المصدري

---

## المزايا الرئيسية

* **منهج متكامل من `22` درساً × `5` تمارين لكل لغة (`110` للغة العربية و`110` للإنجليزية = `220` تمريناً):**
  * يغطي `7` وحدات متدرّجة من صف الارتكاز والصف العلوي والسفلي والرموز والأرقام العلوية، وصولاً إلى **وحدة لوحة الأرقام الجانبية لليد اليمنى (Numpad)** في الدروس `19–21` (مع دعم لوحة الأرقام المرئية وتنبيه `NumLock` والبديل الكامل لأجهزة اللابتوب).
  * قائمة دروس بنمط الأكورديون (درس واحد مفتوح دائماً مع نسبة الإنجاز `X/5`) واجتياز كل تمرين بدقة `95%` فأعلى.
* **الاختبارات والمقالات والإملاء والألعاب:**
  * اختباران شاملان للمنهج (عربي وإنجليزي) واختبارات سرعة بمدد زمنية متعدّدة (`مفتوح`، `1`، `2`، `3`، `5` دقائق).
  * **`80` مقالاً مدمجاً** للتدرّب على النصوص الطويلة (عربية وإنجليزية) مع إمكانية إضافة مقالات مخصّصة.
  * **الإملاء المسموع**: عينتان صوتيتان مدمجتان (`ar-sample-01.mp3` و`en-sample-01.mp3`)، مع إمكانية رفع ملفات صوتية مخصّصة (`MP3` / `WAV` / `OGG` / `WebM` / `M4A`) أو التسجيل المباشر بالميكروفون.
  * **لعبة حرب الكلمات (Words War)**: ثلاثة مستويات متدرجة أو كلمات متكيفة مع الدروس.
* **تعدد المتدربين والشهادات والتحليلات:**
  * إدارة عدة حسابات متدربين، ولوحة تحليلات يومية، وتحديد الحروف الأضعف، وشهادات إنجاز قابلة للطباعة بمقاس **`A4 Portrait` (عمودية)**.
  * تبديل فوري بين العربية والإنجليزية، والوضع الفاتح والداكن، و`4` خطوط عربية من Google Fonts (`Cairo`، `Amiri`، `Almarai`، `Tajawal`).

## التثبيت والتشغيل على Windows

1. نزّل المثبّت الرسمي (`TypingTutor-Setup.exe`) أو الحزمة المحمولة (`TypingTutor-v1.0.0-Portable.zip`) من صفحة [Releases](https://github.com/SalehOsman/typing-tutor/releases).
2. **تنبيه Windows SmartScreen**: لأن الملف التنفيذي غير موقّع بشهادة مدفوعة بعد، قد يعرض Windows رسالة «Windows protected your PC» عند التشغيل الأول. انقر **معلومات إضافية (`More info`)** ثم **تشغيل على أي حال (`Run anyway`)**.
3. **وضع المتصفح البديل**: في حال تعذّر تشغيل WebView2 على نظام قديم، يعمل التطبيق تلقائياً في متصفحك، أو يمكنك تشغيله مباشرةً بالأمر:
   ```cmd
   typing-tutor.exe --browser
   ```

## مسارات حفظ البيانات والوضع المحمول (`portable.txt`)

* **التثبيت القياسي (Standard):**
  * ملفات المتدربين والإعدادات والإملاءات والسجلات: `%APPDATA%\TypingTutor`
  * ذاكرة التخزين المؤقت لـ WebView2: `%LOCALAPPDATA%\TypingTutor\WebView2`
* **الوضع المحمول (Portable Mode):**
  * عند وجود ملف باسم `portable.txt` بجانب `typing-tutor.exe` (ويكون مضمّناً تلقائياً في حزمة Portable ZIP)، تُحفظ جميع البيانات (`profiles.json`، و`dictations/`، و`WebView2/`، و`typing-tutor.log`، و`.browser_session.json`) داخل المجلد `<exe_dir>\data` دون المساس بـ `%APPDATA%` أو `%LOCALAPPDATA%`.

## البناء من المصدر وتشغيل الاختبارات

المتطلبات: **Rust (`stable`)** و**Node.js `21+`** (أو `20+` عبر Git Bash على Windows).

```bash
git clone https://github.com/SalehOsman/typing-tutor.git
cd typing-tutor

cargo build --release
cargo test --all-targets
cargo clippy --all-targets -- -D warnings
node --test tests/js/*.test.js
```

## التراخيص وحقوق الأصول

* **الكود المصدري**: مرخّص بموجب رخصة [MIT](LICENSE) — © 2026 Saleh Osman.
* **الخطوط المدمجة (`Almarai`، `Amiri`، `Cairo`، `Tajawal`)**: خطوط Google Fonts بموجب رخصة **SIL Open Font License 1.1** في [`assets/ui/fonts/OFL.txt`](assets/ui/fonts/OFL.txt).
* **الملفات الصوتية (`assets/ui/sounds/*.wav` و`assets/ui/dictation-samples/*.mp3`)**: أصول صوتية مولّدة بالذكاء الاصطناعي ومقدّمة من مالك المشروع (**Saleh Osman**) تحت إهداء **CC0 1.0 Universal**. التفاصيل الكاملة في [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).

</div>

---

<a id="english-version"></a>

# Typing Tutor (مدرب الطباعة)

**Typing Tutor** is a free, open-source Windows 11 desktop application for learning **Arabic and English** touch typing. Built with **Rust** (`tao` / `wry` WebView2) and a Fluent UI frontend, all lessons, fonts, audio assets, and articles are embedded cleanly in a single lightweight executable with automatic **Universal Browser Mode** fallback.

* Repository: <https://github.com/SalehOsman/typing-tutor>
* Current Release: `1.0.0` — License: `MIT`

## Key Highlights

* **22 Lessons × 5 Simplified Exercises per Language (`110` AR + `110` EN = `220` Exercises):**
  * Covers `7` structured units across Home Row, Top Row, Bottom Row, Shift/Punctuation, Top-Row Numbers, and a dedicated **Right-Hand Numeric Keypad (`Numpad`) unit** (`Lessons 19–21`) featuring a visual keypad guide, right-hand finger highlights, `NumLock` warning indicator, and laptop top-row fallback.
  * Single-open Accordion navigation (`X/5` lesson progress badges) with sequential exercise flow and `95%` accuracy pass criteria per exercise.
* **Assessments, Articles, Dictation & Words War:**
  * Bilingual **Comprehensive Curriculum Assessments** plus timed speed tests (`open`, `1`, `2`, `3`, `5` min).
  * **`80` built-in practice articles** (`40` Arabic + `40` English) plus custom article support.
  * **Dictation Mode** with `2` bundled AI-generated audio samples (`ar-sample-01.mp3`, `en-sample-01.mp3`), custom audio upload (`MP3` / `WAV` / `OGG` / `WebM` / `M4A`), and in-app microphone recording.
  * **Words War** game (`3` curated difficulty tiers + adaptive curriculum words).
* **Profiles, Analytics & Printable Certificates:**
  * Multi-user trainee profiles, daily WPM/accuracy analytics charts, weak-key coaching, and **A4 Portrait** (`@page { size: A4 portrait; }`) printable achievement/lesson certificates.

## Installation & Windows SmartScreen Guidance

1. Download either the Windows Installer (`TypingTutor-Setup.exe`) or the Portable archive (`TypingTutor-v1.0.0-Portable.zip`) from [GitHub Releases](https://github.com/SalehOsman/typing-tutor/releases).
2. **Windows SmartScreen:** Because the binary is currently unsigned by a commercial Authenticode certificate, Windows may display *"Windows protected your PC"* on first launch. Click **More info** and then **Run anyway** (or verify source and build locally via `cargo build --release`).
3. **Browser Fallback Mode:** If WebView2 Runtime is missing or blocked, Typing Tutor opens securely in your browser (`http://127.0.0.1:<port>` with per-session token). Force browser mode anytime via:
   ```cmd
   typing-tutor.exe --browser
   ```

## Data Paths & Portable Mode

* **Installed / Default Mode:**
  * Profiles, dictations, logs & browser session info: `%APPDATA%\TypingTutor` (`profiles.json`, `dictations/`, `typing-tutor.log`, `.browser_session.json`)
  * WebView2 cache: `%LOCALAPPDATA%\TypingTutor\WebView2`
* **Portable Mode (`portable.txt`):**
  * Place an empty `portable.txt` file beside `typing-tutor.exe` (included automatically in the Portable ZIP release). All user data, dictations, logs, `.browser_session.json`, and WebView2 cache stay completely isolated under `<exe_dir>\data`, without touching `%APPDATA%` or `%LOCALAPPDATA%`.

## Building & Running Tests

Requirements: **Rust (`stable`)** and **Node.js `21+`** (or **Node.js `20+`** via Git Bash on Windows).

```bash
git clone https://github.com/SalehOsman/typing-tutor.git
cd typing-tutor

cargo build --release
cargo test --all-targets
cargo clippy --all-targets -- -D warnings
node --test tests/js/*.test.js
```

## Licensing & Attribution

* **Source Code:** [MIT License](LICENSE) — Copyright (c) 2026 Saleh Osman.
* **Bundled Google Fonts (`Almarai`, `Amiri`, `Cairo`, `Tajawal`):** **SIL Open Font License 1.1** ([`assets/ui/fonts/OFL.txt`](assets/ui/fonts/OFL.txt)).
* **Bundled Audio (`assets/ui/sounds/*.wav` & `assets/ui/dictation-samples/*.mp3`):** AI-generated audio assets provided by the project owner (**Saleh Osman**) and dedicated under **CC0 1.0 Universal**. See [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md) for full details.
