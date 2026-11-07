use typing_tutor::assets::loader::AssetRegistry;

#[test]
fn test_load_arabic_beginner_lesson_1() {
    let registry = AssetRegistry::new("assets");
    let lesson = registry
        .get_lesson("arabic", "beginner", 1)
        .expect("Lesson 1 Arabic Beginner should exist");

    assert_eq!(lesson.language, "arabic");
    assert_eq!(lesson.level, "beginner");
    assert_eq!(lesson.lesson_number, 1);
    assert!(!lesson.lines.is_empty());
    // Lesson 1 Home row starts with "كمنت شسيب"
    assert!(lesson.lines[0].contains("كمنت"));
    assert!(lesson.lines[0].contains("شسيب"));
}

#[test]
fn test_load_all_levels_lessons_exist() {
    let registry = AssetRegistry::new("assets");
    for level in ["beginner", "intermed", "advanced"] {
        for num in 1..=12 {
            let less = registry
                .get_lesson("arabic", level, num)
                .unwrap_or_else(|| panic!("Arabic {} lesson {} missing", level, num));
            assert_eq!(less.lesson_number, num);
        }
    }
}

#[test]
fn test_load_articles_categories() {
    let registry = AssetRegistry::new("assets");
    let articles = registry.get_articles("arabic", Some("history"));
    assert!(!articles.is_empty(), "Arabic history articles should exist");
    assert!(articles.len() >= 10);
}

#[test]
fn test_load_dictations() {
    let registry = AssetRegistry::new("assets");
    let dicts = registry.get_dictations("arabic");
    assert_eq!(dicts.len(), 5, "Should have 5 Arabic dictations");
    assert!(dicts[0].text.contains("السياحة"));
}
