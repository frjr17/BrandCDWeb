# Desktop app (Linux, Tauri 2)

Status 12-19-2026: **scaffold only. Not compiled and not packaged**, because this dev container has no Rust toolchain.

## What it is
`apps/desktop` wraps the web app in a Tauri window and adds a `render_edl` command that runs the local FFmpeg with the argument list built by `buildArgs` (`apps/worker/src/render.ts`). The cloud worker and the desktop use the same EDL and the same function, so output matches.

## Build it on Fedora (step by step)
1. Install system packages: `sudo dnf install -y rust cargo webkit2gtk4.1-devel openssl-devel librsvg2-devel libappindicator-gtk3-devel rpm-build ffmpeg`.
2. From the repo root: `npm install`.
3. Export the web UI as static files. The desktop loads `apps/web/out`, so `apps/web` needs `output: "export"` for this build (the UI is client-renderable by design, decision D24; routes with server features such as the approval API stay on the hosted backend). This switch is **not done yet**: it is the first task of P8 when a toolchain is available.
4. Put an FFmpeg binary named for your target triple in `apps/desktop/src-tauri/binaries/` (for example `ffmpeg-x86_64-unknown-linux-gnu`) so it ships as a sidecar.
5. Run `npm run dev -w @brandcd/desktop` to try it, then `npm run build:rpm -w @brandcd/desktop`.
6. The rpm is in `apps/desktop/src-tauri/target/release/bundle/rpm/`. Install with `sudo dnf install ./Brand-CD-*.rpm`.

## Open items
- Enable static export in `apps/web` for the desktop build and check every route works without server rendering.
- Wire the web Studio "Render" button to `invoke("render_edl")` when running inside Tauri (feature-detect `window.__TAURI__`).
- Icons: only placeholders from the PWA icons; generate the full set with `tauri icon`.
- Signing and auto-update are not set up.
