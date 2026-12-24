import { parseArgs } from "node:util";
import { deleteApp, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

// Operator-only. Never run on application startup or during deployment.
const { values } = parseArgs({
  options: {
    project: { type: "string" },
    apply: { type: "boolean", default: false },
    "confirm-project": { type: "string" },
  },
});
const projectId = values.project;
if (!projectId || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId))
  throw new Error("Specify a Firebase project ID with --project.");
if (values.apply && values["confirm-project"] !== projectId)
  throw new Error("Apply requires --confirm-project matching --project.");
const emulator = process.env.FIRESTORE_EMULATOR_HOST;
if (emulator || projectId.startsWith("demo-")) {
  if (
    !projectId.startsWith("demo-") ||
    !/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(emulator ?? "")
  )
    throw new Error(
      "Use a local Firestore emulator and a demo project together.",
    );
}

const app = initializeApp({ projectId });
try {
  const db = getFirestore(app);
  // orderBy includes only documents where this field exists, including nulls.
  const legacy = db.collection("users").orderBy("lastActiveAt");
  const count = async () => (await legacy.count().get()).data().count;
  const found = await count();
  let removed = 0;
  if (values.apply) {
    // Successful updates disappear from the next query. Stop at the initial
    // count even if an old deployment is still writing the field.
    while (removed < found) {
      const page = await legacy
        .select()
        .limit(Math.min(100, found - removed))
        .get();
      if (page.empty) break;
      const batch = db.batch();
      for (const profile of page.docs) {
        batch.update(
          profile.ref,
          { lastActiveAt: FieldValue.delete() },
          { lastUpdateTime: profile.updateTime },
        );
      }
      await batch.commit();
      removed += page.size;
    }
  }
  const remaining = values.apply ? await count() : found;
  console.log({ projectId, dryRun: !values.apply, found, removed, remaining });
  if (values.apply && remaining > 0) process.exitCode = 1;
} finally {
  await deleteApp(app);
}
