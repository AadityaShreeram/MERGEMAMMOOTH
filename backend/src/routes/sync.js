import express from "express";
import Note from "../models/noteModel.js";

const router = express.Router();

router.post("/", async (req, res) => {
  console.log("/sync payload received:", JSON.stringify(req.body, null, 2));

  try {
    const { deviceId, userId, cursor, changes } = req.body;

    if (!deviceId || !userId) {
      console.warn("Missing deviceId or userId:", { deviceId, userId });
      return res.status(400).json({ message: "Missing required fields" });
    }

    const upserts = changes?.upserts || [];
    const deletions = changes?.deletions || [];

    const appliedUpserts = [];
    const appliedDeletions = [];
    const serverUpserts = [];
    const serverDeletions = [];

    for (const incoming of upserts) {
      console.log("Processing incoming upsert:", incoming);

      const { id, updatedAt } = incoming;
      const existing = await Note.findOne({ id, userId });

      // Normalize incoming note
      const normalized = {
        ...incoming,
        userId,
        title: incoming.title || '',
        plain: incoming.plain || '',
        body: incoming.body
          ? typeof incoming.body === "string"
            ? incoming.body
            : JSON.stringify(incoming.body)
          : "",
        deleted: incoming.deleted || false,
        updatedAt: incoming.updatedAt || Date.now(),
      };

      if (!existing) {
        console.log("Creating new note:", id);
        const created = await Note.create(normalized);
        appliedUpserts.push(id);
        serverUpserts.push(created.toObject());
        continue;
      }

      console.log(
        `⚖️ Conflict check: incoming.updatedAt=${updatedAt}, existing.updatedAt=${existing.updatedAt}`
      );

      if (updatedAt > existing.updatedAt) {
        console.log("⬆Updating existing note:", id);
        const updated = await Note.findOneAndUpdate(
          { id, userId },
          { $set: normalized },
          { new: true }
        );
        appliedUpserts.push(id);
        serverUpserts.push(updated.toObject());
      } else if (updatedAt < existing.updatedAt) {
        console.log("Sending server version back:", existing.id);
        serverUpserts.push(existing.toObject());
      } else {
        // Equal timestamps: make sure body/title/fields are not lost
        serverUpserts.push(existing.toObject());
      }
    }

    for (const del of deletions) {
      console.log("Processing incoming deletion:", del);

      const { id, updatedAt } = del;
      const existing = await Note.findOne({ id, userId });

      if (!existing) {
        console.log("No existing note to delete:", id);
        continue;
      }

      if (updatedAt > existing.updatedAt) {
        console.log("Marking note as deleted:", id);
        const deletedNote = await Note.findOneAndUpdate(
          { id, userId },
          { $set: { deleted: true, updatedAt } },
          { new: true }
        );
        appliedDeletions.push(id);
        serverDeletions.push({ id, updatedAt: deletedNote.updatedAt });
      } else if (updatedAt < existing.updatedAt && existing.deleted) {
        console.log("Sending server deletion back:", id);
        serverDeletions.push({ id, updatedAt: existing.updatedAt });
      }
    }

    const responsePayload = {
      appliedUpserts,
      appliedDeletions,
      server: {
        upserts: serverUpserts,
        deletions: serverDeletions,
      },
      cursor: Date.now(),
    };

    console.log("/sync response payload:", JSON.stringify(responsePayload, null, 2));
    res.json(responsePayload);
  } catch (error) {
    console.error("Sync error:", error);
    res.status(500).json({ message: "Server error during sync" });
  }
});

export default router;
