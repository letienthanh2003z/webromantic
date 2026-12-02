// Trang chủ quản lý dự án: số liệu tổng, lọc theo 8 trạng thái, thẻ album và các thao tác nhanh.
let DS = [], TT = [], loc = 'tat-ca', tuKhoa = '';
const homNay = () => new Date().toISOString().slice(0, 10);
const soNgayToi = d => Math.round((new Date(d) - new Date(homNay())) / 864e5);
const viTri = ma => TT.findIndex(t => t.ma === ma);
const dangChayLocal = ['127.0.0.1', 'localhost'].includes(location.hostname);
const linkKhach = a => `${location.origin}/a/${a.token}`;
const linkAnhDaChinh = a => `${linkKhach(a)}?anh=da-chinh`;

// Trạng thái cần studio làm gì tiếp → đổi màu nhãn cho nổi
const CAN_LAM = ['da-chon-xong', 'da-duyet', 'bao-lay'];
const NHOM_TIEN_DO = [
  { ma: 'nhom-chua-chon', ten: 'Chưa chọn ảnh', tt: ['cho-chon'] },
  { ma: 'nhom-chua-xong', ten: 'Chưa làm xong', tt: ['da-chon-xong', 'dang-chinh'] },
  { ma: 'nhom-cho-duyet', ten: 'Chờ duyệt ảnh', tt: ['cho-duyet'] },
  { ma: 'nhom-chua-in', ten: 'Đã duyệt chưa in', tt: ['da-duyet'] },
  { ma: 'nhom-da-in', ten: 'Đã in ảnh', tt: ['bao-lay', 'da-giao'] },
];
function veNhomTienDo() {
  const html = '<p class="nav-tieu-de">TIẾN ĐỘ CÁC ĐÔI</p>' + NHOM_TIEN_DO.map(n =>
    `<button type="button" data-loc="${n.ma}" class="${loc === n.ma ? 'active' : ''}" aria-pressed="${loc === n.ma}"><span>${n.ten}</span><b>${DS.filter(a => n.tt.includes(a.trangThai)).length}</b></button>`).join('');
  $('#navTienDo').innerHTML = html;
  $('#navTienDoMobile').innerHTML = html;
}

$('#btnTao').innerHTML = ic('plus') + 'Tạo album';
$('#fab').innerHTML = ic('plus') + 'Tạo album';
$('#navDuAn').innerHTML = ic('grid') + 'Dự án';
$('#icSearch').innerHTML = ic('search', 18);
document.querySelectorAll('[data-mo="tao"]').forEach(b => b.addEventListener('click', () => moForm()));

function sapHetHan(a) { return a.hanLuu && !a.hetHan && soNgayToi(a.hanLuu) <= 7; }

function veThongKe() {
  const anh = DS.reduce((s, a) => s + a.soAnh, 0);
  const canLam = DS.filter(a => a.trangThai === 'da-chon-xong').length;
  const sapHet = DS.filter(sapHetHan).length;
  $('#stats').innerHTML = `
    <div class="stat"><span>${ic('folder', 16)}Album</span><b>${DS.length}</b></div>
    <div class="stat" title="Cập nhật mỗi 10 giây; rời trang được loại sau khoảng 1 phút"><span>Đang xem các album</span><b id="dangXemTong">${DS.reduce((s,a)=>s+(a.dangXem||0),0)}</b><small id="dangXemTinhTrang">Cập nhật trực tiếp</small></div>
    <div class="stat"><span>${ic('image', 16)}Ảnh gốc</span><b>${anh.toLocaleString('vi')}</b></div>
    <div class="stat" title="Một trình duyệt được tính là một người trong mỗi album"><span>Lượt xem album</span><b>${DS.reduce((s,a) => s + (a.luotXem || 0), 0).toLocaleString('vi')}</b></div>
    <button class="stat ${canLam ? 'hot' : ''}" data-loc="da-chon-xong"><span>${ic('check', 16)}Khách chọn xong, chờ chỉnh</span><b>${canLam}</b></button>
    <button class="stat ${sapHet ? 'hot' : ''}" data-loc="sap-het"><span>${ic('clock', 16)}Sắp hết hạn lưu (≤ 7 ngày)</span><b>${sapHet}</b></button>`;
}

