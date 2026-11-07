use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Dictation {
    pub id: String,
    pub language: String,
    pub wav_file: String,
    pub text: String,
}
