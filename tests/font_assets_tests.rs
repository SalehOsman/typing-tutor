use std::path::PathBuf;

#[test]
fn test_font_assets_exist() {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let fonts_dir = manifest.join("assets/ui/fonts");
    assert!(fonts_dir.exists(), "fonts directory must exist");
    assert!(fonts_dir.join("Cairo-Regular.ttf").exists() || fonts_dir.join("Cairo-Regular.woff2").exists(), "Cairo font must exist");
    assert!(fonts_dir.join("Amiri-Regular.ttf").exists() || fonts_dir.join("Amiri-Regular.woff2").exists(), "Amiri font must exist");
    assert!(fonts_dir.join("Almarai-Regular.ttf").exists() || fonts_dir.join("Almarai-Regular.woff2").exists(), "Almarai font must exist");
    assert!(fonts_dir.join("Tajawal-Regular.ttf").exists() || fonts_dir.join("Tajawal-Regular.woff2").exists(), "Tajawal font must exist");
}
