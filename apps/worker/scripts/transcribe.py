"""Word-timestamped transcription with faster-whisper (D10: self-hosted Whisper).
usage: transcribe.py FILE [--model small] [--lang es|en|auto]   -> JSON on stdout"""
import argparse, json, sys
from faster_whisper import WhisperModel

p = argparse.ArgumentParser()
p.add_argument("file"); p.add_argument("--model", default="small"); p.add_argument("--lang", default="auto")
a = p.parse_args()
m = WhisperModel(a.model, device="cpu", compute_type="int8")
segs, info = m.transcribe(a.file, language=None if a.lang == "auto" else a.lang, word_timestamps=True, vad_filter=True)
out = {"language": info.language, "segments": []}
for s in segs:
    out["segments"].append({"start": s.start, "end": s.end, "text": s.text.strip(),
                            "words": [{"start": w.start, "end": w.end, "word": w.word} for w in (s.words or [])]})
json.dump(out, sys.stdout, ensure_ascii=False)
