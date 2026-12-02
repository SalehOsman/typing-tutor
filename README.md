<div align="center">

🌐 **اللغة:** **🇸🇦 العربية** &nbsp;|&nbsp; [**🇬🇧 English**](README.en.md)

<br/>

<img src="assets/ui/app.png" alt="شعار مدرب الطباعة" width="88" />

# مدرب الطباعة — Typing Tutor

**تعلّم الطباعة باللمس باللغتين العربية والإنجليزية مجاناً وبلا إنترنت — تطبيق Windows خفيف وسريع بتصميم Fluent حديث**

[![GitHub Release](https://img.shields.io/github/v/release/SalehOsman/typing-tutor?display_name=tag&style=flat-square)](https://github.com/SalehOsman/typing-tutor/releases/latest)
[![CI Status](https://img.shields.io/github/actions/workflow/status/SalehOsman/typing-tutor/ci.yml?style=flat-square)](https://github.com/SalehOsman/typing-tutor/actions/workflows/ci.yml)
![Platform](https://img.shields.io/badge/Platform-Windows-0078D4?style=flat-square)
![Built with Rust](https://img.shields.io/badge/Built%20with-Rust-DEA584?style=flat-square)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=flat-square)](LICENSE)

[⬇️ التحميل السريع](#quick-download) • [📸 معرض الصور](#visual-showcase) • [✨ المميزات](#features) • [🛠️ للمطورين](#developers)

</div>

---

<a id="quick-download"></a>

<div align="center" dir="rtl">

### ⬇️ التحميل والتجربة الفورية

| النسخة القياسية (مثبّت Windows) | النسخة المحمولة (Portable ZIP) |
|---|---|
| مثبّت رسمي يفحص ويثبّت تلقائياً حزمة VC++ 2015–2022 (x64) وWebView2 عند الحاجة | شغّل التطبيق مباشرة من أي مجلد أو فلاشة (مضمّن معها `portable.txt`؛ يتطلب VC++ Redistributable x64) |
| [**⬇️ تحميل المثبّت `TypingTutor-Setup.exe`**](https://github.com/SalehOsman/typing-tutor/releases/latest/download/TypingTutor-Setup.exe) | [**📦 تحميل النسخة المحمولة `TypingTutor-v1.0.2-Portable.zip`**](https://github.com/SalehOsman/typing-tutor/releases/latest) |

> **100% مجاني ويعمل بلا إنترنت (`~5 MB`)** — كل الدروس والخطوط والصوتيات والمقالات مدمجة داخل ملف واحد دون أي اشتراكات أو إعلانات.

</div>

---

<a id="visual-showcase"></a>

<div dir="rtl">

## 📸 معرض الصور

<table>
  <tr>
    <th width="50%">🇸🇦 الواجهة العربية — الوضع الفاتح</th>
    <th width="50%">🇬🇧 الواجهة الإنجليزية — الوضع الداكن</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/arabic-lesson-light.png" alt="مدرب الطباعة — الواجهة العربية بالوضع الفاتح" /></td>
    <td><img src="docs/screenshots/english-lesson-dark.png" alt="Typing Tutor — الواجهة الإنجليزية بالوضع الداكن" /></td>
  </tr>
  <tr>
    <td align="center"><em>منهج عربي متكامل بتشكيل متصل سليم وتوجيه الأصابع التفاعلي باليدين</em></td>
    <td align="center"><em>تبديل فوري للغة الواجهة والوضع الداكن مع توجيه لوحة QWERTY</em></td>
  </tr>
</table>

<table>
  <tr>
    <th width="34%">🔢 لوحة الأرقام الجانبية (19–21)</th>
    <th width="33%">📈 التحليلات اليومية والشهادات</th>
    <th width="33%">🎮 لعبة حرب الكلمات (Words War)</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/numpad-right-hand.png" alt="توجيه اليد اليمنى للوحة الأرقام الجانبية" /></td>
    <td><img src="docs/screenshots/analytics-dashboard.png" alt="لوحة التحليلات اليومية والشهادات" /></td>
    <td><img src="docs/screenshots/words-war.png" alt="وضع لعبة حرب الكلمات" /></td>
  </tr>
  <tr>
    <td align="center"><em>دليل مرئي خاص باليد اليمنى + تنبيه NumLock</em></td>
    <td align="center"><em>متابعة السرعة والدقة يومياً وإصدار شهادات A4 Portrait</em></td>
    <td align="center"><em>تحدٍ تفاعلي بثلاثة مستويات لرفع سرعة البديهة</em></td>
  </tr>
</table>

</div>

---

<a id="features"></a>

<div dir="rtl">

## ✨ لماذا مدرب الطباعة؟

| الميزة | ما تحصل عليه فعلياً |
|---|---|
| ⚡ **خفيف ويعمل بلا إنترنت** | ملف تنفيذي واحد (`~5 MB`) مبني بلغة **Rust** وتقنية **WebView2** مع وضع متصفح بديل مدمج يعمل تلقائياً. |
| 📚 **منهج متكامل (`22` درساً × `5` تمارين)** | `110` تمارين عربية + `110` تمارين إنجليزية = **`220` تمريناً** عبر `7` وحدات متدرّجة دون حشو. |
| 🔢 **وحدة مخصّصة للوحة الأرقام (`19–21`)** | تدريب عملي على مفاتيح الأرقام والعمليات باليد اليمنى مع دعم البديل الكامل لأجهزة اللابتوب. |
| 📝 **مقالات، إملاء مسموع، وألعاب** | **`80` مقالاً** مدمجاً (`40` عربي + `40` إنجليزي) + إملاء صوتي بعينتَين مدمجتَين ورفع ملفات أو تسجيل مباشر + **حرب الكلمات**. |
| 🏆 **تحليلات وشهادات `A4 Portrait`** | تعدد حسابات المتدربين، رسم بياني للسرعة اليومية، تحديد المفاتيح الضعيفة، وشهادات إنجاز جاهزة للطباعة العمودية. |

### أبرز القدرات التفصيلية

* **بنية الدروس التفاعلية**: قائمة دروس بنمط الأكورديون (درس واحد مفتوح دائماً مع تتبع نسبة الإنجاز `X/5`)، وتوجيه بصري لحظي للوحة المفاتيح واليدين، واجتياز كل تمرين بدقة `95%` فأعلى.
* **الاختبارات والتدريب الحر**: اختباران شاملان للمنهج (عربي وإنجليزي)، واختبارات سرعة بمدد متعدّدة (`مفتوح`، `1`، `2`، `3`، `5` دقائق)، مع إمكانية إضافة مقالاتك الخاصة.
* **استوديو الإملاء الصوتي**: عينتان صوتيتان مدمجتان (`ar-sample-01.mp3` و`en-sample-01.mp3`)، مع إمكانية رفع ملفات صوتية مخصّصة (`MP3` / `WAV` / `OGG` / `WebM` / `M4A`) أو التسجيل المباشر بالميكروفون.
* **خطوط عربية واضحة مدمجة**: تبديل فوري بين `Cairo` و`Amiri` و`Almarai` و`Tajawal` مع تحكم كامل في حجم النص والوضع الفاتح والداكن.

<details>
<summary><b>⚙️ إرشادات التشغيل على Windows، تنبيه SmartScreen، والوضع المحمول (portable.txt)</b></summary>

<br/>

1. **تنبيه Windows SmartScreen**: لأن الملف التنفيذي غير موقّع بشهادة تجارية بعد، قد يعرض Windows رسالة *«Windows protected your PC»* عند التشغيل الأول. انقر **معلومات إضافية (`More info`)** ثم **تشغيل على أي حال (`Run anyway`)**.
2. **متطلب التشغيل للنسخة المحمولة (Portable ZIP)**: على أجهزة Windows النظيفة التي لا تحتوي على مكتبة تشغيل Microsoft Visual C++ 2015–2022 (x64)، ثبّت [`vc_redist.x64.exe`](https://aka.ms/vs/17/release/vc_redist.x64.exe) مرة واحدة (بينما يقوم المثبّت `TypingTutor-Setup.exe` بفحصها وتثبيتها تلقائياً).
3. **وضع المتصفح البديل**: إذا تعذّر تشغيل WebView2، يفتح التطبيق تلقائياً في متصفحك الافتراضي على العنوان المحلي (`127.0.0.1`) بحماية رمز الجلسة، أو يمكنك تشغيله مباشرة بالأمر:
   ```cmd
   typing-tutor.exe --browser
   ```
4. **مسارات حفظ البيانات**:
   * **التثبيت القياسي**: تُحفظ ملفات المتدربين والإعدادات والإملاءات في `%APPDATA%\TypingTutor` (`profiles.json`، و`dictations/`، و`typing-tutor.log`، و`.browser_session.json`)، وملفات WebView2 المؤقتة في `%LOCALAPPDATA%\TypingTutor\WebView2`.
   * **الوضع المحمول (`portable.txt`)**: عند وجود ملف باسم `portable.txt` بجانب `typing-tutor.exe` (وهو مضمّن تلقائياً في النسخة المحمولة)، تُحفظ كل البيانات السابقة داخل `<exe_dir>\data` دون المساس بـ `%APPDATA%` أو `%LOCALAPPDATA%`.

</details>

<a id="developers"></a>

<details>
<summary><b>🛠️ للمطورين: البناء من المصدر وتشغيل الاختبارات</b></summary>

<br/>

المتطلبات: **Rust (`stable`)** و**Node.js `21+`** (أو `20+` عبر Git Bash على Windows).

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
<summary><b>📄 التراخيص وحقوق الأصول</b></summary>

<br/>

* **الكود المصدري**: رخصة [MIT](LICENSE) — © 2026 Saleh Osman.
* **الخطوط المدمجة (`Almarai`، `Amiri`، `Cairo`، `Tajawal`)**: خطوط Google Fonts تحت رخصة **SIL Open Font License 1.1** في [`assets/ui/fonts/OFL.txt`](assets/ui/fonts/OFL.txt).
* **الملفات الصوتية (`assets/ui/sounds/*.wav` و`assets/ui/dictation-samples/*.mp3`)**: مولّدة بالذكاء الاصطناعي ومقدّمة من مالك المشروع (**Saleh Osman**) تحت إهداء **CC0 1.0 Universal**. راجع [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).

</details>

</div>
