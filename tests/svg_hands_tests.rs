use std::fs;
use std::path::PathBuf;

#[test]
fn test_vector_svg_hands_present() {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let html = fs::read_to_string(manifest.join("assets/ui/index.html")).unwrap();

    assert!(html.contains("svg-hand-left"), "Must contain svg-hand-left");
    assert!(html.contains("svg-hand-right"), "Must contain svg-hand-right");
    assert!(html.contains("id=\"hand-l-pinky\""), "Must contain hand-l-pinky");
    assert!(html.contains("id=\"hand-l-ring\""), "Must contain hand-l-ring");
    assert!(html.contains("id=\"hand-l-middle\""), "Must contain hand-l-middle");
    assert!(html.contains("id=\"hand-l-index\""), "Must contain hand-l-index");
    assert!(html.contains("id=\"hand-l-thumb\""), "Must contain hand-l-thumb");
    assert!(html.contains("id=\"hand-r-thumb\""), "Must contain hand-r-thumb");
    assert!(html.contains("id=\"hand-r-index\""), "Must contain hand-r-index");
    assert!(html.contains("id=\"hand-r-middle\""), "Must contain hand-r-middle");
    assert!(html.contains("id=\"hand-r-ring\""), "Must contain hand-r-ring");
    assert!(html.contains("id=\"hand-r-pinky\""), "Must contain hand-r-pinky");
}
