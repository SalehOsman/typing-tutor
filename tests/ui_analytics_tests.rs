use std::fs;
use std::path::PathBuf;

#[test]
fn test_ui_analytics_modal_elements() {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let html = fs::read_to_string(manifest.join("assets/ui/index.html")).expect("index.html must exist");

    assert!(html.contains("id=\"modal-analytics\""), "Must contain #modal-analytics");
    assert!(html.contains("id=\"stat-best-wpm\""), "Must contain #stat-best-wpm");
    assert!(html.contains("id=\"stat-avg-wpm\""), "Must contain #stat-avg-wpm");
    assert!(html.contains("id=\"stat-avg-accuracy\""), "Must contain #stat-avg-accuracy");
    assert!(html.contains("id=\"stat-total-time\""), "Must contain #stat-total-time");
    assert!(html.contains("id=\"analytics-chart-container\""), "Must contain #analytics-chart-container");
    assert!(html.contains("id=\"analytics-history-table\""), "Must contain #analytics-history-table");
}
