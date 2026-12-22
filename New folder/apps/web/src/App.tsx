import React, { useState } from 'react';

export default function App() {
  const [health, setHealth] = useState<string>('Not checked');

  const checkHealth = async () => {
    try {
      const res = await fetch('http://localhost:3000/api/v1/health');
      const data = await res.json();
      setHealth(`${data.status} (${data.database})`);
    } catch {
      setHealth('API offline');
    }
  };

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 800, margin: '40px auto', padding: 20 }}>
      <h1>SeatForge — Rack It Up 2026 (SQLite Edition)</h1>
      <p>Zero-Docker, zero-PostgreSQL examination seating and invigilator rostering platform.</p>
      <button onClick={checkHealth} style={{ padding: '8px 16px', cursor: 'pointer' }}>
        Check API Health
      </button>
      <p>Status: <strong>{health}</strong></p>
    </main>
  );
}
