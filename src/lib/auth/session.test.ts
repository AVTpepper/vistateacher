import { beforeEach, describe, expect, it, vi } from "vitest";
import { verifySessionCookie } from "./session";

const { verify, getUser, profile } = vi.hoisted(() => ({
  verify: vi.fn(),
  getUser: vi.fn(),
  profile: vi.fn(),
}));
vi.mock("@/lib/firebase/admin", () => ({
  adminAuth: () => ({ verifySessionCookie: verify, getUser }),
  adminDb: () => ({ doc: () => ({ get: profile }) }),
}));

const identity = {
  uid: "teacher",
  email: "teacher@vista.local",
  email_verified: true,
};
describe("session privileges", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    verify.mockResolvedValue(identity);
    profile.mockResolvedValue({
      exists: true,
      data: () => ({ status: "active", role: "platform_admin" }),
    });
  });
  it("does not grant administration from a stored profile", async () => {
    expect((await verifySessionCookie("cookie"))?.role).toBe("educator");
    expect(getUser).not.toHaveBeenCalled();
  });
  it("checks the live claim even when the session and profile agree", async () => {
    verify.mockResolvedValue({ ...identity, role: "platform_admin" });
    getUser.mockResolvedValue({ customClaims: {} });
    expect((await verifySessionCookie("cookie"))?.role).toBe("educator");
    expect(getUser).toHaveBeenCalledWith(identity.uid);
  });
  it("recognizes an active administrator with a stale educator profile", async () => {
    verify.mockResolvedValue({ ...identity, role: "platform_admin" });
    getUser.mockResolvedValue({ customClaims: { role: "platform_admin" } });
    profile.mockResolvedValue({
      exists: true,
      data: () => ({ status: "active", role: "educator" }),
    });
    expect((await verifySessionCookie("cookie"))?.role).toBe("platform_admin");
  });
});
