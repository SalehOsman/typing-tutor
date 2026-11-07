use std::process::Command;

#[test]
fn test_run_node_js_test_suite() {
    let manifest_dir = env!("CARGO_MANIFEST_DIR");
    let output = match Command::new("node")
        .arg("--test")
        .arg("tests/js")
        .current_dir(manifest_dir)
        .output()
    {
        Ok(out) => out,
        Err(e) => {
            panic!(
                "Node.js is required to run JS tests: node command not found ({})",
                e
            );
        }
    };

    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);

    assert!(
        output.status.success(),
        "Node.js test suite failed:\nSTDOUT:\n{}\nSTDERR:\n{}",
        stdout,
        stderr
    );
}
