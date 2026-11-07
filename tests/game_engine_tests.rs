use arabictyping::game::words_war::{GameInputResult, WordsWarGame};

#[test]
fn test_words_war_initialization() {
    let game = WordsWarGame::new(3);
    assert_eq!(game.lives, 3);
    assert_eq!(game.score, 0);
    assert_eq!(game.level, 1);
    assert!(!game.is_game_over());
    assert!(game.words().is_empty());
}

#[test]
fn test_words_war_target_locking_and_destruction() {
    let mut game = WordsWarGame::new(3);
    game.spawn_word("صخر", 50.0, 10.0, 1.0);
    game.spawn_word("صباح", 20.0, 30.0, 1.0); // lower word (y=30.0)

    // Type 'ص' -> should lock onto the lowest word ("صباح")
    let res1 = game.process_key('ص');
    assert!(matches!(res1, GameInputResult::CharMatched { .. }));
    assert!(game.is_locked());

    // Type 'ب'
    let res2 = game.process_key('ب');
    assert!(matches!(res2, GameInputResult::CharMatched { .. }));

    // Type 'ا'
    game.process_key('ا');

    // Type 'ح' -> completes word!
    let res4 = game.process_key('ح');
    assert!(matches!(res4, GameInputResult::WordDestroyed { score_gained: _ }));
    assert!(!game.is_locked());
    assert_eq!(game.score, 40); // 10 pts per char
    assert_eq!(game.words().len(), 1); // only "صخر" remains
}

#[test]
fn test_words_war_falling_and_life_loss() {
    let mut game = WordsWarGame::new(3);
    game.spawn_word("سريع", 50.0, 95.0, 10.0);

    // Tick 1 second -> word moves by 10.0 -> reaches y=105.0 (hits base)
    let lost_lives = game.tick(1.0);
    assert_eq!(lost_lives, 1);
    assert_eq!(game.lives, 2);
    assert!(game.words().is_empty());
}
