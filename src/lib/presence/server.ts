import "server-only";

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/lib/firebase/admin";

export async function touchPresence(uid: string): Promise<void> {
  const db = adminDb();
  const profileRef = db.doc(`users/${uid}`);
  const privateRef = db.doc(`userPrivate/${uid}`);
  await db.runTransaction(async (transaction) => {
    const [profile, privateUser] = await transaction.getAll(
      profileRef,
      privateRef,
    );
    if (!profile.exists || profile.data()?.status !== "active") return;
    if ("lastActiveAt" in (profile.data() ?? {})) {
      transaction.update(profileRef, { lastActiveAt: FieldValue.delete() });
    }
    if (privateUser.data()?.privacySettings?.shareOnlineStatus !== true) return;
    transaction.update(privateRef, {
      lastActiveAt: FieldValue.serverTimestamp(),
    });
  });
}
