import {
  dehydrate,
  hydrate,
  type DehydratedState,
  type QueryClient,
} from "@tanstack/react-query";
import { openDB, type IDBPDatabase } from "idb";

const DB_NAME = "overtime26_query_cache";
const STORE_NAME = "cache";
const CACHE_KEY = "react-query";
const DEFAULT_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface PersistedQueryPayload {
  userId: string;
  updatedAt: number;
  clientState: DehydratedState;
}

export interface QueryStorageAdapter {
  get: () => Promise<PersistedQueryPayload | null>;
  set: (payload: PersistedQueryPayload) => Promise<void>;
  clear: () => Promise<void>;
}

async function getDb(): Promise<IDBPDatabase> {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    },
  });
}

export const idbQueryStorage: QueryStorageAdapter = {
  async get() {
    if (typeof window === "undefined") return null;
    try {
      const db = await getDb();
      const value = await db.get(STORE_NAME, CACHE_KEY);
      return (value as PersistedQueryPayload | undefined) ?? null;
    } catch {
      return null;
    }
  },
  async set(payload) {
    if (typeof window === "undefined") return;
    try {
      const db = await getDb();
      await db.put(STORE_NAME, payload, CACHE_KEY);
    } catch {
      // Ignore storage quota or private-mode IndexedDB errors
    }
  },
  async clear() {
    if (typeof window === "undefined") return;
    try {
      const db = await getDb();
      await db.delete(STORE_NAME, CACHE_KEY);
    } catch {
      // Ignore IndexedDB errors
    }
  },
};

export async function persistQueryClientState(
  queryClient: QueryClient,
  userId: string,
  storage: QueryStorageAdapter = idbQueryStorage
): Promise<void> {
  if (!userId) return;
  const clientState = dehydrate(queryClient, {
    shouldDehydrateQuery: (query) => query.state.status === "success",
  });
  await storage.set({
    userId,
    updatedAt: Date.now(),
    clientState,
  });
}

export async function restoreQueryClientState(
  queryClient: QueryClient,
  userId: string,
  options?: {
    maxAgeMs?: number;
    storage?: QueryStorageAdapter;
  }
): Promise<boolean> {
  if (!userId) return false;
  const storage = options?.storage ?? idbQueryStorage;
  const maxAgeMs = options?.maxAgeMs ?? DEFAULT_MAX_AGE_MS;

  const payload = await storage.get();
  if (!payload || !payload.clientState) return false;

  if (payload.userId !== userId) {
    await storage.clear();
    return false;
  }

  if (Date.now() - payload.updatedAt > maxAgeMs) {
    await storage.clear();
    return false;
  }

  hydrate(queryClient, payload.clientState);
  return true;
}

export async function clearPersistedQueryCache(
  storage: QueryStorageAdapter = idbQueryStorage
): Promise<void> {
  await storage.clear();
}

export async function clearSwUserCaches(): Promise<void> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const controller =
      navigator.serviceWorker.controller ??
      (await Promise.race([
        navigator.serviceWorker.ready.then((reg) => reg.active),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 300)),
      ]));

    if (!controller) return;

    await new Promise<void>((resolve) => {
      const channel = new MessageChannel();
      const timeout = setTimeout(resolve, 400);
      channel.port1.onmessage = () => {
        clearTimeout(timeout);
        resolve();
      };
      controller.postMessage({ type: "CLEAR_USER_CACHE" }, [channel.port2]);
    });
  } catch {
    // Ignore SW messaging errors
  }
}

export async function clearAllUserOfflineCaches(
  queryClient: QueryClient,
  storage: QueryStorageAdapter = idbQueryStorage
): Promise<void> {
  queryClient.clear();
  await Promise.all([
    clearPersistedQueryCache(storage),
    clearSwUserCaches(),
  ]);
}
