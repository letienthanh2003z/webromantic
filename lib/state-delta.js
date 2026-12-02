// Send only changed album fields; photo lists are omitted for ordinary selections.
module.exports = function stateDelta(before, after) {
  const old = new Map(before.albums.map(a => [a.id, a]));
  const next = new Set(after.albums.map(a => a.id));
  const added = [], updates = {}, removed = before.albums.filter(a => !next.has(a.id)).map(a => a.id);
  for (const album of after.albums) {
    const previous = old.get(album.id);
    if (!previous) { added.push(album); continue; }
    const set = {}, unset = Object.keys(previous).filter(k => !(k in album));
    for (const k of Object.keys(album)) {
      if (JSON.stringify(previous[k]) !== JSON.stringify(album[k])) set[k] = album[k];
    }
    if (unset.length || Object.keys(set).length) updates[album.id] = { set, unset };
  }
  const rootSet = {}, rootUnset = Object.keys(before).filter(k => !['albums', 'nextId'].includes(k) && !(k in after));
  for (const k of Object.keys(after)) if (!['albums', 'nextId'].includes(k) && JSON.stringify(before[k]) !== JSON.stringify(after[k])) rootSet[k] = after[k];
  if (rootUnset.length || Object.keys(rootSet).length) updates._root = { set: rootSet, unset: rootUnset };
  return { next_id: after.nextId, added, updates, removed,
    changed: before.nextId !== after.nextId || !!(added.length || removed.length || Object.keys(updates).length) };
};
