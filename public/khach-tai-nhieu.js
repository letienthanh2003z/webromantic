function veTaiNhieu() {
  if (!A) return;
  const k = document.querySelector('#taiNhom').value;
  const ds = k === 'sua' ? (A.anhDaChinh || []) : k === 'all' ? A.anh : A.anh.filter(f => chon[f.id]);
  const box = document.querySelector('#taiCacLo'); box.replaceChildren();
  document.querySelector('#taiHuongDan').textContent = A.hetHan ? 'Album đã hết hạn tải.' : ds.length ? `${ds.length} ảnh. Bấm từng lô và đợi tải xong trước khi tải lô tiếp theo. Nếu thiếu ảnh, xem file ANH-CHUA-TAI-DUOC.txt trong ZIP.` : 'Chưa có ảnh trong nhóm này.';
  if (A.hetHan) return;
  for (let i = 0; i < ds.length; i += 20) {
    const link = document.createElement('a'); link.className = 'go';
    link.textContent = `Tải lô ${i / 20 + 1} (${Math.min(20, ds.length - i)} ảnh)`;
    link.href = `/api/a/${encodeURIComponent(token)}/tai-nhieu?ids=${ds.slice(i, i + 20).map(f => encodeURIComponent(f.id)).join(',')}`;
    link.target = '_blank'; link.rel = 'noopener';
    box.append(link);
  }
}
document.querySelector('#taiNhom').onchange = veTaiNhieu;
let taiDau = '';
setInterval(() => { if (!A) return; const key = `${Object.keys(chon).join(',')}|${A.anhDaChinh?.length}|${A.hetHan}`; if (key !== taiDau) { taiDau = key; veTaiNhieu(); } }, 1000);
