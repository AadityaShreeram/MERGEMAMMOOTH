// src/services/syncService.js
import db, {
  getUnsyncedOps,
  markOpsAsSynced,
  saveNote,
  getAllNotes,
  getCursor,
  saveCursor,
} from "../lib/dexie-db";
import { getDeviceId } from "../lib/db";
import { authService } from "../services/AuthService";
import eventBus from "../lib/eventBus";

let syncQueue = [];
let isSyncing = false;

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:4001";


const sync = async () => {
  const response = await fetch("/sync", { /* ... */ });
  const data = await response.json();

  // Update local Dexie DB with server response
  await db.notes.bulkPut(data.server.upserts);
  await db.notes.bulkDelete(data.server.deletions.map(d => d.id));

  // Emit event for UI to update
  eventEmitter.emit("sync:complete", await db.notes.toArray());
};
/**
 * Normalize note shape for transport / storage
 */
function normalizeNoteBody(note) {
  const clean = {
    ...note,
    id: note.id || note._id || crypto.randomUUID(),
    body:
      typeof note.body === "string"
        ? note.body
        : JSON.stringify(note.body ?? {}),
    deleted: !!note.deleted,
  };
  delete clean._id;
  return clean;
}

/**
 * Ensure updatedAt is always numeric
 */
function ensureUpdatedAt(note) {
  const n = { ...note };
  if (typeof n.updatedAt === "number" && Number.isFinite(n.updatedAt)) {
    return n;
  }
  if (typeof n.updatedAt === "string" && !Number.isNaN(Number(n.updatedAt))) {
    n.updatedAt = Number(n.updatedAt);
    return n;
  }
  n.updatedAt = Date.now();
  return n;
}

/**
 * Hydrate Dexie from server (first-time / empty DB)
 */
export async function hydrateDexieFromServer(userId, deviceId = getDeviceId()) {
  console.log("[hydrate] Fetching full dataset for user:", userId);

  const token = authService.getAuthState()?.token;
 console.log("Hydrate request headers:", {
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/json"
});
const response = await fetch(`${API_BASE}/api/notes/full`, {
  method: "GET",
  headers: {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  },
});

  if (!response.ok) {
    const errTxt = await response.text();
    throw new Error(`Hydration failed: ${response.status} ${errTxt}`);
  }

  const result = await response.json();
  console.log("[hydrate] Server returned notes:", result);

  if (Array.isArray(result.notes)) {
    const cleaned = result.notes.map(normalizeNoteBody).map(ensureUpdatedAt);
    await db.notes.clear();
    await db.notes.bulkPut(cleaned);
    console.log("[hydrate] Stored", cleaned.length, "notes in Dexie");
  }

  if (result.cursor) {
    await saveCursor(result.cursor);
  }

  const refreshedNotes = await db.notes.toArray();
  console.log(
    " [hydrate] Emitting sync:complete with",
    refreshedNotes.length,
    "notes"
  );
  eventBus.emit("sync:complete", refreshedNotes);
  return refreshedNotes;
}

/**
 * Queue wrapper for sync
 */
export async function enqueueSync(deviceId = getDeviceId()) {
  const userId = authService.getUserId();
  console.log(" [sync] UserId:", userId, "DeviceId:", deviceId);

  if (!userId) {
    console.warn(" Cannot sync: userId not found in auth state");
    return;
  }

  return new Promise((resolve, reject) => {
    syncQueue.push({ userId, deviceId, resolve, reject });
    processQueue();
  });
}

/**
 * Process sync queue
 */
async function processQueue() {
  if (isSyncing || syncQueue.length === 0) return;

  isSyncing = true;
  const { userId, deviceId, resolve, reject } = syncQueue.shift();

  try {
    eventBus.emit("sync:status", "syncing");
    const result = await syncWithServer(userId, deviceId);
    eventBus.emit("sync:status", "idle");
    resolve(result);
  } catch (err) {
    console.error("[sync] Error in processQueue:", err);
    eventBus.emit("sync:status", "error");
    reject(err);
  } finally {
    isSyncing = false;

    const refreshedNotes = await db.notes.toArray();
    console.log(
      "[sync] Queue complete → emitting",
      refreshedNotes.length,
      "notes"
    );
    eventBus.emit("sync:complete", refreshedNotes);

    if (syncQueue.length > 0) processQueue();
  }
}

