import { cloudFromEnv } from "./cloud";
import { drain } from "./jobs";
import { FasterWhisperProvider } from "./transcribe";

/** Worker process: `npm run serve -w @brandcd/worker`. Polls the queue; run it on Cloud Run (min instances 1) or locally. */
const { queue, files } = cloudFromEnv();
const transcriber = new FasterWhisperProvider();
const every = Number(process.env.WORKER_POLL_MS ?? 3000);
let stop = false;
process.on("SIGTERM", () => { stop = true; });
process.on("SIGINT", () => { stop = true; });
console.log(`worker up, polling every ${every} ms`);
while (!stop) {
  try { const n = await drain(queue, { files, transcriber }, (m) => console.log(m)); if (n > 0) console.log(`ran ${n} job(s)`); }
  catch (e) { console.error("poll failed:", (e as Error).message); }
  await new Promise((r) => setTimeout(r, every));
}
