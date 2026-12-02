//! tests/window_launch_tests.rs
//! Behavioural verification of the desktop window launch configuration,
//! Windows installer/workflow invariants, dynamic-CRT defaults, and release scripts.

use typing_tutor::ui::window::WindowLaunchConfig;

#[test]
fn test_window_launch_config_defaults() {
    let cfg = WindowLaunchConfig::default();
    assert_eq!(cfg.title, "Typing Tutor");
    assert!(cfg.maximized, "Desktop window must launch maximized");
    assert!(cfg.focused, "Desktop window must launch focused");
    assert!(cfg.elevate_on_launch, "Desktop window must elevate topmost then restore on launch");
    assert!(cfg.logical_width >= 1000.0 && cfg.logical_height >= 700.0);
}

fn extract_toml_package_version(cargo_toml: &str) -> Option<&str> {
    cargo_toml.lines().find_map(|line| {
        let trimmed = line.trim();
        trimmed
            .strip_prefix("version")
            .and_then(|rest| rest.trim_start().strip_prefix('='))
            .map(str::trim)
            .and_then(|v| v.strip_prefix('"')?.strip_suffix('"'))
    })
}

fn extract_iss_define_version(iss: &str) -> Option<&str> {
    iss.lines().find_map(|line| {
        line.trim()
            .strip_prefix("#define MyAppVersion")
            .map(str::trim)
            .and_then(|v| v.strip_prefix('"')?.strip_suffix('"'))
    })
}

fn assert_workflow_uses_are_full_sha_pinned(path_label: &str, yaml: &str) {
    let mut found_uses = 0usize;
    for (idx, line) in yaml.lines().enumerate() {
        let trimmed = line.trim();
        let after_uses = if let Some(rest) = trimmed.strip_prefix("- uses:") {
            rest
        } else if let Some(rest) = trimmed.strip_prefix("uses:") {
            rest
        } else {
            continue;
        };
        let action_ref = after_uses.split('#').next().unwrap_or("").trim();
        found_uses += 1;
        let (_action, rev) = action_ref.split_once('@').unwrap_or_else(|| {
            panic!("{} line {} uses unpinned action '{}'", path_label, idx + 1, action_ref)
        });
        assert!(
            rev.len() == 40 && rev.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f')),
            "{} line {} action '{}' must be pinned by a 40-char lowercase commit SHA, found '{}'",
            path_label,
            idx + 1,
            action_ref,
            rev
        );
    }
    assert!(found_uses > 0, "{} must declare workflow actions", path_label);
}

#[test]
fn test_installer_iss_metadata_and_webview2_bootstrapper() {
    use std::fs;
    use std::path::Path;

    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let iss = fs::read_to_string(root.join("packaging/installer.iss"))
        .expect("Failed to read packaging/installer.iss");

    for required in [
        "#define MyAppPublisher \"Saleh Osman\"",
        "https://github.com/SalehOsman/typing-tutor",
        "LicenseFile=LICENSE",
        "UninstallDisplayIcon={app}\\app.ico",
        "THIRD_PARTY_LICENSES.md",
        "README.en.md",
        "EdgeUpdate\\Clients\\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
        "HKLM",
        "HKCU",
        "https://go.microsoft.com/fwlink/p/?LinkId=2124703",
        "MicrosoftEdgeWebview2Setup.exe",
        "/silent /install",
        "ShouldInstallWebView2",
        "ShowBaseNameInsteadOfUrl",
        "AbortedByUser",
        "except",
        "ArchitecturesAllowed=x64compatible",
        "PrivilegesRequired=admin",
        "{sys}\\vcruntime140.dll",
        "{sys}\\vcruntime140_1.dll",
        "SOFTWARE\\Microsoft\\VisualStudio\\14.0\\VC\\Runtimes\\x64",
        "https://aka.ms/vs/17/release/vc_redist.x64.exe",
        "vc_redist.x64.exe",
        "/install /quiet /norestart",
        "VCRedistDownloadPage",
        "WebView2DownloadPage",
        "QuietUninstallString",
        "CurStepChanged",
        "ssInstall",
        "NeedRestart",
        "ShouldLaunchAfterInstall",
        "ResultCode = 3010",
        "ResultCode <> 1638",
        "not ShouldInstallVCRedist",
    ] {
        assert!(
            iss.contains(required),
            "packaging/installer.iss must contain '{}'",
            required
        );
    }

    for forbidden in [
        "saleh-alghmdi",
        "EdgeUpdateClient",
        "idp.dll",
        "itdownload.dll",
        "SetProgress",
    ] {
        assert!(
            !iss.contains(forbidden),
            "packaging/installer.iss must not contain '{}'",
            forbidden
        );
    }

    let run_section = iss
        .split("[Run]")
        .nth(1)
        .and_then(|rest| rest.split("\n[").next())
        .expect("packaging/installer.iss must define [Run] section");
    let bootstrap_pos = run_section
        .find("MicrosoftEdgeWebview2Setup.exe\"; Parameters: \"/silent /install\"")
        .expect("WebView2 [Run] bootstrapper entry missing");
    let launch_pos = run_section
        .find("Filename: \"{app}\\{#MyAppExeName}\"")
        .expect("Post-install launch [Run] entry missing");
    assert!(
        bootstrap_pos < launch_pos,
        "WebView2 bootstrapper [Run] entry must run before launching Typing Tutor"
    );
}

