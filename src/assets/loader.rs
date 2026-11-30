use crate::model::article::Article;
use crate::model::lesson::{CurriculumLesson, CurriculumTest, Lesson, TestDrill};
use crate::ui::assets_embed::{ArticleAssets, CurriculumAssets};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone)]
pub struct AssetRegistry {
    assets_dir: PathBuf,
}

impl AssetRegistry {
    pub fn new<P: AsRef<Path>>(base_path: P) -> Self {
        let p = base_path.as_ref().to_path_buf();
        if p.exists() {
            return Self { assets_dir: p };
        }
        if let Ok(exe) = std::env::current_exe() {
            if let Some(parent) = exe.parent() {
                let candidate = parent.join(base_path.as_ref());
                if candidate.exists() {
                    return Self { assets_dir: candidate };
                }
            }
        }
        Self {
            assets_dir: p,
        }
    }

    pub fn get_lesson(&self, lang: &str, level: &str, num: u32) -> Option<Lesson> {
        let filename = format!("{}-{:02}.json", level.to_lowercase(), num);
        let path = self
            .assets_dir
            .join("curriculum")
            .join(lang.to_lowercase())
            .join(&filename);

        let content_opt = fs::read_to_string(&path).ok().or_else(|| {
            let rel_path = format!("{}/{}", lang.to_lowercase(), filename);
            CurriculumAssets::get(&rel_path)
                .and_then(|e| String::from_utf8(e.data.into_owned()).ok())
        });

        let content = content_opt?;
        let curr = serde_json::from_str::<CurriculumLesson>(&content).ok()?;
        let lines: Vec<String> = curr
            .stages
            .into_iter()
            .filter_map(|s| s.text)
            .filter(|t| !t.trim().is_empty())
            .collect();
        let raw_text = lines.join("\n");

        Some(Lesson {
            language: curr.language,
            level: curr.level,
            lesson_number: curr.order,
            raw_text,
            lines,
        })
    }

    pub fn get_test(&self, lang: &str, level: &str, num: u32) -> Option<TestDrill> {
        let filename = format!("{}-test.json", level.to_lowercase());
        let path = self
            .assets_dir
            .join("curriculum")
            .join(lang.to_lowercase())
            .join(&filename);

        let content_opt = fs::read_to_string(&path).ok().or_else(|| {
            let rel_path = format!("{}/{}", lang.to_lowercase(), filename);
            CurriculumAssets::get(&rel_path)
                .and_then(|e| String::from_utf8(e.data.into_owned()).ok())
        });

        let content = content_opt?;
        let curr = serde_json::from_str::<CurriculumTest>(&content).ok()?;
        Some(TestDrill {
            language: curr.language,
            level: curr.level,
            test_number: num,
            raw_text: curr.text.clone(),
            lines: vec![curr.text],
        })
    }

    pub fn get_articles(&self, lang: &str, category: Option<&str>) -> Vec<Article> {
        let path = self.assets_dir.join("articles").join("all_articles.json");
        let content_opt = fs::read_to_string(path).ok().or_else(|| {
            ArticleAssets::get("all_articles.json")
                .and_then(|e| String::from_utf8(e.data.into_owned()).ok())
        });
        let content = match content_opt {
            Some(c) => c,
            None => return Vec::new(),
        };

        let all: Vec<Article> = serde_json::from_str(&content).unwrap_or_default();
        let target_lang = lang.to_lowercase();
        let target_cat = category.map(|c| c.to_lowercase());

        all.into_iter()
            .filter(|a| a.language.to_lowercase() == target_lang)
            .filter(|a| {
                if let Some(ref cat) = target_cat {
                    a.category.to_lowercase() == *cat
                } else {
                    true
                }
            })
            .collect()
    }
}
