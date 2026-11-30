# Implementation Plan: FEAT-40 Trainee Creation Isolation, Modal Stacking Order & Certificate Accuracy Parity

## Overview
Address 4 tightly coupled UX/consistency defects discovered during live user testing on branch `feature/FEAT-38`:
1. **Modal Stacking Order**: When opening `#modal-add-user` from `#modal-settings`, `#modal-settings` obscured `#modal-add-user` due to matching `z-index: 9999` and DOM order. Raise `#modal-add-user` to `z-index: 10020`.
2. **Plain Text Hint Sanitation**: `users.target_wpm_hint` contained `<bdi>95%</bdi>` which rendered as literal text `<bdi>95%</bdi>` because `[data-i18n]` uses `el.textContent`. Remove HTML tags to render clean plain text.
3. **Trainee Creation State Isolation**: When `submitAddNewUser()` created a new trainee (e.g. "ت تست"), it updated `#user-profile-pill` but failed to invoke full user switching (`switchActiveUser`), leaving the lessons dropdown, resume card, and exercise state populated with the previous trainee's data. Call `switchActiveUser(name)` on creation to guarantee an empty, clean 0/20 state and auto-load lesson 0.
4. **Certificate 95% Accuracy Parity**: Certificate texts (stage, course, achievements) and `isPassingSession` default fallback hardcoded legacy 90%. Align all certificate texts and fallback to 95%.

---

## Tasks

### Task 1: Author Targeted TDD Suite (`tests/js/trainee_creation_and_cert_parity.test.js`)
- Test 1: `users.target_wpm_hint` in `ar.json` and `en.json` contains no raw HTML tags (`<bdi>`, `</bdi>`).
- Test 2: CSS specifies `#modal-add-user` with `z-index` higher than `#modal-settings` (e.g. `>= 10020`).
- Test 3: `submitAddNewUser` triggers full user state re-initialization (`switchActiveUser` called or equivalent dropdown refresh, resume card update, and lesson 0 loading for new profiles).
- Test 4: Certificate text templates in `app.js` display 95% minimum accuracy across stage, course, and achievements certificates.
- Test 5: `isPassingSession` in `certificate-core.js` validates 95% accuracy requirement.

### Task 2: Fix Localization Files (`assets/ui/i18n/ar.json` & `en.json`)
- Sanitize `users.target_wpm_hint` to pure text.

### Task 3: Fix CSS Stacking (`assets/ui/style.css`)
- Add specific `#modal-add-user` rule with `z-index: 10020;`.

### Task 4: Fix `submitAddNewUser` in `assets/ui/app.js`
- Call `switchActiveUser(name)` to cleanly load lesson 0, clear completed badges, and update resume card for the new trainee.

### Task 5: Align Certificate Templates in `assets/ui/app.js` & `assets/ui/certificate-core.js`
- Update stage, course, and achievements certificate text templates to 95%.
- Update `isPassingSession` default accuracy to 95%.

### Task 6: Run Full Verification & Build
- `node --test tests/js/trainee_creation_and_cert_parity.test.js`
- `node --test tests/js/*.test.js`
- `cargo test --all-targets`
- `npx --yes ecc-agentshield scan --path .`
- `cargo build --release` and copy binary to root `typing-tutor.exe`.
