use std::fs;
use std::path::PathBuf;

#[test]
fn test_ui_add_user_modal_elements() {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let html = fs::read_to_string(manifest.join("assets/ui/index.html")).expect("index.html must exist");

    assert!(html.contains("id=\"modal-add-user\""), "Must contain #modal-add-user");
    assert!(html.contains("id=\"input-user-name\""), "Must contain #input-user-name");
    assert!(html.contains("id=\"select-user-level\""), "Must contain #select-user-level");
    assert!(html.contains("id=\"input-target-wpm\""), "Must contain #input-target-wpm");
    assert!(html.contains("id=\"btn-save-user\""), "Must contain #btn-save-user");
}
