import { NETWORKS, TRENDS, THREADS, INSIGHTS, canPublish, type Network, type Post, type Thread, type TrendItem } from "@brandcd/domain";

/** Every integration sits behind one of these interfaces (D17). Live adapters are not built yet (D16): only mocks. */
export type PublishResult = { network: Network; status: "live" | "processing" | "failed"; externalId?: string; error?: string };
export interface PublishAdapter {
  readonly network: Network;
  publish(post: Post): Promise<PublishResult>;
  /** Used before any retry so a post is never published twice (D20). */
  status(externalKey: string): Promise<PublishResult | null>;
}
export interface InboxAdapter {
  fetchThreads(brandId: string): Promise<Thread[]>;
  reply(threadId: string, text: string): Promise<{ ok: boolean }>;
}
export interface InsightsAdapter {
  summary(brandId: string, days: 7 | 30 | 90): Promise<typeof INSIGHTS>;
}
export interface PulseSource {
  readonly id: string; // gdelt | youtube | google-trends | instagram-hashtags | tiktok-cc | pinterest
  collect(): Promise<TrendItem[]>;
}

export type AdapterMode = "mock" | "live";
export const adapterMode = (env: Record<string, string | undefined> = process.env): AdapterMode => (env.ADAPTERS === "live" ? "live" : "mock");

export class MockPublishAdapter implements PublishAdapter {
  private published = new Map<string, PublishResult>();
  constructor(public readonly network: Network, private opts: { failWith?: string } = {}) {}
  async publish(post: Post): Promise<PublishResult> {
    const gate = canPublish(post);
    if (!gate.ok) throw new Error(`Refusing to publish: ${gate.reason}`);
    const key = `${post.id}:${this.network}`;
    const prior = this.published.get(key);
    if (prior) return prior; // idempotent: retries never create a second post
    const res: PublishResult = this.opts.failWith
      ? { network: this.network, status: "failed", error: this.opts.failWith }
      : { network: this.network, status: "live", externalId: `mock-${key}` };
    if (res.status === "live") this.published.set(key, res);
    return res;
  }
  async status(key: string) { return this.published.get(key) ?? null; }
}
export class MockInboxAdapter implements InboxAdapter {
  async fetchThreads(brandId: string) { return THREADS.filter((t) => t.brandId === brandId); }
  async reply() { return { ok: true }; }
}
export class MockInsightsAdapter implements InsightsAdapter { async summary() { return INSIGHTS; } }
export class MockPulseSource implements PulseSource {
  constructor(public readonly id: string, private kinds: TrendItem["kind"][]) {}
  async collect() { return TRENDS.filter((t) => this.kinds.includes(t.kind)); }
}

export function createMockAdapters() {
  return {
    publish: Object.fromEntries(NETWORKS.map((n) => [n, new MockPublishAdapter(n)])) as unknown as Record<Network, PublishAdapter>,
    inbox: new MockInboxAdapter(),
    insights: new MockInsightsAdapter(),
    pulse: [
      new MockPulseSource("gdelt", ["news"]), new MockPulseSource("google-trends", ["topic"]),
      new MockPulseSource("tiktok-cc", ["sound"]), new MockPulseSource("instagram-hashtags", ["style", "format"]),
    ] as PulseSource[],
  };
}
export * from "./jobs";
