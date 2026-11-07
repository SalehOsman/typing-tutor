use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type")]
pub enum ExerciseType {
    Lesson { number: u32 },
    Test { number: u32 },
    Article { category: String, filename: String },
    Dictation { id: String },
    WordsWarGame { score: u32, level: u32 },
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct SessionRecord {
    pub exercise_type: ExerciseType,
    pub date_iso: String,
    #[serde(default)]
    pub timestamp: Option<String>,
    #[serde(default)]
    pub lesson_id: Option<u32>,
    #[serde(default)]
    pub lesson_title: Option<String>,
    pub duration_secs: f64,
    pub gross_wpm: f64,
    pub net_wpm: f64,
    pub accuracy: f64,
    pub error_count: usize,
}

impl<'de> Deserialize<'de> for SessionRecord {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        #[derive(Deserialize)]
        struct RawRecord {
            exercise_type: ExerciseType,
            #[serde(default)]
            date_iso: Option<String>,
            #[serde(default)]
            timestamp: Option<String>,
            #[serde(default)]
            lesson_id: Option<u32>,
            #[serde(default)]
            lesson_title: Option<String>,
            duration_secs: f64,
            gross_wpm: f64,
            net_wpm: f64,
            accuracy: f64,
            error_count: usize,
        }

        let raw = RawRecord::deserialize(deserializer)?;
        use serde::de::Error;
        let date_iso = match (raw.date_iso, raw.timestamp.as_ref()) {
            (Some(d), _) => d,
            (None, Some(t)) => t.clone(),
            (None, None) => return Err(D::Error::missing_field("date_iso")),
        };
        let timestamp = raw.timestamp;

