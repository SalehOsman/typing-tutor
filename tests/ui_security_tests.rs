use std::fs;
use std::path::Path;

#[test]
fn test_open_settings_modal_handler_exists_and_no_stale_open_settings() {
    let manifest_dir = Path::new(env!("CARGO_MANIFEST_DIR"));
    let app_js_path = manifest_dir.join("assets").join("ui").join("app.js");
    let app_js = fs::read_to_string(&app_js_path).expect("app.js must exist");

    // Must define openSettingsModal
    assert!(
        app_js.contains("function openSettingsModal("),
        "openSettingsModal function definition must exist in app.js"
    );

    // Must NOT contain any calls to undefined openSettings(...)
    assert!(
        !app_js.contains("openSettings("),
        "app.js must not contain calls to undefined openSettings(); must use openSettingsModal()"
    );
}

#[test]
fn test_index_html_contains_strict_csp_meta_tag() {
    let manifest_dir = Path::new(env!("CARGO_MANIFEST_DIR"));
    let index_html_path = manifest_dir.join("assets").join("ui").join("index.html");
    let index_html = fs::read_to_string(&index_html_path).expect("index.html must exist");

    assert!(
        index_html.contains("http-equiv=\"Content-Security-Policy\""),
        "index.html must contain a Content-Security-Policy meta tag"
    );

    // No remote origins allowed
    assert!(
        !index_html.contains("http://") && !index_html.contains("https://"),
        "index.html CSP must not allow remote http:// or https:// origins"
    );

    assert!(
        index_html.contains("default-src 'self' app:"),
        "CSP must restrict default-src to 'self' and app:"
    );
}
