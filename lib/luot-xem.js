const crypto = require('crypto');
function ghiLuotXem(album, visitorId, now = Date.now()) {
  const key = crypto.createHash('sha256').update(visitorId).digest('hex');
  const stats = album.thongKeXem ||= { luot: 0, nguoi: {} };
  // Refreshes within 30 minutes count as the same visit.
  if (!stats.nguoi[key] || now - stats.nguoi[key] >= 30 * 60 * 1000) stats.luot++;
  stats.nguoi[key] = now;
  stats.lanCuoi = new Date(now).toISOString();
  return stats;
}
module.exports = { ghiLuotXem };
