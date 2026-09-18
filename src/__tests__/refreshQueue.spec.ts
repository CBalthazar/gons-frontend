import { describe, expect, it, vi } from "vitest";
import { createRefreshQueue } from "@/api/refreshQueue";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("createRefreshQueue", () => {
  it("shares one refresh across concurrent callers (single-flight)", async () => {
    const queue = createRefreshQueue();
    const gate = deferred<string | null>();
    const refreshFn = vi.fn(() => gate.promise);

    const results = Promise.all([queue(refreshFn), queue(refreshFn), queue(refreshFn)]);
    expect(refreshFn).toHaveBeenCalledTimes(1);
    gate.resolve("token-1");
    await expect(results).resolves.toEqual(["token-1", "token-1", "token-1"]);
  });

  it("starts a new refresh after the previous settles", async () => {
    const queue = createRefreshQueue();
    const first = vi.fn(async () => "token-1" as string | null);
    await expect(queue(first)).resolves.toBe("token-1");
    const second = vi.fn(async () => "token-2" as string | null);
    await expect(queue(second)).resolves.toBe("token-2");
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("converts refresh failures to null for all waiters", async () => {
    const queue = createRefreshQueue();
    const refreshFn = vi.fn(async (): Promise<string | null> => {
      throw new Error("expired");
    });
    await expect(Promise.all([queue(refreshFn), queue(refreshFn)])).resolves.toEqual([
      null,
      null,
    ]);
  });

  it("recovers after a failure (queue is reusable)", async () => {
    const queue = createRefreshQueue();
    const failing = vi.fn(async (): Promise<string | null> => {
      throw new Error("expired");
    });
    await expect(queue(failing)).resolves.toBeNull();
    const succeeding = vi.fn(async () => "token-2" as string | null);
    await expect(queue(succeeding)).resolves.toBe("token-2");
  });
});
