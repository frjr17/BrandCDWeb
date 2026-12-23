import { LEGALITY_KIT } from "@brandcd/tokens";
import type { Brand, Idea, Member, Post, Proposal, Thread, TrendItem } from "./types";

/** Fixed "today" for every seed screen (Home: Wednesday, Dec 16, 2026). */
export const TODAY = "2026-12-16";

const legalityKit: Brand["kit"] = {
  colors: [
    { name: "Verde", hex: "#0A202A", note: "grounds" },
    { name: "Blanco", hex: "#FFFFFF", note: "text" },
    { name: "Plata", hex: "#757575", note: "#757575 → #C4C4C4" },
    { name: "Oro", hex: "#E29F25", note: "accents only" },
  ],
  fonts: [
    { family: "Cormorant Garamond", use: "titles, quotes" },
    { family: "Montserrat", use: "UI, body, captions" },
  ],
  logos: [{ label: "Primary · plata" }, { label: "Primary · oro" }, { label: "Social avatar" }],
  rules: [
    { kind: "always", text: "Address the reader as “usted”, never “tú”" },
    { kind: "always", text: "Spanish first; English written natively, not translated" },
    { kind: "always", text: "Verb-first calls to action: “Agendar consulta”" },
    { kind: "never", text: "Emoji, exclamation marks or hype" },
    { kind: "never", text: "Promise outcomes; promise clarity and support instead" },
    { kind: "never", text: "No prices in public comments" },
    { kind: "required", text: "Availability depends on current regulations and each case." },
    { kind: "required", text: "Informational content, not legal advice." },
  ],
  bannedWords: ["garantizado", "100% seguro", "gratis"],
  requiredNotes: ["La disponibilidad depende de la normativa vigente y de cada caso."],
  avoidTopics: ["dance challenges", "meme sounds", "celebrity news"],
  templates: [
    { id: "t-cover", name: "Portada", kind: "cover" },
    { id: "t-myth", name: "Myth / fact slide", kind: "myth-fact" },
    { id: "t-outro", name: "Reel outro", kind: "outro" },
  ],
  source: "Libro de Marca 2023.pdf + legality.com.pa",
  themeId: "legality",
};
const emptyKit = (source: string, themeId: string, extra: Partial<Brand["kit"]> = {}): Brand["kit"] => ({
  colors: [], fonts: [], logos: [], rules: [], bannedWords: [], requiredNotes: [], avoidTopics: [], templates: [], source, themeId, ...extra,
});

export const BRANDS: Brand[] = [
  {
    id: "legality", name: "Legality Panamá", initials: "LP", networks: ["instagram", "tiktok", "linkedin", "facebook"],
    connected: ["instagram", "tiktok", "linkedin", "facebook"], expired: [], contentLanguage: "es", kit: legalityKit, theme: LEGALITY_KIT,
    stats: { scheduledThisWeek: 5, waitingApproval: 3, lastPostDaysAgo: 2 },
  },
  {
    id: "aldia", name: "AlDía", initials: "AD", networks: ["instagram", "facebook"], connected: ["facebook"], expired: ["instagram"], contentLanguage: "es",
    kit: emptyKit("AlDía brand guide.pdf", "aldia", {
      colors: [{ name: "Noche", hex: "#10201B", note: "grounds" }, { name: "Menta", hex: "#7BD88F", note: "accents" }, { name: "Hueso", hex: "#F3F5EF", note: "text" }],
      fonts: [{ family: "Fraunces", use: "titles" }, { family: "Inter", use: "UI, body" }],
      rules: [{ kind: "always", text: "Use “tú”, short sentences" }, { kind: "never", text: "Jargon without explanation" }],
    }),
    theme: { id: "aldia", name: "AlDía", bg: "#10201B", ink: "#F3F5EF", accent: "#7BD88F", displayFont: "'Fraunces Variable', Fraunces, Georgia, serif", displayWeight: "500", bodyFont: "'Inter Variable', Inter, system-ui, sans-serif", radius: 16 },
    stats: { scheduledThisWeek: 2, scheduledOnHold: true, waitingApproval: 0, lastPostDaysAgo: 4 },
    onboarding: { guideRead: true, accountsConnected: 2, accountsTotal: 4 },
  },
  {
    id: "pocketledger", name: "Pocket Ledger", initials: "PL", networks: ["instagram", "tiktok"], connected: ["instagram", "tiktok"], expired: [], contentLanguage: "en",
    kit: emptyKit("Pocket Ledger style notes.md", "pocketledger", {
      colors: [{ name: "Paper", hex: "#F6F1E7", note: "grounds" }, { name: "Ink", hex: "#1B1B1B", note: "text" }, { name: "Rust", hex: "#C2410C", note: "accents" }],
      fonts: [{ family: "DM Serif Display", use: "titles" }, { family: "DM Sans", use: "UI, body" }],
      rules: [{ kind: "always", text: "Plain money words, one idea per post" }, { kind: "never", text: "Investment advice" }],
    }),
    theme: { id: "pocketledger", name: "Pocket Ledger", bg: "#F6F1E7", ink: "#1B1B1B", accent: "#C2410C", displayFont: "'DM Serif Display', Georgia, serif", bodyFont: "'DM Sans Variable', 'DM Sans', system-ui, sans-serif", radius: 6 },
    stats: { scheduledThisWeek: 0, waitingApproval: 0, lastPostDaysAgo: 9 },
  },
];

