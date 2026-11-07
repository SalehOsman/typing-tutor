use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Article {
    pub language: String,
    pub category: String,
    pub filename: String,
    pub content: String,
    pub lines: Vec<String>,
}
