// Simple in-memory storage fallback
let memoryStorage = [];

try {
  const backup = localStorage.getItem('notes-backup');
  if (backup) {
    memoryStorage = JSON.parse(backup);
  }
} catch (error) {
  console.error('Failed to load backup notes:', error);
}

export const db = {
  notes: {
    async put(note) {
      const existingIndex = memoryStorage.findIndex(n => n.id === note.id);
      if (existingIndex >= 0) {
        memoryStorage[existingIndex] = note;
      } else {
        memoryStorage.push(note);
      }
      localStorage.setItem('notes-backup', JSON.stringify(memoryStorage));
      return note;
    },
    async toArray() {
      return [...memoryStorage];
    },
    async add(note) {
      memoryStorage.push(note);
      localStorage.setItem('notes-backup', JSON.stringify(memoryStorage));
      return note;
    },
    async delete(id) {
      memoryStorage = memoryStorage.filter(n => n.id !== id);
      localStorage.setItem('notes-backup', JSON.stringify(memoryStorage));
    }
  }
};


export function getDeviceId() {
  let id = localStorage.getItem("deviceId");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("deviceId", id);
  }
  return id;
}
