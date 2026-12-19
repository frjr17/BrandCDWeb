// Brand CD desktop (P8). The UI is the web app. This shell adds one thing the browser cannot do:
// run FFmpeg locally to render an EDL (the same EDL JSON the cloud worker consumes, apps/worker/src/render.ts).
//
// STATUS: scaffold, NOT compiled or tested (no Rust toolchain in the dev container). See docs/DESKTOP.md.
use serde::Deserialize;
use std::process::Command;

#[derive(Deserialize)]
struct RenderRequest {
    /// Full ffmpeg argument list produced by `buildArgs` in apps/worker (the web side computes it, Rust only executes it).
    args: Vec<String>,
    cwd: Option<String>,
}

#[tauri::command]
fn render_edl(req: RenderRequest) -> Result<String, String> {
    // Only ffmpeg is ever executed, and never through a shell.
    let mut cmd = Command::new("ffmpeg");
    cmd.args(&req.args);
    if let Some(cwd) = req.cwd { cmd.current_dir(cwd); }
    let out = cmd.output().map_err(|e| format!("could not start ffmpeg: {e}"))?;
    if out.status.success() { Ok("ok".into()) } else { Err(String::from_utf8_lossy(&out.stderr).chars().rev().take(800).collect::<String>().chars().rev().collect()) }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![render_edl])
        .run(tauri::generate_context!())
        .expect("error while running Brand CD");
}
