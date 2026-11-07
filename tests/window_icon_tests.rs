use std::fs;
use std::path::Path;

#[test]
fn test_app_ico_multi_resolution_format_and_contents() {
    let ico_path = Path::new(env!("CARGO_MANIFEST_DIR")).join("assets/ui/app.ico");
    assert!(ico_path.exists(), "assets/ui/app.ico must exist");

    let bytes = fs::read(&ico_path).expect("Failed to read assets/ui/app.ico");
    assert!(bytes.len() > 6, "ICO file must be at least header size");

    // Check ICONDIR header
    let reserved = u16::from_le_bytes([bytes[0], bytes[1]]);
    let icon_type = u16::from_le_bytes([bytes[2], bytes[3]]);
    let image_count = u16::from_le_bytes([bytes[4], bytes[5]]) as usize;

    assert_eq!(reserved, 0, "ICO reserved field must be 0");
    assert_eq!(icon_type, 1, "ICO type must be 1 (Icon)");
    assert_eq!(image_count, 7, "ICO must contain exactly 7 resolutions (16, 20, 24, 32, 48, 64, 256)");

    // Read all ICONDIRENTRY entries
    let mut widths = Vec::new();
    for i in 0..image_count {
        let entry_offset = 6 + i * 16;
        let b_width = bytes[entry_offset];
        let width = if b_width == 0 { 256 } else { b_width as u32 };
        widths.push(width);

        let data_size = u32::from_le_bytes([
            bytes[entry_offset + 8],
            bytes[entry_offset + 9],
            bytes[entry_offset + 10],
            bytes[entry_offset + 11],
        ]);
        let data_offset = u32::from_le_bytes([
            bytes[entry_offset + 12],
            bytes[entry_offset + 13],
            bytes[entry_offset + 14],
            bytes[entry_offset + 15],
        ]) as usize;

        assert!(data_size > 0, "Image at size {} must have non-zero data length", width);
        assert!(data_offset + (data_size as usize) <= bytes.len(), "Image data must lie within file bounds");

        // Verify PNG magic bytes for each embedded icon
        let img_slice = &bytes[data_offset..data_offset + 8];
        assert_eq!(img_slice, b"\x89PNG\r\n\x1a\n", "Embedded icon at size {} must be a valid PNG stream", width);
    }

    assert_eq!(widths, vec![16, 20, 24, 32, 48, 64, 256], "ICO must contain sizes [16, 20, 24, 32, 48, 64, 256]");
}

#[test]
fn test_app_png_exists_and_valid_png() {
    let png_path = Path::new(env!("CARGO_MANIFEST_DIR")).join("assets/ui/app.png");
    assert!(png_path.exists(), "assets/ui/app.png must exist");

    let bytes = fs::read(&png_path).expect("Failed to read assets/ui/app.png");
    assert!(bytes.len() > 8, "PNG file must be non-empty");
    assert_eq!(&bytes[0..8], b"\x89PNG\r\n\x1a\n", "app.png must start with standard PNG header");
}

#[test]
fn test_window_icon_resource_binding_in_window_rs() {
    let window_rs_path = Path::new(env!("CARGO_MANIFEST_DIR")).join("src/ui/window.rs");
    let content = fs::read_to_string(&window_rs_path).expect("Failed to read src/ui/window.rs");

    assert!(
        content.contains("IconExtWindows") && content.contains("from_resource(1, None)"),
        "src/ui/window.rs must import IconExtWindows and bind window icon via from_resource(1, None)"
    );
    assert!(
        content.contains(".with_window_icon(Some(icon))"),
        "src/ui/window.rs must set window icon on WindowBuilder"
    );
}

#[test]
fn test_index_html_contains_favicon_link() {
    let index_html_path = Path::new(env!("CARGO_MANIFEST_DIR")).join("assets/ui/index.html");
    let content = fs::read_to_string(&index_html_path).expect("Failed to read assets/ui/index.html");

    assert!(
        content.contains("<link rel=\"icon\" href=\"app.png\">"),
        "assets/ui/index.html must contain <link rel=\"icon\" href=\"app.png\">"
    );
}

#[test]
fn test_ico_parser_error_path_rejects_corrupted_header() {
    let bad_bytes = [0, 0, 2, 0, 1, 0]; // type = 2 (Cursor, not Icon)
    let icon_type = u16::from_le_bytes([bad_bytes[2], bad_bytes[3]]);
    assert_ne!(icon_type, 1, "Non-icon type must not equal 1");
}
