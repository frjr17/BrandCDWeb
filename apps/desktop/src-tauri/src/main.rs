// Brand CD desktop (P8). The UI is the web app (apps/web) loaded in a native window. This shell adds what a browser
// cannot do safely: let the user pick footage files and render an EDL with the local FFmpeg.
//
// Security model: the page can call exactly two commands (see capabilities/default.json), and `render_local` only
// runs ffmpeg arguments that pass `render_guard::validate`: inputs must be files picked in the native dialog,
// filters are allow-listed, and the output is a plain .mp4 name inside ~/Videos/Brand CD.
use render_guard::{execute, validate, Policy};
use serde::Deserialize;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{Manager, State, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_dialog::DialogExt;

const DEFAULT_URL: &str = "http://localhost:3000/es";

#[derive(Default)]
struct Picked(Mutex<Vec<PathBuf>>);

#[derive(Deserialize)]
struct RenderRequest {
    /// Arguments from `buildArgs` (packages/edl). The last one is the output file NAME, not a path.
    args: Vec<String>,
    /// Contents of captions.srt, when the EDL has captions.
    srt: Option<String>,
}

/// Opens the native file dialog. Only files chosen here can later be used as render inputs.
#[tauri::command]
async fn pick_footage(app: tauri::AppHandle, picked: State<'_, Picked>) -> Result<Vec<String>, String> {
    let chosen = app
        .dialog()
        .file()
        .add_filter("Video", &["mp4", "mov", "mkv", "webm", "m4v"])
        .add_filter("Audio", &["mp3", "m4a", "wav", "aac"])
        .blocking_pick_files()
        .unwrap_or_default();
    let mut out = Vec::new();
    let mut set = picked.0.lock().map_err(|_| "state poisoned".to_string())?;
    for f in chosen {
        let path = f.into_path().map_err(|e| e.to_string())?.canonicalize().map_err(|e| e.to_string())?;
        if !set.contains(&path) { set.push(path.clone()); }
        out.push(path.to_string_lossy().into_owned());
    }
    Ok(out)
}

/// Renders with the local ffmpeg. Returns the path of the finished file.
#[tauri::command]
async fn render_local(app: tauri::AppHandle, picked: State<'_, Picked>, req: RenderRequest) -> Result<String, String> {
    let out_dir = app.path().video_dir().map_err(|e| e.to_string())?.join("Brand CD");
    let policy = Policy { allowed_inputs: picked.0.lock().map_err(|_| "state poisoned".to_string())?.clone(), out_dir };
    let valid = validate(&req.args, &policy).map_err(|e| format!("refused: {e}"))?;
    let output = valid.output.to_string_lossy().into_owned();
    let srt = req.srt;
    tauri::async_runtime::spawn_blocking(move || execute("ffmpeg", &valid, srt.as_deref()))
        .await
        .map_err(|e| e.to_string())??;
    Ok(output)
}

/// Address of the web app: BRANDCD_URL, else ~/.config/brand-cd/url.txt, else the local dev server.
/// It must also be listed under `remote.urls` in capabilities/default.json, or the window cannot use the commands.
fn launch_url() -> tauri::Url {
    let from_file = || {
        let base = std::env::var_os("XDG_CONFIG_HOME").map(PathBuf::from).or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".config")))?;
        std::fs::read_to_string(base.join("brand-cd").join("url.txt")).ok()
    };
    let raw = std::env::var("BRANDCD_URL").ok().or_else(from_file).unwrap_or_else(|| DEFAULT_URL.to_string());
    match raw.trim().parse::<tauri::Url>() {
        Ok(u) if u.scheme() == "http" || u.scheme() == "https" => u,
        _ => DEFAULT_URL.parse().expect("default url"),
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(Picked::default())
        .invoke_handler(tauri::generate_handler![pick_footage, render_local])
        .setup(|app| {
            WebviewWindowBuilder::new(app, "main", WebviewUrl::External(launch_url()))
                .title("Brand CD")
                .inner_size(1440.0, 900.0)
                .min_inner_size(1024.0, 700.0)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Brand CD");
}
