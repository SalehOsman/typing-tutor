use std::path::PathBuf;

#[test]
fn test_ui_assets_integrity() {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let html_path = manifest_dir.join("assets").join("ui").join("index.html");
    let css_path = manifest_dir.join("assets").join("ui").join("style.css");
    let js_path = manifest_dir.join("assets").join("ui").join("app.js");

    assert!(html_path.exists(), "index.html must exist");
    assert!(css_path.exists(), "style.css must exist");
    assert!(js_path.exists(), "app.js must exist");

    let html_content = std::fs::read_to_string(&html_path).expect("Failed to read index.html");
    assert!(
        html_content.contains("مدرب الطباعة") || html_content.contains("Typing Tutor"),
        "HTML must contain title"
    );
    assert!(html_content.contains("keyboard-view"), "HTML must have keyboard-view");
    assert!(html_content.contains("svg-hand-left"), "HTML must have svg-hand-left");
    assert!(html_content.contains("svg-hand-right"), "HTML must have svg-hand-right");
    assert!(html_content.contains("game-screen"), "HTML must have Words War game-screen");
    assert!(html_content.contains("summary-modal"), "HTML must have summary-modal");

    // Verify 10 anatomical fingers are present
    assert!(html_content.contains("hand-l-pinky"));
    assert!(html_content.contains("hand-l-ring"));
    assert!(html_content.contains("hand-l-middle"));
    assert!(html_content.contains("hand-l-index"));
    assert!(html_content.contains("hand-l-thumb"));
    assert!(html_content.contains("hand-r-thumb"));
    assert!(html_content.contains("hand-r-index"));
    assert!(html_content.contains("hand-r-middle"));
    assert!(html_content.contains("hand-r-ring"));
    assert!(html_content.contains("hand-r-pinky"));

    let js_content = std::fs::read_to_string(&js_path).expect("Failed to read app.js");
    assert!(js_content.contains("ARABIC_MAPPINGS"), "app.js must contain Arabic mappings");
    assert!(js_content.contains("startWordsWar"), "app.js must contain Words War arcade runner");
    assert!(js_content.contains("playSound"), "app.js must contain sound effects synthesizer");
}

#[test]
fn test_ui_typing_core_and_print_styles_integrity() {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let typing_core_path = manifest_dir.join("assets").join("ui").join("typing-core.js");
    let html_path = manifest_dir.join("assets").join("ui").join("index.html");
    let css_path = manifest_dir.join("assets").join("ui").join("style.css");
    let js_path = manifest_dir.join("assets").join("ui").join("app.js");

    assert!(typing_core_path.exists(), "typing-core.js must exist");

    let html_content = std::fs::read_to_string(&html_path).expect("Failed to read index.html");
    assert!(
        html_content.contains("src=\"typing-core.js\""),
        "index.html must load typing-core.js"
    );

    let js_content = std::fs::read_to_string(&js_path).expect("Failed to read app.js");
    assert!(
        js_content.contains("matchKeystroke"),
        "app.js must integrate matchKeystroke"
    );
    assert!(
        js_content.contains("computeSpanUpdates"),
        "app.js must integrate computeSpanUpdates"
    );
    assert!(
        js_content.contains("getKeySoundProfile"),
        "app.js must integrate getKeySoundProfile"
    );
    assert!(
        js_content.contains("key_sound"),
        "app.js must persist key_sound in localStorage"
    );

    let css_content = std::fs::read_to_string(&css_path).expect("Failed to read style.css");
    assert!(
        css_content.contains(".modal-overlay:not(#modal-certificate)"),
        "style.css must isolate modal overlays in print"
    );
    assert!(
        css_content.contains("#modal-certificate"),
        "style.css must show certificate in print"
    );
}

