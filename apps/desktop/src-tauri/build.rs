fn main() {
    // Declaring the commands makes Tauri generate `allow-<command>` permissions, which the capability file grants
    // to the web app's origin. Nothing else (no shell, no fs) is exposed to the page.
    tauri_build::try_build(
        tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(&["pick_footage", "render_local"])),
    )
    .expect("failed to run tauri-build");
}
