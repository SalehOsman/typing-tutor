# Third-Party Notices & Asset Licenses

**Typing Tutor (مدرب الطباعة)** source code is licensed under the **MIT License**
(see [LICENSE](LICENSE), Copyright (c) 2026 Saleh Osman).

This notice documents the licenses of bundled fonts and audio assets shipped
with Typing Tutor:

---

## 1. Bundled Google Fonts (`assets/ui/fonts/`) — SIL Open Font License 1.1

All bundled Arabic/Latin typefaces originate from Google Fonts and are licensed
under the **SIL Open Font License 1.1** (`OFL-1.1`). The full license text and
upstream copyright notices are included in
[`assets/ui/fonts/OFL.txt`](assets/ui/fonts/OFL.txt):

- **Almarai** (`assets/ui/fonts/Almarai-Regular.ttf`)
  - Copyright 2019 The Almarai Project Authors (<https://github.com/JuergenWillrodt/Almarai>)
  - License: SIL Open Font License 1.1
- **Amiri** (`assets/ui/fonts/Amiri-Regular.ttf`)
  - Copyright 2010-2022 The Amiri Project Authors (<https://github.com/aliftype/amiri>)
  - License: SIL Open Font License 1.1
- **Cairo** (`assets/ui/fonts/Cairo-Regular.ttf`)
  - Copyright 2009 The Cairo Project Authors (<https://github.com/Gue3bara/Cairo>)
  - License: SIL Open Font License 1.1
- **Tajawal** (`assets/ui/fonts/Tajawal-Regular.ttf`)
  - Copyright 2018 Boutros International. (<http://www.boutrosfonts.com>)
  - License: SIL Open Font License 1.1

---

## 2. Bundled Audio Assets — CC0 1.0 Universal

- **Keystroke & UI Sound Effects (`assets/ui/sounds/*.wav`)**
  - Files: `error.wav`, `mechanical.wav`, `mechanical_space.wav`, `soft.wav`,
    `success.wav`, `typewriter.wav`, `typewriter_space.wav`
  - Provenance: AI-generated audio effects provided by the project owner (Saleh Osman)
  - License: **CC0 1.0 Universal** (<https://creativecommons.org/publicdomain/zero/1.0/>)
  - Details: [`assets/ui/sounds/README.md`](assets/ui/sounds/README.md)

- **Dictation Audio Samples (`assets/ui/dictation-samples/*.mp3`)**
  - Files: `ar-sample-01.mp3`, `en-sample-01.mp3`
  - Provenance: AI-generated audio samples provided by the project owner (Saleh Osman)
  - License: **CC0 1.0 Universal** (<https://creativecommons.org/publicdomain/zero/1.0/>)
  - Details: [`assets/ui/dictation-samples/README.md`](assets/ui/dictation-samples/README.md)

---

## 3. Build & Runtime Dependencies

- Direct Rust dependencies declared in [`Cargo.toml`](Cargo.toml) (`tao`, `wry`,
  `serde`, `serde_json`, `rust-embed`, `getrandom`, `winres`) and their transitive
  dependencies locked in `Cargo.lock` carry permissive open-source licenses (`MIT` /
  `Apache-2.0` / `Zlib`).
- JavaScript test suites under [`tests/js/`](tests/js/) use Node.js built-in
  `node:test` and `node:assert` with zero external runtime npm packages.
