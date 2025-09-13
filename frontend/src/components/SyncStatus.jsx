// src/components/SyncStatus.jsx
import React from "react";
import { useSync } from "../contexts/SyncContext";

export default function SyncStatus() {
  const { status, conflicts } = useSync();

  const getStatusDetails = () => {
    switch (status) {
      case "syncing":
        return { icon: "↻", color: "#10b981", text: "Syncing..." };
      case "error":
        return { icon: "!", color: "#ef4444", text: "Sync failed" };
      case "idle":
        return { icon: "✓", color: "#10b981", text: "All changes saved" };
      default:
        return {
          icon: "⋯",
          color: "var(--text-secondary)",
          text: "Initializing...",
        };
    }
  };

  const statusDetails = getStatusDetails();

  return (
    <div
      style={{
        position: "fixed",
        bottom: "16px",
        right: "16px",
        display: "flex",
        alignItems: "center",
        gap: "12px",
        zIndex: 100,
      }}
    >
      {conflicts.length > 0 && (
        <button
          style={{
            color: "#ef4444",
            background: "rgba(239,68,68,0.1)",
            padding: "4px 10px",
            borderRadius: "12px",
            fontSize: "0.75rem",
            fontWeight: 500,
            border: "1px solid rgba(239,68,68,0.2)",
            display: "flex",
            alignItems: "center",
            gap: "4px",
          }}
        >
          <span style={{ color: "#ef4444" }}>⚠️</span>
          {conflicts.length} Conflict{conflicts.length > 1 ? "s" : ""}
        </button>
      )}

      <div
        style={{
          background: "var(--bg-header)",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: "12px",
          padding: "4px 12px",
          fontSize: "0.75rem",
          display: "flex",
          alignItems: "center",
          gap: "6px",
          color: "var(--text-secondary)",
          boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
        }}
      >
        <span
          style={{
            color: statusDetails.color,
            animation: status === "syncing" ? "spin 1s linear infinite" : "none",
          }}
        >
          {statusDetails.icon}
        </span>
        <span>{statusDetails.text}</span>
      </div>
    </div>
  );
}
