import React, { useState } from 'react';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1';

const demoInput = {
  sessionId: 'demo-session-2026',
  config: { separateSameGroupAdjacent: true, separateSameSubjectAdjacent: false },
  candidates: [
    { registrationId: 'REG-001', candidateId: 'C-001', subjectCode: 'CS101', groupCode: 'G1', requiresAccessibleSeat: false },
    { registrationId: 'REG-002', candidateId: 'C-002', subjectCode: 'CS101', groupCode: 'G2', requiresAccessibleSeat: false },
    { registrationId: 'REG-003', candidateId: 'C-003', subjectCode: 'CS102', groupCode: 'G2', requiresAccessibleSeat: true },
  ],
  rooms: [{
    roomId: 'room-a', roomCode: 'A101', isAccessible: true,
    seats: [
      { seatId: 'seat-1', roomId: 'room-a', seatCode: 'A1', row: 0, col: 0, status: 'ACCESSIBLE' },
      { seatId: 'seat-2', roomId: 'room-a', seatCode: 'A2', row: 0, col: 1, status: 'AVAILABLE' },
      { seatId: 'seat-3', roomId: 'room-a', seatCode: 'A3', row: 1, col: 0, status: 'BLOCKED' },
      { seatId: 'seat-4', roomId: 'room-a', seatCode: 'A4', row: 1, col: 1, status: 'AVAILABLE' },
    ],
  }],
};

export default function App() {
  const [health, setHealth] = useState('Not checked');
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const checkHealth = async () => {
    try {
      const response = await fetch(`${apiBaseUrl}/health`);
      const data = await response.json();
      setHealth(`${data.status} · ${data.database}`);
    } catch {
      setHealth('API offline');
    }
  };

  const runAllocation = async () => {
    setBusy(true);
    try {
      const response = await fetch(`${apiBaseUrl}/allocate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(demoInput),
      });
      setResult(await response.json());
    } catch {
      setResult({ error: { message: 'API offline' } });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 960, margin: '0 auto', padding: '48px 24px', color: '#172033' }}>
      <header style={{ marginBottom: 32 }}>
        <p style={{ color: '#536dfe', fontWeight: 700, letterSpacing: 1 }}>SEATFORGE · MVP</p>
        <h1 style={{ fontSize: 40, margin: '8px 0' }}>Deterministic exam planning</h1>
        <p style={{ color: '#596579' }}>Preview a conflict-aware seating allocation against the live API.</p>
      </header>
      <section style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 28 }}>
        <button onClick={checkHealth} style={buttonStyle('#e8edff')}>Check API health</button>
        <button onClick={runAllocation} disabled={busy} style={buttonStyle('#536dfe')}>{busy ? 'Running...' : 'Run demo allocation'}</button>
        <span style={{ color: '#596579' }}>API: <strong>{health}</strong></span>
      </section>
      {result && !result.error && (
        <section style={{ border: '1px solid #dce2ef', borderRadius: 12, padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 18 }}>
            <h2 style={{ margin: 0 }}>Allocation preview</h2>
            <strong style={{ color: result.output.isFeasible ? '#12805c' : '#c2410c' }}>{result.output.isFeasible ? 'FEASIBLE' : 'INFEASIBLE'}</strong>
          </div>
          <p>Engine {result.output.engineVersion} · score {result.output.softScore} · validation {result.validation.valid ? 'passed' : 'failed'}</p>
          <table style={{ borderCollapse: 'collapse', width: '100%' }}>
            <thead><tr><th style={cellStyle}>Registration</th><th style={cellStyle}>Room</th><th style={cellStyle}>Seat</th></tr></thead>
            <tbody>{result.output.assignments.map((assignment: any) => <tr key={assignment.registrationId}><td style={cellStyle}>{assignment.registrationId}</td><td style={cellStyle}>{assignment.roomId}</td><td style={cellStyle}>{assignment.seatCode}</td></tr>)}</tbody>
          </table>
        </section>
      )}
      {result?.error && <p style={{ color: '#b42318' }}>{result.error.message}</p>}
    </main>
  );
}

const cellStyle = { textAlign: 'left' as const, padding: '10px 8px', borderBottom: '1px solid #e6eaf2' };
const buttonStyle = (background: string) => ({ background, border: 0, borderRadius: 8, padding: '11px 16px', cursor: 'pointer', fontWeight: 700, color: background === '#536dfe' ? '#fff' : '#253052' });
