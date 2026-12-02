// SOURCE_DATABASE_URL and TARGET_DATABASE_URL must point to different providers.
// Stop production writes before running; switch Render only after verification succeeds.
const fs = require('fs');
const crypto = require('crypto');
const { Pool } = require('pg');
const hash = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
async function main() {
  const sourceUrl = process.env.SOURCE_DATABASE_URL, targetUrl = process.env.TARGET_DATABASE_URL;
  if (!sourceUrl || !targetUrl || sourceUrl === targetUrl) throw new Error('Cần hai kết nối nguồn và đích khác nhau');
  const backup = process.argv[2];
  if (!backup || fs.existsSync(backup)) throw new Error('Cần đường dẫn bản sao lưu mới, không ghi đè file cũ');
  const source = new Pool({ connectionString: sourceUrl, connectionTimeoutMillis: 20000 });
  const target = new Pool({ connectionString: targetUrl, connectionTimeoutMillis: 20000 });
  let client;
  try {
    // Always read the current source. Never substitute an old local backup on failure.
    const db = (await source.query('SELECT payload FROM romantic_state WHERE id=1')).rows[0]?.payload;
    if (!db || !Array.isArray(db.albums) || !Number.isInteger(db.nextId)) throw new Error('Dữ liệu nguồn không hợp lệ');
    fs.writeFileSync(backup, JSON.stringify(db), { flag: 'wx', mode: 0o600 });
    client = await target.connect();
    await client.query('BEGIN');
    await client.query('CREATE TABLE IF NOT EXISTS romantic_state(id integer PRIMARY KEY CHECK(id=1),payload jsonb NOT NULL)');
    // Supabase exposes public-schema tables through its Data API. Backend owner only.
    await client.query('ALTER TABLE romantic_state ENABLE ROW LEVEL SECURITY');
    await client.query('REVOKE ALL ON TABLE romantic_state FROM PUBLIC');
    await client.query('LOCK TABLE romantic_state IN EXCLUSIVE MODE');
    if ((await client.query('SELECT id FROM romantic_state')).rows.length) throw new Error('Đích đã có dữ liệu; dừng để tránh ghi đè');
    await client.query('INSERT INTO romantic_state(id,payload) VALUES(1,$1)', [JSON.stringify(db)]);
    const copied = (await client.query('SELECT payload FROM romantic_state WHERE id=1')).rows[0].payload;
    // JSONB key order is normalized by PostgreSQL on both ends.
    if (hash(db) !== hash(copied)) throw new Error('Đối chiếu dữ liệu không khớp');
    await client.query('COMMIT');
    console.log(`Đã đối chiếu ${db.albums.length} album; giữ nguyên token, lựa chọn và góp ý. Chưa đổi kết nối app.`);
  } catch (e) { if (client) await client.query('ROLLBACK'); throw e; }
  finally { client?.release(); await Promise.all([source.end(), target.end()]); }
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
