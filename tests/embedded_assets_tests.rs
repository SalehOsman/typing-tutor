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
}
