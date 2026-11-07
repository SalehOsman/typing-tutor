use rust_embed::RustEmbed;

// Embedded UI assets: HTML, CSS, JavaScript, Fonts, and Audio tracks
#[derive(RustEmbed)]
#[folder = "assets/ui/"]
pub struct EmbeddedAssets;