#[test]
fn test_github_workflows_sha_pinned_and_version_parity() {
    use std::fs;
    use std::path::Path;

    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let cargo_toml = fs::read_to_string(root.join("Cargo.toml")).unwrap();
    let iss = fs::read_to_string(root.join("packaging/installer.iss")).unwrap();
    let ci_yml = fs::read_to_string(root.join(".github/workflows/ci.yml")).unwrap();
    let release_yml = fs::read_to_string(root.join(".github/workflows/release.yml")).unwrap();

    let cargo_ver = extract_toml_package_version(&cargo_toml)
        .expect("Cargo.toml must declare package version");
    let iss_ver = extract_iss_define_version(&iss)
        .expect("installer.iss must declare MyAppVersion");
    assert_eq!(cargo_ver, iss_ver, "Cargo.toml and installer.iss versions must match");

    assert_workflow_uses_are_full_sha_pinned(".github/workflows/ci.yml", &ci_yml);
    assert_workflow_uses_are_full_sha_pinned(".github/workflows/release.yml", &release_yml);

    assert!(
        ci_yml.contains("permissions:") && ci_yml.contains("contents: read"),
        "ci.yml must declare least-privilege contents: read permissions"
    );
    assert!(
        release_yml.contains("permissions:") && release_yml.contains("contents: write"),
        "release.yml must declare explicit contents: write permissions"
    );

    for (label, yaml) in [("ci.yml", &ci_yml), ("release.yml", &release_yml)] {
        assert!(
            yaml.contains("toolchain: stable"),
            "{} must pass toolchain: stable explicitly to SHA-pinned dtolnay/rust-toolchain",
            label
        );
        assert!(
            yaml.contains("shell: bash\n        run: node --test tests/js/*.test.js")
                || yaml.contains("shell: bash\r\n        run: node --test tests/js/*.test.js"),
            "{} must execute node --test tests/js/*.test.js via shell: bash",
            label
        );
    }

    assert!(
        ci_yml.contains("MyAppVersion") && ci_yml.contains("Cargo.toml"),
        "ci.yml must validate Cargo.toml vs installer.iss version parity"
    );
    assert!(
        release_yml.contains("GITHUB_REF_NAME") && release_yml.contains("MyAppVersion"),
        "release.yml must validate release tag parity against Cargo.toml and installer.iss"
    );
    assert!(
        !release_yml.contains("TypingTutor-v1.0.0-Portable.zip"),
        "release.yml must derive portable ZIP filename dynamically from tag"
    );
    assert!(
        release_yml.contains("portable.txt"),
        "release.yml must bundle portable.txt inside Portable ZIP release"
    );
    assert!(
        release_yml.contains("README.en.md"),
        "release.yml must bundle README.en.md alongside README.md inside Portable ZIP release"
    );
}

