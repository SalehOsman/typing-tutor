use crate::model::article::Article;
use crate::model::dictation::Dictation;
use crate::model::lesson::{Lesson, TestDrill};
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
        let filename = format!("{}_{}_lesson_{}.json", lang.to_lowercase(), level.to_lowercase(), num);
        let path = self.assets_dir.join("lessons").join(filename);
        let content = fs::read_to_string(path).ok()?;
        serde_json::from_str(&content).ok()
    }

    pub fn get_test(&self, lang: &str, level: &str, num: u32) -> Option<TestDrill> {
        let filename = format!("{}_{}_test_{}.json", lang.to_lowercase(), level.to_lowercase(), num);
        let path = self.assets_dir.join("tests").join(filename);
        let content = fs::read_to_string(path).ok()?;
        serde_json::from_str(&content).ok()
    }

    pub fn get_articles(&self, lang: &str, category: Option<&str>) -> Vec<Article> {
        let path = self.assets_dir.join("articles").join("all_articles.json");
        let content = match fs::read_to_string(path) {
            Ok(c) => c,
            Err(_) => return Vec::new(),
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

    pub fn get_dictations(&self, lang: &str) -> Vec<Dictation> {
        let path = self.assets_dir.join("dictations").join("dictations.json");
        let content = match fs::read_to_string(path) {
            Ok(c) => c,
            Err(_) => return Vec::new(),
        };

        let all: Vec<Dictation> = serde_json::from_str(&content).unwrap_or_default();
        let target_lang = lang.to_lowercase();

        all.into_iter()
            .filter(|d| d.language.to_lowercase() == target_lang)
            .collect()
    }
}
