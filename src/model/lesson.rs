use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Lesson {
    pub language: String,
    pub level: String,
    pub lesson_number: u32,
    pub raw_text: String,
    pub lines: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TestDrill {
    pub language: String,
    pub level: String,
    pub test_number: u32,
    pub raw_text: String,
    pub lines: Vec<String>,
}
