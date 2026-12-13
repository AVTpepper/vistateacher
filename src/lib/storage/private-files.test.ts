import { describe, expect, it, vi } from "vitest";
import { removeStorageDownloadTokens } from "./private-files";

vi.mock("server-only", () => ({}));

describe("removeStorageDownloadTokens", () => {
  function fixture({
    generation,
    token,
  }: {
    generation: string;
    token?: string;
  }) {
    const getMetadata = vi
      .fn()
      .mockResolvedValueOnce([
        {
          generation: "10",
          metageneration: "2",
          metadata: { firebaseStorageDownloadTokens: "fixture-token" },
        },
      ])
      .mockResolvedValueOnce([
        {
          generation,
          metadata: token ? { firebaseStorageDownloadTokens: token } : {},
        },
      ]);
    const setMetadata = vi.fn().mockResolvedValue(undefined);
    const file = { getMetadata, setMetadata } as unknown as Parameters<
      typeof removeStorageDownloadTokens
    >[0];
    return { file, getMetadata, setMetadata };
  }

  it("requires a metadata precondition and confirms token absence afterward", async () => {
    const { file, getMetadata, setMetadata } = fixture({ generation: "10" });
    await expect(removeStorageDownloadTokens(file)).resolves.toMatchObject({
      generation: "10",
    });
    expect(setMetadata).toHaveBeenCalledWith(
      {
        cacheControl: "private, no-store",
        metadata: { firebaseStorageDownloadTokens: null },
      },
      { preconditionOpts: { ifMetagenerationMatch: "2" } },
    );
    expect(getMetadata).toHaveBeenCalledTimes(2);
  });

  it.each([{ generation: "10", token: "fixture-token" }, { generation: "11" }])(
    "rejects if the token persists or the underlying generation changes",
    async (metadata) => {
      const { file } = fixture(metadata);
      await expect(removeStorageDownloadTokens(file)).rejects.toThrow(
        "Storage token removal was not confirmed",
      );
    },
  );

  it("propagates a failed metadata write rather than confirming removal", async () => {
    const { file, getMetadata, setMetadata } = fixture({ generation: "10" });
    setMetadata.mockRejectedValueOnce(
      new Error("Metadata precondition failed"),
    );
    await expect(removeStorageDownloadTokens(file)).rejects.toThrow(
      "Metadata precondition failed",
    );
    expect(getMetadata).toHaveBeenCalledTimes(1);
  });
});
