// Run once against a new, empty online database. Never overwrite existing online albums.
const fs = require('fs');
const { Pool } = require('pg');
async function main() {
  if (!process.env.DATABASE_URL) throw new Error('Thiếu DATABASE_URL');
  const filename = process.argv[2];
  if (!filename) throw new Error('Cần đường dẫn albums.json');
  const db = JSON.parse(fs.readFileSync(filename, 'utf8'));
  if (!Array.isArray(db.albums) || !Number.isInteger(db.nextId) || db.albums.some(a => !a.id || !a.token || !Array.isArray(a.anh))) throw new Error('File album không hợp lệ');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('CREATE TABLE IF NOT EXISTS romantic_state (id integer PRIMARY KEY CHECK (id = 1), payload jsonb NOT NULL)');
    await client.query('LOCK TABLE romantic_state IN EXCLUSIVE MODE');
    const existing = await client.query('SELECT payload FROM romantic_state WHERE id = 1');
    if (existing.rows[0]?.payload.albums.length) throw new Error('Database đã có album; dừng để tránh ghi đè');
    await client.query('INSERT INTO romantic_state(id,payload) VALUES (1,$1) ON CONFLICT (id) DO UPDATE SET payload=EXCLUDED.payload', [JSON.stringify(db)]);
    await client.query('COMMIT');
    console.log(`Đã nhập ${db.albums.length} album, giữ nguyên link và lựa chọn.`);
  } catch(e) { await client.query('ROLLBACK'); throw e; }
  finally { client.release(); await pool.end(); }
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
