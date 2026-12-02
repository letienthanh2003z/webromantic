(() => {
  const counts = document.querySelectorAll('[data-count]');
  function tick(){const diff=Math.max(0,new Date(document.body.dataset.date)-Date.now());const parts={days:Math.floor(diff/86400000),hours:Math.floor(diff/3600000)%24,minutes:Math.floor(diff/60000)%60,seconds:Math.floor(diff/1000)%60};counts.forEach(el=>el.textContent=String(parts[el.dataset.count]).padStart(2,'0'));}
  tick();if(counts.length)setInterval(tick,1000);
  const audio=document.querySelector('#wMusic'),toggle=document.querySelector('#musicToggle');
  if(audio&&toggle){audio.volume=.3;toggle.onclick=async()=>{if(audio.paused){try{await audio.play();toggle.setAttribute('aria-pressed','true');toggle.setAttribute('aria-label','Tắt nhạc nền');}catch{toggle.setAttribute('aria-label','Nhạc chưa tải được, bấm để thử lại');}}else{audio.pause();toggle.setAttribute('aria-pressed','false');toggle.setAttribute('aria-label','Bật nhạc nền');}};}
  const form=document.querySelector('#rsvpForm');if(!form)return;
  let visitor;const storageKey='romantic-invite-'+document.body.dataset.token;
  try{visitor=localStorage.getItem(storageKey);if(!visitor){visitor=crypto.randomUUID();localStorage.setItem(storageKey,visitor);}}catch{visitor=crypto.randomUUID();}
  const updateCount=()=>{const yes=form.elements.attending.value==='yes';document.querySelector('#guestCount').hidden=!yes;form.elements.guests.required=yes;};
  form.elements.attending.onchange=updateCount;updateCount();
  form.onsubmit=async e=>{e.preventDefault();const status=document.querySelector('#rsvpStatus'),button=form.querySelector('button');button.disabled=true;status.textContent='Đang gửi lời xác nhận…';
    try{const res=await fetch('/api/thiep/'+encodeURIComponent(document.body.dataset.token)+'/rsvp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({visitor,name:form.elements.name.value,attending:form.elements.attending.value==='yes',guests:Number(form.elements.guests.value),message:form.elements.message.value,website:form.elements.website.value})});const data=await res.json();if(!res.ok)throw Error(data.loi||'Chưa gửi được, vui lòng thử lại');status.textContent='Cảm ơn Quý khách! Lời xác nhận và lời chúc đã được gửi. Quý khách có thể gửi lại nếu cần thay đổi.';}catch(err){status.textContent=err.message;}finally{button.disabled=false;}
  };
})();
