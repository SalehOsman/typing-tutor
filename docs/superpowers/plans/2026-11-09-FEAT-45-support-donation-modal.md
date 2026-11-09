# Implementation Plan: FEAT-45 (In-App Support and Ko-fi Donation Modal with Safe External Browser Launch)

## 1. Overview
Provide trainees with a discreet, dignified option to voluntarily support the project via Ko-fi. The implementation strictly highlights the project's permanent free software commitment (`هذا البرنامج مجاني 100% وسيبقى دائماً مجانياً للجميع`), prevents active typing state machine corruption during modal interaction, and guarantees safe external browser launch outside the desktop WebView without disrupting exercises.

## 2. Architecture & Components

### A. Frontend DOM (`assets/ui/index.html`)
- **Top Navigation Button**:
  - Insert `#btn-support-project` into `.fluent-nav .nav-controls` between `#btn-toggle-theme` and `#btn-settings`.
  - Class: `support-nav-btn`.
  - Content: `<span class="support-icon">☕</span><span class="support-text" data-i18n="header.support_btn">دعم المشروع</span>`.
  - Attributes: `title="دعم وتطوير المشروع ☕"` `data-i18n-title="header.support_title"`.
- **Support Modal Dialog**:
  - Element: `<div class="modal-overlay support-modal" id="modal-support" style="display: none;" role="dialog" aria-modal="true" aria-labelledby="support-modal-title">`.
  - Card: `<div class="modal-card support-card">`.
  - Header: `<h3 id="support-modal-title" data-i18n="support.modal_title">دعم وتطوير المشروع ☕</h3>` + close button `#btn-close-support-modal`.
  - Body:
    - Pledge box: `<div class="support-pledge-box"><span class="support-pledge-badge" data-i18n="support.pledge">🕊️ هذا البرنامج مجاني 100% وسيبقى دائماً مجانياً للجميع</span></div>`.
    - Description paragraph: `<p class="support-desc" data-i18n="support.description">...</p>`.
    - Action link button: `<a id="btn-kofi-link" href="https://ko-fi.com/salehosman" target="_blank" rel="noopener noreferrer" class="btn btn-kofi"><span class="kofi-icon">☕</span> <span data-i18n="support.kofi_cta">ادعمني بفنجان قهوة على Ko-fi</span></a>`.
  - Footer: `<button class="btn btn-secondary" id="btn-close-support-footer" data-i18n="support.close">إغلاق (Esc)</button>`.

### B. Styling (`assets/ui/style.css`)
- `.support-nav-btn`: Compact rounded button with theme-adaptive styling.
- Responsive collapse: `@media (max-width: 900px) { .support-nav-btn .support-text { display: none; } }`.
- `.support-card`: 520px max-width, smooth entrance animation, centered layout.
- `.support-pledge-box`: Dignified callout with subtle green/teal border and background.
- `.btn-kofi`: Signature Ko-fi coral red (`#ff5e5b`), white bold text (15px bold, AA contrast compliant), hover state (`#e04f4c`).

### C. Desktop Wry / WebView2 External URL Interception (`src/ui/window.rs`)
- Add helper `open_external_url(url: &str) -> Result<(), String>` using Windows `ShellExecuteW` (and `open` / `xdg-open` on other platforms) with strict `https://` / `http://` protocol validation.
- Configure `WebViewBuilder` with:
  - `.with_new_window_req_handler`: Intercepts `target="_blank"` clicks, opens external URL in OS default browser, returns `wry::NewWindowResponse::Deny`.
  - `.with_navigation_handler`: Defensively denies any foreign `http://` / `https://` navigations inside the tutor webview, returning `false`.

### D. Modal State, Focus & Keystroke Isolation (`assets/ui/app.js`)
- `openSupportModal()`: Caches `document.activeElement`, shows modal, focuses `#btn-kofi-link`.
- `closeSupportModal()`: Hides modal, restores focus to cached trigger.
- `setupKeyboardListener()`: Intercepts Escape to close `#modal-support` and intercepts all keystrokes while `#modal-support` is displayed to prevent typing state leakage.
- Event bindings for `#btn-support-project`, `#btn-close-support-modal`, `#btn-close-support-footer`, and backdrop click.

### E. Localization (`assets/ui/i18n/ar.json` & `en.json`)
- Add all required keys with complete parity.

## 3. Verification Commands
- `node --test tests/js/support_donation_modal.test.js`
- `node --test tests/js/*.test.js`
- `cargo test --all-targets`
- `npx --yes ecc-agentshield scan --path .`
- Build release binary: `typing-tutor.exe`
