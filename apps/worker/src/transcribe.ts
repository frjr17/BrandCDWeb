import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { run } from "./ffmpeg";

export type Word = { start: number; end: number; word: string };
export type Segment = { start: number; end: number; text: string; words: Word[] };
export type Transcript = { language: string; segments: Segment[] };
/** The product talks to this interface only; Whisper runs self-hosted (Cloud Run container or the desktop sidecar). */
export interface TranscriptionProvider { transcribe(file: string, opts?: { lang?: "es" | "en" | "auto"; model?: string }): Promise<Transcript> }

export class FasterWhisperProvider implements TranscriptionProvider {
  constructor(private python = process.env.WHISPER_PYTHON ?? `${homedir()}/.local/share/whisper/venv/bin/python`) {}
  async transcribe(file: string, opts: { lang?: "es" | "en" | "auto"; model?: string } = {}): Promise<Transcript> {
    const script = fileURLToPath(new URL("../scripts/transcribe.py", import.meta.url));
    const { stdout } = await run(this.python, [script, file, "--model", opts.model ?? process.env.WHISPER_MODEL ?? "small", "--lang", opts.lang ?? "auto"]);
    return JSON.parse(stdout) as Transcript;
  }
}
export class MockTranscription implements TranscriptionProvider {
  constructor(private t: Transcript) {}
  async transcribe() { return this.t; }
}
