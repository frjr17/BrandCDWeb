//! The web UI computes the ffmpeg arguments for an EDL (packages/edl `buildArgs`); the desktop app only executes them.
//! A page must never be able to turn that into "run ffmpeg with any arguments" (read any file, write anywhere), so every
//! request goes through `validate` first. It is an ALLOW-list: unknown flags, filters or paths are refused.
use std::path::{Path, PathBuf};

#[derive(Debug, PartialEq, Eq)]
pub enum GuardError {
    Empty,
    UnknownFlag(String),
    MissingValue(String),
    BadValue(String, String),
    InputNotPicked(String),
    FilterNotAllowed(String),
    BadOutput(String),
}
impl std::fmt::Display for GuardError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{self:?}")
    }
}

/// What a request may touch: the files the user picked, and the folder renders are written to.
pub struct Policy {
    /// Canonical paths of the footage files chosen in the native file dialog.
    pub allowed_inputs: Vec<PathBuf>,
    pub out_dir: PathBuf,
}
#[derive(Debug)]
pub struct Validated {
    pub args: Vec<String>,
    pub output: PathBuf,
}

const FLAGS_NO_VALUE: [&str; 2] = ["-y", "-hide_banner"];
const FLAGS_WITH_VALUE: [&str; 11] = ["-i", "-filter_complex", "-map", "-t", "-c:v", "-preset", "-crf", "-pix_fmt", "-c:a", "-b:a", "-movflags"];
const FILTERS: [&str; 17] = [
    "trim", "setpts", "scale", "crop", "setsar", "fps", "format", "atrim", "asetpts", "aresample", "aformat", "concat", "overlay",
    "subtitles", "volume", "amix", "anull",
];
const PRESETS: [&str; 6] = ["ultrafast", "superfast", "veryfast", "faster", "fast", "medium"];

fn bad(flag: &str, v: &str) -> GuardError {
    GuardError::BadValue(flag.to_string(), v.chars().take(80).collect())
}

pub fn validate(args: &[String], policy: &Policy) -> Result<Validated, GuardError> {
    if args.is_empty() {
        return Err(GuardError::Empty);
    }
    let mut out_args: Vec<String> = Vec::new();
    let mut i = 0;
    let mut inputs = 0;
    while i < args.len() {
        let a = args[i].as_str();
        if FLAGS_NO_VALUE.contains(&a) {
            out_args.push(a.to_string());
            i += 1;
        } else if FLAGS_WITH_VALUE.contains(&a) {
            let v = args.get(i + 1).ok_or_else(|| GuardError::MissingValue(a.to_string()))?;
            check_value(a, v, policy)?;
            if a == "-i" {
                inputs += 1;
                let canon = Path::new(v).canonicalize().map_err(|_| GuardError::InputNotPicked(v.clone()))?;
                out_args.push(a.to_string());
                out_args.push(canon.to_string_lossy().into_owned());
            } else {
                out_args.push(a.to_string());
                out_args.push(v.clone());
            }
            i += 2;
        } else if a.starts_with('-') {
            return Err(GuardError::UnknownFlag(a.chars().take(40).collect()));
        } else {
            break; // first non-flag: the output file name, must be the last argument
        }
    }
    if inputs == 0 {
        return Err(GuardError::MissingValue("-i".into()));
    }
    let name = args.get(i).ok_or_else(|| GuardError::BadOutput("missing".into()))?;
    if i + 1 != args.len() {
        return Err(GuardError::BadOutput("the output must be the last argument".into()));
    }
    let output = output_path(name, &policy.out_dir)?;
    out_args.push(output.to_string_lossy().into_owned());
    Ok(Validated { args: out_args, output })
}

fn check_value(flag: &str, v: &str, policy: &Policy) -> Result<(), GuardError> {
    let num = |max: f64| v.parse::<f64>().ok().filter(|n| n.is_finite() && *n >= 0.0 && *n <= max).map(|_| ());
    let ok = match flag {
        "-i" => {
            let canon = Path::new(v).canonicalize().map_err(|_| GuardError::InputNotPicked(v.to_string()))?;
            return if policy.allowed_inputs.contains(&canon) { Ok(()) } else { Err(GuardError::InputNotPicked(v.to_string())) };
        }
        "-filter_complex" => return check_filters(v),
        "-map" => v.len() > 2 && v.starts_with('[') && v.ends_with(']') && v[1..v.len() - 1].chars().all(|c| c.is_ascii_alphanumeric()),
        "-t" => num(3600.0).is_some(),
        "-crf" => num(51.0).is_some(),
        "-c:v" => v == "libx264",
        "-c:a" => v == "aac",
        "-pix_fmt" => v == "yuv420p",
        "-movflags" => v == "+faststart",
        "-preset" => PRESETS.contains(&v),
        "-b:a" => v.len() <= 5 && v.ends_with('k') && v[..v.len() - 1].chars().all(|c| c.is_ascii_digit()) && v.len() > 1,
        _ => false,
    };
    if ok { Ok(()) } else { Err(bad(flag, v)) }
}

