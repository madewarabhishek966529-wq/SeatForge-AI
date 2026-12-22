import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { allocate } from '../../../packages/allocation-engine/src/engine';
import { validate } from '../../../packages/allocation-engine/src/validator';
import { generateRoster } from '../../../packages/allocation-engine/src/roster';
import { EngineInput } from '../../../packages/allocation-engine/src/types';
import { randomUUID } from 'node:crypto';

const app = express();
const allowedOrigins = new Set([process.env.CORS_ORIGIN || 'http://localhost:5173', 'http://127.0.0.1:5173']);
app.use(cors({ origin: (origin, callback) => {
  if (!origin || allowedOrigins.has(origin)) callback(null, true);
  else callback(new Error('Origin not allowed'));
} }));
app.use(express.json());
app.use((req, res, next) => {
  const requestId = req.header('X-Request-Id') || randomUUID();
  res.setHeader('X-Request-Id', requestId);
  res.locals.requestId = requestId;
  next();
});

const dbPath = process.env.SQLITE_DB_PATH || path.resolve(__dirname, '../../../db/seatforge.sqlite');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new Database(dbPath);

const schemaPath = path.resolve(__dirname, '../../../db/migrations/001_initial_schema.sql');
if (fs.existsSync(schemaPath)) {
  db.exec(fs.readFileSync(schemaPath, 'utf8'));
}

app.get('/api/v1/health', (_req, res) => {
  res.json({ status: 'ok', service: 'seatforge-api', database: 'sqlite', path: dbPath });
});

app.post('/api/v1/allocate', (req, res) => {
  const input = req.body as Partial<EngineInput>;
  if (!input || typeof input !== 'object' || !input.sessionId || !Array.isArray(input.candidates) || !Array.isArray(input.rooms) || !input.config) {
    res.status(400).json({ error: { code: 'VALIDATION_FAILED', message: 'sessionId, candidates, rooms, and config are required', requestId: res.locals.requestId } });
    return;
  }
  const validInput = input as EngineInput;
  const output = allocate(validInput);
  const validation = validate(validInput, output);
  res.json({ output, validation });
});

app.post('/api/v1/roster', (req, res) => {
  const { invigilators, slots } = req.body;
  const output = generateRoster(invigilators ?? [], slots ?? []);
  res.json(output);
});

const port = Number(process.env.PORT || 3000);
export const server = app.listen(port, () => {
  console.log(`SeatForge API (SQLite) listening on http://localhost:${port}`);
});
