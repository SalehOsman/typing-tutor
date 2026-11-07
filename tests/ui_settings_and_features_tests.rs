use std::fs;
use std::path::Path;

#[test]
fn test_ui_settings_and_features_dom_elements() {
    let html_path = Path::new("assets/ui/index.html");
    let js_path = Path::new("assets/ui/app.js");

    assert!(html_path.exists(), "assets/ui/index.html must exist");
    assert!(js_path.exists(), "assets/ui/app.js must exist");

    let html_content = fs::read_to_string(html_path).expect("Failed to read index.html");
    let js_content = fs::read_to_string(js_path).expect("Failed to read app.js");

    // 1. Settings button and multi-tab modal elements
    assert!(html_content.contains("id=\"btn-settings\""), "Settings button must exist in HTML");
    assert!(html_content.contains("id=\"modal-settings\""), "Settings modal must exist in HTML");
    assert!(html_content.contains("id=\"tab-settings-trainees\""), "Trainees tab must exist in HTML");
    assert!(html_content.contains("id=\"tab-settings-articles\""), "Custom articles tab must exist in HTML");
    assert!(html_content.contains("id=\"tab-settings-dictations\""), "Custom dictations tab must exist in HTML");
    assert!(html_content.contains("id=\"tab-settings-preferences\""), "Preferences tab must exist in HTML");
    assert!(html_content.contains("id=\"trainees-management-list\""), "Trainees management list container must exist");

    // 2. Pace ghost racer bar
    assert!(html_content.contains("id=\"pace-racer-bar\""), "Pace racer bar must exist in HTML");
    assert!(html_content.contains("id=\"pace-delta-badge\""), "Pace delta badge must exist in HTML");
    assert!(html_content.contains("id=\"pace-user-marker\""), "User marker must exist in HTML");
    assert!(html_content.contains("id=\"pace-ghost-marker\""), "Ghost marker must exist in HTML");

    // 3. Timed test duration chips
    assert!(html_content.contains("id=\"chip-time-60\""), "1 min timer chip must exist");
    assert!(html_content.contains("id=\"chip-time-120\""), "2 min timer chip must exist");
    assert!(html_content.contains("id=\"chip-time-180\""), "3 min timer chip must exist");
    assert!(html_content.contains("id=\"chip-time-300\""), "5 min timer chip must exist");

    // 4. Achievement certificate modal
    assert!(html_content.contains("id=\"modal-certificate\""), "Certificate modal must exist in HTML");
    assert!(html_content.contains("id=\"cert-trainee-name\""), "Certificate trainee name must exist");
    assert!(html_content.contains("id=\"cert-net-wpm\""), "Certificate Net WPM must exist");
    assert!(html_content.contains("id=\"cert-accuracy\""), "Certificate accuracy must exist");
    assert!(html_content.contains("id=\"btn-print-certificate\""), "Print certificate action must exist");
    assert!(js_content.contains("btn-print-certificate") && js_content.contains("printCertificate"), "Print certificate button must be bound in app.js");

    // 5. JavaScript functions verification
    assert!(js_content.contains("function confirmDeleteTrainee"), "confirmDeleteTrainee must exist in app.js");
    assert!(js_content.contains("function renderTraineesManagementList"), "renderTraineesManagementList must exist in app.js");
    assert!(js_content.contains("function saveCustomArticle"), "saveCustomArticle must exist in app.js");
    assert!(js_content.contains("function deleteCustomArticle"), "deleteCustomArticle must exist in app.js");
    assert!(js_content.contains("function saveCustomDictation"), "saveCustomDictation must exist in app.js");
    assert!(js_content.contains("function deleteCustomDictation"), "deleteCustomDictation must exist in app.js");
    assert!(js_content.contains("function startWeakKeysDrill"), "startWeakKeysDrill must exist in app.js");
    assert!(js_content.contains("function openCertificateModal"), "openCertificateModal must exist in app.js");
    assert!(js_content.contains("function printCertificate"), "printCertificate must exist in app.js");
    assert!(js_content.contains("function updatePaceRacer"), "updatePaceRacer must exist in app.js");
    assert!(js_content.contains("AbortController"), "playDictationTrack must use AbortController to prevent concurrent track race conditions");
    assert!(js_content.contains("source.disconnect()"), "WebAudio nodes must disconnect on ended to prevent node leaks");

    // 6. Strict rebranding: Zero Sakhr or صخر mentions in UI files
    assert!(!html_content.contains("صخر"), "Zero صخر in index.html");
    assert!(!html_content.to_lowercase().contains("sakhr"), "Zero Sakhr in index.html");
    assert!(!js_content.contains("صخر"), "Zero صخر in app.js");
    assert!(!js_content.to_lowercase().contains("sakhr"), "Zero Sakhr in app.js");
}
