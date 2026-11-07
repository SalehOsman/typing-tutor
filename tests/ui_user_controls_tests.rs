use std::fs;
use std::path::PathBuf;

#[test]
fn test_ui_user_controls_and_theme_toggle() {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let html = fs::read_to_string(manifest.join("assets/ui/index.html")).expect("index.html must exist");
    let css = fs::read_to_string(manifest.join("assets/ui/style.css")).expect("style.css must exist");

    // 1. Redundant fake window buttons MUST be removed
    assert!(!html.contains("id=\"btn-minimize\""), "Must remove #btn-minimize");
    assert!(!html.contains("id=\"btn-maximize\""), "Must remove #btn-maximize");
    assert!(!html.contains("id=\"btn-close\""), "Must remove #btn-close");

    // 2. User profile pill and dropdown MUST be present
    assert!(html.contains("id=\"user-profile-pill\""), "Must contain #user-profile-pill");
    assert!(html.contains("id=\"dropdown-users\""), "Must contain #dropdown-users");

    // 3. Theme toggle button MUST be present
    assert!(html.contains("id=\"btn-toggle-theme\""), "Must contain #btn-toggle-theme");

    // 4. CSS must define [data-theme="dark"] Fluent styling
    assert!(css.contains("[data-theme=\"dark\"]"), "Must contain [data-theme=\"dark\"] in style.css");
    assert!(css.contains(".user-pill"), "Must contain .user-pill styling in style.css");
}
