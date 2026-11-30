use typing_tutor::model::article::Article;
use typing_tutor::ui::assets_embed::{
    build_curriculum_bundle_json, read_curriculum_value, resolve_curriculum_rel_path,
    ArticleAssets, CurriculumAssets, EmbeddedAssets,
};

#[test]
fn test_embedded_assets_load() {
    let index = EmbeddedAssets::get("index.html");
    assert!(index.is_some(), "index.html must be embedded");
    let css = EmbeddedAssets::get("style.css");
    assert!(css.is_some(), "style.css must be embedded");
    let js = EmbeddedAssets::get("app.js");
    assert!(js.is_some(), "app.js must be embedded");
    let typing_core = EmbeddedAssets::get("typing-core.js");
    assert!(typing_core.is_some(), "typing-core.js must be embedded");
    let cert_core = EmbeddedAssets::get("certificate-core.js");
    assert!(cert_core.is_some(), "certificate-core.js must be embedded");
    let i18n_core = EmbeddedAssets::get("i18n-core.js");
    assert!(i18n_core.is_some(), "i18n-core.js must be embedded");
    let i18n_ar = EmbeddedAssets::get("i18n/ar.json");
    assert!(i18n_ar.is_some(), "i18n/ar.json must be embedded");
    let i18n_en = EmbeddedAssets::get("i18n/en.json");
    assert!(i18n_en.is_some(), "i18n/en.json must be embedded");
    assert!(
        EmbeddedAssets::get("sounds/mechanical.wav").is_some(),
        "sounds/mechanical.wav must be embedded"
    );
    assert!(
        EmbeddedAssets::get("sounds/typewriter.wav").is_some(),
        "sounds/typewriter.wav must be embedded"
    );
    assert!(
        EmbeddedAssets::get("sounds/soft.wav").is_some(),
        "sounds/soft.wav must be embedded"
    );
    assert!(
        EmbeddedAssets::get("sounds/error.wav").is_some(),
        "sounds/error.wav must be embedded"
    );
    assert!(
        EmbeddedAssets::get("sounds/success.wav").is_some(),
        "sounds/success.wav must be embedded"
    );
}

#[test]
fn test_embedded_assets_include_dictation_samples() {
    assert!(
        EmbeddedAssets::get("dictation-samples/samples.json").is_some(),
        "dictation-samples/samples.json must be embedded"
    );
    assert!(
        EmbeddedAssets::get("dictation-samples/ar-sample-01.mp3").is_some(),
        "dictation-samples/ar-sample-01.mp3 must be embedded"
    );
    assert!(
        EmbeddedAssets::get("dictation-samples/en-sample-01.mp3").is_some(),
        "dictation-samples/en-sample-01.mp3 must be embedded"
    );
    let readme = EmbeddedAssets::get("dictation-samples/README.md");
    assert!(
        readme.is_some(),
        "dictation-samples/README.md must be embedded"
    );
    let readme_file = readme.unwrap();
    let readme_text = String::from_utf8_lossy(&readme_file.data);
    let normalized = readme_text.to_lowercase();
    for expected in ["provided by the project owner", "ai-generated", "cc0 1.0"] {
        assert!(
            normalized.contains(expected),
            "dictation-samples/README.md must explicitly state '{}', found: {}",
            expected,
            readme_text.trim()
        );
    }
}

#[test]
fn test_embedded_curriculum_assets() {
    assert!(
        CurriculumAssets::get("arabic/index.json").is_some(),
        "arabic/index.json must be embedded"
    );
    assert!(
        CurriculumAssets::get("english/index.json").is_some(),
        "english/index.json must be embedded"
    );
    // Both Arabic & English V2: 22 lessons (00..=18 beginner, 19..=21 numpad), 5 stages each, no beginner-19
    for lang in ["arabic", "english"] {
        let legacy_19 = format!("{}/beginner-19.json", lang);
        assert!(
            CurriculumAssets::get(&legacy_19).is_none(),
            "{} must be removed in V2 curriculum",
            legacy_19
        );
        let idx_rel = format!("{}/index.json", lang);
        let idx_val: serde_json::Value =
            serde_json::from_slice(&CurriculumAssets::get(&idx_rel).unwrap().data).unwrap();
        assert!(idx_val.get("levels").is_none(), "{} must drop legacy levels wrapper", idx_rel);
        let units = idx_val["units"].as_array().expect("index.json must have top-level units");
        assert_eq!(units.len(), 7, "{} must have 7 units", idx_rel);
        assert_eq!(units[6]["id"].as_str(), Some("numpad"));

        for num in 0..=21 {
            let rel = if num <= 18 {
                format!("{}/beginner-{:02}.json", lang, num)
            } else {
                format!("{}/numpad-{:02}.json", lang, num)
            };
            let asset = CurriculumAssets::get(&rel)
                .unwrap_or_else(|| panic!("{} must be embedded", rel));
            let val: serde_json::Value = serde_json::from_slice(&asset.data)
                .unwrap_or_else(|e| panic!("{} invalid JSON: {}", rel, e));
            assert_eq!(val["order"].as_u64(), Some(num as u64));
            let stages = val["stages"].as_array().expect("stages array required");
            assert_eq!(stages.len(), 5, "{} must have 5 authored stages", rel);
            for st in stages {
                assert_ne!(st["generated"].as_bool(), Some(true), "{} must not have generated stages", rel);
            }
            if lang == "arabic" && num == 1 {
                let stage0 = val["stages"][0]["text"].as_str().unwrap_or("");
                assert!(stage0.contains('ب') && stage0.contains('ت'));
            }
        }

        let test_rel = format!("{}/beginner-test.json", lang);
        let test_asset = CurriculumAssets::get(&test_rel)
            .unwrap_or_else(|| panic!("{} must be embedded", test_rel));
        let test_val: serde_json::Value = serde_json::from_slice(&test_asset.data).unwrap();
        assert!(
            test_val["text"]
                .as_str()
                .map(|s| s.chars().count() >= 300)
                .unwrap_or(false),
            "{} must contain at least 300 chars",
            test_rel
        );
    }

    let bundle_json = build_curriculum_bundle_json(false).expect("bundle builds cleanly");
    let bundle: serde_json::Value = serde_json::from_str(&bundle_json).unwrap();
    assert_eq!(bundle["index"]["arabic"]["language"], "arabic");
    assert_eq!(bundle["index"]["english"]["language"], "english");
}

