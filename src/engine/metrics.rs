use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TypingMetrics {
    pub elapsed_secs: f64,
    pub gross_wpm: f64,
    pub net_wpm: f64,
    pub cpm: f64,
    pub accuracy: f64,
    pub completion_pct: f64,
    pub correct_keystrokes: usize,
    pub error_keystrokes: usize,
    pub total_keystrokes: usize,
    pub rating: String, // ممتاز, جيد جدا, جيد, مقبول, يحتاج تدريب
}

impl TypingMetrics {
    pub fn calculate(
        total_keystrokes: usize,
        correct_keystrokes: usize,
        error_keystrokes: usize,
        cursor: usize,
        target_total_chars: usize,
        elapsed_secs: f64,
    ) -> Self {
        let elapsed_minutes = if elapsed_secs > 0.0 {
            elapsed_secs / 60.0
        } else {
            0.0
        };

        let gross_wpm = if elapsed_minutes > 0.0 {
            (total_keystrokes as f64 / 5.0) / elapsed_minutes
        } else {
            0.0
        };

        let cpm = if elapsed_minutes > 0.0 {
            total_keystrokes as f64 / elapsed_minutes
        } else {
            0.0
        };

        let net_wpm = if elapsed_minutes > 0.0 {
            let penalty = error_keystrokes as f64 / elapsed_minutes;
            (gross_wpm - penalty).max(0.0)
        } else {
            0.0
        };

        let accuracy = if total_keystrokes > 0 {
            (correct_keystrokes as f64 / total_keystrokes as f64) * 100.0
        } else {
            100.0
        };

        let completion_pct = if target_total_chars > 0 {
            ((cursor as f64 / target_total_chars as f64) * 100.0).min(100.0)
        } else {
            100.0
        };

        let rating = if accuracy >= 98.0 && net_wpm >= 40.0 {
            "ممتاز".to_string()
        } else if accuracy >= 95.0 && net_wpm >= 30.0 {
            "جيد جداً".to_string()
        } else if accuracy >= 90.0 && net_wpm >= 20.0 {
            "جيد".to_string()
        } else if accuracy >= 80.0 {
            "مقبول".to_string()
        } else {
            "يحتاج لمزيد من التدريب".to_string()
        };

        Self {
            elapsed_secs,
            gross_wpm,
            net_wpm,
            cpm,
            accuracy,
            completion_pct,
            correct_keystrokes,
            error_keystrokes,
            total_keystrokes,
            rating,
        }
    }
}