export const MEMBERS: Member[] = [
  { id: "m1", name: "You", role: "owner", brandIds: "all" },
  { id: "m2", name: "[Video editor]", role: "editor", brandIds: "all" },
  { id: "m3", name: "Legality client", role: "approver", brandIds: ["legality"] },
  { id: "m4", name: "AlDía client", role: "approver", brandIds: ["aldia"] },
];

export const IDEAS: Idea[] = [
  { id: "i1", brandId: "legality", title: "Visa de Pensionado: 3 mitos", source: "ai-client-questions", note: "Asked again and again on WhatsApp this month", status: "in_production", ownerId: "m2", due: "2026-12-18" },
  { id: "i2", brandId: "legality", title: "¿Puedo invertir en Panamá sin vivir aquí?", source: "you", note: "Voice note · 0:48", status: "proposed", ownerId: "m1", due: "2026-12-20" },
  { id: "i3", brandId: "legality", title: "3 errores al abrir una sociedad anónima", source: "ai-evergreen", note: "Fits your Corporate services pillar", status: "proposed", ownerId: "m2", due: "2026-12-23" },
  { id: "i4", brandId: "legality", title: "Detrás de cámaras: cómo preparamos un expediente", source: "you", note: "Raw footage uploaded · 4 clips" },
  { id: "i5", brandId: "pocketledger", title: "Why your “emergency fund” keeps getting spent", source: "ai-evergreen", note: "Restarts the feed after 9 quiet days" },
  { id: "i6", brandId: "pocketledger", title: "Receipts: the 10-second habit", source: "ai-evergreen", note: "Short face-less reel" },
];

export const PROPOSALS: Proposal[] = [
  { id: "p1", ideaId: "i1", kind: "reel", label: "Reel · 45 s", face: true, networks: ["instagram", "tiktok", "facebook"], title: "Myth-busting reel, one myth per cut",
    hook: "¿Cree que necesita tener 65 años para la Visa de Pensionado? Hablemos de eso.",
    shotList: "1 take to camera · 3 B-roll (office, documents, Panamá skyline)", aiEdit: "jump cuts, burned-in captions, brand outro" },
  { id: "p2", ideaId: "i1", kind: "carousel", label: "Carousel · 7 slides", face: false, networks: ["instagram", "linkedin"], title: "Mito / Realidad slides in your brand kit",
    description: "Cover with framed logo over a dark office photo, 3 myth-and-fact pairs, closing slide “Agendar consulta”. AI writes the copy and lays it out from your templates." },
  { id: "p3", ideaId: "i1", kind: "text", label: "Text post + 1 image", face: false, networks: ["linkedin"], title: "For advisors who refer retiring clients to Panamá",
    description: "Same 3 myths, written for financial advisors and relocation agents. Ends with an invitation to partner." },
];

