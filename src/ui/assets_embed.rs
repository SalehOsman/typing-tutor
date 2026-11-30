use rust_embed::RustEmbed;
use std::fs;
use std::path::Path;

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

fn read_curriculum_value(rel_path: &str, is_debug: bool) -> Option<serde_json::Value> {
    let text = if is_debug {
        let disk_path = Path::new("assets/curriculum").join(rel_path);
        fs::read_to_string(disk_path).ok().or_else(|| {
            CurriculumAssets::get(rel_path)
                .and_then(|e| String::from_utf8(e.data.into_owned()).ok())
        })
    } else {
        CurriculumAssets::get(rel_path)
            .and_then(|e| String::from_utf8(e.data.into_owned()).ok())
    }?;

    serde_json::from_str::<serde_json::Value>(&text).ok()
}

/// Builds the unified `{ index, lessons, tests }` curriculum payload from the single
/// `CurriculumAssets` store (with disk override in debug builds only).
pub fn build_curriculum_bundle_json(is_debug: bool) -> Result<String, String> {
    let mut index_map = serde_json::Map::new();
    let mut lessons_map = serde_json::Map::new();
    let mut tests_map = serde_json::Map::new();

    for lang in ["arabic", "english"] {
        if let Some(idx_val) = read_curriculum_value(&format!("{}/index.json", lang), is_debug)
            && let Some(beginner) = idx_val
                .get("levels")
                .and_then(|v| v.as_array())
                .and_then(|arr| {
                    arr.iter()
                        .find(|l| l.get("id").and_then(|s| s.as_str()) == Some("beginner"))
                })
        {
            index_map.insert(
                lang.to_string(),
                serde_json::json!({
                    "language": lang,
                    "units": beginner.get("units").cloned().unwrap_or_else(|| serde_json::Value::Array(Vec::new())),
                    "test": beginner.get("test").cloned().unwrap_or(serde_json::Value::Null),
                }),
            );
        }

        let mut lang_lessons = serde_json::Map::new();
        for order in 0..=19 {
            let rel = format!("{}/beginner-{:02}.json", lang, order);
            if let Some(lesson_val) = read_curriculum_value(&rel, is_debug) {
                lang_lessons.insert(order.to_string(), lesson_val);
            }
        }
        lessons_map.insert(lang.to_string(), serde_json::Value::Object(lang_lessons));

        if let Some(test_val) =
            read_curriculum_value(&format!("{}/beginner-test.json", lang), is_debug)
        {
            tests_map.insert(lang.to_string(), test_val);
        }
    }

    serde_json::to_string(&serde_json::json!({
        "index": index_map,
        "lessons": lessons_map,
        "tests": tests_map,
    }))
    .map_err(|e| format!("Failed to serialize curriculum bundle: {}", e))
}