function veBoLoc() {
  const dem = ma => DS.filter(a => a.trangThai === ma).length;
  const chips = [{ ma: 'tat-ca', ten: 'Tất cả', n: DS.length }, ...TT.map(t => ({ ma: t.ma, ten: t.ten, n: dem(t.ma) }))];
  if (DS.some(sapHetHan)) chips.push({ ma: 'sap-het', ten: 'Sắp hết hạn lưu', n: DS.filter(sapHetHan).length });
  $('#chips').innerHTML = chips.filter(c => c.ma === 'tat-ca' || c.n || c.ma === loc)
    .map(c => `<button class="chip ${c.ma === loc ? 'on' : ''}" role="tab" aria-selected="${c.ma === loc}" data-loc="${c.ma}">${escHtml(c.ten)}<em>${c.n}</em></button>`).join('');
}

function theHanLuu(a) {
  if (!a.hanLuu) return '';
  if (a.hetHan) return `<span class="keep out">${ic('clock', 14)}Hết hạn lưu</span>`;
  const n = soNgayToi(a.hanLuu);
  return `<span class="keep ${n <= 7 ? 'soon' : ''}">${ic('clock', 14)}Còn ${n} ngày</span>`;
}

function theKho(a) {
  return KHO_IN.map(k => {
    const han = a.hanMuc[k], dem = a.demKho[k];
    if (!han && !dem) return '';
    return `<span class="${han && dem > han ? 'vuot' : ''}" title="${han ? `Khách đã chọn ${dem} ảnh / hạn mức ${han}` : 'Chưa đặt hạn mức cho mục này'}">${k} <b>${han ? `${dem}/${han}` : `đã chọn ${dem}`}</b>${!han ? ' · chưa đặt hạn mức' : ''}${han && dem > han ? ' · vượt' : ''}</span>`;
  }).join('');
}

