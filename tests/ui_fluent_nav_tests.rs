use std::fs;
use std::path::PathBuf;

#[test]
fn test_fluent_nav_and_svg_icons() {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let html = fs::read_to_string(manifest.join("assets/ui/index.html")).unwrap();

    // Verify Win32 '&' markers are removed
    assert!(!html.contains("&ملف"), "Must not contain &ملف");
    assert!(!html.contains("&دروس"), "Must not contain &دروس");

    // Verify modern navigation tabs exist
    assert!(html.contains("fluent-nav"), "Must contain fluent-nav");
    assert!(html.contains("nav-tab-lessons"), "Must contain nav-tab-lessons");
    assert!(html.contains("nav-tab-tests"), "Must contain nav-tab-tests");
    assert!(html.contains("nav-tab-articles"), "Must contain nav-tab-articles");
    assert!(html.contains("nav-tab-dictation"), "Must contain nav-tab-dictation");
    assert!(html.contains("nav-tab-game"), "Must contain nav-tab-game");

    // Verify SVG icons exist
    assert!(html.contains("<svg"), "Must contain SVG icons");
}
