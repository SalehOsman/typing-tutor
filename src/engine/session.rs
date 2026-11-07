use super::metrics::TypingMetrics;
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub enum InputStatus {
    Correct,
    Mistake { expected: char, received: char },
    Ignored,
    Completed,
}

pub struct TypingSession {
    target_chars: Vec<char>,
    cursor: usize,
    start_time: Option<Instant>,
    accumulated_duration: Duration,
    simulated_duration: Option<Duration>,
    is_paused: bool,
    correct_keystrokes: usize,
    error_keystrokes: usize,
    total_keystrokes: usize,
    pending_error: bool,
}

impl TypingSession {
    pub fn new(text: &str) -> Self {
        Self {
            target_chars: text.chars().collect(),
            cursor: 0,
            start_time: None,
            accumulated_duration: Duration::ZERO,
            simulated_duration: None,
            is_paused: false,
            correct_keystrokes: 0,
            error_keystrokes: 0,
            total_keystrokes: 0,
            pending_error: false,
        }
    }

    pub fn target_length(&self) -> usize {
        self.target_chars.len()
    }

    pub fn cursor(&self) -> usize {
        self.cursor
    }

    pub fn is_completed(&self) -> bool {
        self.cursor >= self.target_chars.len()
    }

    pub fn expected_char(&self) -> Option<char> {
        self.target_chars.get(self.cursor).copied()
    }

    pub fn error_count(&self) -> usize {
        self.error_keystrokes
    }

    pub fn correct_count(&self) -> usize {
        self.correct_keystrokes
    }

    pub fn total_keystrokes(&self) -> usize {
        self.total_keystrokes
    }

    pub fn has_pending_error(&self) -> bool {
        self.pending_error
    }

    pub fn start_timer(&mut self) {
        if self.start_time.is_none() {
            self.start_time = Some(Instant::now());
        }
    }

    pub fn set_simulated_duration(&mut self, dur: Duration) {
        self.simulated_duration = Some(dur);
    }

    pub fn elapsed_duration(&self) -> Duration {
        if let Some(sim) = self.simulated_duration {
            return sim;
        }
        let current = if let Some(st) = self.start_time {
            if self.is_paused {
                Duration::ZERO
            } else {
                st.elapsed()
            }
        } else {
            Duration::ZERO
        };
        self.accumulated_duration + current
    }

    pub fn pause(&mut self) {
        if !self.is_paused {
            if let Some(st) = self.start_time.take() {
                self.accumulated_duration += st.elapsed();
            }
            self.is_paused = true;
        }
    }

    pub fn resume(&mut self) {
        if self.is_paused {
            self.start_time = Some(Instant::now());
            self.is_paused = false;
        }
    }

    pub fn process_input(&mut self, ch: char) -> InputStatus {
        if self.is_completed() {
            return InputStatus::Completed;
        }

        if self.start_time.is_none() && self.simulated_duration.is_none() {
            self.start_time = Some(Instant::now());
        }

        self.total_keystrokes += 1;
        let expected = self.target_chars[self.cursor];

        // Normalization comparison (handle non-breaking space 0xA0 vs normal space 0x20)
        let is_match = (ch == expected)
            || (ch == ' ' && expected == '\u{00A0}')
            || (ch == '\u{00A0}' && expected == ' ');

        if is_match {
            self.pending_error = false;
            self.correct_keystrokes += 1;
            self.cursor += 1;
            if self.is_completed() {
                InputStatus::Completed
            } else {
                InputStatus::Correct
            }
        } else {
            self.pending_error = true;
            self.error_keystrokes += 1;
            InputStatus::Mistake {
                expected,
                received: ch,
            }
        }
    }

    pub fn handle_backspace(&mut self) {
        if self.pending_error {
            self.pending_error = false;
        } else if self.cursor > 0 {
            self.cursor -= 1;
        }
    }

    pub fn calculate_metrics(&self) -> TypingMetrics {
        let elapsed = self.elapsed_duration().as_secs_f64();
        TypingMetrics::calculate(
            self.total_keystrokes,
            self.correct_keystrokes,
            self.error_keystrokes,
            self.cursor,
            self.target_chars.len(),
            elapsed,
        )
    }
}
