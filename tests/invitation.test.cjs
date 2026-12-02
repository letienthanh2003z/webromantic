const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path');
process.env.DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),'romantic-invite-qa-'));delete process.env.SUPABASE_URL;delete process.env.DATABASE_URL;delete process.env.STUDIO_ACCOUNT_JSON;
require('../lib/xac-thuc-studio').datMatKhau('qa','qa-fixture-only');
test('invitation draft, publication, private RSVP, editing and calendar',async()=>{
 const server=require('../server').listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;let cookie='';
 const api=async(p,b,method='GET')=>{const r=await fetch(base+p,{method,headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},...(b?{body:JSON.stringify(b)}:{})});return r;};
 try{
 assert.equal((await api('/api/admin/thiep')).status,401);const login=await api('/api/dang-nhap',{ten:'qa',matKhau:'qa-fixture-only'},'POST');cookie=login.headers.get('set-cookie').split(';')[0];
 const data={groom:'Huy <script>',bride:'Anh',date:'2027-02-20',time:'17:30',template:'garden',venue:'Nhà hàng',address:'Hà Nội',gallery:[],published:false};
 assert.equal((await api('/api/admin/thiep',{...data,date:'2027-02-31'},'POST')).status,400);
 assert.equal((await api('/api/admin/thiep',{...data,hero:'javascript:alert(1)'},'POST')).status,400);
 assert.equal((await api('/api/admin/thiep',{...data,published:true,address:''},'POST')).status,400);
 const created=await api('/api/admin/thiep',data,'POST');assert.equal(created.status,201);const card=await created.json();const url='/thiep/'+card.token;
 assert.equal((await api(url)).status,404);assert.equal((await api('/api/admin/thiep/'+card.id,{...data,published:true},'PATCH')).status,200);
 const html=await (await api(url)).text();assert(html.includes('Huy &lt;script&gt;'));assert(!html.includes('responses'));
 const reply={visitor:'qa-fixture-visitor-123',name:'Private guest',attending:true,guests:3,message:'Private wish'};
 assert.equal((await api('/api/thiep/'+card.token+'/rsvp',reply,'POST')).status,200);
 assert.equal((await api('/api/thiep/'+card.token+'/rsvp',{...reply,guests:2},'POST')).status,200);
 let detail=await (await api('/api/admin/thiep/'+card.id)).json();assert.equal(detail.stats.guests,2);assert.equal(detail.responses.length,1);
 assert.equal((await api('/api/admin/thiep/'+card.id,{...data,published:true,template:'silk'},'PATCH')).status,200);
 detail=await (await api('/api/admin/thiep/'+card.id)).json();assert.equal(detail.responses[0].name,'Private guest');assert(!(await (await api(url)).text()).includes('Private guest'));
 assert((await (await api(url+'/lich.ics')).text()).includes('DTSTART:20270220T103000Z'));
 await api('/api/admin/thiep/'+card.id,data,'PATCH');assert.equal((await api(url)).status,404);
 }finally{await new Promise(r=>server.close(r));fs.rmSync(process.env.DATA_DIR,{recursive:true,force:true});}
});
