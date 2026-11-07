use typing_tutor::ui::assets_embed::EmbeddedAssets;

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