/**
 * Deduplicate deletions (keep highest updatedAt per id)
 */
function dedupeDeletions(deletions) {
  const map = new Map();
  for (const d of deletions) {
    const ts =
      typeof d.updatedAt === "number"
        ? d.updatedAt
        : Number(d.updatedAt) || 0;
    const existing = map.get(d.id);
    if (!existing || ts > existing.updatedAt) {
      map.set(d.id, { id: d.id, updatedAt: ts });
    }
  }
  return Array.from(map.values());
}

/**
 * Main sync function
 */
export async function syncWithServer(userId, deviceId = getDeviceId()) {
  console.log("[sync] Starting sync:", { userId, deviceId });

  const unsyncedOps = await getUnsyncedOps();
  console.log("[sync] UnsyncedOps total:", unsyncedOps.length);

  const filteredOps = unsyncedOps.filter(
    (op) => (op.userId ?? null) === userId
  );
  console.log("[sync] UnsyncedOps filtered:", filteredOps.length);

  const deletionsRaw = filteredOps
    .filter((op) => op.op === "delete")
    .map((op) => ({ id: op.noteId, updatedAt: op.timestamp }));

  const deletions = dedupeDeletions(deletionsRaw);
  console.log("[sync] Prepared deletions:", deletions.length);

  const allNotes = await getAllNotes();
  const upserts = allNotes
    .map(normalizeNoteBody)
    .map(ensureUpdatedAt)
    .filter((n) => (n.userId ?? null) === userId);

  const cursor = await getCursor();

  const payload = { userId, deviceId, cursor, changes: { upserts, deletions } };
  const token = authService.getAuthState()?.token;

  console.log(
    `[sync] Sending payload → upserts=${upserts.length}, deletions=${deletions.length}, cursor=${cursor}`
  );

  try {
    const response = await fetch(`${API_BASE}/api/sync`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errTxt = await response.text();
      throw new Error(`HTTP ${response.status}: ${errTxt}`);
    }

    const result = await response.json();
    console.log("[sync] Server response:", result);

    // Mark ops as synced
    if (result.appliedUpserts?.length || result.appliedDeletions?.length) {
      const appliedIds = [
        ...(result.appliedUpserts || []),
        ...(result.appliedDeletions || []),
      ];
      console.log("[sync] Marking ops as synced:", appliedIds.length);
      await markOpsAsSynced(appliedIds);
    }

    // Save server upserts (last-write-wins)
    if (result.server?.upserts?.length) {
      for (const raw of result.server.upserts) {
        const note = ensureUpdatedAt(normalizeNoteBody(raw));
        const local = await db.notes.get(note.id);

        if (!local) {
          console.log("[sync] Adding new server note:", note.id);
          await saveNote(note, { skipOplog: true });
        } else {
          const localTs = Number(local.updatedAt) || 0;
          const serverTs = Number(note.updatedAt) || 0;
          if (serverTs > localTs) {
            console.log("[sync] Server newer → overwrite:", note.id);
            await saveNote(note, { skipOplog: true });
          } else {
            console.log("[sync] Local newer → keep:", note.id);
          }
        }
      }
    }

    // Apply server deletions
    if (result.server?.deletions?.length) {
      for (const del of result.server.deletions) {
        console.log("[sync] Applying server deletion:", del.id);
        await saveNote(
          {
            id: del.id,
            deleted: true,
            updatedAt: Number(del.updatedAt) || Date.now(),
            body: "{}",
          },
          { skipOplog: true }
        );
      }
    }

    if (result.cursor) {
      console.log("[sync] Saving cursor:", result.cursor);
      await saveCursor(result.cursor);
    }

    const refreshedNotes = await db.notes.toArray();
    console.log(
      "[sync] Emitting sync:complete with",
      refreshedNotes.length,
      "notes"
    );
    eventBus.emit("sync:complete", refreshedNotes);

    return result;
  } catch (err) {
    console.error("[sync] Sync failed:", err);
    throw err;
  }
}

/**
 * Auto sync periodically
 */
export function startPeriodicSync(interval = 30000) {
  setInterval(async () => {
    const userId = authService.getUserId();
    if (userId) {
      try {
        await enqueueSync();
      } catch (error) {
        console.log("Periodic sync failed:", error);
      }
    }
  }, interval);
}
