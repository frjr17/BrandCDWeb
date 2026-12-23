import type { BrandKitInput } from "@brandcd/tokens";
export type Network = "instagram" | "tiktok" | "linkedin" | "facebook";
export const NETWORKS: Network[] = ["instagram", "tiktok", "linkedin", "facebook"];
export type Role = "owner" | "editor" | "approver";
export type Locale = "es" | "en";

export type Rule = { kind: "always" | "never" | "required"; text: string };
export type BrandKit = {
  colors: { name: string; hex: string; note: string }[];
  fonts: { family: string; use: string }[];
  logos: { label: string }[];
  rules: Rule[];
  bannedWords: string[];
  requiredNotes: string[];
  avoidTopics: string[];
  templates: { id: string; name: string; kind: "cover" | "myth-fact" | "outro" }[];
  source: string;
  themeId: string; // "brandcd" | "legality" | custom id
};
export type Brand = {
  id: string; name: string; initials: string;
  networks: Network[]; connected: Network[]; expired: Network[];
  contentLanguage: Locale; kit: BrandKit; theme: BrandKitInput;
  stats: { scheduledThisWeek: number; scheduledOnHold?: boolean; waitingApproval: number; lastPostDaysAgo: number };
  onboarding?: { guideRead: boolean; accountsConnected: number; accountsTotal: number };
};
export type Member = { id: string; name: string; role: Role; brandIds: string[] | "all" };

export type IdeaSource = "you" | "ai-client-questions" | "ai-evergreen" | "ai-pulse" | "ai-insights";
export type IdeaStatus = "new" | "proposed" | "in_production";
export type Idea = { id: string; brandId: string; title: string; source: IdeaSource; note: string; saved?: boolean;
  /** Workflow fields shown in Ideas (list and board). Optional: older ideas have none and count as "new". */
  status?: IdeaStatus; ownerId?: string; due?: string };
export type ProposalKind = "reel" | "carousel" | "text";
export type Proposal = {
  id: string; ideaId: string; kind: ProposalKind; label: string; face: boolean; networks: Network[];
  title: string; hook?: string; description?: string; shotList?: string; aiEdit?: string;
};

export type PostState =
  | "draft" | "needs_check" | "ready_for_client" | "changes_requested"
  | "approved" | "scheduled" | "publishing" | "published" | "failed" | "on_hold";
export type Post = {
  id: string; brandId: string; kind: "reel" | "carousel" | "text" | "story" | "card"; title: string;
  caption: string; networks: Network[]; state: PostState; scheduledAt?: string; // ISO local, no zone (brand time)
  durationSec?: number; face?: boolean; approvedAt?: string; editedAt?: string;
  hashtags?: string[]; firstComment?: string; altText?: string;
  comments?: { atSec: number; text: string; by: string }[];
};

export type EditDecision = { // EDL (shared by web preview, worker and desktop renderer)
  id: string; track: "video" | "broll" | "captions" | "music"; label: string;
  start: number; end: number; clipId?: string; srcIn?: number; srcOut?: number;
};
export type EditList = { version: 1; fps: number; width: number; height: number; aspect: "9:16" | "4:5" | "1:1"; durationSec: number; items: EditDecision[] };

export type TrendKind = "news" | "topic" | "sound" | "style" | "format";
export type TrendItem = {
  id: string; kind: TrendKind; source: string; region: "pa" | "latam" | "world"; title: string; summary: string;
  fit: Record<string, number>; // brandId -> 0..100
  why: Record<string, string>;
  velocity: "rising-fast" | "rising" | "peaking" | "steady";
  series: number[]; filteredFor?: string[]; // brand ids that hide it
  action: "idea" | "studio" | "carousel" | "none";
};

export type Thread = {
  id: string; brandId: string; network: Network; type: "comment" | "dm"; person: string; ago: string; text: string;
  context?: string; flag?: "client" | "partner"; handled?: boolean; auto?: boolean;
  suggestions: { text: string; note: string }[];
};

export type Check = { id: string; severity: "fix" | "review" | "ok"; kind: "brand-rule" | "claim" | "required-note"; title: string; detail: string };
