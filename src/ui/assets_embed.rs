use rust_embed::RustEmbed;

// Embedded UI assets: HTML, CSS, JavaScript, Fonts, and Audio tracks
#[derive(RustEmbed)]
#[folder = "assets/ui/"]
pub struct EmbeddedAssets;

// Embedded Curriculum assets: index.json, beginner lessons, level tests
#[derive(RustEmbed)]
#[folder = "assets/curriculum/"]
pub struct CurriculumAssets;

// Embedded Practice Articles asset: all_articles.json
#[derive(RustEmbed)]
#[folder = "assets/articles/"]
pub struct ArticleAssets;