const L = "legality";
export const POSTS: Post[] = [
  { id: "post-reel", brandId: L, kind: "reel", title: "Visa de Pensionado: 3 mitos", durationSec: 45, face: true, networks: ["instagram", "tiktok", "facebook"], state: "ready_for_client", scheduledAt: "2026-12-22T18:30",
    caption: "¿Cree que necesita tener 65 años para la Visa de Pensionado? Le explicamos los 3 mitos más comunes. La disponibilidad depende de la normativa vigente y de cada caso.",
    hashtags: ["#Panamá", "#VisaDePensionado", "#Jubilación"], firstComment: "Link to book a consultation", altText: "Attorney speaking to camera in office",
    comments: [{ atSec: 26, text: "Cambiar “65 años” por “la edad”", by: "Legality client" }] },
  { id: "post-carousel", brandId: L, kind: "carousel", title: "Mito / Realidad carousel", networks: ["instagram", "linkedin"], state: "ready_for_client", scheduledAt: "2026-12-24T09:00",
    caption: "Mito 1: “Necesito tener 65 años.” Realidad: no hay una edad mínima. Agende su consulta. La disponibilidad depende de la normativa vigente y de cada caso." },
  { id: "post-advisors", brandId: L, kind: "text", title: "For advisors referring retirees", networks: ["linkedin"], state: "ready_for_client", scheduledAt: "2026-12-28T08:00",
    caption: "Tres mitos sobre la Visa de Pensionado que sus clientes repiten. La disponibilidad depende de la normativa vigente y de cada caso." },
  { id: "post-draft", brandId: L, kind: "text", title: "Borrador: requisitos de la visa de pensionado", networks: ["linkedin"], state: "draft", scheduledAt: "2026-12-30T08:00", caption: "Agende su consulta para revisar los requisitos vigentes de su visa. La disponibilidad depende de la normativa vigente y de cada caso." },
  { id: "post-sa", brandId: L, kind: "carousel", title: "Sociedad anónima: 3 errores", networks: ["linkedin"], state: "approved", scheduledAt: "2026-12-21T09:00", caption: "Tres errores al abrir una sociedad anónima." },
  { id: "post-story", brandId: L, kind: "story", title: "Story: horario de fin de año", networks: ["instagram"], state: "approved", scheduledAt: "2026-12-23T12:00", caption: "Horario de fin de año." },
  { id: "post-xmas", brandId: L, kind: "card", title: "Feliz Navidad (brand card)", networks: ["instagram", "facebook", "linkedin"], state: "approved", scheduledAt: "2026-12-25T10:00", caption: "Les deseamos una feliz Navidad." },
  { id: "post-invest", brandId: L, kind: "reel", title: "¿Invertir sin vivir aquí?", networks: ["tiktok"], state: "scheduled", scheduledAt: "2026-12-27T19:00", approvedAt: "2026-12-15T10:00", caption: "¿Puedo invertir en Panamá sin vivir aquí?" },
  { id: "post-ad1", brandId: "aldia", kind: "card", title: "Cierre de mes", networks: ["instagram"], state: "on_hold", scheduledAt: "2026-12-17T12:00", caption: "Cierre de mes sin estrés." },
  { id: "post-ad2", brandId: "aldia", kind: "card", title: "Tip de facturación", networks: ["instagram"], state: "on_hold", scheduledAt: "2026-12-18T12:00", caption: "Tip de facturación." },
];

