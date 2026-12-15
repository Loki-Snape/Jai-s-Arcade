import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pool } from '../config/db.js';

try {
  const sqlFile = process.argv[2];
  if (!sqlFile) {
    throw new Error('Provide a .sql file path as the first argument.');
  }

  const sql = await readFile(resolve(sqlFile), 'utf8');
  await pool.query(sql);
  console.log(`Successfully executed ${sqlFile}`);
} catch (error) {
  console.error('Failed to execute SQL file:', error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
