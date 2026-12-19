import { describe, it, expect } from "vitest";
import { BRANDS } from "@brandcd/domain";
import { ClaudeProvider, OpenAIProvider, GoogleProvider, MockProvider, createProvider, brandCheck, suggestIdeas, UsageMeter, configFromEnv, providerFor } from "./index";

const ok = (body: unknown) => (async () => new Response(JSON.stringify(body), { status: 200 })) as unknown as typeof fetch;
const legality = BRANDS[0]!;
describe("providers", () => {
  it("claude request/response mapping", async () => {
    let seen: any;
    const f = (async (_u: string, init: any) => { seen = JSON.parse(init.body); return new Response(JSON.stringify({ content: [{ text: "hola" }], usage: { input_tokens: 3, output_tokens: 2 } })); }) as unknown as typeof fetch;
    const r = await new ClaudeProvider("k", f).complete({ system: "s", prompt: "p" });
    expect(r.text).toBe("hola"); expect(seen.model).toBe("claude-sonnet-5-5"); expect(seen.system).toBe("s");
  });
  it("openai and google mapping", async () => {
    expect((await new OpenAIProvider("k", ok({ choices: [{ message: { content: "o" } }] })).complete({ system: "", prompt: "" })).text).toBe("o");
    expect((await new GoogleProvider("k", ok({ candidates: [{ content: { parts: [{ text: "g" }] } }] })).complete({ system: "", prompt: "" })).text).toBe("g");
  });
  it("defaults to claude, falls back to mock without a key, honors per-task override", () => {
    expect(configFromEnv({}).default).toBe("claude");
    expect(createProvider("claude", {}).id).toBe("mock");
    expect(createProvider("claude", { ANTHROPIC_API_KEY: "x" }).id).toBe("claude");
    expect(providerFor("reply", { default: "claude", perTask: { reply: "openai" } }, { OPENAI_API_KEY: "x" }).id).toBe("openai");
  });
  it("surfaces HTTP errors", async () => {
    const f = (async () => new Response("nope", { status: 401 })) as unknown as typeof fetch;
    await expect(new ClaudeProvider("k", f).complete({ system: "", prompt: "" })).rejects.toThrow(/401/);
  });
});
describe("tasks", () => {
  it("parses ideas from json embedded in text", async () => {
    const llm = new MockProvider(() => 'Sure: {"ideas":[{"title":"Mitos","note":"x"}]}');
    expect((await suggestIdeas(llm, legality, 5))[0]!.source).toBe("ai-evergreen");
  });
  it("blocks the canvas caption “¡Agende hoy!” before it reaches the client", async () => {
    const r = await brandCheck(new MockProvider(), legality, "¡Agende hoy!");
    expect(r.blocked).toBe(true);
  });
  it("model pass can add findings", async () => {
    const llm = { id: "claude" as const, complete: async () => ({ text: '{"voiceIssues":[{"title":"Too casual","detail":"d"}],"claims":["promises approval"]}', provider: "claude" as const, model: "m" }) };
    const r = await brandCheck(llm, legality, "Agende su consulta. La disponibilidad depende de la normativa vigente y de cada caso.");
    expect(r.checks.some((c) => c.id === "voice-0")).toBe(true);
  });
  it("meter enforces budget", () => {
    const m = new UsageMeter(10);
    expect(() => m.add({ text: "", provider: "mock", model: "m", usage: { input: 8, output: 8 } })).toThrow(/budget/);
  });
});
