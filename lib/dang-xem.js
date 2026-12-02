const active = new Map();
const TTL = 60000;
function heartbeat(token, visitor, now = Date.now()) {
  let viewers = active.get(token);
  if (!viewers) active.set(token, viewers = new Map());
  viewers.set(visitor, now);
}
function count(token, now = Date.now()) {
  const viewers = active.get(token);
  if (!viewers) return 0;
  for (const [id, time] of viewers) if (now - time >= TTL) viewers.delete(id);
  if (!viewers.size) active.delete(token);
  return viewers.size;
}
module.exports = { heartbeat, count };