#[test]
fn test_ui_certificate_core_and_truthful_certificates_integrity() {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let cert_core_path = manifest_dir.join("assets").join("ui").join("certificate-core.js");
    let html_path = manifest_dir.join("assets").join("ui").join("index.html");
    let js_path = manifest_dir.join("assets").join("ui").join("app.js");

    assert!(cert_core_path.exists(), "certificate-core.js must exist");

    let html_content = std::fs::read_to_string(&html_path).expect("Failed to read index.html");
    assert!(
        html_content.contains("src=\"certificate-core.js\""),
        "index.html must load certificate-core.js"
    );
    assert!(
        html_content.contains("id=\"btn-analytics-certificate\""),
        "index.html must include achievements certificate button in analytics modal"
    );
    assert!(
        !html_content.contains("ممتاز مع مرتبة الشرف"),
        "index.html must not contain invented fallback grade"
    );
    assert!(
        !html_content.contains("تحكماً تاماً في موضع الأصابع"),
        "index.html must not contain unmeasured claims"
    );

    let js_content = std::fs::read_to_string(&js_path).expect("Failed to read app.js");
    assert!(
        js_content.contains("isPassingSession"),
        "app.js must use isPassingSession"
    );
    assert!(
        js_content.contains("computeAchievements"),
        "app.js must use computeAchievements"
    );
    assert!(
        js_content.contains("certificateFor"),
        "app.js must use certificateFor"
    );
    assert!(
        !js_content.contains("ممتاز مع مرتبة الشرف"),
        "app.js must not contain invented fallback grade"
    );
    assert!(
        !html_content.contains("onclick=\"openCertificateModal({ kind: 'achievements' })\""),
        "btn-analytics-certificate in index.html must not use inline onclick"
    );
    assert!(
        !js_content.contains("currentChars.length !=="),
        "app.js must use currentTextVersion instead of UTF-16 currentChars.length !== currentText.length check"
    );
    assert!(
        js_content.contains("currentTextVersion"),
        "app.js must track currentTextVersion"
    );
    assert!(
        js_content.contains("X-TT-Token") && js_content.contains("/api/bye"),
        "app.js must send X-TT-Token and register /api/bye beacon"
    );
    let typing_core_path = manifest_dir
        .join("assets")
        .join("ui")
        .join("typing-core.js");
    let typing_core_content =
        std::fs::read_to_string(&typing_core_path).expect("Failed to read typing-core.js");
    assert!(
        typing_core_content.contains("createKeyEventCollector")
            && typing_core_content.contains("shouldCollectKeypressForKeydown")
            && typing_core_content.contains("combineCollectedKeypressChars"),
        "typing-core.js must implement the Lam-Alef collector and ligature helpers"
    );
    assert!(
        js_content.contains("createKeyEventCollector"),
        "app.js must drive TypingCore.createKeyEventCollector"
    );

    let sounds_readme = manifest_dir
        .join("assets")
        .join("ui")
        .join("sounds")
        .join("README.md");
    assert!(
        sounds_readme.exists(),
        "assets/ui/sounds/README.md must exist"
    );
    let readme_content =
        std::fs::read_to_string(&sounds_readme).expect("Failed to read sounds/README.md");
    for wav in [
        "error.wav",
        "mechanical.wav",
        "mechanical_space.wav",
        "soft.wav",
        "success.wav",
        "typewriter.wav",
        "typewriter_space.wav",
    ] {
        assert!(
            readme_content.contains(wav),
            "sounds/README.md must list {}",
            wav
        );
    }
    let sounds_lower = readme_content.to_lowercase();
    for required in ["provided by the project owner", "ai-generated", "cc0 1.0"] {
        assert!(
            sounds_lower.contains(required),
            "sounds/README.md must state '{}'",
            required
        );
    }

    let third_party = manifest_dir.join("THIRD_PARTY_LICENSES.md");
    assert!(
        third_party.exists(),
        "THIRD_PARTY_LICENSES.md must exist at repository root"
    );
    let tp_content = std::fs::read_to_string(&third_party)
        .expect("Failed to read THIRD_PARTY_LICENSES.md");
    for required in ["MIT", "SIL Open Font License 1.1", "CC0 1.0", "Saleh Osman", "winres"] {
        assert!(
            tp_content.contains(required),
            "THIRD_PARTY_LICENSES.md must mention '{}'",
            required
        );
    }
    assert!(
        !tp_content.contains("base64"),
        "THIRD_PARTY_LICENSES.md must not list transitive base64 as a direct Cargo.toml dependency"
    );

    let readme = std::fs::read_to_string(manifest_dir.join("README.md"))
        .expect("Failed to read README.md");
    let readme_en_path = manifest_dir.join("README.en.md");
    assert!(
        readme_en_path.is_file(),
        "README.en.md must exist as the separate English documentation page"
    );
    let readme_en =
        std::fs::read_to_string(&readme_en_path).expect("Failed to read README.en.md");

    // Top language switchers: README.md (Arabic default) <-> README.en.md (English)
    let ar_top: String = readme.lines().take(12).collect::<Vec<_>>().join("\n");
    let en_top: String = readme_en.lines().take(12).collect::<Vec<_>>().join("\n");
    assert!(
        ar_top.contains("(README.en.md)"),
        "README.md must place the English switcher link (README.en.md) at the top of the page"
    );
    assert!(
        en_top.contains("(README.md)"),
        "README.en.md must place the Arabic switcher link (README.md) at the top of the page"
    );

    // Ensure Arabic (default) and English pages stay separated cleanly
    for mixed_in_ar in [
        "#english-version",
        "English Version —",
        "Key Highlights",
        "Build from Source",
        "Licensing &amp; Third-Party Attribution",
        "Licensing & Third-Party Attribution",
        "Visual Showcase",
        "Quick Download",
    ] {
        assert!(
            !readme.contains(mixed_in_ar),
            "README.md (Arabic default) must stay separate and not contain English section '{}'",
            mixed_in_ar
        );
    }
    for mixed_in_en in [
        "#النسخة-العربية",
        "النسخة العربية",
        "لماذا مدرب الطباعة",
        "أبرز القدرات التفصيلية",
        "معرض الصور",
        "التحميل والتجربة الفورية",
    ] {
        assert!(
            !readme_en.contains(mixed_in_en),
            "README.en.md (English) must stay separate and not contain Arabic section '{}'",
            mixed_in_en
        );
    }

    for (doc_name, doc) in [("README.md", &readme), ("README.en.md", &readme_en)] {
        for required in [
            "Typing Tutor",
            "22",
            "5",
            "80",
            "A4 Portrait",
            "SmartScreen",
            "%APPDATA%\\TypingTutor",
            "%LOCALAPPDATA%\\TypingTutor\\WebView2",
            "portable.txt",
            "node --test tests/js/*.test.js",
            "WebM",
            "M4A",
        ] {
            assert!(
                doc.contains(required),
                "{} must document '{}'",
                doc_name,
                required
            );
        }
        for stale in ["10 دقائق", "10 min", "النطق الآلي", "text-to-speech"] {
            assert!(
                !doc.contains(stale),
                "{} must not contain inaccurate claim '{}'",
                doc_name,
                stale
            );
        }
    }
    assert!(
        readme.contains("مدرب الطباعة"),
        "README.md must present the Arabic app title مدرب الطباعة"
    );

    let changelog = std::fs::read_to_string(manifest_dir.join("CHANGELOG.md"))
        .expect("Failed to read CHANGELOG.md");
    for required in ["22", "Numpad", "80", "A4 Portrait"] {
        assert!(
            changelog.contains(required),
            "CHANGELOG.md must mention '{}'",
            required
        );
    }
    for stale in ["72 lessons", "A4 Landscape", "two-tier", "10m", "Web Speech"] {
        assert!(
            !changelog.contains(stale),
            "CHANGELOG.md must not contain stale claim '{}'",
            stale
        );
    }

    let archive_specs = manifest_dir.join("docs").join("archive").join("specs");
    let archive_plans = manifest_dir.join("docs").join("archive").join("plans");
    assert!(archive_specs.is_dir(), "docs/archive/specs must exist");
    assert!(archive_plans.is_dir(), "docs/archive/plans must exist");
    for legacy_spec in [
        "curriculum-spec.md",
        "modern-fluent-ui-design.md",
        "multi-user-analytics-design.md",
    ] {
        assert!(
            !manifest_dir.join("docs").join(legacy_spec).exists(),
            "docs/{} should be archived under docs/archive/specs",
            legacy_spec
        );
        assert!(
            archive_specs.join(legacy_spec).exists(),
            "docs/archive/specs/{} must exist",
            legacy_spec
        );
    }
    let plans_dir = manifest_dir.join("docs").join("superpowers").join("plans");
    for entry in std::fs::read_dir(&plans_dir).expect("Failed to read docs/superpowers/plans") {
        let name = entry.unwrap().file_name().to_string_lossy().into_owned();
        assert!(
            name.starts_with("2026-11-30-"),
            "Superseded plan '{}' must be archived under docs/archive/plans/",
            name
        );
    }

    let screenshots = [
        "docs/screenshots/arabic-lesson-light.png",
        "docs/screenshots/english-lesson-dark.png",
        "docs/screenshots/numpad-right-hand.png",
        "docs/screenshots/analytics-dashboard.png",
        "docs/screenshots/words-war.png",
    ];
    for rel in screenshots {
        let p = manifest_dir.join(rel);
        assert!(p.is_file(), "Screenshot '{}' must exist on disk", rel);
        assert!(
            std::fs::metadata(&p).unwrap().len() > 5_000,
            "Screenshot '{}' must be a non-empty rendered PNG",
            rel
        );
        assert!(
            readme.contains(rel),
            "README.md must embed screenshot '{}'",
            rel
        );
        assert!(
            readme_en.contains(rel),
            "README.en.md must embed screenshot '{}'",
            rel
        );
    }
    assert!(
        readme.contains("assets/ui/app.png"),
        "README.md should display hero icon assets/ui/app.png"
    );
    assert!(
        readme_en.contains("assets/ui/app.png"),
        "README.en.md should display hero icon assets/ui/app.png"
    );

    // Ensure no screenshots were accidentally placed in assets/ui/ (which gets rust-embedded).
    let ui_dir = manifest_dir.join("assets").join("ui");
    for entry in std::fs::read_dir(&ui_dir).expect("Failed to read assets/ui") {
        let path = entry.unwrap().path();
        if path.extension().and_then(|e| e.to_str()) == Some("png") {
            assert_eq!(
                path.file_name().and_then(|n| n.to_str()),
                Some("app.png"),
                "Only app.png belongs in assets/ui/; keep screenshots under docs/screenshots/"
            );
        }
    }
}
