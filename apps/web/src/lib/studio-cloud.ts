"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { addDoc, collection, doc, limit, onSnapshot, orderBy, query, setDoc } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import type { AutoEditInput, EditList, Job } from "@brandcd/domain";
import { useSession } from "./auth";
import { firebase } from "./firebase/client";

export type Clip = { id: string; name: string; path: string; size: number; createdAt: string };
export type Upload = { name: string; pct: number; error?: string };
const safe = (n: string) => n.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9._-]+/g, "-").slice(0, 80) || "file";

/** Studio against the real backend: footage in Storage, clips and jobs in Firestore. Inert in demo mode (`live` false). */
export function useStudioCloud(brandId: string) {
  const { session } = useSession();
  const live = session.status === "ready" && session.role !== "approver";
  const uid = session.status === "ready" ? session.user.uid : "";
  const [clips, setClips] = useState<Clip[]>([]);
  const [job, setJob] = useState<Job | null>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);

  useEffect(() => {
    if (!live) return;
    const { db } = firebase();
    const offClips = onSnapshot(query(collection(db, `brands/${brandId}/clips`), orderBy("createdAt", "desc"), limit(50)),
      (q) => setClips(q.docs.map((d) => ({ ...(d.data() as Omit<Clip, "id">), id: d.id }))), () => {});
    const offJob = onSnapshot(query(collection(db, `brands/${brandId}/jobs`), orderBy("createdAt", "desc"), limit(1)),
      (q) => setJob(q.docs[0] ? ({ ...(q.docs[0].data() as Job), id: q.docs[0].id, brandId }) : null), () => {});
    return () => { offClips(); offJob(); };
  }, [live, brandId]);

  const upload = useCallback(async (files: File[]) => {
    const { db, storage } = firebase();
    setUploads(files.map((f) => ({ name: f.name, pct: 0 })));
    await Promise.all(files.map(async (f, i) => {
      const id = `${Date.now().toString(36)}${i}`;
      const path = `brands/${brandId}/footage/${id}-${safe(f.name)}`;
      const set = (p: Partial<Upload>) => setUploads((u) => u.map((x, j) => (j === i ? { ...x, ...p } : x)));
      try {
        const task = uploadBytesResumable(ref(storage, path), f, { contentType: f.type || "video/mp4" });
        await new Promise<void>((ok, bad) => task.on("state_changed", (s) => set({ pct: Math.round((s.bytesTransferred / Math.max(1, s.totalBytes)) * 100) }), bad, ok));
        await setDoc(doc(db, `brands/${brandId}/clips/${id}`), { name: f.name, path, size: f.size, createdAt: new Date().toISOString(), createdBy: uid });
        set({ pct: 100 });
      } catch (e) { set({ error: (e as Error).message }); }
    }));
  }, [brandId, uid]);

  const startAutoEdit = useCallback(async (a: Omit<AutoEditInput, "clipId" | "clipPath"> & { clip: Clip }) => {
    const { clip, ...rest } = a;
    await addDoc(collection(firebase().db, `brands/${brandId}/jobs`), { type: "autoedit", autoedit: { ...rest, clipId: clip.id, clipPath: clip.path }, status: "queued", attempts: 0, createdAt: new Date().toISOString(), createdBy: uid });
  }, [brandId, uid]);

  const startRender = useCallback(async (edl: EditList, clip: Clip) => {
    const outPath = `brands/${brandId}/renders/${Date.now().toString(36)}.mp4`;
    await addDoc(collection(firebase().db, `brands/${brandId}/jobs`), { type: "render", render: { edl, clips: { [clip.id]: clip.path }, outPath }, status: "queued", attempts: 0, createdAt: new Date().toISOString(), createdBy: uid });
  }, [brandId, uid]);

  const url = useCallback((path: string) => getDownloadURL(ref(firebase().storage, path)), []);
  return useMemo(() => ({ live, clips, job, uploads, upload, startAutoEdit, startRender, url }), [live, clips, job, uploads, upload, startAutoEdit, startRender, url]);
}
