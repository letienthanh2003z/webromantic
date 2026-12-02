// Server-only REST access, cached reads and revision-checked writes across instances.
const crypto = require('crypto');
const stateDelta = require('./state-delta');
module.exports = function supabaseStore(local) {
  const api = process.env.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/';
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error('Thiếu SUPABASE_SECRET_KEY');
  let cache = null, until = 0, pending = null, generation = 0, queue = Promise.resolve();
  async function request(query, options = {}, resource = 'romantic_state') {
    const res = await fetch(api + resource + query, { ...options, signal: AbortSignal.timeout(20000),
      headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}),
        'Content-Type': 'application/json', Prefer: 'return=representation', ...options.headers } });
    if (!res.ok) throw new Error(`Kho dữ liệu chưa sẵn sàng (${res.status})`);
    return res.json();
  }
  async function snapshot(force = false) {
    if (!force && cache && Date.now() < until) return structuredClone(cache);
    if (!force && pending) return structuredClone(await pending);
    const started = generation;
    const task = (async () => {
      if (!force && cache) {
        const versions = await request('?id=eq.1&select=revision');
        if (versions[0]?.revision === cache.revision) { until = Date.now() + 60000; return cache; }
      }
      const rows = await request('?id=eq.1&select=payload,revision');
      if (rows.length !== 1 || !Array.isArray(rows[0].payload?.albums)) throw new Error('Kho dữ liệu chưa được khởi tạo');
      if (generation === started) { cache = rows[0]; until = Date.now() + 60000; }
      return rows[0];
    })();
    if (!force) pending = task;
    try { return structuredClone(await task); } finally { if (pending === task) pending = null; }
  }
  function change(fn) {
    const operation = queue.then(async () => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const row = await snapshot(attempt > 0);
        const before = structuredClone(row.payload);
        const result = fn(row.payload);
        const delta = stateDelta(before, row.payload);
        if (!delta.changed) return structuredClone(result);
        const { changed: ignored, ...changes } = delta;
        const changed = await request('', { method: 'POST',
          body: JSON.stringify({ expected_revision: row.revision, ...changes }) }, 'rpc/romantic_apply_changes');
        if (changed.length === 1) {
          generation++; cache = { payload: row.payload, revision: changed[0].revision }; until = Date.now() + 60000;
          return structuredClone(result);
        }
        cache = null; until = 0;
      }
      throw new Error('Có nhiều thay đổi cùng lúc. Vui lòng thử lại.');
    });
    queue = operation.catch(() => { cache = null; until = 0; });
    return operation;
  }
  return { ...local, ...require('./invitation-store')({ read: async () => (await snapshot()).payload, change }),
    danhSach: async () => (await snapshot()).payload.albums,
    timAlbum: async predicate => (await snapshot()).payload.albums.find(predicate) || null,
    taoAlbum: info => change(db => {
      const album = { id: db.nextId++, token: crypto.randomBytes(16).toString('base64url'), createdAt: new Date().toISOString(),
        trangThai: 'cho-chon', chon: {}, ...info };
      db.albums.unshift(album); return album;
    }),
    suaAlbum: (id, fn) => change(db => { const a = db.albums.find(a => a.id === id); if (!a) return null; fn(a); return a; }),
    xoaAlbum: id => change(db => { const n = db.albums.length; db.albums = db.albums.filter(a => a.id !== id); return n !== db.albums.length; }),
  };
};