        Ok(SessionRecord {
            exercise_type: raw.exercise_type,
            date_iso,
            timestamp,
            lesson_id: raw.lesson_id,
            lesson_title: raw.lesson_title,
            duration_secs: raw.duration_secs,
            gross_wpm: raw.gross_wpm,
            net_wpm: raw.net_wpm,
            accuracy: raw.accuracy,
            error_count: raw.error_count,
        })
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OverallStats {
    pub total_sessions: usize,
    pub total_time_secs: f64,
    pub average_gross_wpm: f64,
    pub average_net_wpm: f64,
    pub average_accuracy: f64,
    pub best_net_wpm: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserProfile {
    pub name: String,
    pub language: String,
    pub level: String,
    pub target_wpm: u32,
    pub completed_lessons: Vec<u32>,
    pub history: Vec<SessionRecord>,
}

impl UserProfile {
    pub fn new(name: &str, language: &str, level: &str, target_wpm: u32) -> Self {
        Self {
            name: name.to_string(),
            language: language.to_string(),
            level: level.to_string(),
            target_wpm,
            completed_lessons: Vec::new(),
            history: Vec::new(),
        }
    }

    pub fn add_record(&mut self, record: SessionRecord) {
        if let ExerciseType::Lesson { number } = record.exercise_type {
            if !self.completed_lessons.contains(&number) {
                self.completed_lessons.push(number);
                self.completed_lessons.sort_unstable();
            }
        }
        self.history.push(record);
    }

    pub fn calculate_overall_stats(&self) -> OverallStats {
        let total = self.history.len();
        if total == 0 {
            return OverallStats {
                total_sessions: 0,
                total_time_secs: 0.0,
                average_gross_wpm: 0.0,
                average_net_wpm: 0.0,
                average_accuracy: 100.0,
                best_net_wpm: 0.0,
            };
        }

        let mut sum_gross = 0.0;
        let mut sum_net = 0.0;
        let mut sum_acc = 0.0;
        let mut sum_time = 0.0;
        let mut best_net: f64 = 0.0;

        for r in &self.history {
            sum_gross += r.gross_wpm;
            sum_net += r.net_wpm;
            sum_acc += r.accuracy;
            sum_time += r.duration_secs;
            if r.net_wpm > best_net {
                best_net = r.net_wpm;
            }
        }

        OverallStats {
            total_sessions: total,
            total_time_secs: sum_time,
            average_gross_wpm: sum_gross / total as f64,
            average_net_wpm: sum_net / total as f64,
            average_accuracy: sum_acc / total as f64,
            best_net_wpm: best_net,
        }
    }

    pub fn save_to_file<P: AsRef<Path>>(&self, path: P) -> std::io::Result<()> {
        let json = serde_json::to_string_pretty(self)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;
        if let Some(parent) = path.as_ref().parent() {
            fs::create_dir_all(parent)?;
        }
        fs::write(path, json)
    }

    pub fn load_from_file<P: AsRef<Path>>(path: P) -> std::io::Result<Self> {
        let content = fs::read_to_string(path)?;
        let profile = serde_json::from_str(&content)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;
        Ok(profile)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProfileStore {
    pub active_user: String,
    pub profiles: Vec<UserProfile>,
}

impl ProfileStore {
    pub fn new() -> Self {
        let default_profile = UserProfile::new("المتدرب", "arabic", "مبتدئ", 30);
        Self {
            active_user: default_profile.name.clone(),
            profiles: vec![default_profile],
        }
    }

    pub fn load_or_create<P: AsRef<Path>>(path: P) -> Self {
        let path_ref = path.as_ref();
        if path_ref.exists() {
            if let Ok(content) = fs::read_to_string(path_ref) {
                if let Ok(store) = serde_json::from_str::<ProfileStore>(&content) {
                    if !store.profiles.is_empty() {
                        return store;
                    }
                }
            }
        }

        // Check for legacy single profile.json in same parent folder
        if let Some(parent) = path_ref.parent() {
            let legacy_path = parent.join("profile.json");
            if legacy_path.exists() {
                if let Ok(single_profile) = UserProfile::load_from_file(&legacy_path) {
                    let store = ProfileStore {
                        active_user: single_profile.name.clone(),
                        profiles: vec![single_profile],
                    };
                    let _ = store.save_atomic(path_ref);
                    let _ = fs::rename(&legacy_path, parent.join("profile.json.bak"));
                    return store;
                }
            }
        }

        let store = Self::new();
        let _ = store.save_atomic(path_ref);
        store
    }

    /// Loads a ProfileStore from the given path, or migrates a same-folder legacy profile.json.
    /// If neither exists, returns a fresh default ProfileStore in-memory without saving it to disk.
    /// This prevents writing an empty store when migration from legacy directories fails or has
    /// not yet occurred.
    pub fn load_or_default<P: AsRef<Path>>(path: P) -> Self {
        let path_ref = path.as_ref();
        if path_ref.exists() {
            if let Ok(content) = fs::read_to_string(path_ref) {
                if let Ok(store) = serde_json::from_str::<ProfileStore>(&content) {
                    if !store.profiles.is_empty() {
                        return store;
                    }
                }
            }
        }

        // Check for legacy single profile.json in same parent folder
        if let Some(parent) = path_ref.parent() {
            let legacy_path = parent.join("profile.json");
            if legacy_path.exists() {
                if let Ok(single_profile) = UserProfile::load_from_file(&legacy_path) {
                    let store = ProfileStore {
                        active_user: single_profile.name.clone(),
                        profiles: vec![single_profile],
                    };
                    let _ = store.save_atomic(path_ref);
                    let _ = fs::rename(&legacy_path, parent.join("profile.json.bak"));
                    return store;
                }
            }
        }

        Self::new()
    }

    pub fn save_atomic<P: AsRef<Path>>(&self, path: P) -> std::io::Result<()> {
        let path_ref = path.as_ref();
        if let Some(parent) = path_ref.parent() {
            fs::create_dir_all(parent)?;
        }

        let json = serde_json::to_string_pretty(self)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;

        let tmp_path = path_ref.with_extension(format!(
            "tmp.{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(12345)
        ));

        fs::write(&tmp_path, json)?;

        // Windows-safe atomic replacement: remove destination first if it exists
        if path_ref.exists() {
            let _ = fs::remove_file(path_ref);
        }
        fs::rename(&tmp_path, path_ref)
    }

    pub fn get_active_profile(&self) -> Option<&UserProfile> {
        self.profiles.iter().find(|p| p.name == self.active_user)
    }

    pub fn get_active_profile_mut(&mut self) -> Option<&mut UserProfile> {
        let active = &self.active_user;
        self.profiles.iter_mut().find(|p| &p.name == active)
    }

    pub fn switch_user(&mut self, name: &str) -> bool {
        if self.profiles.iter().any(|p| p.name == name) {
            self.active_user = name.to_string();
            true
        } else {
            false
        }
    }

    pub fn add_user(
        &mut self,
        name: &str,
        level: &str,
        target_wpm: u32,
        language: &str,
    ) -> Result<(), &'static str> {
        let trimmed = name.trim();
        if trimmed.is_empty() {
            return Err("اسم المتدرب لا يمكن أن يكون فارغاً");
        }
        if trimmed.chars().count() > 32 {
            return Err("اسم المتدرب طويل جداً (الحد الأقصى 32 حرفاً)");
        }
        if self.profiles.iter().any(|p| p.name == trimmed) {
            return Err("اسم المتدرب موجود بالفعل");
        }

        let new_profile = UserProfile::new(
            trimmed,
            if language.is_empty() { "arabic" } else { language },
            if level.is_empty() { "مبتدئ" } else { level },
            if target_wpm == 0 { 30 } else { target_wpm },
        );
        self.profiles.push(new_profile);
        Ok(())
    }

    pub fn delete_user(&mut self, name: &str) -> Result<(), &'static str> {
        if self.profiles.len() <= 1 {
            return Err("لا يمكن حذف المستخدم الأخير");
        }
        let pos = self
            .profiles
            .iter()
            .position(|p| p.name == name)
            .ok_or("المستخدم غير موجود")?;

        self.profiles.remove(pos);

        if self.active_user == name {
            self.active_user = self.profiles[0].name.clone();
        }
        Ok(())
    }

    pub fn record_active_session(&mut self, mut record: SessionRecord) {
        // Metric sanitization (RFC 8259 compliance)
        if !record.gross_wpm.is_finite() || record.gross_wpm < 0.0 {
            record.gross_wpm = 0.0;
        }
        if !record.net_wpm.is_finite() || record.net_wpm < 0.0 {
            record.net_wpm = 0.0;
        }
        if !record.accuracy.is_finite() || record.accuracy < 0.0 {
            record.accuracy = 0.0;
        } else if record.accuracy > 100.0 {
            record.accuracy = 100.0;
        }
        if !record.duration_secs.is_finite() || record.duration_secs < 0.0 {
            record.duration_secs = 0.0;
        }

        if let Some(active) = self.get_active_profile_mut() {
            active.add_record(record);
        }
    }
}

impl Default for ProfileStore {
    fn default() -> Self {
        Self::new()
    }
}
