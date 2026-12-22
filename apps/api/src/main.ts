import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { allocate } from '../../../packages/allocation-engine/src/engine';
import { validate } from '../../../packages/allocation-engine/src/validator';
import { generateRoster } from '../../../packages/allocation-engine/src/roster';

const app = express();
app.use(cors());
app.use(express.json());

const dbPath = process.env.SQLITE_DB_PATH || path.resolve(__dirname, '../../../db/seatforge.sqlite');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new Database(dbPath);

const schemaPath = path.resolve(__dirname, '../../../db/migrations/001_initial_schema.sql');
if (fs.existsSync(schemaPath)) {
  db.exec(fs.readFileSync(schemaPath, 'utf8'));
}

app.get('/api/v1/health', (_req, res) => {
  res.json({ status: 'ok', database: 'sqlite', path: dbPath });
});

app.post('/api/v1/allocate', (req, res) => {
  const input = req.body;
  const output = allocate(input);
  const validation = validate(input, output);
  res.json({ output, validation });
});

app.post('/api/v1/roster', (req, res) => {
  const { invigilators, slots } = req.body;
  const output = generateRoster(invigilators ?? [], slots ?? []);
  res.json(output);
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`SeatForge API (SQLite) listening on http://localhost:${port}`);
});
