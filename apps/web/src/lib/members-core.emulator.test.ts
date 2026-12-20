// Runs through `npm run test:rules` (Firestore + Auth emulators are not both started there: Auth is faked).
import { initializeApp, deleteApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import type { Auth } from "firebase-admin/auth";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { grantMember, listMembers, removeMember } from "./members-core";

let app: App; let db: Firestore;
const users = new Map<string, { uid: string; email: string; claims: unknown }>();
const fakeAuth = {
  async getUserByEmail(email: string) { const u = [...users.values()].find((x) => x.email === email); if (!u) throw new Error("not-found"); return u; },
  async createUser({ email }: { email: string }) { const u = { uid: `uid-${users.size + 1}`, email, claims: null }; users.set(u.uid, u); return u; },
  async setCustomUserClaims(uid: string, claims: unknown) { users.get(uid)!.claims = claims; },
  async revokeRefreshTokens() {},
} as unknown as Auth;
const owner = { uid: "boss", member: { role: "owner" as const, brandIds: "all" as const } };
const editor = { uid: "ed", member: { role: "editor" as const, brandIds: "all" as const } };

beforeAll(async () => {
  process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
  app = initializeApp({ projectId: "brand-cd-members" }, "members-test"); db = getFirestore(app);
  await db.doc("brands/legality").set({ name: "Legality" });
  users.set("boss", { uid: "boss", email: "boss@agency.com", claims: null });
});
afterAll(async () => { await deleteApp(app); });

describe("member management", () => {
  it("invites an approver with prefixed claims scoped to one brand", async () => {
    const r = await grantMember(fakeAuth, db, owner, { email: " Client@Legality.com ", role: "approver", brandIds: ["legality"] });
    expect(r).toMatchObject({ created: true, email: "client@legality.com", role: "approver" });
    expect(users.get(r.uid)!.claims).toEqual({ bcd_role: "approver", bcd_brands: ["legality"] });
    expect((await db.doc(`members/${r.uid}`).get()).data()).toMatchObject({ role: "approver", invitedBy: "boss" });
  });
  it("refuses non-owners, bad input and impossible combinations", async () => {
    const e = (p: Promise<unknown>) => p.catch((x) => x.code);
    expect(await e(grantMember(fakeAuth, db, editor, { email: "a@b.co", role: "editor", brandIds: "all" }))).toBe("forbidden");
    expect(await e(grantMember(fakeAuth, db, { uid: "x", member: { role: "owner", brandIds: ["legality"] } }, { email: "a@b.co", role: "editor", brandIds: "all" }))).toBe("forbidden");
    expect(await e(grantMember(fakeAuth, db, owner, { email: "nope", role: "editor", brandIds: "all" }))).toBe("invalid-email");
    expect(await e(grantMember(fakeAuth, db, owner, { email: "a@b.co", role: "god", brandIds: "all" }))).toBe("invalid-role");
    expect(await e(grantMember(fakeAuth, db, owner, { email: "a@b.co", role: "approver", brandIds: "all" }))).toBe("approver-one-brand");
    expect(await e(grantMember(fakeAuth, db, owner, { email: "a@b.co", role: "owner", brandIds: ["legality"] }))).toBe("owner-all-brands");
    expect(await e(grantMember(fakeAuth, db, owner, { email: "a@b.co", role: "editor", brandIds: ["ghost"] }))).toBe("brand-not-found");
  });
  it("an owner cannot demote or remove themselves, so the agency keeps an owner", async () => {
    const e = (p: Promise<unknown>) => p.catch((x) => x.code);
    expect(await e(grantMember(fakeAuth, db, owner, { email: "boss@agency.com", role: "editor", brandIds: "all" }))).toBe("cannot-demote-self");
    expect(await e(removeMember(fakeAuth, db, owner, "boss"))).toBe("cannot-remove-self");
  });
  it("lists members and removal strips claims and the record", async () => {
    const r = await grantMember(fakeAuth, db, owner, { email: "ed@agency.com", role: "editor", brandIds: "all" });
    expect((await listMembers(db, owner)).map((m) => m.email)).toContain("ed@agency.com");
    await removeMember(fakeAuth, db, owner, r.uid);
    expect(users.get(r.uid)!.claims).toBeNull();
    expect((await db.doc(`members/${r.uid}`).get()).exists).toBe(false);
  });
});
