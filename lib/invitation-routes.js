const render = require('../public/invite-render');
const text = (v, n) => String(v ?? '').trim().slice(0, n);
function link(v, kind = 'link') {
  const s = text(v, 1400); if (!s) return '';
  let u; try { u = new URL(s); } catch { throw new Error(`Link ${kind} chưa hợp lệ`); }
  if (u.protocol !== 'https:' || u.username || u.password) throw new Error(`Link ${kind} cần bắt đầu bằng https://`);
  if (kind === 'ảnh' && u.hostname === 'drive.google.com') {
    const id = u.pathname.match(/\/d\/([\w-]+)/)?.[1] || u.searchParams.get('id');
    if (!id || !/^[\w-]{10,}$/.test(id)) throw new Error('Cần link file ảnh Drive, không phải thư mục');
    return `https://lh3.googleusercontent.com/d/${id}=w1600`;
  }
  return u.href;
}
function fields(b) {
  const groom = text(b.groom, 80), bride = text(b.bride, 80);
  if (!groom || !bride) throw new Error('Anh nhập tên cô dâu và chú rể nhé');
  const date = text(b.date, 10), time = text(b.time, 5);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (Number.isNaN(Date.parse(date+'T12:00:00Z')) || new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date)) throw new Error('Ngày cưới chưa hợp lệ');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Giờ tổ chức chưa hợp lệ');
  if(b.published === true && (!text(b.venue,160) || !text(b.address,300))) throw new Error('Anh nhập địa điểm và địa chỉ trước khi xuất bản');
  const gallery = (Array.isArray(b.gallery) ? b.gallery : String(b.gallery || '').split('\n')).filter(x => String(x).trim());
  if (gallery.length > 12) throw new Error('Mỗi thiệp dùng tối đa 12 ảnh album');
  return { groom, bride, date, time, template: ['garden','silk','editorial'].includes(b.template) ? b.template : 'garden',
    venue: text(b.venue, 160), address: text(b.address, 300), mapUrl: link(b.mapUrl, 'bản đồ'),
    groomParents: text(b.groomParents, 180), brideParents: text(b.brideParents, 180), lunarDate: text(b.lunarDate, 100),
    message: text(b.message, 700), story: text(b.story, 1600), schedule: text(b.schedule, 800),
    hero: link(b.hero, 'ảnh'), gallery: gallery.map(x => link(x, 'ảnh')), music: link(b.music, 'nhạc'), published: b.published === true };
}
const stats = c => ({ attending: (c.responses || []).filter(x => x.attending).length,
  guests: (c.responses || []).filter(x => x.attending).reduce((n,x) => n+x.guests,0),
  declined: (c.responses || []).filter(x => !x.attending).length });
module.exports = function register(app, {store, canDangNhap, guiTrang}) {
  const wrap = fn => (req,res,next) => Promise.resolve(fn(req,res)).catch(e => res.status(400).json({loi:e.message}));
  app.get('/thiep-cuoi', canDangNhap, guiTrang('invite-admin.html'));
  app.get('/api/admin/thiep', wrap(async (req,res) => {
    const cards = await store.danhSachThiep();
    res.set('Cache-Control','no-store').json({cards:cards.map(({responses,...c})=>({...c,stats:stats({responses})}))});
  }));
  app.get('/api/admin/thiep/:id', wrap(async (req,res) => {
    const c = await store.timThiep(x=>x.id===req.params.id);
    if(!c) return res.status(404).json({loi:'Không tìm thấy thiệp'});
    res.set('Cache-Control','no-store').json({...c,stats:stats(c)});
  }));
  app.post('/api/admin/thiep', wrap(async(req,res)=> res.status(201).json(await store.taoThiep(fields(req.body||{})))));
  app.patch('/api/admin/thiep/:id', wrap(async(req,res)=>{
    const data=fields(req.body||{});
    if(data.published && (!data.venue || !data.address)) throw new Error('Anh nhập địa điểm và địa chỉ trước khi xuất bản');
    const c=await store.suaThiep(req.params.id,x=>Object.assign(x,data));
    if(!c) return res.status(404).json({loi:'Không tìm thấy thiệp'});
    res.json(c);
  }));
  app.get('/thiep/:token', wrap(async(req,res)=>{
    const c=await store.timThiep(x=>x.token===req.params.token && x.published);
    if(!c) return res.status(404).type('html').send('<meta charset="utf-8"><p>Thiệp chưa xuất bản hoặc đường dẫn chưa đúng. Vui lòng liên hệ ROMANTIC STUDIO.</p>');
    const {responses,...publicCard}=c;
    res.set('Cache-Control','no-cache').type('html').send(render(publicCard,{guest:text(req.query.khach,80)}));
  }));
  app.get('/thiep/:token/lich.ics',wrap(async(req,res)=>{
    const c=await store.timThiep(x=>x.token===req.params.token && x.published);
    if(!c)return res.status(404).end();
    const start=new Date(`${c.date}T${c.time}:00+07:00`);
    const utc=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
    const esc=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
    res.attachment('Lich-cuoi.ics').type('text/calendar').send(['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ROMANTIC STUDIO//Wedding//VI','BEGIN:VEVENT',
      `UID:${c.token}@romanticwedding.vn`,`DTSTAMP:${utc(new Date())}`,`DTSTART:${utc(start)}`,`DTEND:${utc(new Date(+start+3*3600000))}`,
      `SUMMARY:${esc('Lễ cưới '+c.groom+' & '+c.bride)}`,`LOCATION:${esc(c.venue+', '+c.address)}`,'END:VEVENT','END:VCALENDAR',''].join('\r\n'));
  }));
  const recent=new Map();
  app.post('/api/thiep/:token/rsvp',wrap(async(req,res)=>{
    const b=req.body||{}, id=text(b.visitor,80), name=text(b.name,100);
    if(!/^[\w-]{16,80}$/.test(id)||!name||b.website)throw new Error('Anh/chị nhập tên để gửi xác nhận nhé');
    if(typeof b.attending!=='boolean')throw new Error('Vui lòng chọn có tham dự hay không');
    const guests=b.attending?Number(b.guests):0;
    if(b.attending&&(!Number.isInteger(guests)||guests<1||guests>10))throw new Error('Số người tham dự từ 1 đến 10');
    const key=req.params.token+':'+req.ip+':'+id, now=Date.now(), attempts=(recent.get(key)||[]).filter(t=>now-t<60000);
    if(attempts.length>=5)return res.status(429).json({loi:'Anh/chị đợi một phút rồi gửi lại nhé'});
    if(recent.size>3000)recent.clear();recent.set(key,[...attempts,now]);
    const c=await store.timThiep(x=>x.token===req.params.token&&x.published);
    if(!c)return res.status(404).json({loi:'Thiệp chưa sẵn sàng nhận xác nhận'});
    await store.suaThiep(c.id,x=>{
      if(!x.published)throw new Error('Thiệp đã tạm ngưng nhận xác nhận');
      const list=x.responses||=[], previous=list.findIndex(r=>r.visitor===id);
      if(previous<0&&list.length>=300)throw new Error('Danh sách xác nhận đã đầy. Vui lòng liên hệ cô dâu/chú rể trực tiếp.');
      const response={visitor:id,name,attending:b.attending,guests,message:text(b.message,500),at:new Date().toISOString()};
      if(previous<0)list.push(response);else list[previous]=response;
    });
    res.json({ok:true});
  }));
};
module.exports.fields=fields;
