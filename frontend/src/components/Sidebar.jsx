// src/components/Sidebar.jsx
import React, { useState, useEffect, memo } from "react";
import { Icons } from "../constants/icons";
import {
  deleteNoteSoft,
  restoreNoteSoft,
  getAllNotes,
} from "../lib/dexie-db";
import { syncWithServer } from "../services/syncService";
import eventBus from "../lib/eventBus";

// Memoized NoteItem
const NoteItem = memo(function NoteItem({
  note,
  isSelected,
  onSelect,
  onDelete,
  onRestore,
}) {
  return (
    <li style={{ marginBottom: "2px", display: "flex", alignItems: "center" }}>
      <button
        style={{
          width: "100%",
          textAlign: "left",
          background: isSelected ? "var(--accent)" : "none",
          color: isSelected ? "#fff" : "var(--text-primary)",
          border: "none",
          borderRadius: "4px",
          padding: "6px 8px",
          cursor: "pointer",
          transition: "all 0.2s ease",
          fontSize: "0.9rem",
          display: "flex",
          alignItems: "center",
          gap: "8px",
          opacity: note.deleted ? 0.6 : 1,
        }}
        onClick={() => onSelect(note)}
      >
        {Icons.note} {note.title || "Untitled"}
      </button>

      {note.deleted ? (
        <button
          style={{
            marginLeft: "6px",
            background: "none",
            border: "none",
            color: "var(--accent)",
            cursor: "pointer",
            fontSize: "1.1rem",
            padding: "2px 6px",
          }}
          title="Restore note"
          onClick={(e) => {
            e.stopPropagation();
            onRestore?.(note.id);
          }}
        >
          ♻️
        </button>
      ) : (
        <button
          style={{
            marginLeft: "6px",
            background: "none",
            border: "none",
            color: "var(--danger, #e74c3c)",
            cursor: "pointer",
            fontSize: "1.1rem",
            padding: "2px 6px",
          }}
          title="Delete note"
          onClick={(e) => {
            e.stopPropagation();
            onDelete?.(note.id);
          }}
        >
          {Icons.delete || "🗑️"}
        </button>
      )}
    </li>
  );
});

export default function Sidebar({
  notes: initialNotes,
  onSelect,
  selectedId,
  onCreateNote,
  onSearch,
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [notes, setNotes] = useState(initialNotes || []);

  // Load all notes on mount
  useEffect(() => {
    const loadNotes = async () => {
      const allNotes = await getAllNotes();
      setNotes(allNotes);
    };
    loadNotes();

    // Listen to sync complete events
    const unsubscribe = eventBus.on("sync:complete", (updatedNotes) => {
      setNotes(updatedNotes);
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // Delete note handler
  const handleDelete = async (noteId) => {
    await deleteNoteSoft(noteId);
    const updated = await getAllNotes();
    setNotes(updated);
const userId = authService.getUserId();
  if (userId) await syncWithServer(userId);  };

  // Restore note handler
  const handleRestore = async (noteId) => {
    await restoreNoteSoft(noteId);
    const updated = await getAllNotes();
    setNotes(updated);
 const userId = authService.getUserId();
  if (userId) await syncWithServer(userId);  };

  // Filter active and deleted notes
  const activeNotes = notes.filter(
    (n) =>
      !n.deleted &&
      (n.title || n.plain || "")
        .toLowerCase()
        .includes(searchTerm.toLowerCase())
  );
  const deletedNotes = notes.filter(
    (n) =>
      n.deleted &&
      (n.title || n.plain || "")
        .toLowerCase()
        .includes(searchTerm.toLowerCase())
  );

  return (
    <aside
      style={{
        width: 280,
        borderRight: "1px solid rgba(255,255,255,0.1)",
        display: "flex",
        flexDirection: "column",
        height: "100%",
      }}
    >
      {/* Search + Add */}
      <div
        style={{
          padding: "12px 16px",
          borderBottom: "1px solid rgba(255,255,255,0.1)",
          display: "flex",
          gap: "8px",
        }}
      >
        <input
          type="text"
          value={searchTerm}
          style={{
            flex: 1,
            background: "var(--bg-card)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "4px",
            padding: "8px 12px",
            color: "var(--text-secondary)",
            textAlign: "left",
          }}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            onSearch?.(e.target.value);
          }}
          placeholder={`${Icons.search} Search notes...`}
        />
        <button
          style={{
            padding: "8px",
            background: "var(--accent)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "4px",
            color: "#fff",
          }}
          onClick={async () => {
            const newNote = await onCreateNote?.();
            if (newNote) setNotes((prev) => [...prev, newNote]);
          }}
        >
          {Icons.add}
        </button>
      </div>

      {/* Notes List */}
      <div style={{ flex: 1, overflow: "auto", padding: "16px" }}>
        <h3
          style={{
            color: "var(--text-secondary)",
            fontSize: "0.8rem",
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            marginBottom: "8px",
          }}
        >
          Notes
        </h3>
        <ul style={{ listStyle: "none", padding: 0 }}>
          {activeNotes.map((note) => (
            <NoteItem
              key={note.id}
              note={note}
              isSelected={selectedId === note.id}
              onSelect={onSelect}
              onDelete={handleDelete}
              onRestore={handleRestore}
            />
          ))}
        </ul>

        {deletedNotes.length > 0 && (
          <>
            <h3
              style={{
                marginTop: "16px",
                color: "var(--text-secondary)",
                fontSize: "0.8rem",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                marginBottom: "8px",
              }}
            >
              Recovery
            </h3>
            <ul style={{ listStyle: "none", padding: 0 }}>
              {deletedNotes.map((note) => (
                <NoteItem
                  key={note.id}
                  note={note}
                  isSelected={selectedId === note.id}
                  onSelect={onSelect}
                  onDelete={handleDelete}
                  onRestore={handleRestore}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </aside>
  );
}
