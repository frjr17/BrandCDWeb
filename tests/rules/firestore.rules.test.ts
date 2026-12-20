import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, collection, getDocs } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let env: RulesTestEnvironment;
const claims = (role: string, brands: string[]) => ({ bcd_role: role, bcd_brands: brands });
beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: "brand-cd-rules", firestore: { rules: readFileSync("firebase/firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 } });
});
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const b of ["legality", "aldia"]) {
      await setDoc(doc(db, `brands/${b}`), { name: b });
      await setDoc(doc(db, `brands/${b}/posts/p1`), { state: "ready_for_client", caption: "x" });
      await setDoc(doc(db, `brands/${b}/posts/p2`), { state: "draft", caption: "y" });
      await setDoc(doc(db, `brands/${b}/ideas/i1`), { title: "idea" });
      await setDoc(doc(db, `brands/${b}/threads/t1`), { text: "dm" });
    }
  });
});
const as = (role: string, brands: string[]) => env.authenticatedContext("u1", claims(role, brands)).firestore();

describe("approver scope (the rule that matters most)", () => {
  it("reads only its own brand and only posts waiting for it", async () => {
    const db = as("approver", ["legality"]);
    await assertSucceeds(getDoc(doc(db, "brands/legality")));
    await assertFails(getDoc(doc(db, "brands/aldia")));
    await assertSucceeds(getDoc(doc(db, "brands/legality/posts/p1")));
    await assertFails(getDoc(doc(db, "brands/legality/posts/p2"))); // draft
    await assertFails(getDoc(doc(db, "brands/aldia/posts/p1")));
  });
  it("cannot read ideas, inbox or any other collection", async () => {
    const db = as("approver", ["legality"]);
    await assertFails(getDoc(doc(db, "brands/legality/ideas/i1")));
    await assertFails(getDocs(collection(db, "brands/legality/threads")));
  });
  it("can approve, request changes and comment, nothing else", async () => {
    const db = as("approver", ["legality"]);
    await assertSucceeds(updateDoc(doc(db, "brands/legality/posts/p1"), { state: "approved", approvedAt: "2026-12-16T10:00:00Z" }));
  });
  it("cannot edit the caption, schedule, or approve another brand", async () => {
    const db = as("approver", ["legality"]);
    await assertFails(updateDoc(doc(db, "brands/legality/posts/p1"), { caption: "hacked" }));
    await assertFails(updateDoc(doc(db, "brands/legality/posts/p1"), { state: "scheduled" }));
    await assertFails(updateDoc(doc(db, "brands/aldia/posts/p1"), { state: "approved" }));
    await assertFails(setDoc(doc(db, "brands/legality/posts/new"), { state: "draft" }));
  });
});
describe("shared Firebase project", () => {
  it("claims from another app (unprefixed role/brands) grant nothing in Brand CD", async () => {
    const db = env.authenticatedContext("other", { role: "owner", brands: ["*"] }).firestore();
    await assertFails(getDoc(doc(db, "brands/legality")));
    await assertFails(setDoc(doc(db, "brands/x"), { name: "x" }));
  });
  it("a signed-in user without any Brand CD claim gets nothing", async () => {
    await assertFails(getDoc(doc(env.authenticatedContext("nobody").firestore(), "brands/legality")));
  });
});
describe("AI usage is server only", () => {
  it("staff can read the meter but never write or reset it; approvers see nothing", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), "brands/legality/aiUsage/2026-12"), { tokens: 5 }); });
    const ed = as("editor", ["legality"]);
    await assertSucceeds(getDoc(doc(ed, "brands/legality/aiUsage/2026-12")));
    await assertFails(setDoc(doc(ed, "brands/legality/aiUsage/2026-12"), { tokens: 0 }));
    await assertFails(setDoc(doc(ed, "brands/legality/aiLog/x"), { tokens: 0 }));
    await assertSucceeds(setDoc(doc(ed, "brands/legality/ideas/i2"), { title: "still works" }));
    await assertFails(getDoc(doc(as("approver", ["legality"]), "brands/legality/aiUsage/2026-12")));
  });
});
describe("Pulse data is server written", () => {
  it("staff read trends, alerts and source health but never write them; they can mark an alert read", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "brands/legality/trends/t1"), { title: "x" });
      await setDoc(doc(ctx.firestore(), "brands/legality/pulseAlerts/t1"), { title: "x", read: false });
      await setDoc(doc(ctx.firestore(), "pulseSources/gdelt"), { status: "ok" });
    });
    const ed = as("editor", ["legality"]);
    await assertSucceeds(getDoc(doc(ed, "brands/legality/trends/t1")));
    await assertSucceeds(getDoc(doc(ed, "pulseSources/gdelt")));
    await assertFails(setDoc(doc(ed, "brands/legality/trends/t2"), { title: "forged" }));
    await assertFails(setDoc(doc(ed, "brands/legality/pulseAlerts/t2"), { title: "forged" }));
    await assertFails(setDoc(doc(ed, "pulseSources/gdelt"), { status: "ok" }));
    await assertSucceeds(updateDoc(doc(ed, "brands/legality/pulseAlerts/t1"), { read: true }));
    await assertFails(updateDoc(doc(ed, "brands/legality/pulseAlerts/t1"), { title: "changed" }));
    await assertFails(getDoc(doc(as("approver", ["legality"]), "pulseSources/gdelt")));
    await assertFails(getDoc(doc(as("approver", ["legality"]), "brands/legality/trends/t1")));
  });
});
describe("staff never approve", () => {
  it("an editor or owner cannot approve, stamp approvedAt, or schedule without an approval", async () => {
    for (const role of ["editor", "owner"]) {
      const db = as(role, ["legality"]);
      await assertFails(updateDoc(doc(db, "brands/legality/posts/p1"), { state: "approved", approvedAt: "2026-12-19T10:00" }));
      await assertFails(updateDoc(doc(db, "brands/legality/posts/p1"), { approvedAt: "2026-12-19T10:00" }));
      await assertFails(updateDoc(doc(db, "brands/legality/posts/p2"), { state: "scheduled" }));
    }
  });
  it("staff keep sending for approval, editing, and voiding an approval when they edit", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), "brands/legality/posts/p3"), { state: "approved", approvedAt: "2026-12-19T10:00", caption: "ok" }); });
    const db = as("editor", ["legality"]);
    await assertSucceeds(updateDoc(doc(db, "brands/legality/posts/p2"), { state: "needs_check" }));
    await assertSucceeds(updateDoc(doc(db, "brands/legality/posts/p2"), { state: "ready_for_client", caption: "z" }));
    await assertSucceeds(updateDoc(doc(db, "brands/legality/posts/p3"), { state: "scheduled" }));        // approval still there
    await assertSucceeds(updateDoc(doc(db, "brands/legality/posts/p3"), { caption: "edited", state: "needs_check", approvedAt: null }));
  });
});
describe("staff", () => {
  it("editor on all brands edits content but cannot create brands", async () => {
    const db = as("editor", ["*"]);
    await assertSucceeds(updateDoc(doc(db, "brands/aldia/posts/p2"), { caption: "z" }));
    await assertSucceeds(getDocs(collection(db, "brands/legality/threads")));
    await assertFails(setDoc(doc(db, "brands/new"), { name: "n" }));
  });
  it("editor limited to one brand is limited", async () => {
    const db = as("editor", ["legality"]);
    await assertFails(getDoc(doc(db, "brands/aldia/ideas/i1")));
  });
  it("owner of all brands creates brands and manages members", async () => {
    const db = as("owner", ["*"]);
    await assertSucceeds(setDoc(doc(db, "brands/new"), { name: "n" }));
    await assertSucceeds(setDoc(doc(db, "members/u9"), { role: "editor" }));
  });
  it("anonymous and signed-out users get nothing", async () => {
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "brands/legality")));
  });
  it("approval links are server only", async () => {
    await assertFails(getDoc(doc(as("owner", ["*"]), "approvalLinks/x")));
  });
});
