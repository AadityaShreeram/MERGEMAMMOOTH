import Dexie from "dexie";
import { authService } from "../services/AuthService"; // 👈 to get userId if logged in

const db = new Dexie("MergeMammothDB");

// 🔄 Increment version to 12 for new schema
db.version(12).stores({
  notes: "id, userId, title, body, updatedAt, deviceId, deleted, version",
  oplog: "id, noteId, userId, op, patch, timestamp, deviceId, version, synced",
  meta: "key,value"
}).upgrade(async (tx) => {
  console.log("Running Dexie upgrade → adding userId field...");

  const notes = tx.table("notes");
  await notes.toCollection().modify((note) => {
    if (typeof note.userId === "undefined") {
      note.userId = null; // existing guest notes stay guest
    }
    if (note.body && typeof note.body !== "string") {
      try {
        note.body = JSON.stringify(note.body);
      } catch {
        note.body = String(note.body);
      }
    }
  });

  const oplog = tx.table("oplog");
  await oplog.toCollection().modify((op) => {
    if (typeof op.userId === "undefined") {
      op.userId = null;
    }
    if (typeof op.synced !== "boolean") {
      op.synced = false;
    }
    if (op.patch && typeof op.patch !== "string") {
      try {
        op.patch = JSON.stringify(op.patch);
      } catch {
        op.patch = String(op.patch);
      }
    }
  });
});

// ✅ Always stringify body when saving
export async function saveNote(note, { skipOplog = false } = {}) {
  const currentUserId = authService.getCurrentUser()?.userId || null;

  const updated = {
    ...note,
    id: note.id || crypto.randomUUID(),
    userId: note.userId ?? currentUserId,
    updatedAt: Date.now(),
    deleted: note.deleted || false,
    body: typeof note.body === "string" ? note.body : JSON.stringify(note.body),
  };

  console.log("[Dexie] Putting note:", updated);
  await db.notes.put(updated);

  if (!skipOplog) {
    console.log("[Dexie] Adding oplog entry for:", updated.id);
    await addOperation({
      id: crypto.randomUUID(),
      noteId: updated.id,
      userId: updated.userId,
      op: "update",
      patch: updated.body,
      timestamp: updated.updatedAt,
      deviceId: note.deviceId,
      version: note.version || 1,
      synced: false,
    });
  } else {
    console.log("[Dexie] Skipped oplog for server note:", updated.id);
  }
}


// ✅ Always stringify patch when adding operations
export async function addOperation(op) {
  await db.oplog.add({
    ...op,
    userId: op.userId ?? authService.getCurrentUser()?.userId ?? null,
    synced: op.synced === true,
    patch: typeof op.patch === "string"
      ? op.patch
      : (op.patch ? JSON.stringify(op.patch) : null),
  });
}

// 🪦 Soft delete with oplog tombstone
export async function deleteNoteSoft(noteId) {
  const note = await db.notes.get(noteId);
  if (note) {
    const tombstone = {
      ...note,
      deleted: true,
      updatedAt: Date.now(),
    };

    await db.notes.put(tombstone);

    await addOperation({
      id: crypto.randomUUID(),
      noteId,
      userId: tombstone.userId ?? authService.getCurrentUser()?.userId ?? null,
      op: "delete",
      patch: null,
      timestamp: tombstone.updatedAt,
      deviceId: note.deviceId,
      version: note.version || 1,
      synced: false,
    });
  }
}

// ♻️ Restore a deleted note
export async function restoreNoteSoft(noteId) {
  const note = await db.notes.get(noteId);
  if (note && note.deleted) {
    const restored = {
      ...note,
      deleted: false,
      updatedAt: Date.now(),
    };

    await db.notes.put(restored);

    await addOperation({
      id: crypto.randomUUID(),
      noteId,
      userId: restored.userId ?? authService.getCurrentUser()?.userId ?? null,
      op: "restore",
      patch: restored.body,
      timestamp: restored.updatedAt,
      deviceId: note.deviceId,
      version: note.version || 1,
      synced: false,
    });
  }
}

// 🟢 Reads: return raw strings (no auto-parse!)
export async function getNote(noteId) {
  return db.notes.get(noteId);
}

export async function getAllNotes() {
  return db.notes.toArray();
}

export async function getUnsyncedOps() {
  return db.oplog
    .toArray()
    .then((ops) => ops.filter((op) => op.synced === false));
}

// ✅ Mark ops as synced
export async function markOpsAsSynced(opIds) {
  await db.oplog.where("id").anyOf(opIds).modify({ synced: true });
}

// 🔖 Cursor helpers
export async function saveCursor(value) {
  await db.meta.put({ key: "cursor", value });
}

export async function getCursor() {
  const entry = await db.meta.get("cursor");
  return entry ? entry.value : 0;
}

// Debug access in browser
if (typeof window !== "undefined") {
  window.db = db;
}

export default db;
