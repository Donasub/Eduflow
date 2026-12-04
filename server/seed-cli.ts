// Resets the database and uploads, then loads the demo data.  Usage: npm run seed
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
const dbFile = process.env.DATABASE_FILE || path.join(dataDir, 'eduflow.db');
for (const f of [dbFile, `${dbFile}-wal`, `${dbFile}-shm`]) fs.rmSync(f, { force: true });
fs.rmSync(path.join(dataDir, 'uploads'), { recursive: true, force: true });

const { seedDemo } = await import('./seed.ts');
await seedDemo();
console.log('Demo data loaded.\n  Lecturer: lecturer@demo.eduflow.africa\n  Student:  student@demo.eduflow.africa\n  Password: demo1234');
