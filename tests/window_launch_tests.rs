//! tests/window_launch_tests.rs
//! Verifies window launch configuration in src/ui/window.rs:
//! - WindowBuilder configured with with_maximized(true)
//! - WindowBuilder configured with with_focused(true)
//! - Window elevated with set_always_on_top(true) followed by set_always_on_top(false)
//! - Window explicitly focused with set_focus()

use std::fs;
use std::path::Path;

#[test]
fn test_window_launch_builder_parameters() {
    let window_rs_path = Path::new("src/ui/window.rs");
    assert!(window_rs_path.exists(), "src/ui/window.rs must exist");

    let content = fs::read_to_string(window_rs_path)
        .expect("Failed to read src/ui/window.rs");

    assert!(
        content.contains(".with_maximized(true)"),
        "WindowBuilder must be configured with .with_maximized(true) for full-screen startup"
    );
    assert!(
        content.contains(".with_focused(true)"),
        "WindowBuilder must be configured with .with_focused(true) for active startup focus"
    );
    assert!(
        content.contains("w.set_always_on_top(true)"),
        "Window must be elevated with w.set_always_on_top(true) on launch"
    );
    assert!(
        content.contains("w.set_always_on_top(false)"),
        "Window must restore non-topmost state with w.set_always_on_top(false)"
    );
    assert!(
        content.contains("w.set_focus()"),
        "Window must request explicit focus with w.set_focus()"
    );
}
