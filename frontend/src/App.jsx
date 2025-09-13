// src/App.jsx
import React, { useState, useEffect, useRef, useCallback } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useLocation, useNavigate } from "react-router-dom";

import ConflictModal from "./components/ConflictModal.jsx";
import CommandPalette from "./components/CommandPalette.jsx";
import Sidebar from "./components/Sidebar.jsx";
import Editor from "./components/Editor.jsx";
import SyncStatus from "./components/SyncStatus.jsx";
import LoginDialog from "./components/auth/LoginDialog.jsx";
import UserMenu from "./components/UserMenu.jsx";

import { authService } from "./services/AuthService.js";
import db, { saveNote, deleteNoteSoft, restoreNoteSoft } from "./lib/dexie-db";
import { getDeviceId } from "./lib/db";
import * as Icons from "./constants/icons"; // safer import so icons aren't undefined
import "./global.css";
import eventBus from "./lib/eventBus";
import { enqueueSync, hydrateDexieFromServer } from "./services/syncService.js";

export const emptyLexicalBody = {
  root: {
    children: [
      {
        children: [
          {
            detail: 0,
            format: 0,
            mode: "normal",
            style: "",
            text: "",
            type: "text",
            version: 1,
          },
        ],
        direction: null,
        format: "",
        indent: 0,
        type: "paragraph",
        version: 1,
      },
    ],
    direction: null,
    format: "",
    indent: 0,
    type: "root",
    version: 1,
  },
};

