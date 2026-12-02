// A transaction locks the state row so simultaneous customer changes cannot overwrite each other.
const crypto = require('crypto');
const { Pool } = require('pg');

module.exports = function postgresStore(local) {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5,
    connectionTimeoutMillis: 15000 });
  // Idle connections may fail when Neon suspends a compute; never crash the process.
  pool.on('error', e => console.error('Postgres idle connection:', e.code || e.message));
  let cached = null, revision = null, validUntil = 0, pendingRead = null, generation = 0;
  let ready;
  async function init() {
    if (!ready) ready = (async () => {
      await pool.query('CREATE TABLE IF NOT EXISTS romantic_state (id integer PRIMARY KEY CHECK (id = 1), payload jsonb NOT NULL)');
      await pool.query('INSERT INTO romantic_state(id, payload) VALUES (1, $1) ON CONFLICT (id) DO NOTHING', [JSON.stringify({ nextId: 1, albums: [] })]);
    })().catch(e => { ready = null; throw e; });
    await ready;
  }
  async function read() {
    await init();
    if (cached && Date.now() < validUntil) return structuredClone(cached);
    if (!pendingRead) {
      const startedGeneration = generation;
      pendingRead = (async () => {
        // Check only a tiny row version. Photo requests must not download every album.
        const current = (await pool.query('SELECT xmin::text AS revision FROM romantic_state WHERE id = 1')).rows[0]?.revision;
        if (!cached || revision !== current) {
          const row = (await pool.query('SELECT payload, xmin::text AS revision FROM romantic_state WHERE id = 1')).rows[0];
          if (!row) throw new Error('Không tìm thấy dữ liệu studio');
          if (generation === startedGeneration) { cached = row.payload; revision = row.revision; }
          else return row.payload;
        }
        validUntil = Date.now() + 60000;
        return cached;
      })().finally(() => { pendingRead = null; });
    }
    return structuredClone(await pendingRead);
  }
  async function change(fn) {
    await init();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const db = (await client.query('SELECT payload FROM romantic_state WHERE id = 1 FOR UPDATE')).rows[0].payload;
      const result = fn(db);
      await client.query('UPDATE romantic_state SET payload = $1 WHERE id = 1', [JSON.stringify(db)]);
      await client.query('COMMIT');
      // This instance sees customer selections immediately; other instances recheck in 60s.
      generation++; cached = structuredClone(db); revision = null; validUntil = Date.now() + 60000;
      return result;
    } catch (e) { await client.query('ROLLBACK'); throw e; }
    finally { client.release(); }
  }
  return {
    ...local,
    ...require('./invitation-store')({ read, change }),
    danhSach: async () => (await read()).albums,
    timAlbum: async predicate => (await read()).albums.find(predicate) || null,
    taoAlbum: info => change(db => {
      const album = { id: db.nextId++, token: crypto.randomBytes(16).toString('base64url'),
        createdAt: new Date().toISOString(), trangThai: 'cho-chon', chon: {}, ...info };
      db.albums.unshift(album); return album;
    }),
    suaAlbum: (id, fn) => change(db => {
      const album = db.albums.find(a => a.id === id);
      if (!album) return null;
      fn(album); return album;
    }),
    xoaAlbum: id => change(db => {
      const before = db.albums.length;
      db.albums = db.albums.filter(a => a.id !== id);
      return before !== db.albums.length;
    }),
  };
};
