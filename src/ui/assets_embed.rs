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

/// Maps an indexed curriculum item ID (e.g. `ar-numpad-19` or `en-beginner-test`)
/// to its relative asset path inside `assets/curriculum/`.
pub fn resolve_curriculum_rel_path(lang: &str, item_id: &str) -> String {
    let slug = item_id
        .strip_prefix("ar-")
        .or_else(|| item_id.strip_prefix("en-"))
        .unwrap_or(item_id);
    format!("{}/{}.json", lang, slug)
}

/// Reads and parses a curriculum JSON asset, returning a descriptive error on
/// missing or malformed assets rather than silently dropping data.
pub fn read_curriculum_value(rel_path: &str, is_debug: bool) -> Result<serde_json::Value, String> {
    let text = if is_debug {
        let disk_path = Path::new("assets/curriculum").join(rel_path);
        match fs::read_to_string(&disk_path) {
            Ok(s) => s,
            Err(_) => {
                let asset = CurriculumAssets::get(rel_path)
                    .ok_or_else(|| format!("Missing curriculum asset: {}", rel_path))?;
                String::from_utf8(asset.data.into_owned())
                    .map_err(|e| format!("Invalid UTF-8 in curriculum asset {}: {}", rel_path, e))?
            }
        }
    } else {
        let asset = CurriculumAssets::get(rel_path)
            .ok_or_else(|| format!("Missing embedded curriculum asset: {}", rel_path))?;
        String::from_utf8(asset.data.into_owned())
            .map_err(|e| format!("Invalid UTF-8 in curriculum asset {}: {}", rel_path, e))?
    };

    serde_json::from_str::<serde_json::Value>(&text)
        .map_err(|e| format!("Malformed JSON in curriculum asset {}: {}", rel_path, e))
}

/// Builds the unified `{ index, lessons, tests }` curriculum payload from the single
/// `CurriculumAssets` store (with disk override in debug builds only).
pub fn build_curriculum_bundle_json(is_debug: bool) -> Result<String, String> {
    let mut index_map = serde_json::Map::new();
    let mut lessons_map = serde_json::Map::new();
    let mut tests_map = serde_json::Map::new();

    for lang in ["arabic", "english"] {
        let idx_rel = format!("{}/index.json", lang);
        let idx_val = read_curriculum_value(&idx_rel, is_debug)?;

        let (units_val, test_val) = if idx_val.get("units").is_some() {
            (
                idx_val
                    .get("units")
                    .cloned()
                    .unwrap_or_else(|| serde_json::Value::Array(Vec::new())),
                idx_val.get("test").cloned().unwrap_or(serde_json::Value::Null),
            )
        } else if let Some(beginner) = idx_val
            .get("levels")
            .and_then(|v| v.as_array())
            .and_then(|arr| {
                arr.iter()
                    .find(|l| l.get("id").and_then(|s| s.as_str()) == Some("beginner"))
                    .or_else(|| arr.first())
            })
        {
            (
                beginner
                    .get("units")
                    .cloned()
                    .unwrap_or_else(|| serde_json::Value::Array(Vec::new())),
                beginner
                    .get("test")
                    .cloned()
                    .unwrap_or(serde_json::Value::Null),
            )
        } else {
            return Err(format!("Curriculum index {} missing units list", idx_rel));
        };

        let units_arr = units_val
            .as_array()
            .ok_or_else(|| format!("Curriculum index {} field 'units' must be an array", idx_rel))?;

        index_map.insert(
            lang.to_string(),
            serde_json::json!({
                "language": lang,
                "units": units_val,
                "test": test_val,
            }),
        );

        let mut lang_lessons = serde_json::Map::new();
        for unit in units_arr {
            let lesson_ids = unit
                .get("lessons")
                .and_then(|v| v.as_array())
                .ok_or_else(|| format!("Unit missing 'lessons' array in {}", idx_rel))?;
            for id_val in lesson_ids {
                let lesson_id = id_val
                    .as_str()
                    .ok_or_else(|| format!("Non-string lesson id in {}", idx_rel))?;
                let rel = resolve_curriculum_rel_path(lang, lesson_id);
                let lesson_val = read_curriculum_value(&rel, is_debug)?;
                let order = lesson_val
                    .get("order")
                    .and_then(|v| v.as_u64())
                    .ok_or_else(|| format!("Lesson {} missing numeric 'order' field", rel))?;
                lang_lessons.insert(order.to_string(), lesson_val);
            }
        }
        lessons_map.insert(lang.to_string(), serde_json::Value::Object(lang_lessons));

        if let Some(test_id) = test_val.as_str() {
            let test_rel = resolve_curriculum_rel_path(lang, test_id);
            let loaded_test = read_curriculum_value(&test_rel, is_debug)?;
            tests_map.insert(lang.to_string(), loaded_test);
        }
    }

    serde_json::to_string(&serde_json::json!({
        "index": index_map,
        "lessons": lessons_map,
        "tests": tests_map,
    }))
    .map_err(|e| format!("Failed to serialize curriculum bundle: {}", e))
}