function AppContent() {
  const [userProfile, setUserProfile] = useState(null);
  const [selectedNote, setSelectedNote] = useState(null);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [conflict, setConflict] = useState(null); // only set when we get a conflict event
  const saveTimer = useRef(null);

  const location = useLocation();
  const navigate = useNavigate();

  // -----------------------
  // Live query (Dexie)
  // -----------------------
  // Avoid `equals(null)` which throws in Dexie — fetch all and filter in JS.
  const notes = useLiveQuery(
    async () => {
      const userId = authService.getCurrentUser()?.userId;
      const all = await db.notes.toArray(); // reactive
      const filtered = userId ? all.filter((n) => n.userId === userId) : all.filter((n) => n.userId == null);
      console.log("[useLiveQuery] Notes for", userId ?? "guest", "count:", filtered.length);
      return filtered;
    },
    [userProfile?.userId],
    [] // default
  );

  // -----------------------
  // Load auth state on mount
  // -----------------------
  useEffect(() => {
    setIsAuthLoading(true);
    const profile = authService.getCurrentUser();
    setUserProfile(profile || null);
    setIsAuthLoading(false);
    console.log("Loaded user profile:", profile);
  }, []);

  // -----------------------
  // Hydrate on first open + trigger sync
  // -----------------------
  useEffect(() => {
    const initSync = async () => {
      if (!userProfile) return;

      try {
        const localNotes = await db.notes.toArray();
        if (!localNotes || localNotes.length === 0) {
          console.log("Dexie empty → hydrating from server...");
          await hydrateDexieFromServer(userProfile.userId);
        }

        console.log("Triggering sync on app load/refresh...");
        await enqueueSync();
      } catch (error) {
        console.error("Failed to hydrate/sync:", error);
      }
    };

    initSync();
  }, [userProfile]);
  

  // -----------------------
  // Online handler to sync
  // -----------------------
  useEffect(() => {
    if (!userProfile) return;
    const doSync = async () => {
      try {
        console.log("Online → syncing...");
        await enqueueSync();
      } catch (err) {
        console.error("Sync failed:", err);
      }
    };
    window.addEventListener("online", doSync);
    return () => window.removeEventListener("online", doSync);
  }, [userProfile]);

  // -----------------------
  // Conflict listener (optional)
  // -----------------------
  useEffect(() => {
    const unsub = eventBus.on("conflict:detected", (payload) => {
      // payload should be the conflict object or null
      setConflict(payload || null);
    });
    return () => unsub();
  }, []);

  // -----------------------
  // Note change handler (save debounce)
  // -----------------------
  const handleNoteChange = useCallback((updatedNote) => {
    console.log("Note change triggered:", updatedNote);

    // Update selectedNote state for editor to respond immediately
    setSelectedNote((prev) => {
      if (!prev || prev.id !== updatedNote.id || prev.body !== updatedNote.body || prev.title !== updatedNote.title) {
        return updatedNote;
      }
      return prev;
    });

    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        // ensure body stored as string — saveNote does that
        await saveNote(updatedNote);
        console.log("Auto-saved note to IndexedDB:", updatedNote.id);
        // enqueue a background sync attempt
        try { await enqueueSync(); } catch (e) { /* non-fatal */ }
      } catch (err) {
        console.error("Failed to auto-save:", err);
      }
    }, 1500);
  }, []);

  // -----------------------
  // Auth handlers
  // -----------------------
  const handleAuthClose = () => navigate("/");

  const handleAuthSuccess = async (userData) => {
    const profile = {
      userId: userData.userId || userData.id,
      username: userData.username || userData.email?.split("@")[0],
      fullName: userData.fullName || userData.username,
      email: userData.email,
      token: userData.token,
    };

    setUserProfile(profile);
    console.log("Logged in:", profile);

    // Migrate guest notes → logged-in user
    try {
      await db.notes.filter((n) => n.userId == null).modify({ userId: profile.userId });
      await db.oplog.filter((op) => op.userId == null).modify({ userId: profile.userId });
    } catch (err) {
      console.warn("Migration of guest notes failed:", err);
    }

    // Trigger sync with server
    try {
      await enqueueSync();
    } catch (err) {
      console.warn("enqueueSync after login failed:", err);
    }

    navigate("/");
  };

  // -----------------------
  // Create / Delete / Restore
  // -----------------------
  const handleCreateNote = useCallback(() => {
    const newNote = {
      id: crypto.randomUUID(),
      title: "",
      body: emptyLexicalBody,
      plain: "",
      deviceId: getDeviceId(),
      userId: userProfile?.userId ?? null,
      updatedAt: Date.now(),
      createdAt: new Date().toISOString(),
      deleted: false,
    };

    console.log("Creating new note:", newNote.id);
    // put into Dexie — useLiveQuery will refresh Sidebar automatically
    db.notes.put(newNote).catch((e) => console.error("Failed to put new note:", e));
    setSelectedNote(newNote);
  }, [userProfile?.userId]);

  const handleDeleteNote = useCallback(
    async (noteId) => {
      if (selectedNote?.id === noteId) setSelectedNote(null);
      try {
        await deleteNoteSoft(noteId);
      } catch (err) {
        console.error("Failed to delete note:", err);
      }
    },
    [selectedNote]
  );

  const handleRestoreNote = useCallback(async (noteId) => {
    try {
      await restoreNoteSoft(noteId);
    } catch (err) {
      console.error("Failed to restore note:", err);
    }
  }, []);

  // -----------------------
  // Render
  // -----------------------
  return (
    <div className="app-container" style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      <header
        style={{
          background: "var(--bg-header)",
          borderBottom: "1px solid rgba(255,255,255,0.1)",
          padding: "8px 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <h1 style={{ fontSize: "1.2rem", fontWeight: 600 }}>🐘 Merge Mammoth</h1>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button
            onClick={() => setShowCommandPalette(true)}
            style={{
              padding: "6px 12px",
              fontSize: "0.9rem",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              background: "var(--bg-card)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: "4px",
              color: "var(--text-primary)",
              cursor: "pointer",
            }}
          >
            {Icons.search ?? "Quick"} Quick Open
          </button>
        </div>
      </header>

      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        <Sidebar
          notes={notes || []}
          onSelect={setSelectedNote}
          selectedId={selectedNote?.id}
          onCreateNote={handleCreateNote}
          onDeleteNote={handleDeleteNote}
          onRestoreNote={handleRestoreNote}
        />

        <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
          <Editor note={selectedNote} onChange={handleNoteChange} />
        </div>

        {!isAuthLoading && <UserMenu userProfile={userProfile} setUserProfile={setUserProfile} />}
      </div>

      <SyncStatus />

      <CommandPalette
        isOpen={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
        notes={notes || []}
        onSelect={(noteId) => {
          const note = (notes || []).find((n) => n.id === noteId);
          if (note) setSelectedNote(note);
          setShowCommandPalette(false);
        }}
        onCreateNote={() => {
          const newNote = {
            id: crypto.randomUUID(),
            title: "",
            body: emptyLexicalBody,
            plain: "",
            userId: userProfile?.userId ?? null,
            deviceId: getDeviceId(),
            updatedAt: Date.now(),
            createdAt: new Date().toISOString(),
            deleted: false,
          };
          console.log("Creating note from CommandPalette:", newNote.id);
          db.notes.put(newNote).catch((e) => console.error("Failed to put new note:", e));
          setSelectedNote(newNote);
          setShowCommandPalette(false);
        }}
      />

      {/* render login dialog if route says so (you already used LoginDialog earlier) */}
      <LoginDialog
        isOpen={location.pathname === "/login" || location.pathname === "/register"}
        onClose={handleAuthClose}
        initialMode={location.pathname === "/register" ? "register" : "login"}
        onSuccess={handleAuthSuccess}
      />

      {/* Only render conflict modal if we actually have a conflict payload (prevents crash when undefined) */}
      {conflict ? <ConflictModal conflict={conflict} /> : null}
    </div>
  );
}

export default function App() {
  return <AppContent />;
}
