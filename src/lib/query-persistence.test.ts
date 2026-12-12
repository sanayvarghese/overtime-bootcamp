import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import {
  clearAllUserOfflineCaches,
  persistQueryClientState,
  restoreQueryClientState,
  type PersistedQueryPayload,
  type QueryStorageAdapter,
} from "./query-persistence";
import { filterActionsForUser, type OfflineAction } from "./offline-queue";

function createMemoryStorage(
  initial: PersistedQueryPayload | null = null
): QueryStorageAdapter & { current: PersistedQueryPayload | null } {
  const adapter = {
    current: initial,
    async get() {
      return adapter.current;
    },
    async set(payload: PersistedQueryPayload) {
      adapter.current = payload;
    },
    async clear() {
      adapter.current = null;
    },
  };
  return adapter;
}

describe("query-persistence", () => {
  it("persists successful queries and restores them for the same user", async () => {
    const storage = createMemoryStorage();
    const sourceClient = new QueryClient();
    sourceClient.setQueryData(["participant-dashboard"], {
      standing: { total_points: 120, rank: 4, total_participants: 80 },
    });

    await persistQueryClientState(sourceClient, "user-1", storage);
    expect(storage.current?.userId).toBe("user-1");

    const targetClient = new QueryClient();
    const restored = await restoreQueryClientState(targetClient, "user-1", {
      storage,
    });

    expect(restored).toBe(true);
    expect(targetClient.getQueryData(["participant-dashboard"])).toEqual({
      standing: { total_points: 120, rank: 4, total_participants: 80 },
    });
  });

  it("does not persist queries that are in error state", async () => {
    const storage = createMemoryStorage();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    await client
      .fetchQuery({
        queryKey: ["failing-query"],
        queryFn: async () => {
          throw new Error("Network failure");
        },
      })
      .catch(() => {});

    await persistQueryClientState(client, "user-1", storage);

    const targetClient = new QueryClient();
    await restoreQueryClientState(targetClient, "user-1", { storage });
    expect(targetClient.getQueryData(["failing-query"])).toBeUndefined();
  });

  it("rejects and clears persisted cache when userId does not match", async () => {
    const storage = createMemoryStorage();
    const sourceClient = new QueryClient();
    sourceClient.setQueryData(["participant-dashboard"], { secret: "user-a" });
    await persistQueryClientState(sourceClient, "user-a", storage);

    const targetClient = new QueryClient();
    const restored = await restoreQueryClientState(targetClient, "user-b", {
      storage,
    });

    expect(restored).toBe(false);
    expect(storage.current).toBeNull();
    expect(targetClient.getQueryData(["participant-dashboard"])).toBeUndefined();
  });

  it("expires and clears persisted cache older than maxAgeMs", async () => {
    const storage = createMemoryStorage();
    const sourceClient = new QueryClient();
    sourceClient.setQueryData(["participant-stalls"], [{ id: "stall-1" }]);
    await persistQueryClientState(sourceClient, "user-1", storage);

    if (storage.current) {
      storage.current.updatedAt = Date.now() - 10_000;
    }

    const targetClient = new QueryClient();
    const restored = await restoreQueryClientState(targetClient, "user-1", {
      maxAgeMs: 5_000,
      storage,
    });

    expect(restored).toBe(false);
    expect(storage.current).toBeNull();
    expect(targetClient.getQueryData(["participant-stalls"])).toBeUndefined();
  });

  it("clears both queryClient and storage on clearAllUserOfflineCaches", async () => {
    const storage = createMemoryStorage();
    const client = new QueryClient();
    client.setQueryData(["participant-results"], { points: 50 });
    await persistQueryClientState(client, "user-1", storage);

    await clearAllUserOfflineCaches(client, storage);

    expect(client.getQueryData(["participant-results"])).toBeUndefined();
    expect(storage.current).toBeNull();
  });

  it("handles empty userId gracefully without throwing", async () => {
    const storage = createMemoryStorage();
    const setSpy = vi.spyOn(storage, "set");
    const client = new QueryClient();
    client.setQueryData(["k"], "v");

    await persistQueryClientState(client, "", storage);
    expect(setSpy).not.toHaveBeenCalled();

    const restored = await restoreQueryClientState(client, "", { storage });
    expect(restored).toBe(false);
  });
});

describe("public/sw.js offline policy", () => {
  it("separates static, tiles, pages, and api caches and never caches auth", () => {
    const swSource = readFileSync(
      resolve(process.cwd(), "public/sw.js"),
      "utf-8"
    );
    expect(swSource).toContain("overtime26-static-v3");
    expect(swSource).toContain("overtime26-tiles-v3");
    expect(swSource).toContain("overtime26-pages-v3");
    expect(swSource).toContain("overtime26-api-v3");
    expect(swSource).toContain('url.pathname.startsWith("/api/auth/")');
    expect(swSource).toContain('url.pathname.startsWith("/auth/")');
    expect(swSource).toContain("CLEAR_USER_CACHE");
    expect(swSource).toContain("__sw_rsc");
    expect(swSource).toContain("tile.openstreetmap.org");
    expect(swSource).toContain('url.pathname.startsWith("/brand/")');
    expect(swSource).toContain('url.pathname.startsWith("/fonts/")');
    expect(swSource).toContain("Next-Router-Segment-Prefetch");
  });
});

describe("offline-queue user scoping", () => {
  it("isolates queued offline actions by userId and sorts chronologically", () => {
    const actions: OfflineAction[] = [
      {
        id: "k2",
        userId: "user-a",
        rpcName: "record_carnival",
        params: {},
        label: "Stall 2",
        status: "pending",
        attempts: 0,
        createdAt: "2026-12-12T10:05:00.000Z",
      },
      {
        id: "k1",
        userId: "user-a",
        rpcName: "record_carnival",
        params: {},
        label: "Stall 1",
        status: "pending",
        attempts: 0,
        createdAt: "2026-12-12T10:00:00.000Z",
      },
      {
        id: "k3",
        userId: "user-b",
        rpcName: "record_carnival",
        params: {},
        label: "Stall 3",
        status: "pending",
        attempts: 0,
        createdAt: "2026-12-12T09:55:00.000Z",
      },
      {
        id: "k4",
        rpcName: "record_carnival",
        params: {},
        label: "Legacy",
        status: "pending",
        attempts: 0,
        createdAt: "2026-12-12T09:50:00.000Z",
      },
    ];

    const userAActions = filterActionsForUser(actions, "user-a");
    expect(userAActions.map((a) => a.id)).toEqual(["k1", "k2"]);

    const userBActions = filterActionsForUser(actions, "user-b");
    expect(userBActions.map((a) => a.id)).toEqual(["k3"]);

    expect(filterActionsForUser(actions, null)).toEqual([]);
    expect(filterActionsForUser(actions, "")).toEqual([]);
  });
});
