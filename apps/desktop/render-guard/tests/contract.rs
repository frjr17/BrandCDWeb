//! The fixture is produced by packages/edl (`buildArgs`): the guard must accept exactly what the web app sends.
use render_guard::{validate, Policy};
use std::fs;

#[test]
fn guard_accepts_the_arguments_the_web_builder_produces() {
    let raw = fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/tests/build-args.fixture.json")).unwrap();
    // tiny JSON string-array reader: the fixture is a flat array of strings
    let mut args: Vec<String> = Vec::new();
    let mut chars = raw.chars().peekable();
    while let Some(c) = chars.next() {
        if c != '"' { continue; }
        let mut s = String::new();
        while let Some(c) = chars.next() {
            match c {
                '"' => break,
                '\\' => match chars.next() { Some('n') => s.push('\n'), Some('"') => s.push('"'), Some('\\') => s.push('\\'), Some(o) => s.push(o), None => {} },
                o => s.push(o),
            }
        }
        args.push(s);
    }
    let dir = std::env::temp_dir().join(format!("render-guard-contract-{}", std::process::id()));
    fs::create_dir_all(&dir).unwrap();
    let mut allowed = Vec::new();
    for name in ["c1", "b1", "m1"] {
        let f = dir.join(format!("{name}.mp4"));
        fs::write(&f, b"x").unwrap();
        let canon = f.canonicalize().unwrap();
        for a in args.iter_mut() { if *a == format!("/CLIP/{name}.mp4") { *a = canon.to_string_lossy().into_owned(); } }
        allowed.push(canon);
    }
    let policy = Policy { allowed_inputs: allowed, out_dir: dir.join("out") };
    let v = validate(&args, &policy).unwrap_or_else(|e| panic!("guard refused the real builder output: {e}"));
    assert_eq!(v.output, policy.out_dir.join("reel.mp4"));
}

/// Real ffmpeg: the validated fixture renders a 9 s video, with captions, b-roll and music.
#[test]
fn validated_arguments_render_a_real_video() {
    use std::process::Command;
    if Command::new("ffmpeg").arg("-version").output().is_err() { eprintln!("ffmpeg not installed: skipped"); return; }
    let dir = std::env::temp_dir().join(format!("render-guard-e2e-{}", std::process::id()));
    fs::create_dir_all(&dir).unwrap();
    let mk = |name: &str, args: &[&str]| { let f = dir.join(name); let mut a: Vec<String> = vec!["-y".into(), "-loglevel".into(), "error".into()]; a.extend(args.iter().map(|x| x.to_string())); a.push(f.to_string_lossy().into_owned()); assert!(Command::new("ffmpeg").args(&a).status().unwrap().success()); f.canonicalize().unwrap() };
    let c1 = mk("c1.mp4", &["-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=30", "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000", "-t", "14", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac"]);
    let b1 = mk("b1.mp4", &["-f", "lavfi", "-i", "smptebars=size=1280x720:rate=30", "-t", "4", "-c:v", "libx264", "-pix_fmt", "yuv420p"]);
    let m1 = mk("m1.m4a", &["-f", "lavfi", "-i", "sine=frequency=220:sample_rate=48000", "-t", "10", "-c:a", "aac"]);
    let raw = fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/tests/build-args.fixture.json")).unwrap();
    let args: Vec<String> = raw.split('"').enumerate().filter(|(i, _)| i % 2 == 1).map(|(_, s)| s.replace("\\\"", "\"")).collect();
    let args: Vec<String> = args.into_iter().map(|a| match a.as_str() { "/CLIP/c1.mp4" => c1.to_string_lossy().into(), "/CLIP/b1.mp4" => b1.to_string_lossy().into(), "/CLIP/m1.mp4" => m1.to_string_lossy().into(), _ => a }).collect();
    let policy = Policy { allowed_inputs: vec![c1, b1, m1], out_dir: dir.join("out") };
    let v = validate(&args, &policy).expect("valid");
    render_guard::execute("ffmpeg", &v, Some("1\n00:00:00,000 --> 00:00:02,000\nHola\n")).expect("ffmpeg ran");
    let probe = Command::new("ffprobe").args(["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1"]).arg(&v.output).output().unwrap();
    let dur: f64 = String::from_utf8_lossy(&probe.stdout).trim().parse().unwrap();
    assert!((dur - 9.0).abs() < 0.5, "duration was {dur}");
}
