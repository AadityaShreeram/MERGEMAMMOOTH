import express from "express";
import Note from "../models/noteModel.js";
import { auth } from "../middleware/auth.js";

const router = express.Router();

/**
 * GET /api/notes/full
 * Hydrate Dexie with full dataset for a user.
 */
router.get("/full", auth, async (req, res) => {
  try {
    const userId = req.user?.userId;  // from JWT
    if (!userId) {
      return res.status(400).json({ error: "Missing userId in token" });
    }

    const notes = await Note.find({ userId }).lean();
    res.json({ notes, cursor: Date.now() });
  } catch (err) {
    console.error("❌ Failed to fetch notes:", err);
    res.status(500).json({ error: "Failed to fetch notes" });
  }
});

export default router;
