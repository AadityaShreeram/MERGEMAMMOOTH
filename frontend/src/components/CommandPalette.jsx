import React, { useState, useEffect } from 'react';

export default function CommandPalette({ isOpen, onClose, notes, onSelect, onCreateNote }) {
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Reset search and selection when opened
  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const commands = [
    { id: 'create', label: '📝 Create new note', action: onCreateNote },
    { id: 'sync', label: '🔄 Sync all notes', action: () => {} },
    { id: 'tags', label: '🏷️ Manage tags', action: () => {} },
  ];

  // Filter notes and commands based on search
  const filteredNotes = notes.filter(note => 
    note.title.toLowerCase().includes(search.toLowerCase()) ||
    note.body.toLowerCase().includes(search.toLowerCase())
  );

  const filteredCommands = commands.filter(cmd =>
    cmd.label.toLowerCase().includes(search.toLowerCase())
  );

  const allItems = [...filteredCommands, ...filteredNotes];

  const handleKeyDown = (e) => {
    switch(e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(i => (i + 1) % allItems.length);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(i => (i - 1 + allItems.length) % allItems.length);
        break;
      case 'Enter':
        e.preventDefault();
        const selected = allItems[selectedIndex];
        if (selected) {
          if ('action' in selected) {
            selected.action();
          } else {
            onSelect(selected.id);
          }
          onClose();
        }
        break;
      case 'Escape':
        onClose();
        break;
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0,0,0,0.5)',
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'center',
      padding: '80px 20px',
      zIndex: 1000,
      backdropFilter: 'blur(4px)'
    }}>
      <div style={{
        width: '100%',
        maxWidth: '600px',
        background: 'var(--bg-header)',
        borderRadius: '8px',
        boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
        border: '1px solid rgba(255,255,255,0.1)'
      }}>
        <input
          autoFocus
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setSelectedIndex(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search notes or type a command..."
          style={{
            width: '100%',
            padding: '16px',
            background: 'none',
            border: 'none',
            borderBottom: '1px solid rgba(255,255,255,0.1)',
            color: 'var(--text-primary)',
            fontSize: '1rem',
            outline: 'none'
          }}
        />
        
        <div style={{
          maxHeight: '400px',
          overflow: 'auto',
          padding: '8px'
        }}>
          {allItems.length === 0 ? (
            <div style={{
              padding: '16px',
              color: 'var(--text-secondary)',
              textAlign: 'center'
            }}>
              No results found
            </div>
          ) : (
            allItems.map((item, index) => (
              <div
                key={'action' in item ? item.id : `note-${item.id}`}
                onClick={() => {
                  if ('action' in item) {
                    item.action();
                  } else {
                    onSelect(item.id);
                  }
                  onClose();
                }}
                style={{
                  padding: '12px 16px',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  background: index === selectedIndex ? 'var(--accent)' : 'none',
                  color: index === selectedIndex ? '#fff' : 'var(--text-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                {'action' in item ? (
                  item.label
                ) : (
                  <>📄 {item.title || 'Untitled'}</>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
