//! tests/window_launch_tests.rs
//! Behavioural verification of the desktop window launch configuration,
//! Windows installer/workflow invariants, and static-CRT PE import constraints.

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

#[cfg(all(windows, target_env = "msvc"))]
mod windows_crt_tests {
    use std::fs;
    use std::path::Path;

    fn read_u16_le(bytes: &[u8], off: usize) -> Result<u16, String> {
        let slice = bytes
            .get(off..off + 2)
            .ok_or_else(|| format!("Unexpected EOF reading u16 at offset 0x{:x}", off))?;
        Ok(u16::from_le_bytes([slice[0], slice[1]]))
    }

    fn read_u32_le(bytes: &[u8], off: usize) -> Result<u32, String> {
        let slice = bytes
            .get(off..off + 4)
            .ok_or_else(|| format!("Unexpected EOF reading u32 at offset 0x{:x}", off))?;
        Ok(u32::from_le_bytes([slice[0], slice[1], slice[2], slice[3]]))
    }

    /// Parses the PE32/PE32+ Import Directory and returns lowercase imported DLL names.
    fn parse_pe_imported_dlls(bytes: &[u8]) -> Result<Vec<String>, String> {
        if bytes.len() < 0x40 || &bytes[0..2] != b"MZ" {
            return Err("Not a valid MZ executable".to_string());
        }
        let pe_off = read_u32_le(bytes, 0x3c)? as usize;
        if pe_off.saturating_add(24) > bytes.len()
            || bytes.get(pe_off..pe_off + 4) != Some(b"PE\0\0")
        {
            return Err("Invalid PE signature".to_string());
        }

        let num_sections = read_u16_le(bytes, pe_off + 6)? as usize;
        let opt_size = read_u16_le(bytes, pe_off + 20)? as usize;
        let opt_off = pe_off + 24;
        if opt_off.saturating_add(opt_size) > bytes.len() {
            return Err("Truncated PE optional header".to_string());
        }

        let magic = read_u16_le(bytes, opt_off)?;
        let (num_rvas_off, import_dd_off) = match magic {
            0x20b if opt_size >= 128 => (opt_off + 108, opt_off + 120),
            0x10b if opt_size >= 112 => (opt_off + 92, opt_off + 104),
            0x20b | 0x10b => return Err("Optional header too small for data directories".to_string()),
            other => return Err(format!("Unsupported PE optional header magic: 0x{:x}", other)),
        };

        let num_rvas = read_u32_le(bytes, num_rvas_off)?;
        if num_rvas < 2 {
            return Ok(Vec::new());
        }

        let imp_rva = read_u32_le(bytes, import_dd_off)?;
        let imp_size = read_u32_le(bytes, import_dd_off + 4)?;
        if imp_rva == 0 || imp_size == 0 {
            return Ok(Vec::new());
        }

        let sec_off = opt_off + opt_size;
        let sec_table_end = sec_off
            .checked_add(num_sections.saturating_mul(40))
            .ok_or_else(|| "Section table overflow".to_string())?;
        if sec_table_end > bytes.len() {
            return Err("Truncated PE section table".to_string());
        }

        let mut sections = Vec::with_capacity(num_sections);
        for i in 0..num_sections {
            let s = sec_off + i * 40;
            let va = read_u32_le(bytes, s + 12)?;
            let raw_size = read_u32_le(bytes, s + 16)?;
            let raw_ptr = read_u32_le(bytes, s + 20)?;
            sections.push((va, raw_size, raw_ptr));
        }

        let rva_to_offset = |rva: u32| -> Option<usize> {
            for &(va, raw_size, raw_ptr) in &sections {
                if rva >= va && (rva - va) < raw_size {
                    let file_off = (raw_ptr as usize).checked_add((rva - va) as usize)?;
                    if file_off < bytes.len() {
                        return Some(file_off);
                    }
                }
            }
            None
        };

        let imp_off = rva_to_offset(imp_rva)
            .ok_or_else(|| format!("Import directory RVA 0x{:x} has no file mapping", imp_rva))?;
        let imp_end = imp_off.saturating_add(imp_size as usize).min(bytes.len());

        let mut dlls = Vec::new();
        let mut desc_off = imp_off;
        while desc_off.saturating_add(20) <= imp_end {
            let name_rva = read_u32_le(bytes, desc_off + 12)?;
            if name_rva == 0 {
                break;
            }
            let name_off = rva_to_offset(name_rva)
                .ok_or_else(|| format!("Import DLL name RVA 0x{:x} unmapped", name_rva))?;
            let tail = &bytes[name_off..];
            let nul_pos = tail
                .iter()
                .position(|&b| b == 0)
                .ok_or_else(|| "Unterminated import DLL name".to_string())?;
            let dll_name = String::from_utf8_lossy(&tail[..nul_pos]).to_ascii_lowercase();
            dlls.push(dll_name);
            desc_off += 20;
        }
        Ok(dlls)
    }

