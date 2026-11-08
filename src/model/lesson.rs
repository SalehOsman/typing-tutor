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

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CurriculumStage {
    #[serde(rename = "type")]
    pub stage_type: String,
    #[serde(default)]
    pub text: Option<String>,
    #[serde(default)]
    pub generated: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CurriculumLesson {
    pub id: String,
    pub language: String,
    pub level: String,
    pub order: u32,
    pub unit: String,
    #[serde(default)]
    pub new_keys: Vec<String>,
    pub stages: Vec<CurriculumStage>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CurriculumTest {
    pub id: String,
    pub language: String,
    pub level: String,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CurriculumUnit {
    pub id: String,
    pub lessons: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CurriculumLevel {
    pub id: String,
    pub units: Vec<CurriculumUnit>,
    pub test: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CurriculumIndex {
    pub language: String,
    pub levels: Vec<CurriculumLevel>,
}
