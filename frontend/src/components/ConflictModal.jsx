import React from 'react';

export default function ConflictModal({ conflict, onResolve }){
  return (
    <div className="modal-overlay">
      <div className="modal">
        <h2 style={{ color: 'var(--accent)', marginBottom: 16, fontWeight: 700 }}>⚠️ Conflict Detected</h2>
        <div style={{ 
          background: 'var(--bg-card)', 
          padding: '1.25rem',
          borderRadius: '0.75rem',
          fontSize: 15,
          marginBottom: 16,
          border: '1px solid rgba(255,255,255,0.1)'
        }}>
          <div style={{ marginBottom: '1rem' }}>
            <strong style={{ color: 'var(--text-secondary)' }}>Note ID: </strong>
            <span style={{ color: 'var(--text-primary)' }}>{conflict.noteId || conflict._id}</span>
          </div>
          <div>
            <strong style={{ color: 'var(--text-secondary)' }}>Details:</strong>
            <pre style={{ 
              fontSize: 13,
              margin: '0.5rem 0 0 0',
              padding: '1rem',
              background: 'rgba(0,0,0,0.2)',
              borderRadius: '0.5rem',
              color: 'var(--text-primary)',
              border: '1px solid rgba(255,255,255,0.05)'
            }}>{JSON.stringify(conflict, null, 2)}</pre>
          </div>
        </div>
        <div style={{ marginTop: 24, display: 'flex', gap: 16, justifyContent: 'flex-end' }}>
          <button style={{ background: 'var(--accent)' }} onClick={() => onResolve(conflict._id || conflict.noteId, 'accept')}>
            Accept Changes
          </button>
          <button style={{ background: 'var(--danger)' }} onClick={() => onResolve(conflict._id || conflict.noteId, 'reject')}>
            Reject Changes
          </button>
        </div>
      </div>
    </div>
  );
}