function theAlbum(a) {
  const i = viTri(a.trangThai), tt = TT[i], ke = TT[i + 1];
  const loaiNhan = a.trangThai === 'da-giao' ? 'done' : CAN_LAM.includes(a.trangThai) ? 'act' : '';
  const mauGui = a.daGuiAnhChinhLuc ? 'da-gui-anh-chinh' : 'cho-gui-anh-chinh';
  return `<article class="card ${mauGui}" data-id="${a.id}">
    <div class="cover" style="position:relative"><a class="mo-album-bia" href="${linkKhach(a)}" target="_blank" rel="noopener" aria-label="Xem ảnh ${escHtml(a.coDauChuRe)}">${a.anhBia ? `<img loading="lazy" src="/anh/nho/${a.anhBia}" alt="Ảnh bìa album ${escHtml(a.coDauChuRe)}">` : ''}</a>
      <button class="btn pri" data-act="sua" style="position:absolute;top:12px;right:12px;z-index:2" aria-label="Sửa album ${escHtml(a.coDauChuRe)}">${ic('edit', 18)} Sửa album</button>
      <span class="badge ${loaiNhan} ${a.trangThai === 'cho-chon' ? 'cho-khach-chon' : ''}"><i></i>${escHtml(tt.ten)}</span>${theHanLuu(a)}</div>
    <div class="body">
      <h3><a class="mo-album-ten" href="${linkKhach(a)}" target="_blank" rel="noopener">${escHtml(a.coDauChuRe)}</a></h3>
      <a class="btn pri mo-album-nut" href="${linkKhach(a)}" target="_blank" rel="noopener">${ic('external', 18)} Xem ảnh</a>
      ${mauGui ? `<p class="nhan-gui">${a.daGuiAnhChinhLuc ? 'Đã gửi link ảnh chỉnh' : 'Chưa gửi link ảnh chỉnh'}</p>` : ''}
      <button class="btn sec" data-act="anh-bia">${ic('image', 18)} Đổi ảnh bìa</button>
      <dl class="lich-file">
        <div><dt>Ngày nhận file sửa</dt><dd>${a.ngayNhanFileSua ? ngayVN(a.ngayNhanFileSua) : 'Chưa nhập'}</dd></div>
        <div><dt>Ngày trả file sửa</dt><dd>${a.ngayTraFileSua ? ngayVN(a.ngayTraFileSua) : 'Chưa nhập'}</dd></div>
        <div><dt>Ngày nhận ảnh</dt><dd>${a.ngayNhanAnh ? ngayVN(a.ngayNhanAnh) : 'Chưa nhập'}</dd></div>
      </dl>
      <p class="meta">${a.ngayCuoi ? `<span>Cưới <b>${ngayVN(a.ngayCuoi)}</b></span>` : ''}<span><b>${a.soAnh.toLocaleString('vi')}</b> ảnh</span><span>Đã chọn <b>${a.soChon}</b></span>
        ${a.soAnhDaChinh ? `<span><b>${a.soAnhDaChinh}</b> ảnh đã chỉnh</span>` : ''}
        ${a.gopYChuaXuLy ? `<span class="gy-cho">${a.gopYChuaXuLy} góp ý chờ xử lý</span>` : ''}
        ${a.ngayHenTra ? `<span>Hẹn trả <b>${ngayVN(a.ngayHenTra)}</b></span>` : ''}</p>
      <div class="track" aria-hidden="true">${TT.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>
      <p class="track-l">Bước ${i + 1}/${TT.length}</p>
      ${theKho(a) ? `<div class="kho">${theKho(a)}</div>` : ''}
      <p class="meta" title="Ước tính theo trình duyệt, tính từ khi bật thống kê"><span>Lượt xem: <b>${a.luotXem || 0}</b></span><span>Người xem: <b>${a.nguoiXem || 0}</b></span>${a.xemLanCuoi ? `<span>Xem gần nhất: ${escHtml(new Date(a.xemLanCuoi).toLocaleString('vi-VN'))}</span>` : ''}</p>
      <p class="meta"><span>🟢 Đang xem: <b data-dang-xem="${a.id}">${a.dangXem || 0}</b> người</span></p>
      <div class="flow">
        <label class="sr" for="tt${a.id}">Trạng thái</label>
        <select id="tt${a.id}" data-act="trang-thai">${TT.map(t => `<option value="${t.ma}" ${t.ma === a.trangThai ? 'selected' : ''}>${escHtml(t.ten)}</option>`).join('')}</select>
        ${ke ? `<button class="btn pri" data-act="ke" title="Chuyển sang: ${escHtml(ke.ten)}">${ic('arrow', 18)}<span class="sr">Chuyển sang ${escHtml(ke.ten)}</span></button>` : ''}
      </div>
      <div style="margin-top:12px"><label for="link${a.id}">${dangChayLocal ? 'Link xem thử trên máy này' : 'Link online gửi khách'}</label><input id="link${a.id}" type="url" readonly value="${escHtml(linkKhach(a))}" style="width:100%;font-size:12px" aria-label="Link album">${dangChayLocal ? '<p style="font-size:12px;color:#9b3a2d;margin-top:5px">Link này chỉ mở trên máy này, chưa gửi được cho khách.</p>' : ''}</div>
      <div style="margin-top:12px"><label for="linkSua${a.id}">Link online ảnh đã chỉnh</label>
        ${a.soAnhDaChinh ? `<input id="linkSua${a.id}" type="url" readonly value="${escHtml(linkAnhDaChinh(a))}" style="width:100%;font-size:12px" aria-label="Link online ảnh đã chỉnh">
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px"><button class="btn ghost" data-act="chep-da-chinh">${ic('copy',18)} Chép link ảnh đã chỉnh</button><a class="btn ghost" href="${escHtml(linkAnhDaChinh(a))}" target="_blank" rel="noopener">Mở ảnh đã chỉnh</a><button class="btn sec" data-act="xac-nhan-gui">${a.daGuiAnhChinhLuc ? 'Đánh dấu chưa gửi' : 'Xác nhận đã gửi khách'}</button></div>`
        : `<p style="font-size:12px;color:var(--muted);margin-top:6px">Chưa có ảnh đã chỉnh. Vào Sửa album, thêm link thư mục ảnh đã chỉnh trên Google Drive.</p><button class="btn ghost" data-act="sua">Thêm ảnh đã chỉnh</button>`}
      </div>
      <div class="acts">
        <button class="btn ghost" data-act="chep">${ic('link', 18)}Chép link</button>
        <a class="btn ghost" href="${linkKhach(a)}" target="_blank" rel="noopener">${ic('external', 18)}Trang khách</a>
        <button class="btn ghost" data-act="ket-qua">${ic('list', 18)}Kết quả</button>
        <button class="btn ghost ${a.gopYChuaXuLy ? 'co-viec' : ''}" data-act="gop-y">${ic('message', 18)}Góp ý${a.soGopY ? `<em>${a.gopYChuaXuLy || a.soGopY}</em>` : ''}</button>
        <button class="btn ghost" data-act="bao" data-nguoi="co-dau">${ic('external', 18)}Báo cô dâu</button>
        <button class="btn ghost" data-act="bao" data-nguoi="chu-re">${ic('external', 18)}Báo chú rể</button>
        <details class="more"><summary class="btn ghost" aria-label="Thêm thao tác">${ic('more', 18)}</summary>
          <div class="menu"><button class="btn ghost" data-act="sua">${ic('edit', 18)}Sửa album</button>
            <button class="btn ghost" data-act="quet">${ic('refresh', 18)}Quét lại Drive</button>
            <a class="btn ghost" href="${escHtml(a.linkDrive)}" target="_blank" rel="noopener">${ic('folder', 18)}Mở Drive</a>
            <button class="btn ghost danger" data-act="xoa">${ic('trash', 18)}Gỡ khỏi app</button></div></details>
      </div>
    </div></article>`;
}

function veDanhSach() {
  const q = tuKhoa.trim().toLowerCase();
  const nhom = NHOM_TIEN_DO.find(n => n.ma === loc);
  const ds = DS.filter(a => (loc === 'tat-ca' || (nhom ? nhom.tt.includes(a.trangThai) : loc === 'sap-het' ? sapHetHan(a) : a.trangThai === loc)) && (!q || a.coDauChuRe.toLowerCase().includes(q)));
  $('#list').innerHTML = ds.length ? ds.map(theAlbum).join('')
    : DS.length ? '<div class="empty"><h3>Không có album phù hợp</h3><p>Thử bỏ bộ lọc hoặc tìm tên khác.</p></div>'
      : `<div class="empty"><h3>Chưa có dự án nào</h3><p>Dán link thư mục Google Drive để tạo album đầu tiên.</p><p style="margin-top:16px"><button class="btn pri" data-mo-rong>${ic('plus')}Tạo album</button></p></div>`;
}

function veTatCa() { veThongKe(); veBoLoc(); veDanhSach(); veNhomTienDo(); }

window.taiLai = async () => {
  const r = await api('/api/admin/albums');
  TT = r.trangThai;
  DS = r.albums.sort((x, y) => (y.capNhatLuc || '').localeCompare(x.capNhatLuc || ''));
  veTatCa();
};

// Tin nhắn soạn sẵn theo trạng thái — chép rồi mở Zalo của khách để dán
function tinNhan(a) {
  const ten = a.coDauChuRe, link = linkKhach(a);
  if (['dang-chinh'].includes(a.trangThai)) return `Chào ${ten}, studio đã nhận lựa chọn và đang chỉnh ảnh. Hẹn trả ảnh ${ngayVN(a.ngayHenTra) || 'sớm nhất'}.`;
  if (['cho-duyet', 'da-duyet'].includes(a.trangThai)) return `Chào ${ten}, ảnh cưới đã chỉnh xong. Mời anh chị xem và duyệt tại: ${link}${a.hanLuu ? `\nẢnh được lưu tới ${ngayVN(a.hanLuu)}.` : ''}`;
  if (['dang-in', 'bao-lay', 'da-giao'].includes(a.trangThai)) return `Chào ${ten}, ảnh in đã xong. Anh chị ghé studio nhận ảnh giúp em nhé.`;
  return `Chào ${ten}, ảnh cưới đã sẵn sàng. Mời anh chị xem và chọn ảnh tại: ${link}`;
}

async function doiTrangThai(a, ma) {
  const sau = await api(`/api/admin/albums/${a.id}`, { method: 'PATCH', body: JSON.stringify({ trangThai: ma }) });
  Object.assign(a, sau); veTatCa();
  toast(`“${a.coDauChuRe}” → ${TT[viTri(ma)].ten}${ma === 'cho-duyet' && a.hanLuu ? ` · lưu ảnh tới ${ngayVN(a.hanLuu)}` : ''}`);
}

document.addEventListener('click', async e => {
  const loc1 = e.target.closest('[data-loc]');
  if (loc1) { loc = loc === loc1.dataset.loc && loc1.classList.contains('stat') ? 'tat-ca' : loc1.dataset.loc; return veTatCa(); }
  if (e.target.closest('[data-mo-rong]')) return moForm();
  const nut = e.target.closest('[data-act]'); if (!nut || nut.tagName === 'SELECT') return;
  const a = DS.find(x => x.id === +nut.closest('.card').dataset.id);
  nut.closest('details')?.removeAttribute('open');
  try {
    switch (nut.dataset.act) {
      case 'chep': {
        const ok = await chepChu(linkKhach(a));
        const input = document.getElementById(`link${a.id}`);
        input.focus(); input.select();
        toast(ok ? 'Đã chép link online. Dán gửi khách qua Zalo.' : 'Hãy nhấn Ctrl+C để chép link đang được chọn, rồi gửi qua Zalo.');
        break;
      }
      case 'ket-qua': moKetQua(a.id); break;
      case 'gop-y': moGopY(a); break;
      case 'sua': moForm(a); break;
      case 'xac-nhan-gui': {
        const r = await api(`/api/admin/albums/${a.id}`, { method: 'PATCH', body: JSON.stringify({ daGuiAnhChinh: !a.daGuiAnhChinhLuc }) });
        Object.assign(a, r); veTatCa();
        toast(r.daGuiAnhChinhLuc ? 'Đã đánh dấu gửi link ảnh chỉnh cho khách.' : 'Đã chuyển về chưa gửi link ảnh chỉnh.');
        break;
      }
      case 'chep-da-chinh': {
        const ok = await chepChu(linkAnhDaChinh(a));
        const input = document.getElementById(`linkSua${a.id}`); input.focus(); input.select();
        if (ok) {
          try {
            const r = await api(`/api/admin/albums/${a.id}`, { method: 'PATCH', body: JSON.stringify({ daGuiAnhChinh: true }) });
            Object.assign(a, r); veTatCa();
            toast(r.trangThai === 'cho-duyet' ? 'Đã chép link, chuyển Chờ khách duyệt và đổi màu xanh. Anh dán gửi khách nhé.' : 'Đã chép link ảnh chỉnh. Giữ nguyên tiến độ hiện tại của album.');
          } catch {
            toast('Đã chép link, nhưng chưa lưu được màu album. Anh thử nút Xác nhận đã gửi khách.');
          }
        } else toast('Nhấn Ctrl+C để chép link đang chọn, rồi bấm Xác nhận đã gửi khách sau khi gửi.');
        break;
      }
      case 'anh-bia': moAnhBia(a); break;
      case 'ke': await doiTrangThai(a, TT[viTri(a.trangThai) + 1].ma); break;
      case 'bao': {
        const soZalo = nut.dataset.nguoi === 'chu-re' ? a.sdtZaloChuRe : a.sdtZaloCoDau;
        await chepChu(tinNhan(a));
        if (soZalo) { window.open(`https://zalo.me/${soZalo}`, '_blank', 'noopener'); toast('Đã chép tin nhắn — dán vào khung chat Zalo vừa mở.'); }
        else toast('Đã chép tin nhắn. Album chưa có SĐT Zalo — thêm trong Sửa album để mở Zalo nhanh.');
        break;
      }
      case 'quet': {
        nut.disabled = true;
        const sau = await api(`/api/admin/albums/${a.id}/quet-lai`, { method: 'POST' });
        Object.assign(a, sau); veTatCa(); toast(`Đã quét lại: ${sau.soAnh.toLocaleString('vi')} ảnh.`); break;
      }
      case 'xoa':
        if (!confirm(`Gỡ album “${a.coDauChuRe}” khỏi app?\nLựa chọn của khách sẽ mất. Ảnh trên Google Drive vẫn giữ nguyên.`)) return;
        await api(`/api/admin/albums/${a.id}`, { method: 'DELETE' });
        DS = DS.filter(x => x !== a); veTatCa(); toast('Đã gỡ album khỏi app.'); break;
    }
  } catch (err) { toast(err.message); nut.disabled = false; }
});

