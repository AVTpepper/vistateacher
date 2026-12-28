// @vitest-environment node
import { NextRequest } from "next/server";
import { vi, it, expect, afterEach } from "vitest";
import { POST } from "./route";
const s = vi.hoisted(() => ({
  send: vi.fn(),
  link: vi.fn(),
  verify: vi.fn(),
  last: 0,
}));
vi.mock("@/lib/auth/request", () => ({ hasTrustedOrigin: () => true }));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: s.send };
  },
}));
vi.mock("@/lib/firebase/admin", () => ({
  adminAuth: () => ({
    verifyIdToken: s.verify,
    generateEmailVerificationLink: s.link,
  }),
  adminDb: () => ({
    doc: vi.fn(),
    runTransaction: (fn: (tx: unknown) => unknown) =>
      fn({
        getAll: () =>
          [1, 2].map(() => ({
            get: (k: string) => (k === "last" ? s.last : undefined),
          })),
        set: vi.fn(),
      }),
  }),
}));
afterEach(() => vi.unstubAllEnvs());
it("sends only to the authenticated unverified email and limits repeats", async () => {
  vi.stubEnv("RESEND_API_KEY", "mock");
  vi.stubEnv("RESEND_FROM_EMAIL", "noreply@example.org");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://vistateacher.com");
  const request = () =>
    new NextRequest("https://vistateacher.com/api/auth/verification", {
      method: "POST",
      body: JSON.stringify({
        idToken: "a".repeat(120),
        email: "other@example.org",
        query: "?plan=plus&interval=year&returnTo=//example.org",
      }),
    });
  const user = {
    email: "teacher@example.org",
    firebase: { sign_in_provider: "password" },
  };
  s.verify.mockResolvedValue(user);
  s.link.mockResolvedValue("https://example.org/confirm");
  s.send.mockResolvedValue({ error: null });
  expect((await POST(request())).status).toBe(204);
  expect(s.link).toHaveBeenCalledWith(user.email, {
    url: "https://vistateacher.com/verify-email?plan=plus&interval=year",
  });
  expect(s.send).toHaveBeenCalledWith(
    expect.objectContaining({
      to: user.email,
      text: expect.stringContaining("Complete verification"),
    }),
  );
  s.last = Date.now();
  expect((await POST(request())).status).toBe(429);
  s.verify.mockResolvedValue({ ...user, email_verified: true });
  expect((await POST(request())).status).toBe(403);
  expect(s.send).toHaveBeenCalledTimes(1);
});