#[test]
fn test_embedded_articles_single_source_and_clean_schema() {
    assert!(
        EmbeddedAssets::get("articles/all_articles.json").is_none(),
        "articles/all_articles.json must NOT be duplicated in EmbeddedAssets (assets/ui/)"
    );

    let embedded = ArticleAssets::get("all_articles.json")
        .expect("ArticleAssets::get(\"all_articles.json\") must exist");
    let json_text = String::from_utf8(embedded.data.into_owned())
        .expect("all_articles.json must be valid UTF-8");
    let articles: Vec<Article> =
        serde_json::from_str(&json_text).expect("all_articles.json must parse as Vec<Article>");

    assert_eq!(articles.len(), 80, "Expected 40 Arabic + 40 English articles");

    let mut counts = std::collections::BTreeMap::new();
    let mut filenames = std::collections::BTreeSet::new();
    for art in &articles {
        assert!(!art.title.trim().is_empty(), "Article title missing in {}", art.filename);
        assert!(!art.filename.trim().is_empty(), "Article filename missing");
        assert!(filenames.insert(art.filename.clone()), "Duplicate article filename: {}", art.filename);
        assert!(!art.content.trim().is_empty(), "Article content empty in {}", art.filename);
        assert!(!art.lines.is_empty(), "Article lines empty in {}", art.filename);
        assert_eq!(art.lines.join("\n"), art.content, "lines and content mismatch in {}", art.filename);
        assert!(!art.content.contains('\r'), "CRLF found in {}", art.filename);

        let has_diacritics = art
            .content
            .chars()
            .chain(art.title.chars())
            .any(|c| ('\u{064B}'..='\u{065F}').contains(&c) || c == '\u{0670}');
        assert!(
            !has_diacritics,
            "Untaught Arabic diacritics found in {}",
            art.filename
        );

        *counts
            .entry((art.language.clone(), art.category.clone()))
            .or_insert(0usize) += 1;
    }

    for lang in ["arabic", "english"] {
        for cat in ["history", "literat", "science", "sports"] {
            assert_eq!(
                counts.get(&(lang.to_string(), cat.to_string())).copied().unwrap_or(0),
                10,
                "Expected 10 articles for ({}, {})",
                lang,
                cat
            );
        }
    }

    // Verify app.js does NOT duplicate hardcoded inline articles
    let app_js = EmbeddedAssets::get("app.js").expect("app.js must be embedded");
    let app_src = String::from_utf8_lossy(&app_js.data);
    assert!(
        !app_src.contains("const ARABIC_ARTICLES") && !app_src.contains("const ENGLISH_ARTICLES"),
        "app.js must not duplicate hardcoded ARABIC_ARTICLES/ENGLISH_ARTICLES blobs"
    );
}

#[test]
fn test_single_embedded_curriculum_and_no_dev_checker_in_ui_assets() {
    assert!(
        EmbeddedAssets::get("curriculum-checker.js").is_none(),
        "Dev validator curriculum-checker.js must not be bundled in production EmbeddedAssets (assets/ui/)"
    );

    let app_js = EmbeddedAssets::get("app.js").expect("app.js must be embedded");
    let app_src = String::from_utf8_lossy(&app_js.data);
    assert!(
        !app_src.contains("CURRICULUM_DATA_STATIC") && !app_src.contains("CURRICULUM_INDEX_STATIC"),
        "app.js must not duplicate inline CURRICULUM_DATA_STATIC/CURRICULUM_INDEX_STATIC"
    );
}

#[test]
fn test_resolve_curriculum_rel_path_and_explicit_missing_error() {
    assert_eq!(
        resolve_curriculum_rel_path("arabic", "ar-numpad-19"),
        "arabic/numpad-19.json"
    );
    assert_eq!(
        resolve_curriculum_rel_path("english", "en-beginner-00"),
        "english/beginner-00.json"
    );
    assert_eq!(
        resolve_curriculum_rel_path("arabic", "ar-beginner-test"),
        "arabic/beginner-test.json"
    );
    let missing_res = read_curriculum_value("arabic/does-not-exist-99.json", false);
    assert!(
        missing_res.is_err(),
        "Missing curriculum asset must return an explicit Err instead of swallowing Option"
    );
}
