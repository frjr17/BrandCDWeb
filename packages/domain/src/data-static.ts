export const INSIGHTS = {
  kpis: [
    { id: "reach", value: "48.2k", delta: "+18% vs last 30 d" },
    { id: "engagement", value: "4.7%", delta: "+0.9 pts" },
    { id: "followers", value: "612", delta: "+9%" },
    { id: "consults", value: "23", delta: "WhatsApp + link clicks" },
  ],
  weekly: [
    { label: "Oct 26", reach: 6000 }, { label: "Nov 2", reach: 7200 }, { label: "Nov 9", reach: 7900 }, { label: "Nov 16", reach: 9100 },
    { label: "Nov 23", reach: 10400 }, { label: "Nov 30", reach: 11800 }, { label: "Dec 7", reach: 13600 }, { label: "Dec 14", reach: 15000 },
  ],
  networks: [
    { network: "instagram", reach: "21.4k", eng: "5.2%" }, { network: "tiktok", reach: "17.9k", eng: "4.1%" },
    { network: "facebook", reach: "5.6k", eng: "2.8%" }, { network: "linkedin", reach: "3.3k", eng: "6.0%" },
  ],
  top: [
    { title: "¿Invertir sin vivir aquí?", meta: "Reel · face on · TikTok, IG", reach: "14.8k", second: "312 saves" },
    { title: "Sociedad anónima: 3 errores", meta: "Carousel · faceless · IG, LinkedIn", reach: "9.1k", second: "188 saves" },
    { title: "Horario de fin de año", meta: "Story · faceless · IG", reach: "2.2k", second: "14 replies" },
  ],
};

export const PLAN = {
  month: "2027-01",
  goal: 30,
  topics: [
    { id: "visas", share: 40 }, { id: "business", share: 25 }, { id: "trust", share: 20 }, { id: "dates", share: 15 },
  ],
  rhythm: [
    { network: "instagram", perWeek: 3, mix: "2 reels · 1 carousel" },
    { network: "tiktok", perWeek: 3, mix: "Reels, reused from IG" },
    { network: "linkedin", perWeek: 2, mix: "Text + image, carousel" },
    { network: "facebook", perWeek: 3, mix: "Mirrors Instagram" },
  ],
  campaigns: [
    { id: "pensionado", title: "Pensionado season · 6 reels, 2 carousels", startWeek: 0, endWeek: 3 },
    { id: "company", title: "Open a company in 2027 · LinkedIn series", startWeek: 1, endWeek: 3 },
    { id: "team", title: "Meet the team", startWeek: 2, endWeek: 2 },
  ],
  weeks: ["Jan 4", "Jan 11", "Jan 18", "Jan 25"],
};

export const STUDIO = {
  footage: [
    { id: "c1", name: "Toma a cámara", dur: "2:14", used: "Used · 0:31 of it" },
    { id: "c2", name: "B-roll oficina", dur: "0:38", used: "Used · 2 cuts" },
    { id: "c3", name: "B-roll documentos", dur: "0:22", used: "Used · 1 cut" },
    { id: "c4", name: "B-roll skyline", dur: "0:41", used: "Not used" },
  ],
  timeline: {
    duration: 45,
    video: [["Hook", 0, 4], ["Mito 1", 4, 16], ["Mito 2", 16, 28], ["Mito 3", 28, 39], ["Outro", 39, 45]],
    broll: [["Oficina", 6, 12], ["Documentos", 19, 26], ["Oficina", 31, 36]],
    captions: [[0, 45]], music: [[0, 45]],
  } as { duration: number; video: [string, number, number][]; broll: [string, number, number][]; captions: [number, number][]; music: [number, number][] },
};

/** Week of Dec 21-27, 2026 (Mon-Sun) used by the Calendar. */
export const CALENDAR_WEEK_START = "2026-12-21";
