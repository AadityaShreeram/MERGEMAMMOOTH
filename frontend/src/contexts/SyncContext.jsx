// src/context/SyncContext.js
import React, { createContext, useContext, useEffect, useState } from "react";
import { eventBus } from "../lib/eventBus";

const SyncContext = createContext();

export function SyncProvider({ children }) {
  const [status, setStatus] = useState("idle");
  const [conflicts, setConflicts] = useState([]);

  useEffect(() => {
    const offStatus = eventBus.on("sync:status", (newStatus) => {
      console.log("Sync status updated:", newStatus);
      setStatus(newStatus);
    });

    const offComplete = eventBus.on("sync:complete", (result) => {
      console.log("Sync complete:", result);
      if (result.conflicts) setConflicts(result.conflicts);
    });

    return () => {
      offStatus();
      offComplete();
    };
  }, []);

  return (
    <SyncContext.Provider value={{ status, conflicts }}>
      {children}
    </SyncContext.Provider>
  );
}

export function useSync() {
  return useContext(SyncContext);
}
