use typing_tutor::ui::assets_embed::{CurriculumAssets, EmbeddedAssets};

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
    assert_eq!(
        readme_text.trim(),
        "Provided by the project owner, who holds the distribution rights."
    );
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
    assert!(
        CurriculumAssets::get("arabic/beginner-00.json").is_some(),
        "arabic/beginner-00.json must be embedded"
    );
    assert!(
        CurriculumAssets::get("english/beginner-00.json").is_some(),
        "english/beginner-00.json must be embedded"
    );
    assert!(
        CurriculumAssets::get("arabic/beginner-test.json").is_some(),
        "arabic/beginner-test.json must be embedded"
    );
    assert!(
        CurriculumAssets::get("english/beginner-test.json").is_some(),
        "english/beginner-test.json must be embedded"
    );
}