document.addEventListener('change', e => {
  if (e.target.dataset.act !== 'trang-thai') return;
  const a = DS.find(x => x.id === +e.target.closest('.card').dataset.id);
  doiTrangThai(a, e.target.value).catch(err => toast(err.message));
});
// Đóng menu "…" khi bấm ra ngoài
document.addEventListener('click', e => document.querySelectorAll('details.more[open]').forEach(d => { if (!d.contains(e.target)) d.removeAttribute('open'); }));
$('#q').addEventListener('input', e => { tuKhoa = e.target.value; veDanhSach(); });

taiLai().catch(err => { $('#list').innerHTML = `<p class="ferr">${escHtml(err.message)}</p>`; });
let biaAlbum, biaAnh = [], biaSo = 60, biaHienTai, biaDangLuu = false;
function veAnhBia() {
  const query = $('#biaTim').value.trim().toLowerCase();
  const ds = biaAnh.filter(f => f.name.toLowerCase().includes(query));
  $('#biaLuoi').innerHTML = ds.slice(0, biaSo).map(f => `<button type="button" data-bia="${escHtml(f.id)}" aria-label="Chọn ảnh ${escHtml(f.name)}" aria-pressed="${f.id === biaHienTai}" style="padding:4px;border:2px solid ${f.id === biaHienTai ? '#526B25' : '#DCE2BF'};border-radius:8px;background:white;cursor:pointer"><img loading="lazy" src="/anh/nho/${encodeURIComponent(f.id)}" alt="" style="width:100%;height:110px;object-fit:cover"><span style="display:block;font-size:11px;overflow-wrap:anywhere">${escHtml(f.name)}${f.id === biaHienTai ? ' ✓' : ''}</span></button>`).join('');
  $('#biaThem').hidden = ds.length <= biaSo;
  $('#biaBao').textContent = ds.length ? `${Math.min(ds.length, biaSo)}/${ds.length} ảnh · Bấm ảnh để lưu bìa` : 'Không tìm thấy ảnh';
}
async function moAnhBia(a) {
  biaAlbum = a; biaAnh = []; biaSo = 60;
  $('#biaTim').value = ''; $('#biaLuoi').innerHTML = ''; $('#biaThem').hidden = true;
  $('#biaTitle').textContent = `Đổi ảnh bìa · ${a.coDauChuRe}`;
  $('#biaBao').textContent = 'Đang tải…'; $('#dlgBia').showModal();
  try { const r = await api(`/api/admin/albums/${a.id}/anh-bia`); biaAnh = r.anh; biaHienTai = r.anhBia; veAnhBia(); }
  catch(e) { $('#biaBao').textContent = e.message; }
}
$('#biaTim').oninput = () => { biaSo = 60; veAnhBia(); };
$('#biaThem').onclick = () => { biaSo += 60; veAnhBia(); };
$('#biaLuoi').onclick = async e => {
  const button = e.target.closest('[data-bia]'); if (!button || biaDangLuu) return;
  biaDangLuu = true; $('#biaBao').textContent = 'Đang lưu bìa…';
  try {
    const r = await api(`/api/admin/albums/${biaAlbum.id}`, { method: 'PATCH', body: JSON.stringify({ anhBia: button.dataset.bia }) });
    Object.assign(biaAlbum, r); veTatCa(); $('#dlgBia').close(); toast('Đã đổi ảnh bìa. Trang khách sẽ thấy bìa mới khi tải lại.');
  } catch(e) { $('#biaBao').textContent = e.message; }
  finally { biaDangLuu = false; }
};
let dangTaiSoNguoi = false;
async function capNhatDangXem() {
  if (document.hidden || dangTaiSoNguoi) return;
  dangTaiSoNguoi = true;
  try {
    const result = await api('/api/admin/dang-xem');
    let total = 0;
    for (const row of result.albums) {
      total += row.dangXem;
      const album = DS.find(a => a.id === row.id);
      if (album) album.dangXem = row.dangXem;
      const el = document.querySelector(`[data-dang-xem="${row.id}"]`);
      if (el) el.textContent = row.dangXem;
    }
    if ($('#dangXemTong')) $('#dangXemTong').textContent = total;
    if ($('#dangXemTinhTrang')) $('#dangXemTinhTrang').textContent = 'Cập nhật trực tiếp';
  } catch {
    if ($('#dangXemTinhTrang')) $('#dangXemTinhTrang').textContent = 'Mất kết nối · số liệu có thể cũ';
  } finally { dangTaiSoNguoi = false; }
}
setInterval(capNhatDangXem, 10000);
document.addEventListener('visibilitychange', capNhatDangXem);

