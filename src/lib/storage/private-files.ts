import "server-only";
import type { adminStorage } from "@/lib/firebase/admin";

type StorageBucket = ReturnType<ReturnType<typeof adminStorage>["bucket"]>;
type StorageFile = ReturnType<StorageBucket["file"]>;

/** Firebase bearer URLs bypass SDK rules. Remove their tokens before publication.
 * Callers must stop client updates with create-only upload reservations first.
 */
export async function removeStorageDownloadTokens(file: StorageFile) {
  const [before] = await file.getMetadata();
  await file.setMetadata(
    {
      cacheControl: "private, no-store",
      metadata: { firebaseStorageDownloadTokens: null },
    },
    {
      preconditionOpts: { ifMetagenerationMatch: before.metageneration },
    },
  );
  const [after] = await file.getMetadata();
  if (
    after.generation !== before.generation ||
    after.metadata?.firebaseStorageDownloadTokens
  )
    throw new Error("Storage token removal was not confirmed");
  return after;
}
