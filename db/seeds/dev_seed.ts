import path from 'node:path';
import { openDatabase } from '../apps/api/src/db/database';
import { seedIfEmpty } from '../apps/api/src/db/seed';

const dbPath = process.env.SQLITE_DB_PATH || path.resolve(process.cwd(), 'db/seatforge.sqlite');
const db = openDatabase(dbPath);
const seeded = seedIfEmpty(db, process.argv.includes('--force'));
console.log(seeded ? `Seeded SeatForge demo data into ${dbPath}` : `Database already seeded at ${dbPath}`);
db.close();