/// Splits a filtergraph on `,` and `;` that are not inside quotes or parentheses, then checks every filter name.
fn check_filters(graph: &str) -> Result<(), GuardError> {
    if graph.len() > 20_000 || graph.contains('\n') || graph.contains('\0') {
        return Err(bad("-filter_complex", "too long or has control characters"));
    }
    let mut parts: Vec<String> = Vec::new();
    let (mut cur, mut depth, mut quote) = (String::new(), 0i32, false);
    for c in graph.chars() {
        match c {
            '\'' => { quote = !quote; cur.push(c); }
            '(' if !quote => { depth += 1; cur.push(c); }
            ')' if !quote => { depth -= 1; cur.push(c); }
            ',' | ';' if !quote && depth == 0 => parts.push(std::mem::take(&mut cur)),
            _ => cur.push(c),
        }
    }
    if quote || depth != 0 {
        return Err(bad("-filter_complex", "unbalanced quotes or parentheses"));
    }
    parts.push(cur);
    for part in parts {
        // strip leading input labels [0:v][v1] and trailing output labels
        let mut s = part.trim();
        while s.starts_with('[') {
            let end = s.find(']').ok_or_else(|| bad("-filter_complex", s))?;
            s = s[end + 1..].trim_start();
        }
        let body = strip_output_labels(s);
        if body.is_empty() { continue; }
        let (name, rest) = match body.find('=') { Some(p) => (&body[..p], &body[p + 1..]), None => (body, "") };
        if !FILTERS.contains(&name) {
            return Err(GuardError::FilterNotAllowed(name.chars().take(40).collect()));
        }
        if name == "subtitles" && !subtitles_ok(rest) {
            return Err(GuardError::FilterNotAllowed("subtitles may only use captions.srt".into()));
        }
    }
    Ok(())
}

fn strip_output_labels(mut s: &str) -> &str {
    loop {
        let t = s.trim_end();
        if t.ends_with(']') {
            if let Some(p) = t.rfind('[') { s = &t[..p]; continue; }
        }
        return t;
    }
}

fn subtitles_ok(rest: &str) -> bool {
    let after = match rest.strip_prefix("captions.srt") { Some(a) => a, None => return false };
    if after.is_empty() { return true; }
    match after.strip_prefix(":force_style='") {
        Some(style) => style.ends_with('\'') && style[..style.len() - 1].chars().all(|c| c.is_ascii_alphanumeric() || "=,._ -".contains(c)),
        None => false,
    }
}

fn output_path(name: &str, dir: &Path) -> Result<PathBuf, GuardError> {
    let ok = !name.is_empty() && name.len() <= 100 && name.ends_with(".mp4") && !name.starts_with('.')
        && name.chars().all(|c| c.is_ascii_alphanumeric() || "._ -".contains(c)) && !name.contains("..");
    if ok { Ok(dir.join(name)) } else { Err(GuardError::BadOutput(name.chars().take(60).collect())) }
}

