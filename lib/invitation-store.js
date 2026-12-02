const crypto = require('crypto');
module.exports = ({ read, change }) => ({
  danhSachThiep: async () => (await read()).invitations || [],
  timThiep: async predicate => ((await read()).invitations || []).find(predicate) || null,
  taoThiep: info => change(db => {
    const list = db.invitations ||= [];
    if (list.length >= 200) throw new Error('Đã đạt 200 thiệp. Liên hệ studio để kiểm tra dung lượng.');
    const card = { ...info, id: crypto.randomUUID(), token: crypto.randomBytes(16).toString('base64url'),
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), responses: [] };
    list.unshift(card); return card;
  }),
  suaThiep: (id, fn) => change(db => {
    const card = (db.invitations || []).find(x => x.id === id);
    if (!card) return null;
    fn(card); card.updatedAt = new Date().toISOString(); return card;
  }),
});
