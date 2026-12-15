import { pool } from '../config/db.js';

try {
  const result = await pool.query('DELETE FROM users WHERE username LIKE $1', ['s3_test_%']);
  console.log(`Deleted ${result.rowCount} test users`);
} catch (error) {
  console.error('Failed to clean up test users:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
