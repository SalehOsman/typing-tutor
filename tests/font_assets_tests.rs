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

#[test]
fn test_embedded_fonts_ofl_license_and_attributions() {
    use typing_tutor::ui::assets_embed::EmbeddedAssets;

    let ofl = EmbeddedAssets::get("fonts/OFL.txt")
        .expect("assets/ui/fonts/OFL.txt must exist and be embedded");
    let text = String::from_utf8_lossy(&ofl.data);

    for required in [
        "SIL OPEN FONT LICENSE Version 1.1",
        "Almarai",
        "2019 The Almarai Project Authors",
        "Amiri",
        "2010-2022 The Amiri Project Authors",
        "Cairo",
        "2009 The Cairo Project Authors",
        "Tajawal",
        "2018 Boutros International",
    ] {
        assert!(
            text.contains(required),
            "assets/ui/fonts/OFL.txt must include '{}'",
            required
        );
    }
}
