const test = require('node:test');
const assert = require('node:assert/strict');
const delta = require('../lib/state-delta');
const factory = require('../lib/supabase-store');
test('small deltas, shared reads, no-op writes and conflict-safe concurrent selections', async () => {
  const originalFetch = global.fetch, originalNow = Date.now;
  const oldUrl = process.env.SUPABASE_URL, oldKey = process.env.SUPABASE_SECRET_KEY;
  process.env.SUPABASE_URL = 'https://fixture.supabase.co'; process.env.SUPABASE_SECRET_KEY = 'test';
  let now = 1000, fullReads = 0, writes = 0, fail = false, bodies = [];
  let row = {revision: 0, payload: {nextId: 2, albums: [{id: 1, token: 'fixture', anh: Array.from({length: 1500}, (_, i) => ({id: 'photo'+i, name: 'DSC_'+i+'.JPG'})), chon: {}, oldField: true}]}};
  Date.now = () => now;
  global.fetch = async (url, opt) => {
    if (fail) return new Response('{}', {status: 503});
    const u = new URL(url); let data;
    if (u.pathname.endsWith('/rpc/romantic_apply_changes')) {
      writes++; const d = JSON.parse(opt.body); bodies.push(opt.body);
      if (d.expected_revision !== row.revision) data = [];
      else {
        const root=d.updates._root; if(root){Object.assign(row.payload,root.set);for(const k of root.unset)delete row.payload[k];}
        row.payload.nextId = d.next_id;
        row.payload.albums = d.added.concat(row.payload.albums.filter(a => !d.removed.includes(a.id)).map(a => {
          const patch = d.updates[a.id]; if (!patch) return a;
          const out = {...a, ...patch.set}; for (const k of patch.unset) delete out[k]; return out;
        })); row.revision++; data = [{revision:row.revision}];
      }
    } else if (u.searchParams.get('select') === 'revision') data = [{revision:row.revision}];
    else { fullReads++; data = [structuredClone(row)]; }
    await new Promise(r => setTimeout(r, 1)); return new Response(JSON.stringify(data));
  };
  try {
    const a = factory({}), b = factory({});
    await Promise.all(Array.from({length:100}, () => a.danhSach())); assert.equal(fullReads, 1);
    now += 61000; await a.danhSach(); assert.equal(fullReads, 1);
    await b.danhSach();
    const before = writes; await a.suaAlbum(1, () => {}); assert.equal(writes, before);
    await Promise.all([
      a.suaAlbum(1, x => {x.chon.photo1=['Bàn']; delete x.oldField;}),
      b.suaAlbum(1, x => {x.chon.photo2=['60x90'];})
    ]);
    assert.deepEqual(row.payload.albums[0].chon, {photo1:['Bàn'],photo2:['60x90']});
    assert(!('oldField' in row.payload.albums[0]));
    assert(bodies.every(body => !body.includes('DSC_')), 'selection uploads must omit photo lists');
    const bytes = Buffer.byteLength(bodies[0]); assert(bytes < 500);
    const fresh = factory({}); const copy = await fresh.danhSach(); copy[0].anh.length=0;
    assert.equal((await fresh.danhSach())[0].anh.length, 1500);
    const created = await Promise.all([a.taoAlbum({anh:[],coDauChuRe:'A'}),b.taoAlbum({anh:[],coDauChuRe:'B'})]);
    assert.notEqual(created[0].id,created[1].id); assert.equal(row.payload.albums.length,3);
    const invite = await a.taoThiep({groom:'A',bride:'B'});
    await Promise.all([a.suaThiep(invite.id,x=>x.responses.push({name:'Guest'})), b.suaAlbum(1,x=>x.chon.photo3=['Video'])]);
    const check=factory({});assert.equal((await check.danhSachThiep())[0].responses.length,1);assert.deepEqual((await check.timAlbum(x=>x.id===1)).chon.photo3,['Video']);
    fail = true; await assert.rejects(() => a.suaAlbum(1, x => x.failed=true)); assert(!row.payload.albums.find(x=>x.id===1).failed);
    console.log('Selection request bytes:', bytes, '; fixture image-list bytes:', Buffer.byteLength(JSON.stringify(row.payload.albums.find(x=>x.id===1).anh)));
  } finally {global.fetch = originalFetch; Date.now = originalNow;
    if(oldUrl===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=oldUrl;
    if(oldKey===undefined)delete process.env.SUPABASE_SECRET_KEY;else process.env.SUPABASE_SECRET_KEY=oldKey;
  }
});
