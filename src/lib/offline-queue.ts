import { openDB, type IDBPDatabase } from "idb";

export type OfflineActionStatus =
  | "pending"
  | "pending_verification"
  | "synced"
  | "failed";

export interface OfflineAction {
  id: string; // idempotencyKey
  userId?: string;
  rpcName: string;
  params: Record<string, unknown>;
  label: string;
  status: OfflineActionStatus;
  attempts: number;
  lastError?: string;
  createdAt: string;
}

const DB_NAME = "overtime26_offline";
const STORE_NAME = "actions";

async function getDb(): Promise<IDBPDatabase> {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    },
  });
}

export const OFFLINE_QUEUE_EVENT = "overtime26:offline-queue-changed";

function notifyQueueChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(OFFLINE_QUEUE_EVENT));
  }
}

export async function enqueueOfflineAction(
  action: Omit<OfflineAction, "createdAt" | "attempts">
): Promise<OfflineAction> {
  const db = await getDb();
  const full: OfflineAction = {
    ...action,
    attempts: 0,
    createdAt: new Date().toISOString(),
  };
  await db.put(STORE_NAME, full);
  notifyQueueChanged();
  return full;
}

export function filterActionsForUser(
  actions: OfflineAction[],
  userId?: string | null
): OfflineAction[] {
  if (!userId) return [];
  return actions
    .filter((item) => item.userId === userId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function listOfflineActions(
  userId?: string | null
): Promise<OfflineAction[]> {
  if (typeof window === "undefined") return [];
  const db = await getDb();
  const all = (await db.getAll(STORE_NAME)) as OfflineAction[];
  if (userId === undefined) {
    return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  return filterActionsForUser(all, userId);
}

export async function removeOfflineAction(id: string): Promise<void> {
  const db = await getDb();
  await db.delete(STORE_NAME, id);
  notifyQueueChanged();
}

export async function updateOfflineAction(action: OfflineAction): Promise<void> {
  const db = await getDb();
  await db.put(STORE_NAME, action);
  notifyQueueChanged();
}
