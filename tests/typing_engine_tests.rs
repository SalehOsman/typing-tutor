use typing_tutor::engine::session::{InputStatus, TypingSession};
use std::time::Duration;

#[test]
fn test_typing_session_initialization() {
    let session = TypingSession::new("كمنت شسيب");
    assert_eq!(session.target_length(), 9);
    assert_eq!(session.cursor(), 0);
    assert_eq!(session.expected_char(), Some('ك'));
    assert!(!session.is_completed());
}

#[test]
fn test_typing_session_correct_progression() {
    let mut session = TypingSession::new("كتب");
    assert_eq!(session.process_input('ك'), InputStatus::Correct);
    assert_eq!(session.cursor(), 1);
    assert_eq!(session.expected_char(), Some('ت'));

    assert_eq!(session.process_input('ت'), InputStatus::Correct);
    assert_eq!(session.cursor(), 2);
    assert_eq!(session.expected_char(), Some('ب'));

    assert_eq!(session.process_input('ب'), InputStatus::Completed);
    assert_eq!(session.cursor(), 3);
    assert!(session.is_completed());
    assert_eq!(session.expected_char(), None);
}

#[test]
fn test_typing_session_mistake_handling() {
    let mut session = TypingSession::new("صخر");
    let status = session.process_input('س'); // Mistake: expected 'ص'
    assert_eq!(
        status,
        InputStatus::Mistake {
            expected: 'ص',
            received: 'س'
        }
    );
    // Cursor should NOT advance on mistake in standard Sakhr mode
    assert_eq!(session.cursor(), 0);
    assert_eq!(session.error_count(), 1);
    assert_eq!(session.total_keystrokes(), 1);

    // Now type correct
    assert_eq!(session.process_input('ص'), InputStatus::Correct);
    assert_eq!(session.cursor(), 1);
    assert_eq!(session.correct_count(), 1);
    assert_eq!(session.total_keystrokes(), 2);
}

#[test]
fn test_typing_session_backspace() {
    let mut session = TypingSession::new("درس");
    session.process_input('د');
    assert_eq!(session.cursor(), 1);

    session.handle_backspace();
    assert_eq!(session.cursor(), 0);
    assert_eq!(session.expected_char(), Some('د'));
}

#[test]
fn test_metrics_calculation() {
    let mut session = TypingSession::new("كمنت شسيب");
    // Type 4 chars correct, 1 wrong, 1 correct
    session.process_input('ك');
    session.process_input('م');
    session.process_input('ن');
    session.process_input('ت');
    session.process_input('x'); // error
    session.process_input(' ');

    // Manually set simulated elapsed time of 30 seconds (0.5 minutes)
    session.set_simulated_duration(Duration::from_secs(30));

    let metrics = session.calculate_metrics();
    assert_eq!(metrics.total_keystrokes, 6);
    assert_eq!(metrics.correct_keystrokes, 5);
    assert_eq!(metrics.error_keystrokes, 1);

    // Accuracy = 5/6 * 100 = 83.33%
    assert!((metrics.accuracy - 83.33).abs() < 0.1);

    // Gross WPM = (6 / 5) / 0.5 = 1.2 / 0.5 = 2.4 WPM
    assert!((metrics.gross_wpm - 2.4).abs() < 0.1);

    // Net WPM = 2.4 - (1 / 0.5) = 2.4 - 2.0 = 0.4 WPM
    assert!((metrics.net_wpm - 0.4).abs() < 0.1);

    // Completion percentage: 5 / 9 = 55.55%
    assert!((metrics.completion_pct - 55.55).abs() < 0.1);
}


#[test]
fn test_backspace_clears_typo_without_deleting_correct_char() {
    let mut session = TypingSession::new("كمنت");
    // Type first char correctly
    session.process_input('ك');
    assert_eq!(session.cursor(), 1);
    assert_eq!(session.correct_count(), 1);
    assert_eq!(session.error_count(), 0);

    // Type second char wrong
    session.process_input('س'); // Expected 'م'
    assert_eq!(session.cursor(), 1); // Cursor stays at 1
    assert_eq!(session.error_count(), 1);
    assert!(session.has_pending_error());

    // Backspace should clear pending mistake without decrementing cursor
    session.handle_backspace();
    assert_eq!(session.cursor(), 1); // Cursor remains 1
    assert!(!session.has_pending_error());
}
