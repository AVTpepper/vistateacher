import "server-only";
import { randomBytes } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import {
  createSearchKeywords,
  normalizeSearchText,
} from "@/lib/search/normalize";
import {
  siteControlsPath,
  complimentaryChange,
  type ManagementAction,
} from "@/schemas/management";
import { AdminActionError, type AdminActor } from "./server";

export async function getControls() {
  const data = (await adminDb().doc(siteControlsPath).get()).data();
  return {
    signupsPaused: data?.signupsPaused === true,
    aiPaused: data?.aiPaused === true,
  };
}

async function sendSetup(email: string) {
  const emulator = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const origin =
    emulator && process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true"
      ? "http://" + emulator + "/identitytoolkit.googleapis.com"
      : "https://identitytoolkit.googleapis.com";
  const key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!key) return false;
  return fetch(
    origin + "/v1/accounts:sendOobCode?key=" + encodeURIComponent(key),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestType: "PASSWORD_RESET", email }),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    },
  )
    .then((r) => r.ok)
    .catch(() => false);
}

export async function manage(actor: AdminActor, input: ManagementAction) {
  if (actor.role !== "platform_admin")
    throw new AdminActionError("admin-required");
  const db = adminDb(),
    audit = db.collection("auditLogs").doc();
  const base = {
    actorId: actor.uid,
    action: input.action,
    reason: input.reason,
    createdAt: FieldValue.serverTimestamp(),
  };
  if (input.action === "user.create") {
    if ((await getControls()).signupsPaused)
      throw new AdminActionError("conflict");
    const id = randomBytes(20).toString("hex");
    await audit.create({ ...base, targetType: "user", targetId: id });
    await adminAuth().createUser({
      uid: id,
      email: input.email,
      displayName: input.displayName,
      password: randomBytes(32).toString("hex"),
      emailVerified: false,
    });
    return (await sendSetup(input.email))
      ? "Account created. Setup email requested. The teacher appears here after onboarding."
      : "Account created. Email delivery failed. Ask the teacher to use Forgot password.";
  }
  if (input.action !== "site.pause") {
    if (input.uid === actor.uid) throw new AdminActionError("protected-target");
    const identity = await adminAuth().getUser(input.uid);
    if (identity.disabled || identity.customClaims?.role === "platform_admin")
      throw new AdminActionError("protected-target");
    if (input.action === "user.reset") {
      if (
        !identity.email ||
        !identity.providerData.some((p) => p.providerId === "password")
      )
        throw new AdminActionError("invalid-target");
      const profile = (await db.doc("users/" + input.uid).get()).data();
      if (profile?.role === "platform_admin" || profile?.status !== "active")
        throw new AdminActionError("protected-target");
      await audit.create({ ...base, targetType: "user", targetId: input.uid });
      if (!(await sendSetup(identity.email))) throw new Error("email");
      return "Password reset requested for the account’s registered email.";
    }
  }
  return db.runTransaction(async (tx) => {
    if (input.action === "site.pause") {
      const ref = db.doc(siteControlsPath);
      const before = (await tx.get(ref)).data()?.[input.control] === true;
      if (before === input.paused) throw new AdminActionError("conflict");
      tx.set(
        ref,
        { [input.control]: input.paused, updatedAt: base.createdAt },
        { merge: true },
      );
      tx.create(audit, {
        ...base,
        targetType: "site",
        targetId: input.control,
        previousState: { paused: before },
        newState: { paused: input.paused },
      });
      return "Site settings updated.";
    }
    const ref = db.doc("users/" + input.uid),
      sub = db.doc("subscriptions/" + input.uid);
    const [user, subscription, checkout, deletion] = await tx.getAll(
      ref,
      sub,
      db.doc("checkoutSessions/" + input.uid),
      db.doc("accountDeletions/" + input.uid),
    );
    const data = user.data();
    if (
      !data ||
      data.status !== "active" ||
      data.role === "platform_admin" ||
      deletion.exists
    )
      throw new AdminActionError("protected-target");
    const entry = { ...base, targetType: "user", targetId: input.uid };
    if (input.action === "user.plus") {
      const change = complimentaryChange(subscription.data(), checkout.exists);
      if (change !== (input.grant ? "grant" : "remove"))
        throw new AdminActionError("conflict");
      const plan = input.grant ? "plus" : "free";
      tx.update(sub, {
        plan,
        status: input.grant ? "active" : "free",
        complimentary: input.grant,
        updatedAt: base.createdAt,
      });
      tx.create(audit, {
        ...entry,
        newState: { plan, complimentary: input.grant },
      });
      return input.grant
        ? "Complimentary Plus enabled."
        : "Community restored.";
    }
    const p = input.profile;
    tx.update(ref, {
      ...p,
      displayNameLower: normalizeSearchText(p.displayName),
      cityLower: normalizeSearchText(p.city),
      schoolLower: normalizeSearchText(p.school),
      searchKeywords: createSearchKeywords([
        p.displayName,
        p.city,
        p.school,
        ...(data.professionalRoles ?? []),
        ...(data.subjects ?? []),
        ...(data.languages ?? []),
        ...(data.interests ?? []),
      ]),
      updatedAt: base.createdAt,
    });
    tx.create(audit, {
      ...entry,
      fields: Object.keys(p).filter((k) => data[k] !== p[k as keyof typeof p]),
    });
    return "Profile updated.";
  });
}
