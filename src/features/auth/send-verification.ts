import { sendEmailVerification, type User } from "firebase/auth";
export async function sendVerification(user: User, settings: { url: string }) {
  if (process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true")
    return sendEmailVerification(user, settings);
  const res = await fetch("/api/auth/verification", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      idToken: await user.getIdToken(),
      query: new URL(settings.url).search,
    }),
  });
  if (res.status === 503) return sendEmailVerification(user, settings);
  if (!res.ok)
    throw new Error(
      res.status === 429
        ? "Please wait before requesting another verification email."
        : "Sign in again to request verification.",
    );
}