// Notifications work while this management page is open, including background tabs.
const nutThongBao = $('#btnThongBao');
const docNhoThongBao = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
let batThongBao = docNhoThongBao('romantic-thong-bao', false);
let daBaoChon = docNhoThongBao('romantic-da-bao-chon', {});
let thongBaoCho = new Map(), dangKiemTraThongBao = false;
function luuNhoThongBao(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
function veNutThongBao() {
  nutThongBao.textContent = batThongBao ? '🔔 Đang bật thông báo' : 'Bật thông báo';
  nutThongBao.setAttribute('aria-pressed', String(batThongBao));
  nutThongBao.title = 'Thông báo hoạt động khi trang quản lý còn mở. Trình duyệt có thể hạn chế tab chạy nền.';
}
function veThongBaoCho() {
  $('#thongBaoChon').hidden = !batThongBao || !thongBaoCho.size;
  $('#thongBaoList').innerHTML = [...thongBaoCho.entries()].map(([id, a]) => `<div style="border-top:1px solid #e3d3a4;margin-top:10px;padding-top:10px"><b>${escHtml(a.coDauChuRe)}</b><p>${a.soChon} ảnh đã chọn</p><button class="btn sec" data-xem-thong-bao="${id}">Xem kết quả</button><button class="btn ghost" data-doc-thong-bao="${id}">Đã xem</button></div>`).join('');
}
async function kiemTraThongBao() {
  if (!batThongBao || dangKiemTraThongBao) return;
  dangKiemTraThongBao = true;
  try {
    const result = await api('/api/admin/albums');
    for (const a of result.albums) {
      if (a.trangThai !== 'da-chon-xong') { thongBaoCho.delete(a.id); continue; }
      const stamp = a.chonXongLuc || a.capNhatLuc;
      const previous = thongBaoCho.get(a.id);
      if (daBaoChon[a.id] === stamp) continue;
      thongBaoCho.set(a.id, a);
      if (previous?.chonXongLuc === a.chonXongLuc && previous) continue;
      if ('Notification' in window && Notification.permission === 'granted') {
        const notice = new Notification('ROMANTIC STUDIO · Khách chọn xong', {
          body: `${a.coDauChuRe} đã chọn xong ${a.soChon} ảnh.`, tag: `album-${a.id}`, requireInteraction: true,
        });
        notice.onclick = () => { window.focus(); moKetQua(a.id); notice.close(); };
      }
    }
    veThongBaoCho();
    // Keep the overview current without interrupting an edit form.
    if (!document.querySelector('dialog[open]') && document.activeElement?.tagName !== 'SELECT') {
      DS = result.albums; TT = result.trangThai; veTatCa();
    }
  } catch { /* keep pending alerts and retry at the next poll */ }
  finally { dangKiemTraThongBao = false; }
}
nutThongBao.onclick = async () => {
  batThongBao = !batThongBao;
  luuNhoThongBao('romantic-thong-bao', batThongBao); veNutThongBao(); veThongBaoCho();
  if (!batThongBao) return;
  if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
  toast('Đã bật cảnh báo trong trang. Giữ trang quản lý mở để nhận thông báo.');
  kiemTraThongBao();
};
$('#thongBaoList').onclick = e => {
  const b = e.target.closest('[data-doc-thong-bao], [data-xem-thong-bao]'); if (!b) return;
  const id = +(b.dataset.docThongBao || b.dataset.xemThongBao), a = thongBaoCho.get(id); if (!a) return;
  daBaoChon[id] = a.chonXongLuc || a.capNhatLuc;
  luuNhoThongBao('romantic-da-bao-chon', daBaoChon); thongBaoCho.delete(id); veThongBaoCho();
  if (b.dataset.xemThongBao) moKetQua(id);
};
veNutThongBao(); kiemTraThongBao();
setInterval(kiemTraThongBao, 15000);
setInterval(() => {
  if (batThongBao || document.hidden || document.querySelector('dialog[open]') || document.activeElement?.tagName === 'SELECT') return;
  taiLai().catch(() => {});
}, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) kiemTraThongBao(); });