/// Runs ffmpeg for a validated request, never through a shell. `captions.srt` is written to a private work folder that
/// is the process's working directory, which is the only place the `subtitles` filter is allowed to read from.
pub fn execute(ffmpeg: &str, v: &Validated, srt: Option<&str>) -> Result<(), String> {
    use std::process::{Command, Stdio};
    if let Some(parent) = v.output.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("could not create the output folder: {e}"))?;
    }
    let work = std::env::temp_dir().join(format!("bcd-desktop-{}-{}", std::process::id(), std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0)));
    std::fs::create_dir_all(&work).map_err(|e| e.to_string())?;
    let result = (|| {
        if let Some(text) = srt { std::fs::write(work.join("captions.srt"), text).map_err(|e| e.to_string())?; }
        let out = Command::new(ffmpeg).args(&v.args).current_dir(&work).stdin(Stdio::null()).output()
            .map_err(|e| format!("could not start ffmpeg: {e}"))?;
        if out.status.success() { Ok(()) } else {
            let err = String::from_utf8_lossy(&out.stderr);
            let tail: String = err.chars().rev().take(800).collect::<Vec<_>>().into_iter().rev().collect();
            Err(tail)
        }
    })();
    let _ = std::fs::remove_dir_all(&work);
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn setup() -> (Policy, String, PathBuf) {
        let dir = std::env::temp_dir().join(format!("render-guard-{}-{}", std::process::id(), std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
        fs::create_dir_all(&dir).unwrap();
        let clip = dir.join("clip.mp4");
        fs::write(&clip, b"x").unwrap();
        let canon = clip.canonicalize().unwrap();
        (Policy { allowed_inputs: vec![canon.clone()], out_dir: dir.join("out") }, canon.to_string_lossy().into_owned(), dir)
    }
    fn s(v: &[&str]) -> Vec<String> { v.iter().map(|x| x.to_string()).collect() }

    // The exact shape `buildArgs` produces (packages/edl), with captions and music.
    fn real(clip: &str) -> Vec<String> {
        s(&["-y", "-hide_banner", "-i", clip, "-filter_complex",
            "[0:v]trim=start=0:end=3,setpts=PTS-STARTPTS,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30,format=yuv420p[v0];[0:a]atrim=start=0:end=3,asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo[a0];[v0][a0]concat=n=1:v=1:a=1[vb][ab];[0:v]trim=start=0:end=2,setpts=PTS-STARTPTS+1/TB,scale=1080:1920[b0];[vb][b0]overlay=enable='between(t,1,3)':eof_action=pass[o0];[o0]subtitles=captions.srt:force_style='Fontsize=18,Bold=1,Alignment=2,MarginV=120,Outline=2'[vout];[ab]volume=-18dB[amix]",
            "-map", "[vout]", "-map", "[amix]", "-t", "3", "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "reel.mp4"])
    }

    #[test]
    fn accepts_what_the_web_builder_produces_and_rewrites_the_output_into_the_out_dir() {
        let (p, clip, _d) = setup();
        let v = validate(&real(&clip), &p).expect("valid");
        assert_eq!(v.output, p.out_dir.join("reel.mp4"));
        assert_eq!(v.args.last().unwrap(), &v.output.to_string_lossy());
    }
    #[test]
    fn refuses_inputs_the_user_did_not_pick() {
        let (p, _c, d) = setup();
        let other = d.join("other.mp4"); fs::write(&other, b"y").unwrap();
        let mut a = real(&other.to_string_lossy());
        assert!(matches!(validate(&a, &p), Err(GuardError::InputNotPicked(_))));
        a[3] = "/etc/passwd".into();
        assert!(matches!(validate(&a, &p), Err(GuardError::InputNotPicked(_))));
        a[3] = "/does/not/exist.mp4".into();
        assert!(matches!(validate(&a, &p), Err(GuardError::InputNotPicked(_))));
    }
    #[test]
    fn refuses_a_symlink_that_points_outside_the_picked_files() {
        let (p, _c, d) = setup();
        let link = d.join("link.mp4");
        #[cfg(unix)] std::os::unix::fs::symlink("/etc/passwd", &link).unwrap();
        assert!(matches!(validate(&real(&link.to_string_lossy()), &p), Err(GuardError::InputNotPicked(_))));
    }
    #[test]
    fn refuses_unknown_flags_and_values() {
        let (p, clip, _d) = setup();
        for extra in [vec!["-f", "lavfi"], vec!["-protocol_whitelist", "file"], vec!["-i", "pipe:0"], vec!["-vf", "movie=/etc/passwd"]] {
            let mut a = s(&["-y", "-i", &clip]); a.extend(extra.iter().map(|x| x.to_string())); a.push("o.mp4".into());
            assert!(validate(&a, &p).is_err(), "{extra:?}");
        }
        assert!(validate(&real(&clip), &p).is_ok());
        let mut b = real(&clip); let k = b.iter().position(|x| x == "libx264").unwrap(); b[k] = "libx265".into();
        assert!(matches!(validate(&b, &p), Err(GuardError::BadValue(..))));
    }
    #[test]
    fn refuses_filters_that_read_files_or_run_things() {
        let (p, clip, _d) = setup();
        let with = |graph: &str| { let mut a = real(&clip); let k = a.iter().position(|x| x == "-filter_complex").unwrap(); a[k + 1] = graph.into(); a };
        for g in ["movie=/etc/passwd[v]", "[0:v]movie=/etc/passwd,scale=1:1[v]", "[0:v]subtitles=/etc/passwd[v]", "[0:v]subtitles=captions.srt:fontsdir=/etc[v]", "[0:v]drawtext=textfile=/etc/passwd[v]", "[0:v]sendcmd=f=/x[v]", "amovie=/etc/hosts[a]", "[0:v]scale=1:1[v];[v]lavfi=x[o]", "[0:v]scale=(1:1[v]", "[0:v]scale='1:1[v]"] {
            assert!(validate(&with(g), &p).is_err(), "{g}");
        }
    }
    #[test]
    fn output_must_be_a_plain_mp4_name_and_last() {
        let (p, clip, _d) = setup();
        for name in ["../escape.mp4", "/etc/cron.d/x.mp4", "a/b.mp4", "x.sh", ".hidden.mp4", "x;rm.mp4", ""] {
            let mut a = real(&clip); *a.last_mut().unwrap() = name.into();
            assert!(validate(&a, &p).is_err(), "{name}");
        }
        let mut a = real(&clip); a.push("extra".into());
        assert!(matches!(validate(&a, &p), Err(GuardError::BadOutput(_))));
        assert!(matches!(validate(&[], &p), Err(GuardError::Empty)));
    }
    #[test]
    fn needs_at_least_one_input() {
        let (p, _c, _d) = setup();
        assert!(validate(&s(&["-y", "o.mp4"]), &p).is_err());
    }
}