    #[test]
    fn test_windows_msvc_binary_has_no_vcruntime_dll_imports() {
        let exe_path = std::env::current_exe().expect("current_exe path must resolve");
        let bytes = fs::read(&exe_path).expect("failed to read compiled MSVC executable");
        let imports = parse_pe_imported_dlls(&bytes).expect("PE import parsing must succeed");

        assert!(
            imports.iter().any(|dll| dll == "kernel32.dll"),
            "Expected kernel32.dll in PE imports of {}, found {:?}",
            exe_path.display(),
            imports
        );

        let forbidden: Vec<&String> = imports
            .iter()
            .filter(|dll| {
                dll.starts_with("vcruntime140")
                    || dll.starts_with("msvcp140")
                    || dll.starts_with("concrt140")
                    || dll.starts_with("vccorlib140")
                    || dll.as_str() == "webview2loader.dll"
            })
            .collect();

        assert!(
            forbidden.is_empty(),
            "Compiled Windows MSVC binary {} must not dynamically import VC++ runtime or WebView2Loader DLLs, found: {:?}",
            exe_path.display(),
            forbidden
        );
    }

    #[test]
    fn test_cargo_config_enables_static_crt_for_windows_msvc() {
        let root = Path::new(env!("CARGO_MANIFEST_DIR"));
        let config_path = root.join(".cargo").join("config.toml");
        let config = fs::read_to_string(&config_path).unwrap_or_else(|e| {
            panic!("Missing {} ({})", config_path.display(), e);
        });

        assert!(
            config.contains("cfg(all(windows, target_env = \"msvc\"))"),
            ".cargo/config.toml must scope rustflags to cfg(all(windows, target_env = \"msvc\"))"
        );
        assert!(
            config.contains("target-feature=+crt-static"),
            ".cargo/config.toml must enable target-feature=+crt-static"
        );
    }

    #[test]
    fn test_release_workflow_verifies_static_crt_pe_imports() {
        let root = Path::new(env!("CARGO_MANIFEST_DIR"));
        let script_path = root.join("scripts").join("verify_pe_imports.ps1");
        let script = fs::read_to_string(&script_path).unwrap_or_else(|e| {
            panic!("Missing {} ({})", script_path.display(), e);
        });

        for required in [
            "kernel32.dll",
            "vcruntime140",
            "msvcp140",
            "concrt140",
            "vccorlib140",
            "webview2loader",
        ] {
            assert!(
                script.to_ascii_lowercase().contains(required),
                "scripts/verify_pe_imports.ps1 must check '{}'",
                required
            );
        }

        let ci_yml = fs::read_to_string(root.join(".github/workflows/ci.yml")).unwrap();
        let release_yml = fs::read_to_string(root.join(".github/workflows/release.yml")).unwrap();
        for (label, yaml) in [("ci.yml", &ci_yml), ("release.yml", &release_yml)] {
            assert!(
                !yaml.contains("RUSTFLAGS:"),
                "{} must not set RUSTFLAGS env var (which overrides .cargo/config.toml)",
                label
            );
        }

        let build_pos = release_yml
            .find("Compile Release Binary")
            .expect("release.yml must have Compile Release Binary step");
        let verify_pos = release_yml
            .find("scripts/verify_pe_imports.ps1")
            .expect("release.yml must invoke scripts/verify_pe_imports.ps1");
        let iscc_pos = release_yml
            .find("iscc packaging/installer.iss")
            .expect("release.yml must invoke iscc packaging/installer.iss");
        let zip_pos = release_yml
            .find("Package Portable ZIP")
            .expect("release.yml must have Package Portable ZIP step");

        assert!(
            build_pos < verify_pos && verify_pos < iscc_pos && iscc_pos < zip_pos,
            "release.yml must verify static CRT PE imports after Compile Release Binary and before Inno Setup / Portable ZIP packaging"
        );
        assert!(
            release_yml.contains("target\\release\\typing-tutor.exe"),
            "release.yml must target target\\release\\typing-tutor.exe in PE import verification"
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