export const TRENDS: TrendItem[] = [
  { id: "t1", kind: "news", source: "GDELT · 6 local outlets", region: "pa", title: "New Pensionado visa requirements under discussion",
    summary: "Reported by 6 local outlets since Tuesday. Your clients already ask about this in the Inbox. Post while it’s new: about 3–5 days.",
    fit: { legality: 94, aldia: 12, pocketledger: 8 }, why: { legality: "Core topic (Visas and residency), clients ask in Inbox, local news." }, velocity: "rising-fast", series: [2, 3, 3, 5, 8, 12, 17, 24], action: "idea" },
  { id: "t2", kind: "topic", source: "Google Search · Panamá", region: "pa", title: "“jubilarse en Panamá” searches are up", summary: "Highest in 2 years, mostly from Colombia and the US. Rising.",
    fit: { legality: 88, aldia: 5, pocketledger: 20 }, why: { legality: "Matches Pensionado audience." }, velocity: "rising", series: [3, 3, 4, 5, 6, 7, 9, 11], action: "idea" },
  { id: "t3", kind: "format", source: "Instagram · Latin America", region: "latam", title: "“3 mitos” myth-busting reels", summary: "Expert to camera, one myth per cut. Peaking now: use it this week or skip it.",
    fit: { legality: 90, aldia: 55, pocketledger: 60 }, why: { legality: "Expert to camera format already in your ideas." }, velocity: "peaking", series: [4, 6, 9, 12, 14, 15, 15, 14], action: "none" },
  { id: "t4", kind: "sound", source: "TikTok · Panamá", region: "pa", title: "Calm piano loop under explainer videos", summary: "Cleared for business accounts",
    fit: { legality: 72, aldia: 40, pocketledger: 65 }, why: { legality: "Calm tone fits; not core." }, velocity: "steady", series: [5, 5, 6, 6, 6, 7, 7, 7], action: "studio" },
  { id: "t5", kind: "style", source: "Top posts in your niche", region: "latam", title: "Dark editorial covers with big serif type", summary: "Top #VisaPanamá posts this month: dark grounds, one short line, real office photos.",
    fit: { legality: 85, aldia: 30, pocketledger: 25 }, why: { legality: "Matches your dark/serif kit." }, velocity: "rising", series: [2, 3, 3, 4, 5, 6, 6, 8], action: "carousel" },
  ...["Dance challenge of the week", "Meme sound: office fail", "Celebrity visa rumor", "Dance: viral duet", "Meme: cat in suit", "Sound: trending beat", "Celebrity move abroad", "Dance: lobby routine", "Meme template: expert vs. intern"].map((t, i): TrendItem => (
    { id: `th${i}`, kind: i % 3 === 0 ? "format" : i % 3 === 1 ? "sound" : "news", source: "Mixed", region: "world", title: t, summary: "Filtered out by the brand kit.", fit: { legality: 20 + i, aldia: 30, pocketledger: 35 }, why: {}, velocity: "rising", series: [1, 2, 2, 3, 4, 4, 5, 6], filteredFor: ["legality"], action: "none" })),
];

export const THREADS: Thread[] = [
  { id: "th1", brandId: L, network: "instagram", type: "comment", person: "@maria.retiro", ago: "12 min", text: "¿Cuánto cuesta el trámite y cuánto tarda? Mi esposo y yo nos jubilamos el próximo año.", context: "On the reel “¿Puedo invertir en Panamá sin vivir aquí?”", flag: "client",
    suggestions: [
      { text: "Gracias por su pregunta, María. El costo y el tiempo dependen de cada caso. Le escribimos por mensaje directo para orientarle sin compromiso.", note: "Public reply + opens a DM · follows the rule “no prices in public comments”" },
      { text: "Con gusto le orientamos. Puede agendar una consulta en el enlace de nuestro perfil o escribirnos por WhatsApp.", note: "Public reply only" }] },
  { id: "th2", brandId: L, network: "linkedin", type: "dm", person: "Carlos M.", ago: "1 h", text: "We advise retirees moving from Canada…", flag: "partner",
    suggestions: [{ text: "Gracias por escribirnos, Carlos. Con gusto exploramos una colaboración; le proponemos una breve llamada.", note: "DM · partner invitation" }] },
  { id: "th3", brandId: L, network: "tiktok", type: "comment", person: "@juanpa.co", ago: "3 h", text: "¿Aplica si soy de Colombia?",
    suggestions: [{ text: "Gracias por su pregunta. La disponibilidad depende de la normativa vigente y de cada caso; le orientamos por mensaje directo.", note: "Public reply" }] },
  { id: "th4", brandId: L, network: "facebook", type: "comment", person: "Facebook · 6 comments", ago: "today", text: "“Gracias por la información”", auto: true,
    suggestions: [{ text: "Gracias a usted por seguirnos.", note: "Thank-yous: liked and answered automatically" }] },
];

export const BEST_TIMES: Record<string, string> = { instagram: "18:30", tiktok: "19:00", linkedin: "09:00", facebook: "12:00" };
