import { spawn } from "node:child_process";

export function run(cmd: string, args: string[], opts: { cwd?: string } = {}): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd: opts.cwd });
    let stdout = "", stderr = "";
    p.stdout.on("data", (d) => (stdout += d)); p.stderr.on("data", (d) => (stderr += d));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve({ stdout, stderr }) : reject(new Error(`${cmd} exited ${code}: ${stderr.slice(-800)}`))));
  });
}
export async function probe(file: string) {
  const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height", "-of", "json", file]);
  const j = JSON.parse(stdout);
  const v = (j.streams as any[]).find((s) => s.codec_type === "video");
  return { duration: parseFloat(j.format.duration) as number, width: v?.width as number | undefined, height: v?.height as number | undefined, hasAudio: (j.streams as any[]).some((s) => s.codec_type === "audio") };
}
