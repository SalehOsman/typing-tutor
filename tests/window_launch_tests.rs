//! tests/window_launch_tests.rs
//! Behavioural verification of the desktop window launch configuration.

use typing_tutor::ui::window::WindowLaunchConfig;

#[test]
fn test_window_launch_config_defaults() {
    let cfg = WindowLaunchConfig::default();
    assert_eq!(cfg.title, "Typing Tutor");
    assert!(cfg.maximized, "Desktop window must launch maximized");
    assert!(cfg.focused, "Desktop window must launch focused");
    assert!(cfg.elevate_on_launch, "Desktop window must elevate topmost then restore on launch");
    assert!(cfg.logical_width >= 1000.0 && cfg.logical_height >= 700.0);
}