#[cfg(windows)]
mod release_script_tests {
    use std::fs;
    use std::path::Path;

    #[test]
    fn test_dynamic_crt_build_uses_default_msvc_linkage() {
        let root = Path::new(env!("CARGO_MANIFEST_DIR"));
        assert!(
            !root.join(".cargo").join("config.toml").exists(),
            ".cargo/config.toml must not force +crt-static (use default MSVC dynamic CRT matching v1.0.0)"
        );
        assert!(
            !root.join("scripts").join("verify_pe_imports.ps1").exists(),
            "scripts/verify_pe_imports.ps1 must be removed when using default dynamic CRT linkage"
        );
        let release_yml = fs::read_to_string(root.join(".github/workflows/release.yml")).unwrap();
        assert!(
            !release_yml.contains("verify_pe_imports.ps1"),
            ".github/workflows/release.yml must not invoke verify_pe_imports.ps1 under dynamic CRT linkage"
        );
    }

    #[test]
    fn test_generate_sha256sums_script_outputs_hashes_with_filenames() {
        let root = Path::new(env!("CARGO_MANIFEST_DIR"));
        let script_path = root.join("scripts").join("generate_sha256sums.ps1");
        let script_src = fs::read_to_string(&script_path).unwrap_or_else(|e| {
            panic!("Missing {} ({})", script_path.display(), e);
        });
        assert!(
            !script_src.contains("Get-FileHash"),
            "scripts/generate_sha256sums.ps1 must use .NET SHA256 rather than Get-FileHash (which breaks under pwsh-inherited PSModulePath on GitHub Actions)"
        );

        let release_yml = fs::read_to_string(root.join(".github/workflows/release.yml")).unwrap();
        assert!(
            release_yml.contains("scripts/generate_sha256sums.ps1"),
            "release.yml must invoke scripts/generate_sha256sums.ps1"
        );
        assert!(
            !release_yml.contains("$($_.Name)"),
            "release.yml must not reference nonexistent Get-FileHash $_.Name property"
        );

        let unique = format!(
            "tt_sha256_test_{}_{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        );
        let temp_dir = std::env::temp_dir().join(unique);
        fs::create_dir_all(&temp_dir).unwrap();

        let setup_file = temp_dir.join("TypingTutor-Setup.exe");
        let zip_file = temp_dir.join("TypingTutor-v1.0.1-Portable.zip");
        let sums_file = temp_dir.join("SHA256SUMS.txt");
        fs::write(&setup_file, b"abc").unwrap();
        fs::write(&zip_file, b"").unwrap();
        fs::write(&sums_file, b"stale checksum content").unwrap();

        let output = std::process::Command::new("powershell")
            .env("PSModulePath", temp_dir.to_str().unwrap())
            .args([
                "-NoProfile",
                "-ExecutionPolicy",
                "Bypass",
                "-File",
                script_path.to_str().unwrap(),
                "-Directory",
                temp_dir.to_str().unwrap(),
            ])
            .output()
            .expect("Failed to execute powershell generate_sha256sums.ps1");

        let sums_raw = fs::read_to_string(&sums_file);
        let _ = fs::remove_dir_all(&temp_dir);

        assert!(
            output.status.success(),
            "generate_sha256sums.ps1 failed: {}",
            String::from_utf8_lossy(&output.stderr)
        );
        let sums = sums_raw.expect("SHA256SUMS.txt must be written");
        assert!(
            !sums.contains('\r'),
            "SHA256SUMS.txt must use LF line endings for GNU sha256sum compatibility"
        );
        let expected = concat!(
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad  TypingTutor-Setup.exe\n",
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  TypingTutor-v1.0.1-Portable.zip\n"
        );
        assert_eq!(sums, expected);
    }
}
