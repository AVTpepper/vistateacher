// @vitest-environment node
import { beforeEach, describe, it, expect, vi } from "vitest";
import { manage } from "./management";

const auth = { getUser: vi.fn(), createUser: vi.fn() };
const write = vi.fn(),
  log = vi.fn(),
  snap = (data?: Record<string, unknown>) => ({
    data: () => data,
    exists: !!data,
  });
const getAll = vi.fn();
const db = {
  doc: (path: string) => ({
    path,
    get: async () => snap({ status: "active" }),
  }),
  collection: () => ({ doc: () => ({ create: log }) }),
  runTransaction: async (fn: (tx: unknown) => unknown) =>
    fn({ getAll, update: write, create: log }),
};
vi.mock("@/lib/firebase/admin", () => ({
  adminAuth: () => auth,
  adminDb: () => db,
}));
const actor = { uid: "owner", role: "platform_admin" as const };
const grant = {
  action: "user.plus" as const,
  uid: "teacher",
  grant: true,
  reason: "Founding educator",
};
beforeEach(() => {
  vi.clearAllMocks();
  auth.getUser.mockResolvedValue({ providerData: [] });
  getAll.mockResolvedValue([
    snap({ status: "active" }),
    snap({ status: "free", plan: "free" }),
    snap(),
    snap(),
  ]);
});
describe("platform management", () => {
  it("rejects a school admin and self-service changes", async () => {
    await expect(
      manage({ ...actor, role: "school_admin" }, grant),
    ).rejects.toThrow("admin-required");
    await expect(manage(actor, { ...grant, uid: "owner" })).rejects.toThrow(
      "protected-target",
    );
    expect(write).not.toHaveBeenCalled();
  });
  it("writes a complimentary grant and the operator reason in one transaction", async () => {
    await manage(actor, grant);
    expect(write).toHaveBeenCalledWith(
      expect.objectContaining({ path: "subscriptions/teacher" }),
      expect.objectContaining({
        plan: "plus",
        status: "active",
        complimentary: true,
      }),
    );
    expect(log).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        reason: grant.reason,
        actorId: "owner",
        targetId: "teacher",
      }),
    );
  });
  it("prevents a stale admin view from overwriting checkout", async () => {
    getAll.mockResolvedValueOnce([
      snap({ status: "active" }),
      snap({ status: "free", plan: "free" }),
      snap({ sessionId: "in-progress" }),
      snap(),
    ]);
    await expect(manage(actor, grant)).rejects.toThrow("conflict");
    expect(write).not.toHaveBeenCalled();
  });
  it("protects the current administrator claim even if the public role is stale", async () => {
    auth.getUser.mockResolvedValueOnce({
      customClaims: { role: "platform_admin" },
    });
    await expect(manage(actor, grant)).rejects.toThrow("protected-target");
    expect(write).not.toHaveBeenCalled();
  });
  it("does not turn a Google-only account into a password account", async () => {
    await expect(
      manage(actor, {
        action: "user.reset",
        uid: "teacher",
        reason: "Help request",
      }),
    ).rejects.toThrow("invalid-target");
    expect(log).not.toHaveBeenCalled();
  });
});
