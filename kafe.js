/* Kafe Adisyon — yönetim ve garson uygulamalarının ortak kodu.
   Firebase ayarı varsa Firestore + Firebase Auth, yoksa DEMO (cihazda) çalışır. */
{
/* ================= yardımcılar ================= */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const r2=n=>Math.round((n||0)*100)/100;
const fmt=n=>r2(n).toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2})+' ₺';
const fm0=n=>Math.round(n||0).toLocaleString('tr-TR')+' ₺';
const pad=n=>String(n).padStart(2,'0');
const ds=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>ds(new Date());
const pd=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const addDays=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ds(d)};
const hm=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())};
const hms=t=>{const d=new Date(t);return hm(t)+':'+pad(d.getSeconds())};
const trD=s=>pd(s).toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric',weekday:'long'});
const trDs=s=>pd(s).toLocaleDateString('tr-TR',{day:'numeric',month:'short',year:'numeric'});
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const clone=o=>o==null?o:JSON.parse(JSON.stringify(o));
const num=v=>parseFloat(String(v??'').replace(',','.'));
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const inc=n=>({__inc:n});
const ROLES={yonetici:'Yönetici',kasa:'Kasa',mutfak:'Mutfak',garson:'Garson'};
const IPTAL=['Yanlış sipariş','Müşteri vazgeçti','Ürün bitti','Geç kaldı','Lezzet şikayeti'];

const CFG=window.KAFE_CONFIG||{};
const FB=!!(CFG.firebase&&CFG.firebase.apiKey);
const KEEP=CFG.saklamaGun||365;
const PATRON=(CFG.patronEmail||'').toLowerCase().trim();
let APP=window.APP||'';
const appFromHash=()=>['yonetim','garson'].includes(location.hash.slice(1))?location.hash.slice(1):'';
if(!APP)APP=appFromHash()||'secim';
const FIXED=!!window.APP;

/* ================= varsayılan ayarlar ================= */
const MENU0=[
['Kahvaltı','Serpme Kahvaltı (2 kişilik)',650],['Kahvaltı','Kahvaltı Tabağı',320],['Kahvaltı','Menemen',160],['Kahvaltı','Sucuklu Yumurta',190],['Kahvaltı','Gözleme',140],
['Yiyecek','Kaşarlı Tost',120],['Yiyecek','Hamburger',280],['Yiyecek','Tavuk Wrap',240],['Yiyecek','Patates Kızartması',110],['Yiyecek','Kremalı Makarna',220],
['Waffle & Tatlı','Waffle',250],['Waffle & Tatlı','San Sebastian Cheesecake',170],['Waffle & Tatlı','Sufle',160],['Waffle & Tatlı','Kruvasan',130],['Waffle & Tatlı','Brownie',140],
['Sıcak İçecek','Çay',20],['Sıcak İçecek','Fincan Çay',35],['Sıcak İçecek','Türk Kahvesi',70],['Sıcak İçecek','Americano',95],['Sıcak İçecek','Latte',110],['Sıcak İçecek','Cappuccino',110],['Sıcak İçecek','Sıcak Çikolata',115],
['Soğuk İçecek','Su',15],['Soğuk İçecek','Kola',60],['Soğuk İçecek','Ayran',40],['Soğuk İçecek','Limonata',90],['Soğuk İçecek','Ice Latte',120],['Soğuk İçecek','Milkshake',140],['Soğuk İçecek','Taze Portakal Suyu',110]
].map((m,i)=>({id:'p'+(i+1),cat:m[0],name:m[1],price:m[2],on:true}));
const TABLES0=[...Array(8)].map((_,i)=>({id:'s'+(i+1),name:'Salon '+(i+1),area:'Salon'})).concat([...Array(6)].map((_,i)=>({id:'b'+(i+1),name:'Bahçe '+(i+1),area:'Bahçe'})));
const AY0=()=>({kafeAdi:CFG.kafeAdi||'Kafe',menu:clone(MENU0),tables:clone(TABLES0),garsonOdeme:true,otoFis:'sor',fisAlt:'Afiyet olsun, yine bekleriz',sonTemizlik:''});

/* ================= arayüz yardımcıları ================= */
function toast(m){const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),2600)}
function modal(h,w){const bg=document.createElement('div');bg.className='mbg';bg.innerHTML=`<div class="modal ${w?'w':''}">${h}</div>`;bg.addEventListener('click',e=>{if(e.target===bg)bg.remove()});document.body.appendChild(bg);return bg.firstElementChild}
const closeAll=()=>document.querySelectorAll('.mbg').forEach(x=>x.remove());
const mh=t=>`<div class="mh"><h2>${t}</h2><button class="gh sm" data-x>Kapat</button></div>`;
document.addEventListener('click',e=>{const b=e.target.closest('[data-x]');if(b)b.closest('.mbg').remove()});
function confirmDlg(title,text,yes,cb,cls='pri'){const m=modal(`${mh(esc(title))}<p>${text}</p><button class="${cls} w100" style="margin-top:14px">${esc(yes)}</button>`);m.querySelector('button.'+cls).onclick=()=>{m.parentElement.remove();cb()}}

/* ================= VERİ KATMANI: DEMO ================= */
const DK='kafe_demo_db_v3';let MEM=null;const SUBS=new Set();
const bc=('BroadcastChannel' in window)?new BroadcastChannel('kafe-demo'):null;
function dload(){try{MEM=JSON.parse(lsGet(DK))}catch(e){MEM=null}if(!MEM||!MEM.c){MEM={c:{},start:today()};dseed();dsave()}}
function dsave(){try{localStorage.setItem(DK,JSON.stringify(MEM))}catch(e){toast('Cihaz hafızası dolu')}}
function dseed(){const c=MEM.c;c.ayarlar={genel:AY0()};c.personel={};[['d_patron','Patron',PATRON||'patron@gmail.com','yonetici'],['d_kasa','Kasa','kasa@gmail.com','kasa'],['d_ahmet','Ahmet','ahmet@gmail.com','garson'],['d_zeynep','Zeynep','zeynep@gmail.com','garson'],['d_mehmet','Mehmet','mehmet@icloud.com','garson']].forEach(([id,ad,email,rol])=>c.personel[id]={ad,email,rol,aktif:true,t:Date.now()});c.basvurular={}}
function merge(t,s){for(const k in s){if(k==='_id')continue;const v=s[k];if(v&&typeof v==='object'&&'__inc' in v)t[k]=(typeof t[k]==='number'?t[k]:0)+v.__inc;else if(v&&typeof v==='object'&&!Array.isArray(v)){t[k]=(t[k]&&typeof t[k]==='object'&&!Array.isArray(t[k]))?t[k]:{};merge(t[k],v)}else t[k]=clone(v)}return t}
const dcoll=c=>MEM.c[c]=MEM.c[c]||{};
const okWhere=(d,w)=>(w||[]).every(([f,op,v])=>{const x=d[f];return op==='=='?x===v:op==='<'?x<v:op==='<='?x<=v:op==='>'?x>v:op==='>='?x>=v:true});
function dquery(c,o={}){let a=Object.entries(dcoll(c)).map(([id,d])=>({...clone(d),_id:id})).filter(d=>okWhere(d,o.where));if(o.virtual!==false)a=a.concat(virt(c,o));if(o.orderBy){const[f,dir]=o.orderBy;a.sort((x,y)=>(x[f]>y[f]?1:x[f]<y[f]?-1:0)*(dir==='desc'?-1:1))}if(o.limit)a=a.slice(0,o.limit);return a}
function dget(p){const[c,id]=p.split('/');const d=dcoll(c)[id];return d?{...clone(d),_id:id}:null}
function dwrite(ops){for(const o of ops){const[c,id]=o.path.split('/');const col=dcoll(c);if(o.op==='del')delete col[id];else if(o.op==='set')col[id]=merge({},o.data);else if(o.op==='merge')col[id]=merge(col[id]||{},o.data);else if(o.op==='push'){if(col[id])(col[id][o.field]=col[id][o.field]||[]).push(clone(o.value))}}dsave();bc&&bc.postMessage(1);dnotify()}
let dnq=false;function dnotify(){if(dnq)return;dnq=true;setTimeout(()=>{dnq=false;for(const s of SUBS)s.fire()},0)}
if(!FB){bc&&(bc.onmessage=()=>{dload();dnotify()});addEventListener('storage',e=>{if(e.key===DK){dload();dnotify()}})}
const DEMO={
 sub(c,o,cb){const s={fire:()=>cb(dquery(c,{...o,virtual:false}))};SUBS.add(s);s.fire();return()=>SUBS.delete(s)},
 subDoc(p,cb){const s={fire:()=>cb(dget(p))};SUBS.add(s);s.fire();return()=>SUBS.delete(s)},
 async get(p){return dget(p)},async query(c,o){return dquery(c,o)},
 async batch(ops){dwrite(ops)},
 async txn(paths,fn){const ops=fn(paths.map(dget));if(ops)dwrite(ops)}
};

/* demo için son 1 yılın örnek kayıtları (sanal, cihaza yazılmaz) */
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hs(s){let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
const GW=[{id:'d_ahmet',name:'Ahmet',w:.4},{id:'d_zeynep',name:'Zeynep',w:.35},{id:'d_mehmet',name:'Mehmet',w:.25}];
const gcache=new Map(),scache=new Map();
function genDay(date){if(gcache.has(date))return gcache.get(date);const R=rng(hs(date)),pick=a=>a[Math.floor(R()*a.length)];
const d0=pd(date),we=d0.getDay()===0||d0.getDay()===6,ya=Math.max(0,(pd(MEM.start)-d0)/(365*864e5)),pf=Math.pow(1/1.35,ya);
const n=Math.round((we?42:28)+R()*14),out=[];
for(let i=0;i<n;i++){const r=R(),hr=r<.33?9+R()*3:r<.6?12+R()*5:17+R()*5.6,open=d0.getTime()+Math.floor(hr*3600e3);
const g=1+Math.floor(R()*R()*6),wr=R(),w=wr<.4?GW[0]:wr<.75?GW[1]:GW[2],tb=pick(TABLES0);const k=g+Math.floor(R()*g*1.3)+1,items=[];let t=open+60e3*(2+Math.floor(R()*6));
for(let j=0;j<k;j++){const p=MENU0[Math.floor(Math.pow(R(),1.1)*MENU0.length)];if(j>0&&R()<.3)t+=60e3*(5+Math.floor(R()*30));
const it={id:'i'+j,pid:p.id,name:p.name,price:Math.max(5,Math.round(p.price*pf/5)*5),qty:R()<.22?2:1,t:t+Math.floor(R()*50e3),by:w.name,st:'ok'};const x=R();
if(x<.03){it.st='ikram';it.stBy='Patron';it.stT=it.t+120e3}else if(x<.065){it.st='iptal';it.reason=pick(IPTAL);it.stBy='Patron';it.stT=it.t+300e3}items.push(it)}
const close=Math.min(d0.getTime()+86399e3,t+60e3*(15+Math.floor(R()*70))),by=R()<.6?'Kasa':'Patron';
const o={id:date+'-'+i,no:0,key:tb.id,tableName:tb.name,area:tb.area,src:'masa',guests:g,waiter:w.id,waiterName:w.name,openedAt:open,openedBy:w.name,closedAt:close,closedBy:by,gun:date,items,pays:[],disc:R()<.05?{type:'%',value:10,by:'Patron'}:null,ev:[]};
const net=tot(o).net,pr=R();
if(net>0){if(pr<.5)o.pays.push({amount:net,method:'kart',t:close-30e3,by,kind:'Tamamı'});
else if(pr<.8){const rc=Math.ceil(net/50)*50+(R()<.4?50:0);o.pays.push({amount:net,method:'nakit',t:close-30e3,by,kind:'Tamamı',rec:rc,chg:r2(rc-net)})}
else if(pr<.93){const parts=Math.max(2,Math.min(g,4)),per=r2(net/parts);let left=net;for(let p=0;p<parts;p++){const a=p===parts-1?r2(left):per;left=r2(left-a);o.pays.push({amount:a,method:R()<.5?'nakit':'kart',t:close-60e3*(parts-p),by,kind:'Eşit bölme ('+parts+' kişi)'})}}
else{const a=r2(Math.round(net*(.3+R()*.4)));o.pays.push({amount:a,method:'nakit',t:close-90e3,by,kind:'Tutar'},{amount:r2(net-a),method:'kart',t:close-30e3,by,kind:'Kalanı'})}}
out.push(o)}
out.sort((a,b)=>a.openedAt-b.openedAt).forEach((o,i)=>{o.no=i+1;o._id=o.id});gcache.set(date,out);return out}
function vRange(){const e=addDays(MEM.start,-1),s=addDays(today(),-KEEP+1);return[s,e]}
function virt(c,o){if(c!=='hesaplar'&&c!=='gunler')return[];const[vs,ve]=vRange();if(vs>ve)return[];let f=vs,t=ve;
for(const[fl,op,v]of o.where||[]){if(fl!=='gun')return[];if(op==='==')(f=f>v?f:v,t=t<v?t:v);else if(op==='>=')f=f>v?f:v;else if(op==='>')f=f>addDays(v,1)?f:addDays(v,1);else if(op==='<=')t=t<v?t:v;else if(op==='<')t=t<addDays(v,-1)?t:addDays(v,-1)}
const out=[];for(let d=f;d<=t;d=addDays(d,1)){if(c==='hesaplar')out.push(...genDay(d).map(clone));else{if(!scache.has(d)){const s={};for(const x of genDay(d))merge(s,daySum(x));s._id=d;scache.set(d,s)}out.push(clone(scache.get(d)))}}return out}

/* ================= VERİ KATMANI: FIREBASE ================= */
let fs=null,fdb=null,fa=null,fauth=null,FAPP=null;
const ref=p=>fs.doc(fdb,...p.split('/'));
function conv(v){if(v&&typeof v==='object'&&!Array.isArray(v)){if('__inc' in v)return fs.increment(v.__inc);const o={};for(const k in v)if(k!=='_id')o[k]=conv(v[k]);return o}return v}
const snapDoc=s=>s.exists()?{...s.data(),_id:s.id}:null;
function fq(c,o={}){const cons=[];(o.where||[]).forEach(w=>cons.push(fs.where(...w)));if(o.orderBy)cons.push(fs.orderBy(...o.orderBy));if(o.limit)cons.push(fs.limit(o.limit));return fs.query(fs.collection(fdb,c),...cons)}
function applyOp(w,o){const r=ref(o.path);if(o.op==='del')w.delete(r);else if(o.op==='set')w.set(r,conv(o.data));else if(o.op==='merge')w.set(r,conv(o.data),{merge:true});else if(o.op==='push')w.update(r,{[o.field]:fs.arrayUnion(conv(o.value))})}
const ferr=e=>{console.error(e);toast('Hata: '+(e.code||e.message))};
const FIRE={
 sub(c,o,cb){return fs.onSnapshot(fq(c,o),s=>cb(s.docs.map(snapDoc)),ferr)},
 subDoc(p,cb){return fs.onSnapshot(ref(p),s=>cb(snapDoc(s)),ferr)},
 async get(p){try{return snapDoc(await fs.getDoc(ref(p)))}catch(e){try{return snapDoc(await fs.getDocFromCache(ref(p)))}catch(_){return null}}},
 async query(c,o){const s=await fs.getDocs(fq(c,o));return s.docs.map(snapDoc)},
 batch(ops){const b=fs.writeBatch(fdb);ops.forEach(o=>applyOp(b,o));const p=b.commit().catch(ferr);return navigator.onLine?p:Promise.resolve()},
 async txn(paths,fn){try{if(!navigator.onLine)throw{code:'unavailable'};await fs.runTransaction(fdb,async t=>{const docs=await Promise.all(paths.map(async p=>snapDoc(await t.get(ref(p)))));const ops=fn(docs);if(ops)ops.forEach(o=>applyOp(t,o))})}
  catch(e){if(e.code!=='unavailable'&&e.code!=='deadline-exceeded'){if(e.code!=='abort')ferr(e);throw e}
   const docs=await Promise.all(paths.map(async p=>{try{return snapDoc(await fs.getDocFromCache(ref(p)))}catch(_){return null}}));const ops=fn(docs);if(ops)FIRE.batch(ops)}}
};
let DB=FB?FIRE:DEMO;

/* ================= GİRİŞ ================= */
let USER=null,authCb=null;
const AUTH={
 onChange(cb){authCb=cb;if(FB)fa.onAuthStateChanged(fauth,u=>cb(u?{uid:u.uid,email:(u.email||'').toLowerCase(),name:u.displayName||''}:null));else{let u=null;try{u=JSON.parse(sessionStorage.getItem('kafe_demo_user'))}catch(e){}cb(u)}},
 async google(){if(FB){const p=new fa.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});try{await fa.signInWithPopup(fauth,p)}catch(e){if(['auth/popup-blocked','auth/operation-not-supported-in-this-environment','auth/cancelled-popup-request'].includes(e.code))return fa.signInWithRedirect(fauth,p);if(e.code!=='auth/popup-closed-by-user')toast(authMsg(e))}return}
  const acc=Object.entries(MEM.c.personel).map(([id,p])=>({uid:id,email:p.email,name:p.ad}));acc.push({uid:'d_yeni',email:'yeni.garson@gmail.com',name:'Yeni Garson'});
  const m=modal(`${mh('Google hesabı seç (demo)')}<p class="mut">Gerçek sürümde Google'ın kendi hesap seçme ekranı açılır.</p>${acc.map((a,i)=>`<button class="gh w100" style="margin-top:8px;text-align:left;display:block" data-acc="${i}"><b>${esc(a.name)}</b><br><span class="mut">${esc(a.email)}</span></button>`).join('')}`);
  m.onclick=e=>{const b=e.target.closest('[data-acc]');if(!b)return;closeAll();demoLogin(acc[+b.dataset.acc])}},
 async email(mail,pw,reg,name){mail=mail.trim().toLowerCase();if(!/^\S+@\S+\.\S+$/.test(mail)||pw.length<6){toast('Geçerli e-posta ve en az 6 karakter şifre gir');return}
  if(FB){try{if(reg){const c=await fa.createUserWithEmailAndPassword(fauth,mail,pw);if(name)await fa.updateProfile(c.user,{displayName:name});authCb&&authCb({uid:c.user.uid,email:mail,name})}else await fa.signInWithEmailAndPassword(fauth,mail,pw)}catch(e){toast(authMsg(e))}return}
  const ex=Object.entries(MEM.c.personel).find(([,p])=>p.email===mail);demoLogin({uid:ex?ex[0]:'e_'+hs(mail).toString(36),email:mail,name:name||(ex?ex[1].ad:mail.split('@')[0])})},
 async reset(mail){if(!FB){toast('Demo modda şifre sıfırlama yok');return}try{await fa.sendPasswordResetEmail(fauth,mail.trim());toast('Şifre sıfırlama e-postası gönderildi')}catch(e){toast(authMsg(e))}},
 async out(){if(FB)await fa.signOut(fauth);else{try{sessionStorage.removeItem('kafe_demo_user')}catch(e){}authCb(null)}}
};
function demoLogin(u){try{sessionStorage.setItem('kafe_demo_user',JSON.stringify(u))}catch(e){}authCb(u)}
function authMsg(e){return({'auth/invalid-credential':'E-posta ya da şifre hatalı','auth/wrong-password':'Şifre hatalı','auth/user-not-found':'Bu e-postayla kayıt yok','auth/email-already-in-use':'Bu e-posta zaten kayıtlı, giriş yap','auth/weak-password':'Şifre en az 6 karakter olmalı','auth/too-many-requests':'Çok fazla deneme, biraz bekle','auth/unauthorized-domain':'Bu adres Firebase\'de yetkili değil (Authorized domains)','auth/network-request-failed':'İnternet bağlantısı yok'})[e.code]||('Giriş hatası: '+(e.code||e.message))}

/* ================= DURUM ================= */
let ME=null,WAIT=null,AY=null,ACIK={},MUT=[],TODAY=null,BUGUN=[],KASA=[],BASV=[],PER=[],UNS=[],DAY=today();
let view='masalar',arg=null,cat=null,q='',PEND={};
const isY=()=>ME&&ME.rol==='yonetici',isK=()=>ME&&(ME.rol==='yonetici'||ME.rol==='kasa');
function unsubAll(){UNS.forEach(u=>{try{u()}catch(e){}});UNS=[]}
function log(a,d){DB.batch([{op:'set',path:'log/'+uid(),data:{t:Date.now(),gun:today(),by:ME?ME.ad:'-',a,d:d||''}}])}

async function onUser(u){unsubAll();USER=u;ME=null;WAIT=null;ACIK={};MUT=[];AY=null;
 if(!u){render();return}
 let p=await DB.get('personel/'+u.uid);
 if(!p&&PATRON&&u.email===PATRON){p={ad:u.name||'Patron',email:u.email,rol:'yonetici',aktif:true,t:Date.now()};await DB.batch([{op:'set',path:'personel/'+u.uid,data:p}])}
 if(!p||!p.aktif){WAIT={pasif:!!p};if(!p){const b=await DB.get('basvurular/'+u.uid);if(!b)await DB.batch([{op:'set',path:'basvurular/'+u.uid,data:{ad:u.name||u.email.split('@')[0],email:u.email,t:Date.now(),app:APP}}])}
  UNS.push(DB.subDoc('personel/'+u.uid,d=>{if(d&&d.aktif)onUser(u)}));render();return}
 ME={...p,uid:u.uid};startSubs();if(view==='masalar'&&APP==='yonetim')view=ME.rol==='mutfak'?'mutfak':ME.rol==='kasa'?'kasa':'masalar';render();
 if(isY())setTimeout(()=>cleanup(false),3000)}
function startSubs(){DAY=today();
 UNS.push(DB.subDoc('ayarlar/genel',d=>{if(!d&&isY()){DB.batch([{op:'set',path:'ayarlar/genel',data:AY0()}]);return}AY=d||AY0();rr()}));
 UNS.push(DB.sub('acik',{},a=>{ACIK={};a.forEach(o=>ACIK[o._id]=o);rr();if(PAYOPEN)drawPay()}));
 UNS.push(DB.sub('mutfak',{},a=>{MUT=a.sort((x,y)=>x.t-y.t);rr()}));
 UNS.push(DB.subDoc('gunler/'+DAY,d=>{TODAY=d;rr()}));
 if(isK()){UNS.push(DB.sub('hesaplar',{where:[['gun','==',DAY]]},a=>{BUGUN=a.sort((x,y)=>x.closedAt-y.closedAt);rr()}));UNS.push(DB.sub('kasa',{where:[['gun','==',DAY]]},a=>{KASA=a.sort((x,y)=>x.t-y.t);rr()}))}
 if(isY()){UNS.push(DB.sub('basvurular',{},a=>{BASV=a;rr()}));UNS.push(DB.sub('personel',{},a=>{PER=a;rr()}))}
 else UNS.push(DB.sub('personel',{},a=>{PER=a}))}
setInterval(()=>{if(ME&&today()!==DAY){unsubAll();startSubs()}if(ME&&(view==='masalar'||view==='mutfak'||view==='hazir'))rr()},30000);
/* odak korumalı yeniden çizim */
let rrT=null;function rr(){clearTimeout(rrT);rrT=setTimeout(render,30)}

/* ================= hesap hesapları ================= */
function tot(o){let gross=0,ikram=0,iptal=0,iptalN=0,ikramN=0;for(const it of o.items||[]){const v=it.price*it.qty;if(it.st==='iptal'){iptal+=v;iptalN+=it.qty}else if(it.st==='ikram'){ikram+=v;ikramN+=it.qty}else gross+=v}
const disc=o.disc?(o.disc.type==='%'?r2(gross*o.disc.value/100):Math.min(o.disc.value,gross)):0;const net=r2(Math.max(0,gross-disc));let paid=0,nakit=0,kart=0;for(const p of o.pays||[]){paid+=p.amount;if(p.method==='nakit')nakit+=p.amount;else kart+=p.amount}
return{gross:r2(gross),ikram:r2(ikram),iptal:r2(iptal),iptalN,ikramN,disc:r2(disc),net,paid:r2(paid),nakit:r2(nakit),kart:r2(kart),rem:r2(net-paid)}}
function daySum(o){const t=tot(o),h=String(new Date(o.openedAt).getHours()),u={};
for(const it of o.items)if(it.st==='ok'){const k=it.pid&&it.pid!=='manuel'?it.pid:'m_'+hs(it.name).toString(36);u[k]=u[k]||{ad:it.name,q:inc(0),v:inc(0)};u[k].q.__inc+=it.qty;u[k].v.__inc=r2(u[k].v.__inc+it.price*it.qty)}
const th={};for(const p of o.pays||[]){const k=p.byId||'x_'+hs(p.by||'-').toString(36);th[k]=th[k]||{ad:p.by||'-',nakit:inc(0),kart:inc(0)};th[k][p.method==='nakit'?'nakit':'kart'].__inc=r2(th[k][p.method==='nakit'?'nakit':'kart'].__inc+p.amount)}
return{tahsil:th,gun:o.gun,n:inc(1),net:inc(t.net),nakit:inc(t.nakit),kart:inc(t.kart),guests:inc(o.guests),ikram:inc(t.ikram),iptal:inc(t.iptal),iptalN:inc(t.iptalN),disc:inc(t.disc),split:inc(o.pays.length>1?1:0),saat:{[h]:inc(t.net)},
 garson:{[o.waiter]:{ad:o.waiterName,n:inc(1),net:inc(t.net),guests:inc(o.guests),ikram:inc(t.ikram),iptalN:inc(t.iptalN)}},urun:u}}
function summ(os){const s={n:os.length,guests:0,net:0,nakit:0,kart:0,ikram:0,iptal:0,iptalN:0,disc:0,split:0};for(const o of os){const t=tot(o);s.guests+=o.guests;s.net+=t.net;s.nakit+=t.nakit;s.kart+=t.kart;s.ikram+=t.ikram;s.iptal+=t.iptal;s.iptalN+=t.iptalN;s.disc+=t.disc;if(o.pays.length>1)s.split++}return fin(s)}
function fin(s){s.avg=s.n?s.net/s.n:0;s.pg=s.guests?s.net/s.guests:0;return s}
function addInto(t,s){for(const k in s){if(k==='_id'||k==='kapanis'||k==='sayac')continue;const v=s[k];if(typeof v==='number')t[k]=(t[k]||0)+v;else if(v&&typeof v==='object')addInto(t[k]=t[k]||{},v);else if(t[k]==null)t[k]=v}return t}
function aggDays(days){const s={n:0,guests:0,net:0,nakit:0,kart:0,ikram:0,iptal:0,iptalN:0,disc:0,split:0,saat:{},garson:{},urun:{},tahsil:{}};days.forEach(d=>addInto(s,d));return fin(s)}
function payTags(o){if(!o.pays.length)return'<span class="tag">0 ₺</span>';const ms=[...new Set(o.pays.map(p=>p.method))];return(o.pays.length>1?'<span class="tag bol">Bölünmüş '+o.pays.length+'</span> ':'')+ms.map(m=>`<span class="tag ${m}">${m==='nakit'?'Nakit':'Kart'}</span>`).join(' ')}
function statsHtml(s,extra=''){return`<div class="stats"><div class="st big"><span>Net ciro</span><b>${fmt(s.net)}</b></div><div class="st"><span>Nakit</span><b>${fmt(s.nakit)}</b></div><div class="st"><span>Kart</span><b>${fmt(s.kart)}</b></div><div class="st"><span>Hesap sayısı</span><b>${s.n}</b></div><div class="st"><span>Müşteri</span><b>${s.guests} kişi</b></div><div class="st"><span>Ortalama hesap</span><b>${fmt(s.avg)}</b></div><div class="st"><span>Kişi başı</span><b>${fmt(s.pg)}</b></div><div class="st"><span>İkram</span><b>${fmt(s.ikram)}</b></div><div class="st"><span>İptal</span><b>${fmt(s.iptal)} <small class="mut">(${s.iptalN})</small></b></div><div class="st"><span>İndirim</span><b>${fmt(s.disc)}</b></div>${extra}</div>`}
function bars(vals,labels){const mx=Math.max(1,...vals),step=Math.ceil(labels.length/14);return`<div class="bars">${vals.map((v,i)=>`<div style="height:${v/mx*100}%" title="${esc(labels[i])}: ${fm0(v)}"></div>`).join('')}</div><div class="blbl">${labels.map((l,i)=>`<span>${i%step===0?esc(l):''}</span>`).join('')}</div>`}
const hourBars=saat=>{const v=[...Array(15)].map((_,i)=>(saat||{})[String(9+i)]||0);return bars(v,v.map((_,i)=>String(9+i)))};
function waiterTable(gs,short){const ws=Object.entries(gs||{}).map(([id,w])=>({id,...w})).sort((a,b)=>b.net-a.net),all=ws.reduce((a,w)=>a+w.net,0)||1;if(!ws.length)return'<p class="mut">Kayıt yok</p>';
return`<table class="stack"><thead><tr><th>Garson</th><th class="r">Ciro</th><th class="r">Hesap</th><th class="r">Müşteri</th>${short?'':'<th class="r">Ort. hesap</th><th class="r">Kişi başı</th><th class="r">İkram</th><th class="r">İptal</th>'}<th>Pay</th></tr></thead><tbody>${ws.map(w=>`<tr class="ck" data-wd="${esc(w.id)}"><td><b>${esc(w.ad)}</b></td><td class="r">${fmt(w.net)}</td><td class="r">${w.n}</td><td class="r">${w.guests}</td>${short?'':`<td class="r">${fmt(w.net/(w.n||1))}</td><td class="r">${fmt(w.net/Math.max(1,w.guests))}</td><td class="r">${fmt(w.ikram)}</td><td class="r">${w.iptalN||0}</td>`}<td style="min-width:70px"><div class="hbar"><i style="width:${w.net/all*100}%"></i></div><span class="mut">%${Math.round(w.net/all*100)}</span></td></tr>`).join('')}</tbody></table>`}
function prodTable(us,lim){const ps=Object.values(us||{}).filter(p=>p.q>0).sort((a,b)=>b.v-a.v).slice(0,lim||9999),all=ps.reduce((a,p)=>a+p.v,0)||1;if(!ps.length)return'<p class="mut">Kayıt yok</p>';return`<table><thead><tr><th>Ürün</th><th class="r">Adet</th><th class="r">Ciro</th>${lim?'':'<th class="r">Pay</th>'}</tr></thead><tbody>${ps.map(p=>`<tr><td>${esc(p.ad)}</td><td class="r">${p.q}</td><td class="r">${fmt(p.v)}</td>${lim?'':`<td class="r">%${(p.v/all*100).toFixed(1)}</td>`}</tr>`).join('')}</tbody></table>`}

/* ================= RENDER ================= */
const NAVS={yonetim:[['masalar','Masalar'],['kasa','Kasa'],['mutfak','Mutfak'],['gunsonu','Gün Sonu'],['gecmis','Geçmiş'],['raporlar','Raporlar'],['yonetim','Yönetim']],garson:[['masalar','Masalar'],['hazir','Hazır'],['performans','Performansım']]};
const PERM={yonetici:['masalar','kasa','mutfak','gunsonu','gecmis','raporlar','yonetim','hazir','performans'],kasa:['masalar','kasa','mutfak','gunsonu','gecmis','hazir','performans'],mutfak:['mutfak','hazir','performans'],garson:['masalar','hazir','performans']};
const can=v=>v==='adisyon'?ME.rol!=='mutfak':PERM[ME.rol].includes(v);
function go(v,a){if(view==='adisyon'&&arg&&arg!==a&&(PEND[arg]||[]).length)sendKit(arg,true);view=v;arg=a??null;if(v==='adisyon')q='';render();scrollTo(0,0)}
function render(){const app=$('#app'),h=$('#hdr');if(!app)return;
 const ae=document.activeElement,fid=ae&&ae.id&&app.contains(ae)?ae.id:null,sel=fid&&ae.selectionStart!=null?[ae.selectionStart,ae.selectionEnd]:null;
 document.title=(AY?AY.kafeAdi:CFG.kafeAdi||'Kafe')+(APP==='garson'?' · Garson':APP==='yonetim'?' · Yönetim':' Adisyon');
 const banner=$('#banner');banner.innerHTML=(FB?'':'<div class="demo">Demo mod: Firebase bağlı değil, veriler bu cihazda tutulur. Geçmiş günler örnek veridir.</div>')+(navigator.onLine?'':'<div class="off">İnternet yok. Siparişler cihazda bekliyor, bağlantı gelince gönderilecek.</div>');
 if(APP==='secim'){h.hidden=true;app.innerHTML=vSecim();return}
 if(!USER){h.hidden=true;app.innerHTML=vLogin();return}
 if(WAIT){h.hidden=true;app.innerHTML=vWait();return}
 if(!ME||!AY){h.hidden=true;app.innerHTML='<p class="mut" style="padding:30px">Yükleniyor…</p>';return}
 if(APP==='yonetim'&&ME.rol==='garson'){h.hidden=true;app.innerHTML=`<div class="login"><h1>Garson hesabı</h1><p>Bu ekran yönetim ve kasa içindir. Garson uygulamasını kullan.</p><a href="${FIXED?'garson.html':'#garson'}"><button class="pri w100" style="margin-top:14px">Garson uygulamasına git</button></a><button class="gh w100" style="margin-top:8px" data-a="out">Çıkış yap</button></div>`;return}
 if(!can(view))view=NAVS[APP].find(n=>can(n[0]))?.[0]||'mutfak';
 h.hidden=false;const tal=talepler().length;
 h.innerHTML=`<span class="br">${APP==='garson'?'🧾':'☕'} ${esc(AY.kafeAdi)}</span><nav>${NAVS[APP].filter(n=>can(n[0])).map(n=>`<button data-go="${n[0]}" class="${view===n[0]||(view==='adisyon'&&n[0]==='masalar')?'on':''}">${n[1]}${n[0]==='mutfak'?badge(MUT.filter(k=>k.durum==='bekliyor').length):n[0]==='hazir'?badge(hazirList().length):n[0]==='masalar'&&APP==='yonetim'&&isY()?badge(tal):''}</button>`).join('')}</nav><span class="u"><span>${esc(ME.ad)} · ${ROLES[ME.rol]}</span><button data-a="out">Çıkış</button></span>`;
 const f={masalar:vTables,adisyon:vOrder,kasa:vKasa,mutfak:vKitchen,gunsonu:vDayEnd,gecmis:vHistory,raporlar:vReports,yonetim:vAdmin,hazir:vReady,performans:vPerf}[view];app.innerHTML=f?f():'';
 if(fid){const n=document.getElementById(fid);if(n){n.focus();if(sel&&n.setSelectionRange)try{n.setSelectionRange(...sel)}catch(e){}}}}
const badge=n=>n?` (${n})`:'';

function vSecim(){return`<div class="login" style="max-width:720px"><h1>${esc(CFG.kafeAdi||'Kafe')} Adisyon</h1><p class="mut">Hangi uygulamayı açmak istiyorsun?</p>
<div class="apps"><button data-app="yonetim"><span class="ic" style="background:var(--acc)">K</span><b>Yönetim ve Kasa</b><span class="mut">Patron ve kasa için: ödeme, fiş, gün sonu, geçmiş, raporlar, menü, personel.</span></button><button data-app="garson"><span class="ic" style="background:var(--ok)">G</span><b>Garson</b><span class="mut">Garsonlar için: masa aç, sipariş al, mutfağa gönder, ödeme al, fiş bas.</span></button></div>
${FB?'':'<p class="note" style="margin-top:16px;text-align:left">Demo modda iki uygulamayı aynı tarayıcıda iki ayrı sekmede açarsan birbirini canlı görür: garsonun girdiği sipariş kasada anında belirir.</p>'}
${kurulum()}</div>`}
function vLogin(){return`<div class="login"><h1>${APP==='garson'?'Garson':'Yönetim'} girişi</h1><p class="mut">${esc(CFG.kafeAdi||'Kafe')} · Google hesabınla ya da e-postanla gir.</p>
<button class="gbtn" data-a="google" style="margin-top:18px"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Google ile giriş yap</button>
<div class="sep">ya da e-posta ve şifreyle (iPhone kullananlar için)</div>
<form id="ef" style="display:grid;gap:8px;text-align:left"><input id="en" placeholder="Adın (sadece ilk kayıtta)" autocomplete="name"><input id="em" type="email" placeholder="E-posta" autocomplete="email" required><input id="ep" type="password" placeholder="Şifre (en az 6 karakter)" autocomplete="current-password" required>
<div class="row"><button class="pri" style="flex:1" data-a="elogin" type="submit">Giriş yap</button><button class="gh" style="flex:1" data-a="ereg" type="button">Yeni kayıt</button></div><button class="gh sm" type="button" data-a="ereset">Şifremi unuttum</button></form>
<p class="mut" style="margin-top:14px">İlk kez giren personel patronun onayını bekler.</p>${FIXED?'':'<button class="gh sm" style="margin-top:12px" data-app="">‹ Uygulama seçimi</button>'}</div>`}
function vWait(){return`<div class="login"><h1>${WAIT.pasif?'Hesap pasif':'Onay bekleniyor'}</h1><p>${WAIT.pasif?'Bu hesap yönetici tarafından pasif yapılmış.':`<b>${esc(USER.email)}</b> ile kayıt oldun. Patron Yönetim › Personel ekranından onaylayınca bu sayfa kendiliğinden açılır.`}</p>${FB?'':'<p class="note" style="margin-top:12px">Demo: başka sekmede Yönetim uygulamasını Patron olarak açıp Personel sekmesinden onaylayabilirsin.</p>'}<button class="gh w100" style="margin-top:14px" data-a="out">Çıkış yap</button></div>`}

/* ---------- masalar ---------- */
function talepler(){const a=[];for(const o of Object.values(ACIK))for(const it of o.items||[])if(it.talep&&it.st==='ok')a.push({o,it});return a}
function vTables(){const areas=[...new Set(AY.tables.map(t=>t.area))],op=Object.values(ACIK),ts=op.reduce((a,o)=>a+tot(o).rem,0),tal=talepler();
let h=`<div class="row sp"><h2 style="margin:0">Masalar</h2><span class="mut">${op.length} açık hesap · ${fmt(ts)}</span></div>`;
if(tal.length&&isY())h+=`<button class="pri w100" style="margin-top:10px" data-a="talepler">${tal.length} iptal/ikram isteği onay bekliyor</button>`;
const mine=APP==='garson'?op.filter(o=>o.waiter===ME.uid).length:0;if(APP==='garson')h+=`<p class="mut" style="margin-top:4px">Senin ${mine} açık masan var. Mavi çerçeve: hesap istendi.</p>`;
for(const a of areas){h+=`<h3>${esc(a)}</h3><div class="tables">`;for(const t of AY.tables.filter(x=>x.area===a)){const o=ACIK[t.id];
if(o){const tt=tot(o),mins=Math.floor((Date.now()-o.openedAt)/6e4);h+=`<button class="tbl occ ${mins>90?'late':''} ${o.hesapIste?'bill':''}" data-open="${t.id}"><b>${esc(t.name)}</b><span class="amt">${fmt(tt.net)}</span><span class="mut">${esc(o.waiterName)} · ${o.guests} kişi</span><span class="mut">${hm(o.openedAt)} · ${mins} dk${tt.paid>0?' · ödenen '+fm0(tt.paid):''}${o.hesapIste?' · hesap istendi':''}</span></button>`}
else h+=`<button class="tbl" data-new="${t.id}"><b>${esc(t.name)}</b><span class="mut">Boş</span></button>`}h+='</div>'}
const tz=op.filter(o=>o.src==='tezgah');if(tz.length)h+=`<h3>Tezgah / Paket</h3><div class="tables">${tz.map(o=>`<button class="tbl occ" data-open="${o._id}"><b>${esc(o.tableName)}</b><span class="amt">${fmt(tot(o).net)}</span><span class="mut">${hm(o.openedAt)}</span></button>`).join('')}</div>`;
return h}
function newOrderDlg(tid){const t=AY.tables.find(x=>x.id===tid);const gs=PER.filter(s=>s.aktif&&s.rol==='garson');const def=ME.rol==='garson'?ME.uid:(gs[0]||{})._id||ME.uid;
const opts=gs.map(s=>({id:s._id,ad:s.ad}));if(!opts.some(o=>o.id===ME.uid))opts.push({id:ME.uid,ad:ME.ad});
const m=modal(`${mh(esc(t.name)+' açılıyor')}<p class="mut">Kaç kişi?</p><div class="row" id="gst">${[1,2,3,4,5,6,7,8].map(n=>`<button data-g="${n}" class="${n===2?'pri':''}" style="width:52px">${n}</button>`).join('')}</div>${APP==='garson'&&ME.rol==='garson'?'':`<p class="mut" style="margin-top:12px">Masaya bakan garson</p><select id="gw">${opts.map(s=>`<option value="${esc(s.id)}" ${s.id===def?'selected':''}>${esc(s.ad)}</option>`).join('')}</select>`}<button class="pri w100" style="margin-top:14px" id="opn">Masayı aç</button>`);
let g=2;m.querySelector('#gst').onclick=e=>{const b=e.target.closest('[data-g]');if(!b)return;g=+b.dataset.g;m.querySelectorAll('#gst button').forEach(x=>x.className=x===b?'pri':'')};
m.querySelector('#opn').onclick=async()=>{const sel=m.querySelector('#gw');const wid=sel?sel.value:ME.uid,w=opts.find(o=>o.id===wid)||{id:ME.uid,ad:ME.ad};closeAll();const ok=await createOrder(t.id,t.name,t.area,'masa',g,w);if(ok)go('adisyon',t.id)}}
async function createOrder(key,name,area,src,guests,w){const d=today();let res=false;
 try{await DB.txn(['acik/'+key,'gunler/'+d],([ex,gd])=>{if(ex){res=false;return null}const no=((gd&&gd.sayac)||0)+1;res=true;
  return[{op:'merge',path:'gunler/'+d,data:{gun:d,sayac:inc(1)}},{op:'set',path:'acik/'+key,data:{id:uid(),no,key,tableName:name,area,src,guests,waiter:w.id,waiterName:w.ad,openedAt:Date.now(),openedBy:ME.ad,items:[],pays:[],disc:null,ev:[],hesapIste:0}}]})}catch(e){return false}
 if(!res){toast('Bu masa az önce başka cihazdan açıldı');return false}log('Hesap açıldı',`${name} · ${guests} kişi · Garson ${w.ad}`);return true}
async function mutO(key,fn){let out;await DB.txn(['acik/'+key],([o])=>{if(!o){out=null;return null}out=fn(o);if(out===false)return null;return[{op:'set',path:'acik/'+key,data:o}]});return out}

/* ---------- adisyon ---------- */
let SEEN=null;
function vOrder(){const o=ACIK[arg];if(!o){if(SEEN===arg){view='masalar';SEEN=null;return vTables()}return'<p class="mut" style="padding:30px">Masa açılıyor…</p><button class="gh" data-go="masalar">‹ Masalar</button>'}SEEN=arg;const pend=PEND[arg]||[];const t=tot(o),ptot=pend.reduce((a,p)=>a+p.price*p.qty,0);
const cats=[...new Set(AY.menu.filter(p=>p.on).map(p=>p.cat))];if(!cat||!cats.includes(cat))cat=cats[0];
const ql=q.toLocaleLowerCase('tr'),prods=AY.menu.filter(p=>p.on&&(q?p.name.toLocaleLowerCase('tr').includes(ql):p.cat===cat));
const canPay=APP==='yonetim'?isK():(isK()||AY.garsonOdeme!==false);
const row=(it,pn)=>`<div class="it ${pn?'new':''} ${it.st!=='ok'?'x':''}" data-${pn?'pitem':'item'}="${it.id}"><span class="q">${it.qty}×</span><span><span class="n">${esc(it.name)}</span>${it.note?`<br><span class="mut">Not: ${esc(it.note)}</span>`:''}<br><span class="mut">${pn?'gönderilmedi · dokun: adet/not':hms(it.t)+' · '+esc(it.by)}</span>${it.st!=='ok'?` <span class="tag ${it.st}">${it.st==='iptal'?'İptal: '+esc(it.reason):'İkram'}</span>`:''}${it.talep?` <span class="tag bol">${it.talep.tur==='iptal'?'İptal istendi':'İkram istendi'}</span>`:''}${it.paidQty?` <span class="tag nakit">${it.paidQty} ödendi</span>`:''}</span><span class="r nw">${fmt(it.price*it.qty)}</span></div>`;
return`<div class="split"><div class="card adi"><div class="row sp"><div><h2 style="margin:0">${esc(o.tableName)}</h2><span class="mut">Hesap #${o.no} · ${esc(o.waiterName)} · ${o.guests} kişi · ${hms(o.openedAt)}</span></div><button class="gh sm" data-go="masalar">‹ Masalar</button></div>
${o.hesapIste?'<p class="note" style="margin-top:8px">Hesap istendi.</p>':''}
<div style="margin-top:8px">${o.items.map(it=>row(it,0)).join('')}${pend.map(it=>row(it,1)).join('')}${!o.items.length&&!pend.length?'<p class="mut" style="padding:18px 0">Henüz ürün yok. Ürünlere dokunup "Mutfağa gönder"e bas.</p>':''}</div>
<div style="margin-top:10px"><div class="tot"><span>Ara toplam</span><b>${fmt(t.gross)}</b></div>${ptot?`<div class="tot" style="color:var(--gold)"><span>Gönderilmemiş</span><b>${fmt(ptot)}</b></div>`:''}${t.ikram?`<div class="tot mut"><span>İkram</span><span>${fmt(t.ikram)}</span></div>`:''}${t.disc?`<div class="tot"><span>İndirim ${o.disc.type==='%'?'%'+o.disc.value:''}</span><span>−${fmt(t.disc)}</span></div>`:''}${t.paid?`<div class="tot" style="color:var(--ok)"><span>Ödenen</span><b>${fmt(t.paid)}</b></div>`:''}<div class="tot g"><span>${t.paid?'Kalan':'Toplam'}</span><span>${fmt(t.rem)}</span></div></div>
${o.pays.length?`<h3>Alınan ödemeler</h3>${o.pays.map(p=>`<div class="row sp mut"><span>${hms(p.t)} · ${p.method==='nakit'?'Nakit':'Kart'} · ${esc(p.kind)}</span><b class="nw" style="color:var(--ink)">${fmt(p.amount)}</b></div>`).join('')}`:''}
<div class="acts">${pend.length?`<button class="pri" data-a="send">Mutfağa gönder (${pend.reduce((a,p)=>a+p.qty,0)})</button>`:''}${canPay?`<button class="ok" data-a="pay" ${o.items.length?'':'disabled'}>${t.rem<=0&&o.items.length?'Hesabı kapat':'Ödeme al'}</button>`:''}${APP==='garson'&&!canPay?`<button class="${o.hesapIste?'gh':'blue'}" data-a="bill">${o.hesapIste?'Hesap isteğini geri al':'Hesap iste'}</button>`:''}${isK()?'<button data-a="manual">Manuel ürün</button>':''}${isY()?'<button data-a="disc">İndirim</button>':''}<button data-a="move">Masa taşı</button><button data-a="merge">Birleştir</button><button data-a="guests">Kişi sayısı</button><button data-a="fis">Adisyon fişi</button>${o.items.length?'':'<button class="bad" data-a="cancelT">Masayı kapat</button>'}</div></div>
<div><input id="q" placeholder="Ürün ara…" value="${esc(q)}" autocomplete="off"><div class="cats" style="margin-top:8px">${cats.map(c=>`<button class="${c===cat&&!q?'on':''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div><div class="prods">${prods.map(p=>`<button data-add="${p.id}">${esc(p.name)}<span>${fmt(p.price)}</span></button>`).join('')||'<p class="mut">Ürün bulunamadı</p>'}</div></div></div>`}
function addPend(pid,manual){const p=manual||AY.menu.find(x=>x.id===pid);const a=PEND[arg]=PEND[arg]||[];const ex=!manual&&a.find(i=>i.pid===pid&&!i.note);if(ex)ex.qty++;else a.push({id:uid(),pid:manual?'manuel':pid,name:p.name,price:p.price,qty:manual?manual.qty:1,st:'ok',manual:!!manual});render()}
async function sendKit(key,silent){const pend=PEND[key]||[];if(!pend.length)return;delete PEND[key];const now=Date.now();
 const its=pend.map(p=>({...p,t:now,by:ME.ad,byId:ME.uid}));const o=ACIK[key];
 const r=await mutO(key,x=>{x.items.push(...its);if(x.hesapIste)x.hesapIste=0;return true});
 if(r!==true){toast('Masa kapanmış, sipariş eklenemedi');return}
 await DB.batch([{op:'set',path:'mutfak/'+uid(),data:{key,masa:o?o.tableName:'',garson:o?o.waiterName:ME.ad,garsonId:o?o.waiter:ME.uid,t:now,durum:'bekliyor',items:its.map(i=>({ad:i.name,qty:i.qty,not:i.note||''}))}}]);
 log('Mutfağa gönderildi',`${o?o.tableName:''}: ${its.map(i=>i.qty+'× '+i.name).join(', ')}`);if(!silent)toast('Sipariş mutfağa gitti');render()}
function pitemDlg(id){const a=PEND[arg]||[],it=a.find(i=>i.id===id);if(!it)return;
const m=modal(`${mh(esc(it.name))}<div class="row sp"><span>Adet</span><div class="stp"><button data-d="-1">−</button><b id="pq">${it.qty}</b><button data-d="1">+</button></div></div><input id="nt" placeholder="Not (ör. şekersiz, az pişmiş)" value="${esc(it.note||'')}" style="margin-top:10px"><div class="row" style="margin-top:10px"><button class="pri" style="flex:1" data-s>Tamam</button><button class="bad" data-r>Sil</button></div>`);
m.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.d){it.qty=Math.max(1,it.qty+ +b.dataset.d);m.querySelector('#pq').textContent=it.qty}else if('s' in b.dataset){it.note=m.querySelector('#nt').value.trim();closeAll();render()}else if('r' in b.dataset){PEND[arg]=a.filter(x=>x!==it);closeAll();render()}}}
function itemDlg(id){const o=ACIK[arg],it=o&&o.items.find(i=>i.id===id);if(!it)return;
 if(it.st!=='ok'){modal(`${mh(esc(it.name))}<p>${it.st==='iptal'?'İptal edildi: '+esc(it.reason):'İkram edildi'} · ${esc(it.stBy||'')} ${it.stT?hms(it.stT):''}</p>`);return}
 const y=isY();
 const m=modal(`${mh(esc(it.name))}<p class="mut">${it.qty} adet · ${fmt(it.price)} · ${hms(it.t)} · ${esc(it.by)}</p>${it.talep?`<p class="note" style="margin-top:8px">${it.talep.tur==='iptal'?'İptal':'İkram'} istendi (${esc(it.talep.by)}${it.talep.sebep?' · '+esc(it.talep.sebep):''})</p>`:''}
<div class="row" style="margin-top:12px"><span>Kaç adet?</span><div class="stp"><button data-c="-1">−</button><b id="cn">${it.qty}</b><button data-c="1">+</button></div></div>
<p class="mut" style="margin-top:8px">${y?'Kayıt silinmez; iptal ya da ikram olarak işaretlenir.':'Mutfağa giden ürün yönetici onayıyla iptal ya da ikram edilir. İsteğin yöneticiye gider.'}</p>
<div class="acts"><button data-t="ikram">${y?'İkram et':'İkram iste'}</button>${IPTAL.map(r=>`<button class="bad sm" data-t="iptal" data-r="${esc(r)}">${y?'İptal':'İptal iste'}: ${esc(r)}</button>`).join('')}</div>${it.talep&&y?`<button class="gh w100" style="margin-top:8px" data-rej>İsteği reddet</button>`:''}`);
 let c=it.qty;m.onclick=async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.c){c=Math.min(it.qty,Math.max(1,c+ +b.dataset.c));m.querySelector('#cn').textContent=c}
  else if('rej' in b.dataset){closeAll();await mutO(arg,x=>{const i=x.items.find(z=>z.id===id);if(i)delete i.talep;return true});log('İstek reddedildi',`${o.tableName} · ${it.name}`)}
  else if(b.dataset.t){closeAll();const tur=b.dataset.t,r=b.dataset.r||'';if(y)await setSt(arg,id,tur,c,r);else{await mutO(arg,x=>{const i=x.items.find(z=>z.id===id);if(i)i.talep={tur,sebep:r,adet:c,by:ME.ad,t:Date.now()};return true});log(tur==='iptal'?'İptal istendi':'İkram istendi',`${o.tableName} · ${c}× ${it.name} ${r}`);toast('İstek yöneticiye gönderildi')}}}}
async function setSt(key,id,st,c,reason){let nm='',tn='';await mutO(key,o=>{const it=o.items.find(i=>i.id===id);if(!it||it.st!=='ok')return false;nm=it.name;tn=o.tableName;c=Math.min(c,it.qty);let tg=it;if(c<it.qty){it.qty-=c;tg={...it,id:uid(),qty:c,paidQty:0};delete it.talep;o.items.splice(o.items.indexOf(it)+1,0,tg)}const tb=tg.talep;delete tg.talep;Object.assign(tg,{st,reason,stT:Date.now(),stBy:ME.ad,istek:tb?tb.by:''});return true});
 log(st==='iptal'?'Ürün iptal':'İkram',`${tn} · ${c}× ${nm} ${reason?'· '+reason:''}`)}
function talepDlg(){const a=talepler();if(!a.length){toast('Bekleyen istek yok');closeAll();return}
 const m=modal(`${mh('Onay bekleyen istekler')}${a.map(({o,it},i)=>`<div class="card" style="margin-top:8px"><b>${esc(o.tableName)}</b> · ${it.talep.adet||it.qty}× ${esc(it.name)} <span class="tag ${it.talep.tur}">${it.talep.tur==='iptal'?'İptal':'İkram'}</span><br><span class="mut">${esc(it.talep.by)} · ${hm(it.talep.t)}${it.talep.sebep?' · '+esc(it.talep.sebep):''}</span><div class="row" style="margin-top:8px"><button class="ok" style="flex:1" data-ok="${i}">Onayla</button><button class="gh" style="flex:1" data-no="${i}">Reddet</button></div></div>`).join('')}`);
 m.onclick=async e=>{const b=e.target.closest('[data-ok],[data-no]');if(!b)return;const x=a[+(b.dataset.ok??b.dataset.no)];closeAll();
  if(b.dataset.ok!=null)await setSt(x.o._id,x.it.id,x.it.talep.tur,x.it.talep.adet||x.it.qty,x.it.talep.sebep||'');else{await mutO(x.o._id,o=>{const i=o.items.find(z=>z.id===x.it.id);if(i)delete i.talep;return true});log('İstek reddedildi',`${x.o.tableName} · ${x.it.name}`)}
  setTimeout(()=>{if(talepler().length)talepDlg()},400)}}

/* ---------- ödeme ---------- */
let P=null,PAYOPEN=false;
function payDlg(){const o=ACIK[arg];if((PEND[arg]||[]).length){toast('Önce gönderilmemiş ürünleri gönder');return}P={mode:'tam',n:Math.max(2,o.guests),sel:{},rec:'',amt:''};PAYOPEN=true;drawPay()}
function drawPay(){const o=ACIK[arg];const ae=document.activeElement,fid=ae&&ae.closest&&ae.closest('.mbg')?ae.id:null,sp=fid?ae.selectionStart:null;
 document.querySelectorAll('.mbg').forEach(x=>x.remove());if(!o||!PAYOPEN){PAYOPEN=false;return}const t=tot(o);
 if(t.rem<=0){const m=modal(`${mh('Hesap')}<p>Kalan tutar yok.</p><button class="ok w100" style="margin-top:12px" data-cl>Hesabı kapat ve kaydet</button>`);m.querySelector('[data-cl]').onclick=()=>{PAYOPEN=false;closeAll();closeOrder(arg)};m.parentElement.addEventListener('click',e=>{if(e.target===m.parentElement||e.target.closest('[data-x]'))PAYOPEN=false});return}
 let amt=0,body='';
 if(P.mode==='tam'){amt=t.rem;body='<p class="mut">Kalan tutarın tamamı tek seferde alınır.</p>'}
 else if(P.mode==='esit'){amt=P.n<=1?t.rem:r2(t.rem/P.n);body=`<div class="row sp"><span>Kaç kişiye bölünsün?</span><div class="stp"><button data-n="-1">−</button><b>${P.n}</b><button data-n="1">+</button></div></div><p class="mut" style="margin-top:6px">Kişi başı ${fmt(amt)}. Her ödemeden sonra kalan kişi sayısı bir azalır.</p>`}
 else if(P.mode==='urun'){const units=o.items.filter(i=>i.st==='ok'&&i.qty-(i.paidQty||0)>0);amt=r2(Math.min(t.rem,units.reduce((a,i)=>a+(P.sel[i.id]||0)*i.price,0)));
  body=units.length?`<p class="mut">Kişinin yediklerini seç.</p>${units.map(i=>{const left=i.qty-(i.paidQty||0),s=P.sel[i.id]||0;return`<div class="row sp" style="padding:6px 0;border-bottom:1px dashed var(--line)"><span>${esc(i.name)} <span class="mut">${fmt(i.price)} · kalan ${left}</span></span><div class="stp"><button data-u="${i.id}" data-v="-1">−</button><b>${s}</b><button data-u="${i.id}" data-v="1">+</button></div></div>`}).join('')}`:'<p class="mut">Ürün bazında ödenecek kalem kalmadı. "Tutar gir"i kullan.</p>'}
 else{amt=Math.min(t.rem,num(P.amt)||0);body=`<input id="pamt" inputmode="decimal" placeholder="Alınacak tutar" value="${esc(P.amt)}">`}
 amt=r2(amt);const rec=num(P.rec)||0;
 const m=modal(`${mh(esc(o.tableName)+' · Ödeme')}<div class="row sp"><div><span class="mut">Kalan</span><div class="big">${fmt(t.rem)}</div></div><div class="r mut">Toplam ${fmt(t.net)}<br>Ödenen ${fmt(t.paid)}</div></div>
<div class="ptabs">${[['tam','Tamamı'],['esit','Eşit böl'],['urun','Ürüne göre'],['tutar','Tutar gir']].map(x=>`<button data-m="${x[0]}" class="${P.mode===x[0]?'on':''}">${x[1]}</button>`).join('')}</div>${body}
<div class="card" style="margin-top:12px;background:var(--bg)"><div class="row sp"><span>Bu ödeme</span><b style="font-size:20px">${fmt(amt)}</b></div><input id="rec" inputmode="decimal" placeholder="Nakit: müşteriden alınan (isteğe bağlı)" value="${esc(P.rec)}" style="margin-top:8px">${rec>0&&amt>0?`<p style="margin-top:6px">Para üstü: <b>${fmt(Math.max(0,rec-amt))}</b></p>`:''}</div>
<div class="row" style="margin-top:12px"><button class="ok" style="flex:1" data-pay="nakit" ${amt>0?'':'disabled'}>Nakit al</button><button class="blue" style="flex:1" data-pay="kart" ${amt>0?'':'disabled'}>Kart al</button></div>
${o.pays.length?`<h3>Bu hesapta alınanlar</h3>${o.pays.map((p,i)=>`<div class="row sp" style="padding:4px 0"><span class="mut">${hms(p.t)} · ${p.method==='nakit'?'Nakit':'Kart'} · ${esc(p.kind)} · ${esc(p.by)}</span><span class="row"><b>${fmt(p.amount)}</b>${isY()?`<button class="gh sm" data-undo="${p.id}">Geri al</button>`:''}</span></div>`).join('')}`:''}`);
 m.parentElement.addEventListener('click',e=>{if(e.target===m.parentElement||e.target.closest('[data-x]'))PAYOPEN=false});
 if(fid){const n=m.querySelector('#'+fid);if(n){n.focus();try{n.setSelectionRange(sp,sp)}catch(e){}}}
 const pa=m.querySelector('#pamt');if(pa)pa.oninput=()=>{P.amt=pa.value;drawPay()};
 const re=m.querySelector('#rec');re.oninput=()=>{P.rec=re.value;drawPay()};
 m.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.m){P.mode=b.dataset.m;P.sel={};drawPay()}
  else if(b.dataset.n){P.n=Math.max(1,Math.min(30,P.n+ +b.dataset.n));drawPay()}
  else if(b.dataset.u){const i=o.items.find(x=>x.id===b.dataset.u);const left=i.qty-(i.paidQty||0);P.sel[i.id]=Math.max(0,Math.min(left,(P.sel[i.id]||0)+ +b.dataset.v));drawPay()}
  else if(b.dataset.pay){b.disabled=true;await doPay(b.dataset.pay,amt,rec)}
  else if(b.dataset.undo){const pid=b.dataset.undo;confirmDlg('Ödeme geri alınsın mı?','Bu işlem kayda geçer.','Geri al',async()=>{let pp=null;await mutO(arg,x=>{const i=x.pays.findIndex(z=>z.id===pid);if(i<0)return false;pp=x.pays.splice(i,1)[0];if(pp.units)for(const[id,c]of Object.entries(pp.units)){const it=x.items.find(z=>z.id===id);if(it)it.paidQty=Math.max(0,(it.paidQty||0)-c)}x.ev.push({t:Date.now(),by:ME.ad,x:`Ödeme geri alındı: ${fmt(pp.amount)} ${pp.method}`});return true});if(pp)log('Ödeme geri alındı',`${o.tableName} · ${fmt(pp.amount)}`);drawPay()},'bad')}})}
async function doPay(method,amt,rec){const key=arg,kind={tam:'Tamamı',esit:'Eşit bölme ('+P.n+' kişi)',urun:'Ürüne göre',tutar:'Tutar'}[P.mode];const p={id:uid(),amount:amt,method,t:Date.now(),by:ME.ad,byId:ME.uid,kind};
 if(method==='nakit'&&rec>0){p.rec=rec;p.chg=r2(Math.max(0,rec-amt))}const sel=P.mode==='urun'?{...P.sel}:null;
 if(sel){p.units=sel;p.kind='Ürüne göre: '+Object.entries(sel).filter(x=>x[1]).map(([id,c])=>c+'× '+(ACIK[key].items.find(i=>i.id===id)||{}).name).join(', ')}
 let closed=null;const day=today();
 await DB.txn(['acik/'+key],([o])=>{if(!o)return null;const left=tot(o).rem;p.amount=r2(Math.min(p.amount,left));if(p.amount<=0)return null;o.pays.push(p);if(sel)for(const[id,c]of Object.entries(sel)){const it=o.items.find(i=>i.id===id);if(it)it.paidQty=(it.paidQty||0)+c}
  if(tot(o).rem<=0.004){closed=closeData(o,day);return closeOps(closed,key)}closed=null;return[{op:'set',path:'acik/'+key,data:o}]});
 if(P.mode==='esit'&&P.n>1)P.n--;P.sel={};P.rec='';P.amt='';log('Ödeme alındı',`${ACIK[key]?ACIK[key].tableName:''} · ${fmt(p.amount)} ${method}`);
 if(closed){PAYOPEN=false;closeAll();afterClose(closed,p)}else{toast(`${fmt(p.amount)} alındı${p.chg?' · para üstü '+fmt(p.chg):''}`);drawPay()}}
function closeData(o,day){const c=clone(o);delete c._id;c.closedAt=Date.now();c.closedBy=ME.ad;c.gun=day;return c}
function closeOps(c,key){return[{op:'set',path:'hesaplar/'+c.id,data:c},{op:'merge',path:'gunler/'+c.gun,data:daySum(c)},{op:'del',path:'acik/'+key}]}
async function closeOrder(key){let c=null;const day=today();await DB.txn(['acik/'+key],([o])=>{if(!o||tot(o).rem>0.004)return null;c=closeData(o,day);return closeOps(c,key)});if(c)afterClose(c)}
function afterClose(c,p){log('Hesap kapandı',`${c.tableName} · #${c.no} · ${fmt(tot(c).net)}`);if(view==='adisyon')go(APP==='garson'?'masalar':isK()?'kasa':'masalar');toast(`Hesap kapandı${p&&p.chg?' · para üstü '+fmt(p.chg):''}`);
 const mode=AY.otoFis||'sor';if(mode==='oto')printFis(c,true,true);else if(mode==='sor'){const m=modal(`${mh('Fiş yazdırılsın mı?')}<p>${esc(c.tableName)} · ${fmt(tot(c).net)}</p><div class="row" style="margin-top:12px"><button class="pri" style="flex:1" data-p>Fiş yazdır</button><button class="gh" style="flex:1" data-x>Gerek yok</button></div>`);m.querySelector('[data-p]').onclick=()=>{closeAll();printFis(c,true,true)}}}
function discDlg(){const o=ACIK[arg];const m=modal(`${mh('İndirim')}<div class="acts">${[5,10,15,20,25,50].map(p=>`<button data-p="${p}">%${p}</button>`).join('')}</div><p class="mut" style="margin-top:10px">ya da tutar (₺)</p><div class="row"><input id="dv" inputmode="decimal" style="flex:1"><button class="pri" data-tl>Uygula</button></div>${o.disc?'<button class="bad w100" data-rm style="margin-top:10px">İndirimi kaldır</button>':''}`);
 m.onclick=async e=>{const b=e.target.closest('button');if(!b)return;let d=null;if(b.dataset.p)d={type:'%',value:+b.dataset.p};else if('tl' in b.dataset){const v=num(m.querySelector('#dv').value);if(v>0)d={type:'tl',value:v}}else if('rm' in b.dataset)d='rm';if(!d)return;closeAll();
  await mutO(arg,x=>{if(d==='rm'){x.disc=null;x.ev.push({t:Date.now(),by:ME.ad,x:'İndirim kaldırıldı'})}else{d.by=ME.ad;x.disc=d;x.ev.push({t:Date.now(),by:ME.ad,x:`İndirim: ${d.type==='%'?'%'+d.value:fmt(d.value)}`})}return true});log('İndirim',`${o.tableName} · ${d==='rm'?'kaldırıldı':d.type==='%'?'%'+d.value:fmt(d.value)}`)}}
function moveDlg(mg){const o=ACIK[arg];const list=AY.tables.filter(t=>t.id!==arg&&(mg?!!ACIK[t.id]:!ACIK[t.id]));
 const m=modal(`${mh(mg?'Hangi masayla birleşsin?':'Hangi masaya taşınsın?')}<p class="mut">${mg?esc(o.tableName)+' hesabı seçilen masanın hesabına eklenir.':'Bütün hesap yeni masaya geçer.'}</p><div class="tables" style="margin-top:10px">${list.map(t=>`<button class="tbl ${mg?'occ':''}" data-t="${t.id}"><b>${esc(t.name)}</b>${mg?`<span class="mut">${fmt(tot(ACIK[t.id]).net)}</span>`:''}</button>`).join('')||'<p class="mut">Uygun masa yok</p>'}</div>`);
 m.onclick=async e=>{const b=e.target.closest('[data-t]');if(!b)return;const t=AY.tables.find(x=>x.id===b.dataset.t),from=arg;closeAll();if((PEND[from]||[]).length)await sendKit(from,true);let ok=false;
  await DB.txn(['acik/'+from,'acik/'+t.id],([a,bb])=>{if(!a)return null;if(mg){if(!bb)return null;bb.items.push(...a.items);bb.pays.push(...a.pays);bb.guests+=a.guests;bb.ev.push(...a.ev,{t:Date.now(),by:ME.ad,x:`${a.tableName} (#${a.no}) bu hesaba birleştirildi`});ok=true;return[{op:'set',path:'acik/'+t.id,data:bb},{op:'del',path:'acik/'+from}]}
   if(bb)return null;a.ev.push({t:Date.now(),by:ME.ad,x:`${a.tableName} → ${t.name} taşındı`});Object.assign(a,{key:t.id,tableName:t.name,area:t.area});ok=true;return[{op:'set',path:'acik/'+t.id,data:a},{op:'del',path:'acik/'+from}]});
  if(ok){log(mg?'Masa birleştirme':'Masa taşıma',`${o.tableName} → ${t.name}`);go('adisyon',t.id)}else toast('İşlem yapılamadı, masa durumu değişmiş')}}
function manualDlg(cb){const m=modal(`${mh('Manuel ürün')}<p class="mut">Menüde olmayan ürün ya da özel fiyat.</p><input id="mn" placeholder="Ürün adı" style="margin-top:8px"><div class="row" style="margin-top:8px"><input id="mp" inputmode="decimal" placeholder="Birim fiyat ₺" style="flex:2"><input id="mq" inputmode="numeric" value="1" style="flex:1"></div><button class="pri w100" style="margin-top:12px" data-ok>Ekle</button>`);
 m.querySelector('[data-ok]').onclick=()=>{const n=m.querySelector('#mn').value.trim(),p=num(m.querySelector('#mp').value),qq=parseInt(m.querySelector('#mq').value)||1;if(!n||!(p>0)){toast('Ad ve fiyat gir');return}closeAll();cb(n,p,qq)}}

/* ---------- fiş & yazıcı ---------- */
const PR={w:+(lsGet('kafe_fis_w')||32),ch:null,name:''};
const SVC=['000018f0-0000-1000-8000-00805f9b34fb','0000ff00-0000-1000-8000-00805f9b34fb','0000ffe0-0000-1000-8000-00805f9b34fb','0000fee7-0000-1000-8000-00805f9b34fb','e7810a71-73ae-499d-8c15-faa9aef0c3f2','49535343-fe7d-4ae5-8fa9-9fafd205e455'];
function fisLines(o,closed){const t=tot(o),W=PR.w,ln=(a,b)=>{a=String(a);b=String(b);return a.slice(0,W-b.length-1).padEnd(W-b.length)+b},c=s=>{s=String(s).slice(0,W);return' '.repeat(Math.max(0,Math.floor((W-s.length)/2)))+s},L='-'.repeat(W);
 const a=[c((AY&&AY.kafeAdi||'KAFE').toLocaleUpperCase('tr')),c(closed?'HESAP FİŞİ':'ADİSYON'),L,ln(o.tableName,'#'+o.no),ln('Garson: '+o.waiterName,o.guests+' kişi'),ln(trDs(ds(new Date(o.openedAt))),hm(o.openedAt)+(o.closedAt?'-'+hm(o.closedAt):'')),L];
 for(const it of o.items){if(it.st==='iptal')continue;const nm=`${it.qty}x ${it.name}`;a.push(ln(nm+(it.st==='ikram'?' (ikram)':''),it.st==='ok'?r2(it.price*it.qty).toFixed(2):'0.00'))}
 for(const it of (PEND[o.key]||[]))a.push(ln(`${it.qty}x ${it.name} *`,r2(it.price*it.qty).toFixed(2)));
 a.push(L);if(t.disc)a.push(ln('İndirim','-'+t.disc.toFixed(2)));a.push(ln('TOPLAM',t.net.toFixed(2)+' TL'));for(const p of o.pays){a.push(ln(`${hm(p.t)} ${p.method==='nakit'?'Nakit':'Kart'}`,p.amount.toFixed(2)));if(p.rec)a.push(ln('  Alınan / Para üstü',p.rec.toFixed(2)+' / '+p.chg.toFixed(2)))}
 if(!closed&&t.paid)a.push(ln('KALAN',t.rem.toFixed(2)));a.push(L);if(AY&&AY.fisAlt)a.push(c(AY.fisAlt));a.push(c('Mali değeri yoktur'));return a}
async function printFis(o,closed,direct){const lines=fisLines(o,closed);
 if(PR.ch&&direct){try{await btPrint(lines);toast('Fiş yazdırıldı');return}catch(e){toast('Bluetooth yazıcıya gönderilemedi')}}
 const m=modal(`${mh('Fiş')}<div class="fis">${esc(lines.join('\n'))}</div><div class="row" style="margin-top:10px">${PR.ch?'<button class="pri" style="flex:1" data-bt>Bluetooth yazıcıya gönder</button>':''}<button class="${PR.ch?'gh':'pri'}" style="flex:1" data-pr>Yazdır</button></div><p class="mut" style="margin-top:8px">${PR.ch?'Bağlı yazıcı: '+esc(PR.name):'Bluetooth fiş yazıcısı bağlı değil. "Yazdır" telefonun ya da tabletin yazdırma ekranını açar.'}</p>`);
 m.onclick=async e=>{if(e.target.closest('[data-pr]')){htmlPrint(lines)}else if(e.target.closest('[data-bt]')){try{await btPrint(lines);toast('Fiş yazdırıldı');closeAll()}catch(er){toast('Gönderilemedi: '+er.message)}}}}
function htmlPrint(lines){const a=$('#printArea');a.textContent=lines.join('\n');a.style.width=PR.w>40?'80mm':'58mm';try{window.print()}catch(e){toast('Bu ekranda yazdırma kapalı')}}
async function btConnect(){if(!navigator.bluetooth){toast('Bluetooth yazıcı için Android telefonda Chrome gerekir');return}
 try{const dev=await navigator.bluetooth.requestDevice({acceptAllDevices:true,optionalServices:SVC});const g=await dev.gatt.connect();PR.ch=null;
  for(const s of await g.getPrimaryServices()){for(const c of await s.getCharacteristics()){if(c.properties.writeWithoutResponse||c.properties.write){PR.ch=c;break}}if(PR.ch)break}
  dev.addEventListener('gattserverdisconnected',()=>{PR.ch=null;toast('Yazıcı bağlantısı koptu');render()});PR.name=dev.name||'Yazıcı';toast(PR.ch?'Bağlandı: '+PR.name:'Bu cihazda yazdırma kanalı bulunamadı')}catch(e){if(e.name!=='NotFoundError')toast('Bağlanamadı: '+e.message)}render()}
async function btPrint(lines){if(!PR.ch)throw new Error('Yazıcı bağlı değil');const map={ç:'c',Ç:'C',ğ:'g',Ğ:'G',ı:'i',İ:'I',ö:'o',Ö:'O',ş:'s',Ş:'S',ü:'u',Ü:'U','₺':'TL','×':'x'};
 const txt=lines.join('\n').replace(/[çÇğĞıİöÖşŞüÜ₺×]/g,ch=>map[ch]).replace(/[^\x0a\x20-\x7e]/g,'?');const b=[0x1b,0x40];for(let i=0;i<txt.length;i++)b.push(txt.charCodeAt(i));b.push(0x0a,0x0a,0x0a,0x0a,0x1d,0x56,0x42,0x00);
 const u=new Uint8Array(b);for(let i=0;i<u.length;i+=100){const part=u.slice(i,i+100);if(PR.ch.properties.writeWithoutResponse)await PR.ch.writeValueWithoutResponse(part);else await PR.ch.writeValue(part);await new Promise(r=>setTimeout(r,25))}}
function printerCard(){return`<div class="card"><h3 style="margin-top:0">Bu cihazın fiş yazıcısı</h3><p class="mut">Bu ayar sadece bu telefon/tablet için geçerli.</p><div class="row" style="margin-top:8px"><span>Kâğıt</span><button class="sm ${PR.w===32?'pri':''}" data-pw="32">58 mm</button><button class="sm ${PR.w===48?'pri':''}" data-pw="48">80 mm</button></div>
<p style="margin-top:10px">${PR.ch?`<span class="tag nakit">Bağlı</span> ${esc(PR.name)}`:'<span class="tag">Bluetooth yazıcı bağlı değil</span>'}</p><div class="row" style="margin-top:8px"><button class="blue" data-a="bt">${PR.ch?'Başka yazıcı bağla':'Bluetooth yazıcı bağla'}</button><button data-a="ptest">Deneme fişi</button></div>
<p class="mut" style="margin-top:8px">Bluetooth bağlantısı sadece Android + Chrome'da çalışır ve sayfa yenilenince tekrar bağlanmak gerekir. Wi-Fi yazıcı ya da iPhone/iPad için "Yazdır" düğmesi cihazın yazdırma ekranını açar.</p></div>`}

/* ---------- kasa ---------- */
function vKasa(){const s=fin(summ(BUGUN)),op=Object.values(ACIK).sort((a,b)=>(b.hesapIste||0)-(a.hesapIste||0)||a.openedAt-b.openedAt),gid=KASA.filter(c=>c.type==='gider').reduce((a,c)=>a+c.amount,0),gir=KASA.filter(c=>c.type==='giris').reduce((a,c)=>a+c.amount,0),tal=talepler();
return`<div class="row sp"><h2 style="margin:0">Kasa</h2><span class="mut">${trD(today())}</span></div>
<div class="stats" style="margin-top:10px"><div class="st big"><span>Bugünkü ciro</span><b>${fmt(s.net)}</b></div><div class="st"><span>Nakit</span><b>${fmt(s.nakit)}</b></div><div class="st"><span>Kart</span><b>${fmt(s.kart)}</b></div><div class="st"><span>Açık hesap</span><b>${op.length} · ${fm0(op.reduce((a,o)=>a+tot(o).rem,0))}</b></div><div class="st"><span>Kasada olmalı (nakit)</span><b>${fmt(s.nakit+gir-gid)}</b></div></div>
${tal.length&&isY()?`<button class="pri w100" style="margin-top:10px" data-a="talepler">${tal.length} iptal/ikram isteği onay bekliyor</button>`:''}
<div class="acts" style="margin-top:12px"><button class="pri" data-a="tz">+ Tezgah / paket satış</button><button data-a="msale">Manuel satış kaydı</button><button data-a="cash-gider">Gider / para çıkışı</button><button data-a="cash-giris">Para girişi</button><button data-a="yazici">Yazıcı</button></div>
<div class="g2" style="margin-top:12px"><div class="card"><h3 style="margin-top:0">Açık hesaplar</h3>${op.length?`<table><tbody>${op.map(o=>{const t=tot(o);return`<tr class="ck" data-open="${o._id}"><td><b>${esc(o.tableName)}</b> ${o.hesapIste?'<span class="tag kart">Hesap istendi</span>':''}<br><span class="mut">${hm(o.openedAt)} · ${esc(o.waiterName)}</span></td><td class="r"><b>${fmt(t.rem)}</b>${t.paid?`<br><span class="mut">ödenen ${fm0(t.paid)}</span>`:''}</td></tr>`}).join('')}</tbody></table>`:'<p class="mut">Açık hesap yok</p>'}</div>
<div class="card"><h3 style="margin-top:0">Bugün kapanan son hesaplar</h3>${BUGUN.length?`<table><tbody>${BUGUN.slice(-8).reverse().map(o=>`<tr class="ck" data-det="${o._id}"><td>${hm(o.closedAt)} <b>${esc(o.tableName)}</b><br><span class="mut">${esc(o.waiterName)}</span></td><td class="r"><b>${fmt(tot(o).net)}</b><br>${payTags(o)}</td></tr>`).join('')}</tbody></table>`:'<p class="mut">Bugün henüz kapanan hesap yok</p>'}</div>
<div class="card"><h3 style="margin-top:0">Kasa hareketleri</h3>${KASA.length?KASA.map(c=>`<div class="row sp" style="padding:4px 0"><span>${hm(c.t)} · ${esc(c.desc)} <span class="mut">${esc(c.by)}</span></span><b style="color:${c.type==='gider'?'var(--bad)':'var(--ok)'}">${c.type==='gider'?'−':'+'}${fmt(c.amount)}</b></div>`).join(''):'<p class="mut">Gider ya da para girişi yok</p>'}</div></div>`}
function cashDlg(type){const m=modal(`${mh(type==='gider'?'Gider / para çıkışı':'Para girişi')}<input id="cd" placeholder="${type==='gider'?'Açıklama (ör. ekmek, süt alındı)':'Açıklama (ör. güne başlangıç bozuk para)'}"><input id="ca" inputmode="decimal" placeholder="Tutar ₺" style="margin-top:8px"><button class="pri w100" style="margin-top:12px" data-ok>Kaydet</button>`);
 m.querySelector('[data-ok]').onclick=()=>{const desc=m.querySelector('#cd').value.trim(),a=num(m.querySelector('#ca').value);if(!desc||!(a>0)){toast('Açıklama ve tutar gir');return}DB.batch([{op:'set',path:'kasa/'+uid(),data:{t:Date.now(),gun:today(),type,desc,amount:a,by:ME.ad}}]);log(type==='gider'?'Gider':'Para girişi',`${desc} · ${fmt(a)}`);closeAll()}}
function msaleDlg(){const n=new Date();const m=modal(`${mh('Manuel satış kaydı')}<p class="mut">Sistem dışında yapılan bir satışı sonradan kaydet. Kimin ve ne zaman girdiği ayrıca kayda geçer.</p><input id="sd" placeholder="Açıklama (ör. 2 çay 1 tost)" style="margin-top:8px"><div class="row" style="margin-top:8px"><input id="sa" inputmode="decimal" placeholder="Tutar ₺" style="flex:2"><input id="stt" type="time" value="${hm(n)}" style="flex:1"></div><div class="row" style="margin-top:12px"><button class="ok" style="flex:1" data-m="nakit">Nakit olarak kaydet</button><button class="blue" style="flex:1" data-m="kart">Kart olarak kaydet</button></div>`);
 m.onclick=async e=>{const b=e.target.closest('[data-m]');if(!b)return;const desc=m.querySelector('#sd').value.trim()||'Manuel satış',a=num(m.querySelector('#sa').value);if(!(a>0)){toast('Tutar gir');return}
  const[hh,mm]=(m.querySelector('#stt').value||hm(n)).split(':').map(Number);const t=new Date();t.setHours(hh,mm,0,0);const tt=Math.min(t.getTime(),Date.now()),d=today();closeAll();let no=0;
  await DB.txn(['gunler/'+d],([gd])=>{no=((gd&&gd.sayac)||0)+1;const c={id:uid(),no,key:'manuel',tableName:'Manuel kayıt',area:'Kasa',src:'manuel',guests:1,waiter:ME.uid,waiterName:ME.ad,openedAt:tt,openedBy:ME.ad,items:[{id:uid(),pid:'manuel',name:desc,price:a,qty:1,t:tt,by:ME.ad,st:'ok',manual:true}],pays:[{id:uid(),amount:a,method:b.dataset.m,t:tt,by:ME.ad,byId:ME.uid,kind:'Manuel kayıt'}],disc:null,ev:[{t:Date.now(),by:ME.ad,x:`Elle girildi (satış saati ${hm(tt)})`}],closedAt:tt,closedBy:ME.ad,gun:d};
   return[{op:'merge',path:'gunler/'+d,data:{gun:d,sayac:inc(1)}},{op:'set',path:'hesaplar/'+c.id,data:c},{op:'merge',path:'gunler/'+d,data:daySum(c)}]});
  log('Manuel satış',`${desc} · ${fmt(a)} ${b.dataset.m}`);toast('Manuel satış kaydedildi')}}

/* ---------- mutfak & hazır ---------- */
function ticket(k,mode){const mn=Math.floor((Date.now()-k.t)/6e4);return`<div class="tk ${k.durum==='hazir'?'h':mn>20?'l':mn>10?'w':''}"><div class="row sp"><b style="font-size:18px">${esc(k.masa)}</b><span class="mut">${hm(k.t)} · ${mn} dk</span></div><span class="mut">${esc(k.garson)}</span><ul style="margin:8px 0">${(k.items||[]).map(i=>`<li><b>${i.qty}×</b> ${esc(i.ad)}${i.not?`<br><span class="mut">${esc(i.not)}</span>`:''}</li>`).join('')}</ul>${k.durum==='bekliyor'?(mode==='mutfak'?`<button class="ok w100" data-kh="${k._id}">Hazır</button>`:'<span class="tag">Hazırlanıyor</span>'):`<button class="blue w100" data-kt="${k._id}">Servis edildi</button>`}</div>`}
function vKitchen(){const w=MUT.filter(k=>k.durum==='bekliyor'),h=MUT.filter(k=>k.durum==='hazir');return`<div class="row sp"><h2 style="margin:0">Mutfak / Bar ekranı</h2><span class="mut">10 dk sarı · 20 dk kırmızı</span></div><h3>Hazırlanacak (${w.length})</h3><div class="kit">${w.map(k=>ticket(k,'mutfak')).join('')||'<p class="mut">Bekleyen sipariş yok</p>'}</div><h3>Hazır, servis bekliyor (${h.length})</h3><div class="kit">${h.map(k=>ticket(k,'mutfak')).join('')||'<p class="mut">—</p>'}</div>`}
let RALL=false;const hazirList=()=>MUT.filter(k=>k.durum==='hazir'&&(RALL||ME.rol!=='garson'||k.garsonId===ME.uid));
function vReady(){const h=hazirList(),w=MUT.filter(k=>k.durum==='bekliyor'&&(RALL||ME.rol!=='garson'||k.garsonId===ME.uid));return`<div class="row sp"><h2 style="margin:0">Hazır siparişler</h2>${ME.rol==='garson'?`<button class="gh sm" data-a="rall">${RALL?'Sadece benimkiler':'Herkesinkini göster'}</button>`:''}</div><h3>Servise hazır (${h.length})</h3><div class="kit">${h.map(k=>ticket(k,'g')).join('')||'<p class="mut">Hazır sipariş yok</p>'}</div><h3>Mutfakta (${w.length})</h3><div class="kit">${w.map(k=>ticket(k,'g')).join('')||'<p class="mut">—</p>'}</div>`}
let PERF=null;
function vPerf(){const me=(TODAY&&TODAY.garson&&TODAY.garson[ME.uid])||{n:0,net:0,guests:0};const my=Object.values(ACIK).filter(o=>o.waiter===ME.uid);
 if(!PERF||PERF.d!==today()){PERF={d:today(),m:null};const f=today().slice(0,8)+'01';DB.query('gunler',{where:[['gun','>=',f],['gun','<=',today()]]}).then(a=>{const s={n:0,net:0,guests:0,days:0};a.forEach(d=>{const g=d.garson&&d.garson[ME.uid];if(g){s.n+=g.n||0;s.net+=g.net||0;s.guests+=g.guests||0;s.days++}});PERF.m=s;rr()}).catch(()=>{})}
 const m=PERF.m;return`<h2>${esc(ME.ad)} · performansım</h2><h3>Bugün</h3><div class="stats"><div class="st big"><span>Kazandırdığın</span><b>${fmt(me.net)}</b></div><div class="st"><span>Kapanan hesap</span><b>${me.n||0}</b></div><div class="st"><span>Baktığın müşteri</span><b>${me.guests||0} kişi</b></div><div class="st"><span>Şu an açık masan</span><b>${my.length} · ${fm0(my.reduce((a,o)=>a+tot(o).net,0))}</b></div></div>
${(()=>{const th=TODAY&&TODAY.tahsil&&TODAY.tahsil[ME.uid];return th?`<h3>Bugün aldığın ödemeler</h3><div class="stats"><div class="st big"><span>Kasaya teslim edeceğin nakit</span><b>${fmt(th.nakit)}</b></div><div class="st"><span>Kartla aldığın</span><b>${fmt(th.kart)}</b></div></div>`:''})()}
<h3>Bu ay</h3>${m?`<div class="stats"><div class="st big"><span>Kazandırdığın</span><b>${fmt(m.net)}</b></div><div class="st"><span>Hesap</span><b>${m.n}</b></div><div class="st"><span>Müşteri</span><b>${m.guests} kişi</b></div><div class="st"><span>Ortalama hesap</span><b>${fmt(m.net/(m.n||1))}</b></div><div class="st"><span>Çalıştığın gün</span><b>${m.days}</b></div></div>`:'<p class="mut">Yükleniyor…</p>'}
<div style="margin-top:14px">${printerCard()}</div>`}

/* ---------- gün sonu ---------- */
function vDayEnd(){const s=aggDays(TODAY?[TODAY]:[]),gid=KASA.filter(c=>c.type==='gider').reduce((a,c)=>a+c.amount,0),gir=KASA.filter(c=>c.type==='giris').reduce((a,c)=>a+c.amount,0),exp=r2(s.nakit+gir-gid),dc=TODAY&&TODAY.kapanis,op=Object.keys(ACIK).length;
return`<div class="row sp"><h2 style="margin:0">Gün sonu</h2><span class="mut">${trD(today())}</span></div>
${dc?`<div class="card" style="margin:10px 0;border-color:var(--ok)"><b style="color:var(--ok)">Gün kapatıldı</b> · ${hms(dc.at)} · ${esc(dc.by)} · sayılan nakit ${fmt(dc.sayilan)} (fark ${fmt(dc.sayilan-dc.beklenen)})</div>`:''}
${op?`<div class="warn" style="margin:10px 0"><b>${op} açık hesap var.</b> Gün kapatılmadan önce ödenmeli.</div>`:''}
<div style="margin-top:10px">${statsHtml(s)}</div>
<div class="g2" style="margin-top:12px"><div class="card"><h3 style="margin-top:0">Kasa sayımı</h3><div class="tot"><span>Nakit satış</span><b>${fmt(s.nakit)}</b></div><div class="tot"><span>Para girişi</span><b>+${fmt(gir)}</b></div><div class="tot"><span>Gider / çıkış</span><b>−${fmt(gid)}</b></div><div class="tot g"><span>Kasada olmalı</span><span>${fmt(exp)}</span></div>
<input id="cnt" inputmode="decimal" placeholder="Sayılan nakit ₺" style="margin-top:10px" value="${dc?dc.sayilan:''}"><p class="mut" id="fark" style="margin-top:6px"></p><button class="pri w100" data-a="closeday" style="margin-top:8px">${dc?'Gün sonunu yeniden kaydet':'Günü kapat (Z raporu)'}</button><button class="gh w100" data-a="zfis" style="margin-top:8px">Gün sonu fişi yazdır</button><p class="mut" style="margin-top:6px">Kayıtlar ${KEEP} gün saklanır, Geçmiş'ten açılır.</p></div>
<div class="card"><h3 style="margin-top:0">Garsonlar · bugün</h3>${waiterTable(s.garson,true)}<h3>Kim ne kadar tahsil etti</h3>${Object.keys(s.tahsil||{}).length?`<table><thead><tr><th>Kişi</th><th class="r">Nakit</th><th class="r">Kart</th></tr></thead><tbody>${Object.values(s.tahsil).map(x=>`<tr><td>${esc(x.ad)}</td><td class="r">${fmt(x.nakit)}</td><td class="r">${fmt(x.kart)}</td></tr>`).join('')}</tbody></table><p class="mut" style="margin-top:6px">Garsonların aldığı nakit gün sonunda kasaya teslim edilmeli.</p>`:'<p class="mut">Henüz ödeme yok</p>'}</div>
<div class="card"><h3 style="margin-top:0">Saatlik ciro</h3>${hourBars(s.saat)}<h3>En çok satanlar</h3>${prodTable(s.urun,8)}</div></div>`}
function zLines(){const s=aggDays(TODAY?[TODAY]:[]),W=PR.w,ln=(a,b)=>{a=String(a);b=String(b);return a.slice(0,W-b.length-1).padEnd(W-b.length)+b},L='-'.repeat(W);const a=[(AY.kafeAdi||'').toLocaleUpperCase('tr'),'GÜN SONU RAPORU',trDs(today())+' '+hm(Date.now()),L,ln('Hesap',s.n),ln('Müşteri',s.guests),ln('Net ciro',s.net.toFixed(2)),ln('Nakit',s.nakit.toFixed(2)),ln('Kart',s.kart.toFixed(2)),ln('İkram',s.ikram.toFixed(2)),ln('İptal',s.iptal.toFixed(2)),ln('İndirim',s.disc.toFixed(2)),L,'GARSONLAR'];
 Object.values(s.garson).forEach(g=>a.push(ln(g.ad+' ('+g.n+')',g.net.toFixed(2))));a.push(L,'TAHSİLAT (nakit / kart)');Object.values(s.tahsil||{}).forEach(x=>a.push(ln(x.ad,x.nakit.toFixed(2)+' / '+x.kart.toFixed(2))));if(TODAY&&TODAY.kapanis)a.push(L,ln('Sayılan nakit',TODAY.kapanis.sayilan.toFixed(2)),ln('Fark',(TODAY.kapanis.sayilan-TODAY.kapanis.beklenen).toFixed(2)));return a}
async function closeDay(){if(Object.keys(ACIK).length){toast('Önce açık hesapları kapat');return}const c=num($('#cnt').value);if(isNaN(c)){toast('Sayılan nakit tutarını gir');return}
 const s=aggDays(TODAY?[TODAY]:[]),exp=r2(s.nakit+KASA.reduce((x,y)=>x+(y.type==='giris'?y.amount:-y.amount),0)),d=today();
 await DB.batch([{op:'merge',path:'gunler/'+d,data:{gun:d,kapanis:{at:Date.now(),by:ME.ad,sayilan:c,beklenen:exp}}}]);log('Gün sonu',`${d} · ciro ${fmt(s.net)} · sayım farkı ${fmt(c-exp)}`);toast('Gün kapatıldı');
 const m=modal(`${mh('Gün sonu fişi')}<div class="fis">${esc(zLines().join('\n'))}</div><button class="pri w100" style="margin-top:10px" data-z>Yazdır</button>`);m.querySelector('[data-z]').onclick=async()=>{if(PR.ch){try{await btPrint(zLines());return}catch(e){}}htmlPrint(zLines())}}

/* ---------- geçmiş ---------- */
let H={d:null,w:'',p:'',q:''};const HC={};
function loadDay(d){if(HC[d]&&HC[d]!=='loading'&&d!==today())return HC[d];if(d===today())return HC[d]=BUGUN;if(HC[d]==='loading')return null;HC[d]='loading';DB.query('hesaplar',{where:[['gun','==',d]]}).then(a=>{HC[d]=a.sort((x,y)=>x.closedAt-y.closedAt);rr()}).catch(e=>{delete HC[d];ferr(e)});return null}
const minDate=()=>addDays(today(),-KEEP+1);
function vHistory(){if(!H.d)H.d=addDays(today(),-1);const d=H.d,all=loadDay(d);const qk=[['Bugün',0],['Dün',-1],['1 hafta önce',-7],['1 ay önce',-30],['6 ay önce',-182],['1 yıl önce',-(KEEP-1)]];
 let h=`<h2>Geçmiş kayıtlar</h2><div class="card"><div class="row"><button class="gh" data-hd="-1" aria-label="Önceki gün" ${d<=minDate()?'disabled':''}>‹</button><input type="date" id="hdate" value="${d}" min="${minDate()}" max="${today()}" style="flex:1;max-width:200px"><button class="gh" data-hd="1" aria-label="Sonraki gün" ${d>=today()?'disabled':''}>›</button></div><div class="row" style="margin-top:8px">${qk.map(x=>`<button class="sm ${addDays(today(),x[1])===d?'pri':''}" data-hq="${x[1]}">${x[0]}</button>`).join('')}</div><p style="margin-top:10px"><b>${trD(d)}</b></p><p class="mut">Kayıtlar ${KEEP} gün saklanır, daha eskiler kendiliğinden silinir.</p>`;
 if(!all)return h+'</div><p class="mut" style="padding:20px">Yükleniyor…</p>';
 const ws=[...new Map(all.map(o=>[o.waiter,o.waiterName])).entries()],ql=H.q.toLocaleLowerCase('tr');
 const os=all.filter(o=>(!H.w||o.waiter===H.w)&&(!H.p||(H.p==='bol'?o.pays.length>1:o.pays.some(p=>p.method===H.p)))&&(!H.q||o.tableName.toLocaleLowerCase('tr').includes(ql)||String(Math.round(tot(o).net)).includes(H.q)));const s=summ(os);
 const sa={};os.forEach(o=>{const k=String(new Date(o.openedAt).getHours());sa[k]=(sa[k]||0)+tot(o).net});
 return h+`<div class="row" style="margin-top:8px"><select id="hw" style="flex:1;min-width:130px"><option value="">Tüm garsonlar</option>${ws.map(([id,n])=>`<option value="${esc(id)}" ${H.w===id?'selected':''}>${esc(n)}</option>`).join('')}</select><select id="hp" style="flex:1;min-width:130px">${[['','Tüm ödemeler'],['nakit','Nakit içeren'],['kart','Kart içeren'],['bol','Bölünmüş']].map(x=>`<option value="${x[0]}" ${H.p===x[0]?'selected':''}>${x[1]}</option>`).join('')}</select><input id="hs" placeholder="Masa ya da tutar ara" value="${esc(H.q)}" style="flex:2;min-width:160px"></div></div>
<div style="margin-top:12px">${statsHtml(s)}</div><div class="card" style="margin-top:12px"><h3 style="margin-top:0">Saatlik ciro</h3>${hourBars(sa)}</div>
<div class="card" style="margin-top:12px"><h3 style="margin-top:0">${os.length} hesap · dokun, içini gör</h3>${os.length?`<div class="scroll"><table class="stack"><thead><tr><th>Saat</th><th>No</th><th>Masa</th><th>Garson</th><th class="r">Kişi</th><th class="r">Tutar</th><th>Ödeme</th></tr></thead><tbody>${os.map(o=>{const t=tot(o);return`<tr class="ck" data-det="${o._id}"><td class="nw">${hm(o.openedAt)}–${hm(o.closedAt)}</td><td>#${o.no}</td><td>${esc(o.tableName)}</td><td>${esc(o.waiterName)}</td><td class="r">${o.guests}</td><td class="r"><b>${fmt(t.net)}</b>${t.iptalN?` <span class="tag iptal">${t.iptalN} iptal</span>`:''}${t.ikramN?' <span class="tag ikram">ikram</span>':''}</td><td>${payTags(o)}</td></tr>`}).join('')}</tbody></table></div>`:'<p class="mut">Bu tarihte kayıt yok</p>'}</div>`}
function detDlg(id){const o=[...BUGUN,...Object.values(HC).filter(Array.isArray).flat()].find(x=>x._id===id);if(!o)return;const t=tot(o),dur=Math.round((o.closedAt-o.openedAt)/6e4);
 const ev=[{t:o.openedAt,x:`Hesap açıldı · ${o.guests} kişi`,by:o.openedBy}].concat(o.items.map(i=>({t:i.t,x:`${i.qty}× ${i.name} eklendi`,by:i.by})),o.items.filter(i=>i.st!=='ok').map(i=>({t:i.stT,x:`${i.qty}× ${i.name} ${i.st==='iptal'?'iptal edildi ('+i.reason+')':'ikram edildi'}${i.istek?' · isteyen '+i.istek:''}`,by:i.stBy})),o.pays.map(p=>({t:p.t,x:`${fmt(p.amount)} ${p.method==='nakit'?'nakit':'kart'} · ${p.kind}`,by:p.by})),o.ev||[],[{t:o.closedAt,x:'Hesap kapandı',by:o.closedBy}]).sort((a,b)=>a.t-b.t);
 const m=modal(`${mh(`Hesap #${o.no} · ${esc(o.tableName)}`)}<p class="mut">${trD(o.gun)}</p>
<div class="stats" style="margin-top:10px"><div class="st"><span>Açılış</span><b>${hms(o.openedAt)}</b></div><div class="st"><span>Kapanış</span><b>${hms(o.closedAt)}</b></div><div class="st"><span>Süre</span><b>${dur} dk</b></div><div class="st"><span>Garson</span><b>${esc(o.waiterName)}</b></div><div class="st"><span>Kişi</span><b>${o.guests}</b></div><div class="st big"><span>Ödenen</span><b>${fmt(t.net)}</b></div></div>
<h3>Ürünler</h3><div class="scroll"><table class="stack"><thead><tr><th>Saat</th><th>Ürün</th><th class="r">Adet</th><th class="r">Birim</th><th class="r">Tutar</th><th>Ekleyen</th><th>Durum</th></tr></thead><tbody>${o.items.map(i=>`<tr><td class="nw">${hms(i.t)}</td><td>${esc(i.name)}${i.manual?' <span class="tag">manuel</span>':''}${i.note?`<br><span class="mut">${esc(i.note)}</span>`:''}</td><td class="r">${i.qty}</td><td class="r">${fmt(i.price)}</td><td class="r">${fmt(i.st==='ok'?i.price*i.qty:0)}</td><td>${esc(i.by)}</td><td>${i.st==='ok'?'<span class="tag nakit">Satış</span>':`<span class="tag ${i.st}">${i.st==='iptal'?'İptal · '+esc(i.reason):'İkram'}</span>`}</td></tr>`).join('')}</tbody></table></div>
<div class="card" style="margin-top:10px;background:var(--bg)"><div class="tot"><span>Ara toplam</span><b>${fmt(t.gross)}</b></div>${t.ikram?`<div class="tot mut"><span>İkram (hesaba yansımadı)</span><span>${fmt(t.ikram)}</span></div>`:''}${t.iptal?`<div class="tot mut"><span>İptal (hesaba yansımadı)</span><span>${fmt(t.iptal)}</span></div>`:''}${t.disc?`<div class="tot"><span>İndirim${o.disc.type==='%'?' %'+o.disc.value:''} · ${esc(o.disc.by||'')}</span><span>−${fmt(t.disc)}</span></div>`:''}<div class="tot g"><span>Toplam</span><span>${fmt(t.net)}</span></div></div>
<h3>Ödemeler</h3><table class="stack"><thead><tr><th>Saat</th><th>Yöntem</th><th>Şekil</th><th>Alan</th><th class="r">Tutar</th></tr></thead><tbody>${o.pays.map(p=>`<tr><td class="nw">${hms(p.t)}</td><td><span class="tag ${p.method}">${p.method==='nakit'?'Nakit':'Kart'}</span></td><td>${esc(p.kind)}${p.rec?`<br><span class="mut">Alınan ${fmt(p.rec)} · para üstü ${fmt(p.chg)}</span>`:''}</td><td>${esc(p.by)}</td><td class="r"><b>${fmt(p.amount)}</b></td></tr>`).join('')||'<tr><td>Ödeme yok</td></tr>'}</tbody></table>
<h3>Zaman çizelgesi</h3><div class="tl">${ev.map(e=>`<div><b>${hms(e.t)}</b> · ${esc(e.x)} <span class="mut">${esc(e.by||'')}</span></div>`).join('')}</div><button class="gh" data-f style="margin-top:12px">Fişi yazdır</button>`,true);m.querySelector('[data-f]').onclick=()=>printFis(o,true,false)}

/* ---------- raporlar ---------- */
let RP={p:'buay',tab:'genel',f:'',t:''};const RC={};
function period(){const t=today(),d=new Date(),y=d.getFullYear(),mo=d.getMonth(),mS=(yy,mm)=>ds(new Date(yy,mm,1)),mE=(yy,mm)=>ds(new Date(yy,mm+1,0)),dw=(d.getDay()+6)%7,mn=minDate();const cl=([a,b])=>[a<mn?mn:a,b];
 return cl(({bugun:[t,t],dun:[addDays(t,-1),addDays(t,-1)],buhafta:[addDays(t,-dw),t],buay:[mS(y,mo),t],gecenay:[mS(y,mo-1),mE(y,mo-1)],son3:[addDays(t,-89),t],son12:[mn,t],ozel:[RP.f||addDays(t,-6),RP.t||t]})[RP.p])}
function loadRange(f,t){const k=f+'|'+t,c=RC[k];if(c&&c.a&&(t<today()||Date.now()-c.at<60000))return c.a;if(c&&c.loading)return c.a||null;RC[k]={loading:1,a:c&&c.a};DB.query('gunler',{where:[['gun','>=',f],['gun','<=',t]]}).then(a=>{RC[k]={a,at:Date.now()};rr()}).catch(e=>{delete RC[k];ferr(e)});return RC[k].a||null}
function vReports(){const[f,t]=period();const P=[['bugun','Bugün'],['dun','Dün'],['buhafta','Bu hafta'],['buay','Bu ay'],['gecenay','Geçen ay'],['son3','Son 3 ay'],['son12','Son 1 yıl'],['ozel','Tarih aralığı']];
 const days=Math.round((pd(t)-pd(f))/864e5)+1,pf=addDays(f,-days),pt=addDays(f,-1);
 let h=`<h2>Raporlar</h2><div class="row" style="margin-bottom:8px">${P.map(x=>`<button class="sm ${RP.p===x[0]?'pri':''}" data-rp="${x[0]}">${x[1]}</button>`).join('')}</div>${RP.p==='ozel'?`<div class="row" style="margin-bottom:8px"><input type="date" id="rf" value="${f}" min="${minDate()}" max="${today()}" style="flex:1"><input type="date" id="rt" value="${t}" min="${minDate()}" max="${today()}" style="flex:1"></div>`:''}<p class="mut" style="margin-bottom:10px">${trDs(f)} – ${trDs(t)} · ${days} gün</p><div class="tabs">${[['genel','Genel'],['garson','Garsonlar'],['urun','Ürünler']].map(x=>`<button class="${RP.tab===x[0]?'on':''}" data-rt="${x[0]}">${x[1]}</button>`).join('')}</div>`;
 const dd=loadRange(f,t);if(!dd)return h+'<p class="mut">Yükleniyor…</p>';const s=aggDays(dd);RP.days=dd;
 const prev=pf>=minDate()?loadRange(pf,pt):null,ps=prev?aggDays(prev):null,ch=ps&&ps.net?((s.net-ps.net)/ps.net*100):null;
 if(RP.tab==='genel'){let vals=[],lb=[];const byd={};dd.forEach(x=>byd[x.gun]=x.net||0);if(days<=62){for(let d=f;d<=t;d=addDays(d,1)){vals.push(byd[d]||0);lb.push(String(pd(d).getDate()))}}else{const mm={};dd.forEach(x=>{const k=x.gun.slice(0,7);mm[k]=(mm[k]||0)+(x.net||0)});Object.keys(mm).sort().forEach(k=>{vals.push(mm[k]);lb.push(k.slice(5)+'/'+k.slice(2,4))})}
  const dw=Array(7).fill(0),dn=Array(7).fill(0);dd.forEach(x=>{const w=(pd(x.gun).getDay()+6)%7;dw[w]+=x.net||0;dn[w]++});
  h+=`${statsHtml(s,`<div class="st"><span>Önceki döneme göre</span><b style="color:${ch==null?'inherit':ch>=0?'var(--ok)':'var(--bad)'}">${ch==null?'—':(ch>=0?'+':'')+ch.toFixed(1)+'%'}</b></div><div class="st"><span>Günlük ortalama</span><b>${fmt(s.net/Math.max(1,dd.length))}</b></div>`)}
<div class="g2" style="margin-top:12px"><div class="card"><h3 style="margin-top:0">${days<=62?'Günlük':'Aylık'} ciro</h3>${bars(vals,lb)}</div><div class="card"><h3 style="margin-top:0">Saatlere göre</h3>${hourBars(s.saat)}</div><div class="card"><h3 style="margin-top:0">Haftanın günleri (gün başı ortalama)</h3>${bars(dw.map((v,i)=>dn[i]?v/dn[i]:0),['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'])}</div>
<div class="card"><h3 style="margin-top:0">Ödeme dağılımı</h3>${[['Nakit',s.nakit,'var(--ok)'],['Kart',s.kart,'var(--blue)']].map(x=>`<div class="row sp" style="margin-top:8px"><span>${x[0]}</span><b>${fmt(x[1])} · %${Math.round(x[1]/(s.net||1)*100)}</b></div><div class="hbar"><i style="width:${x[1]/(s.net||1)*100}%;background:${x[2]}"></i></div>`).join('')}<p class="mut" style="margin-top:10px">${s.split} hesap bölünerek ödendi (%${Math.round(s.split/(s.n||1)*100)})</p></div></div>`}
 else if(RP.tab==='garson')h+=`<div class="card"><p class="mut">Garsona dokun: gün gün dökümü.</p>${waiterTable(s.garson)}</div>`;
 else h+=`<div class="card scroll">${prodTable(s.urun)}</div>`;return h}
function waiterDlg(id,days){const rows=days.filter(d=>d.garson&&d.garson[id]).map(d=>[d.gun,d.garson[id]]).sort((a,b)=>b[0].localeCompare(a[0]));if(!rows.length)return;const ad=rows[0][1].ad,s=rows.reduce((a,[,g])=>(a.n+=g.n||0,a.net+=g.net||0,a.guests+=g.guests||0,a.ikram+=g.ikram||0,a.iptalN+=g.iptalN||0,a),{n:0,net:0,guests:0,ikram:0,iptalN:0});
 modal(`${mh(esc(ad))}<div class="stats"><div class="st big"><span>Ciro</span><b>${fmt(s.net)}</b></div><div class="st"><span>Hesap</span><b>${s.n}</b></div><div class="st"><span>Müşteri</span><b>${s.guests}</b></div><div class="st"><span>Ortalama hesap</span><b>${fmt(s.net/(s.n||1))}</b></div><div class="st"><span>Çalıştığı gün</span><b>${rows.length}</b></div><div class="st"><span>İkram</span><b>${fmt(s.ikram)}</b></div><div class="st"><span>İptal adedi</span><b>${s.iptalN}</b></div></div>
<h3>Gün gün</h3><div style="max-height:360px;overflow:auto"><table><thead><tr><th>Tarih</th><th class="r">Hesap</th><th class="r">Kişi</th><th class="r">Ciro</th></tr></thead><tbody>${rows.map(([d,g])=>`<tr><td class="nw">${trDs(d)}</td><td class="r">${g.n}</td><td class="r">${g.guests}</td><td class="r">${fmt(g.net)}</td></tr>`).join('')}</tbody></table></div>`,true)}

/* ---------- yönetim ---------- */
let AT='menu',LOGS=null;
function vAdmin(){let b='';
 if(AT==='menu'){const cats=[...new Set(AY.menu.map(p=>p.cat))];b=`<div class="row" style="margin-bottom:10px"><button class="pri" data-a="padd">+ Ürün ekle</button><button data-a="zam">Toplu fiyat güncelle</button></div>${cats.map(c=>`<h3>${esc(c)}</h3><table><tbody>${AY.menu.filter(p=>p.cat===c).map(p=>`<tr class="ck" data-pe="${p.id}"><td>${esc(p.name)}${p.on?'':' <span class="tag iptal">menüde yok</span>'}</td><td class="r"><b>${fmt(p.price)}</b></td></tr>`).join('')}</tbody></table>`).join('')}<p class="mut" style="margin-top:10px">Fiyat değişince eski hesaplar eski fiyatıyla kalır.</p>`}
 else if(AT==='staff')b=`${BASV.length?`<div class="card" style="border-color:var(--acc);margin-bottom:12px"><h3 style="margin-top:0">Onay bekleyen kayıtlar (${BASV.length})</h3>${BASV.map(x=>`<div class="row sp" style="padding:8px 0;border-bottom:1px dashed var(--line)"><span><b>${esc(x.ad)}</b><br><span class="mut">${esc(x.email)} · ${trDs(ds(new Date(x.t)))} ${hm(x.t)}</span></span><span class="row"><select data-br="${esc(x._id)}" style="width:auto">${Object.entries(ROLES).map(([k,v])=>`<option value="${k}" ${k==='garson'?'selected':''}>${v}</option>`).join('')}</select><button class="ok sm" data-bok="${esc(x._id)}">Onayla</button><button class="gh sm" data-bno="${esc(x._id)}">Reddet</button></span></div>`).join('')}</div>`:''}
<table><thead><tr><th>Ad</th><th>E-posta</th><th>Yetki</th><th>Durum</th></tr></thead><tbody>${PER.slice().sort((a,b)=>(b.aktif?1:0)-(a.aktif?1:0)).map(s=>`<tr class="ck" data-se="${esc(s._id)}"><td><b>${esc(s.ad)}</b></td><td class="mut">${esc(s.email)}</td><td>${ROLES[s.rol]}</td><td>${s.aktif?'<span class="tag nakit">Aktif</span>':'<span class="tag">Pasif</span>'}</td></tr>`).join('')}</tbody></table>
<p class="mut" style="margin-top:10px">Yeni garson uygulamayı açıp Google ya da e-postayla kayıt olur, burada onaylarsın. İşten ayrılanı "pasif" yap; eski raporlarda adı kalır.<br>Yetkiler: Garson: masa, sipariş, ödeme alma ve fiş (iptal/ikram sadece istek) · Mutfak: sadece mutfak ekranı · Kasa: ödeme, gün sonu, geçmiş · Yönetici: her şey, iptal/ikram onayı.</p>`;
 else if(AT==='tables')b=`<button class="pri" data-a="tadd" style="margin-bottom:10px">+ Masa ekle</button>${[...new Set(AY.tables.map(t=>t.area))].map(a=>`<h3>${esc(a)}</h3><div class="row">${AY.tables.filter(t=>t.area===a).map(t=>`<button class="sm gh" data-te="${t.id}">${esc(t.name)}</button>`).join('')}</div>`).join('')}`;
 else if(AT==='log'){if(!LOGS){LOGS='loading';DB.query('log',{orderBy:['t','desc'],limit:300}).then(a=>{LOGS=a;rr()}).catch(e=>{LOGS=null;ferr(e)})}b=LOGS==='loading'?'<p class="mut">Yükleniyor…</p>':`<div class="row sp"><p class="mut">Son 300 işlem. ${KEEP} günden eski kayıtlar silinir.</p><button class="gh sm" data-a="logr">Yenile</button></div><div class="scroll" style="margin-top:8px"><table class="stack"><thead><tr><th>Zaman</th><th>Kişi</th><th>İşlem</th><th>Ayrıntı</th></tr></thead><tbody>${(LOGS||[]).map(l=>`<tr><td class="nw">${trDs(ds(new Date(l.t)))} ${hms(l.t)}</td><td>${esc(l.by)}</td><td><b>${esc(l.a)}</b></td><td>${esc(l.d)}</td></tr>`).join('')||'<tr><td>Henüz işlem yok</td></tr>'}</tbody></table></div>`}
 else b=`<div class="g2"><div class="card"><h3 style="margin-top:0">Genel ayarlar</h3><label class="mut">Kafe adı (fişte görünür)</label><input id="sk" value="${esc(AY.kafeAdi)}"><label class="mut" style="display:block;margin-top:8px">Fişin altındaki yazı</label><input id="sf" value="${esc(AY.fisAlt||'')}">
<label class="row" style="margin-top:12px"><input type="checkbox" id="sg" ${AY.garsonOdeme!==false?'checked':''} style="width:22px;min-height:22px"> Garsonlar ödeme alabilsin</label><p class="mut">Garson nakit/kart alır, hesabı böler, kapatır ve fiş basar. İptal, ikram, indirim ve ödeme geri alma yine yöneticide.</p>
<label class="mut" style="display:block;margin-top:10px">Hesap kapanınca fiş</label><select id="so">${[['sor','Sor'],['oto','Otomatik yazdır'],['yok','Yazdırma']].map(x=>`<option value="${x[0]}" ${(AY.otoFis||'sor')===x[0]?'selected':''}>${x[1]}</option>`).join('')}</select><button class="pri w100" style="margin-top:12px" data-a="ssave">Kaydet</button></div>
${printerCard()}
<div class="card"><h3 style="margin-top:0">Kayıt saklama</h3><p>Hesaplar, günlük raporlar, kasa hareketleri ve işlem kaydı <b>${KEEP} gün</b> saklanır. Daha eskiler yönetici uygulaması açıldığında günde bir kez kendiliğinden silinir.</p><p class="mut" style="margin-top:6px">Son temizlik: ${AY.sonTemizlik?trDs(AY.sonTemizlik):'henüz yok'}</p><button class="gh w100" style="margin-top:10px" data-a="clean">Şimdi temizle</button></div>
<div class="card"><h3 style="margin-top:0">Yedek</h3><p class="mut">Seçili aralıktaki hesapları Excel'e yapıştırılabilir metin olarak kopyala.</p><div class="row" style="margin-top:8px"><input type="date" id="bf" value="${addDays(today(),-6)}" min="${minDate()}" max="${today()}" style="flex:1"><input type="date" id="bt" value="${today()}" min="${minDate()}" max="${today()}" style="flex:1"></div><button data-a="csv" class="w100" style="margin-top:8px">Hesapları kopyala (Excel için)</button>${FB?'':'<button class="bad w100" data-a="reset" style="margin-top:12px">Demo verilerini sıfırla</button>'}</div></div>`;
 return`<h2>Yönetim</h2><div class="tabs">${[['menu','Menü ve fiyatlar'],['staff','Personel'+badge(BASV.length)],['tables','Masalar'],['log','İşlem kaydı'],['set','Ayarlar ve yazıcı']].map(x=>`<button class="${AT===x[0]?'on':''}" data-at="${x[0]}">${x[1]}</button>`).join('')}</div>${b}`}
const saveAY=(patch,msg)=>DB.batch([{op:'merge',path:'ayarlar/genel',data:patch}]).then(()=>msg&&toast(msg));
function prodDlg(id){const p=id?AY.menu.find(x=>x.id===id):{cat:AY.menu[0]?AY.menu[0].cat:'',name:'',price:'',on:true};const cats=[...new Set(AY.menu.map(x=>x.cat))];
 const m=modal(`${mh(id?'Ürünü düzenle':'Yeni ürün')}<input id="pn" placeholder="Ürün adı" value="${esc(p.name)}"><input id="pc" list="cl" placeholder="Kategori" value="${esc(p.cat)}" style="margin-top:8px"><datalist id="cl">${cats.map(c=>`<option value="${esc(c)}">`).join('')}</datalist><input id="pp" inputmode="decimal" placeholder="Fiyat ₺" value="${p.price}" style="margin-top:8px"><label class="row" style="margin-top:10px"><input type="checkbox" id="po" ${p.on?'checked':''} style="width:22px;min-height:22px"> Menüde göster</label><button class="pri w100" style="margin-top:12px" data-ok>Kaydet</button>`);
 m.querySelector('[data-ok]').onclick=()=>{const n=m.querySelector('#pn').value.trim(),c=m.querySelector('#pc').value.trim(),pr=num(m.querySelector('#pp').value);if(!n||!c||!(pr>0)){toast('Bilgileri doldur');return}
  const menu=clone(AY.menu);if(id){const x=menu.find(z=>z.id===id);if(x.price!==pr)log('Fiyat değişti',`${x.name}: ${fmt(x.price)} → ${fmt(pr)}`);Object.assign(x,{name:n,cat:c,price:pr,on:m.querySelector('#po').checked})}else{menu.push({id:'p'+uid(),name:n,cat:c,price:pr,on:m.querySelector('#po').checked});log('Ürün eklendi',`${n} · ${fmt(pr)}`)}
  closeAll();saveAY({menu})}}
function zamDlg(){const m=modal(`${mh('Toplu fiyat güncelle')}<p class="mut">Bütün ürünlere yüzde zam ya da indirim uygular, 5 ₺'ye yuvarlar.</p><input id="zp" inputmode="decimal" placeholder="Yüzde (ör. 10 ya da -5)" style="margin-top:8px"><button class="pri w100" style="margin-top:12px" data-ok>Uygula</button>`);
 m.querySelector('[data-ok]').onclick=()=>{const z=num(m.querySelector('#zp').value);if(!z){toast('Yüzde gir');return}const menu=clone(AY.menu);menu.forEach(p=>p.price=Math.max(5,Math.round(p.price*(1+z/100)/5)*5));log('Toplu fiyat',`%${z}`);closeAll();saveAY({menu},'Fiyatlar güncellendi')}}
function staffDlg(id){const s=PER.find(x=>x._id===id);if(!s)return;const self=id===ME.uid;
 const m=modal(`${mh(esc(s.ad))}<p class="mut">${esc(s.email)}</p><label class="mut" style="display:block;margin-top:10px">Ad</label><input id="sn" value="${esc(s.ad)}"><label class="mut" style="display:block;margin-top:8px">Yetki</label><select id="sr" ${self?'disabled':''}>${Object.entries(ROLES).map(([k,v])=>`<option value="${k}" ${s.rol===k?'selected':''}>${v}</option>`).join('')}</select><label class="row" style="margin-top:10px"><input type="checkbox" id="sa" ${s.aktif?'checked':''} ${self?'disabled':''} style="width:22px;min-height:22px"> Aktif çalışıyor</label><button class="pri w100" style="margin-top:12px" data-ok>Kaydet</button>`);
 m.querySelector('[data-ok]').onclick=()=>{const n=m.querySelector('#sn').value.trim()||s.ad;const d={ad:n};if(!self){d.rol=m.querySelector('#sr').value;d.aktif=m.querySelector('#sa').checked}DB.batch([{op:'merge',path:'personel/'+id,data:d}]);log('Personel düzenlendi',`${n} · ${ROLES[d.rol||s.rol]}${d.aktif===false?' · pasif':''}`);closeAll()}}
function tableDlg(id){const t=id?AY.tables.find(x=>x.id===id):{name:'',area:''};const m=modal(`${mh(id?'Masayı düzenle':'Yeni masa')}<input id="tn" placeholder="Masa adı (ör. Salon 9)" value="${esc(t.name)}"><input id="ta" list="al" placeholder="Bölüm (ör. Salon)" value="${esc(t.area)}" style="margin-top:8px"><datalist id="al">${[...new Set(AY.tables.map(x=>x.area))].map(a=>`<option value="${esc(a)}">`).join('')}</datalist><div class="row" style="margin-top:12px"><button class="pri" style="flex:1" data-ok>Kaydet</button>${id?'<button class="bad" data-del>Sil</button>':''}</div>`);
 m.onclick=e=>{const b=e.target.closest('[data-ok],[data-del]');if(!b)return;const tables=clone(AY.tables);if('del' in b.dataset){if(ACIK[id]){toast('Açık hesabı olan masa silinemez');return}closeAll();saveAY({tables:tables.filter(x=>x.id!==id)});return}
  const n=m.querySelector('#tn').value.trim(),a=m.querySelector('#ta').value.trim();if(!n||!a){toast('Ad ve bölüm gir');return}if(id)Object.assign(tables.find(x=>x.id===id),{name:n,area:a});else tables.push({id:'m'+uid(),name:n,area:a});log(id?'Masa düzenlendi':'Masa eklendi',n);closeAll();saveAY({tables})}}
async function approve(id,ok){const b=BASV.find(x=>x._id===id);if(!b)return;if(ok){const rol=(document.querySelector(`[data-br="${CSS.escape(id)}"]`)||{}).value||'garson';await DB.batch([{op:'set',path:'personel/'+id,data:{ad:b.ad,email:b.email,rol,aktif:true,t:Date.now()}},{op:'del',path:'basvurular/'+id}]);log('Personel onaylandı',`${b.ad} · ${ROLES[rol]}`);toast(b.ad+' onaylandı')}else{await DB.batch([{op:'del',path:'basvurular/'+id}]);log('Kayıt reddedildi',b.email)}}
async function cleanup(force){if(!isY()||!AY)return;if(!force&&AY.sonTemizlik===today())return;const cut=addDays(today(),-KEEP+1);let n=0;
 try{for(const c of['hesaplar','gunler','kasa','log']){for(let k=0;k<5;k++){const a=await DB.query(c,{where:[['gun','<',cut]],limit:400,virtual:false});if(!a.length)break;await DB.batch(a.map(d=>({op:'del',path:c+'/'+d._id})));n+=a.length;if(a.length<400)break}}
  await saveAY({sonTemizlik:today()});if(force)toast(n?`${n} eski kayıt silindi`:'Silinecek eski kayıt yok')}catch(e){ferr(e)}}
async function csvRange(){const f=$('#bf').value,t=$('#bt').value;if(!f||!t||f>t){toast('Tarihleri kontrol et');return}toast('Hazırlanıyor…');const os=(await DB.query('hesaplar',{where:[['gun','>=',f],['gun','<=',t]]})).sort((a,b)=>a.closedAt-b.closedAt);
 const rows=[['Tarih','No','Açılış','Kapanış','Masa','Garson','Kişi','Ürünler','İndirim','Tutar','Nakit','Kart','Bölünmüş']];for(const o of os){const x=tot(o);rows.push([o.gun,o.no,hms(o.openedAt),hms(o.closedAt),o.tableName,o.waiterName,o.guests,o.items.filter(i=>i.st==='ok').map(i=>i.qty+'x '+i.name).join(', '),x.disc,x.net,x.nakit,x.kart,o.pays.length>1?'Evet':'Hayır'])}
 copy(rows.map(r=>r.map(c=>typeof c==='number'?String(c).replace('.',','):String(c).replace(/\t/g,' ')).join('\t')).join('\n'),os.length+' hesap kopyalandı')}
function copy(t,msg){try{navigator.clipboard.writeText(t).then(()=>toast(msg||'Kopyalandı'),()=>toast('Kopyalanamadı'))}catch(e){toast('Kopyalanamadı')}}

/* ---------- kurulum rehberi ---------- */
function rulesText(){return`rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signed() { return request.auth != null; }
    function patron() { return signed() && request.auth.token.email == '${PATRON||'patron@gmail.com'}'; }
    function me() { return get(/databases/$(database)/documents/personel/$(request.auth.uid)).data; }
    function staff() { return patron() || (signed() && exists(/databases/$(database)/documents/personel/$(request.auth.uid)) && me().aktif == true); }
    function admin() { return patron() || (staff() && me().rol == 'yonetici'); }
    function kasa() { return admin() || (staff() && me().rol == 'kasa'); }

    match /personel/{uid} {
      allow read: if staff() || (signed() && request.auth.uid == uid);
      allow write: if admin();
    }
    match /basvurular/{uid} {
      allow create, read: if signed() && request.auth.uid == uid;
      allow read, delete: if admin();
    }
    match /ayarlar/{id} { allow read: if staff(); allow write: if admin(); }
    match /acik/{id}    { allow read, write: if staff(); }
    match /mutfak/{id}  { allow read, write: if staff(); }
    match /gunler/{id}  { allow read, create, update: if staff(); allow delete: if admin(); }
    match /hesaplar/{id} { allow read: if kasa(); allow create: if staff(); allow delete: if admin(); }
    match /kasa/{id}    { allow read, create: if kasa(); allow delete: if admin(); }
    match /log/{id}     { allow create: if staff(); allow read, delete: if admin(); }
  }
}`}
function kurulum(){return`<details class="card" style="margin-top:18px;text-align:left"><summary>Kurulum rehberi (Firebase + GitHub Pages)</summary>
<ol class="steps"><li><b>Firebase projesi:</b> console.firebase.google.com › Proje ekle. Ücretsiz Spark planı yeter.</li>
<li><b>Giriş yöntemleri:</b> Authentication › Sign-in method › <b>Google</b> ve <b>Email/Password</b>'ü aç.</li>
<li><b>Veritabanı:</b> Firestore Database › Create database › bölge <b>eur3 (Europe)</b> › production mode.</li>
<li><b>Güvenlik kuralları:</b> Firestore › Rules sekmesine aşağıdaki metni yapıştır, patron e-postasını kontrol et, Publish.</li>
<li><b>Web uygulaması:</b> Proje ayarları › Uygulamalarım › Web (&lt;/&gt;) › çıkan <code>firebaseConfig</code> değerlerini <b>config.js</b> dosyasına yapıştır. Aynı dosyada <code>patronEmail</code>'i patronun Google adresi yap.</li>
<li><b>Yayınla:</b> Dosyaları GitHub'da bir depoya yükle › Settings › Pages › main branch. Adres: <code>kullaniciadi.github.io/depo</code></li>
<li><b>Alan adını yetkilendir:</b> Firebase › Authentication › Settings › Authorized domains › <code>kullaniciadi.github.io</code> ekle.</li>
<li><b>Telefonlara kur:</b> Patron/kasa <code>…/yonetim.html</code>, garsonlar <code>…/garson.html</code> açar. Android Chrome: ⋮ › Ana ekrana ekle. iPhone Safari: Paylaş › Ana Ekrana Ekle.</li>
<li><b>İlk giriş:</b> Önce patron yönetim uygulamasına kendi Google adresiyle girer, otomatik yönetici olur. Garsonlar kayıt olur, patron Yönetim › Personel'den onaylar.</li></ol>
<div class="row sp" style="margin-top:12px"><b>Firestore güvenlik kuralları</b><button class="gh sm" data-a="copyrules">Kopyala</button></div><pre class="code">${esc(rulesText())}</pre></details>`}

/* ================= OLAYLAR ================= */
document.addEventListener('submit',e=>{if(e.target.id==='ef'){e.preventDefault();AUTH.email($('#em').value,$('#ep').value,false)}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-a],[data-go],[data-app],[data-new],[data-open],[data-add],[data-cat],[data-item],[data-pitem],[data-kh],[data-kt],[data-det],[data-hd],[data-hq],[data-rp],[data-rt],[data-wd],[data-at],[data-pe],[data-se],[data-te],[data-bok],[data-bno],[data-pw]');if(!b)return;
 if(b.closest('.mbg'))return;const D=b.dataset;
 if(D.app!=null){if(FIXED)return;location.hash=D.app;return}
 if(D.go)return go(D.go);
 if(D.new)return newOrderDlg(D.new);
 if(D.open)return go('adisyon',D.open);
 if(D.add)return addPend(D.add);
 if(D.cat){cat=D.cat;q='';return render()}
 if(D.item)return itemDlg(D.item);
 if(D.pitem)return pitemDlg(D.pitem);
 if(D.kh)return DB.batch([{op:'merge',path:'mutfak/'+D.kh,data:{durum:'hazir',ht:Date.now()}}]);
 if(D.kt)return DB.batch([{op:'del',path:'mutfak/'+D.kt}]);
 if(D.det)return detDlg(D.det);
 if(D.hd){const n=addDays(H.d,+D.hd);if(n<=today()&&n>=minDate()){H.d=n;render()}return}
 if(D.hq){H.d=addDays(today(),+D.hq);return render()}
 if(D.rp){RP.p=D.rp;return render()}
 if(D.rt){RP.tab=D.rt;return render()}
 if(D.wd)return waiterDlg(D.wd,view==='gunsonu'?(TODAY?[TODAY]:[]):RP.days||[]);
 if(D.at){AT=D.at;if(AT==='log')LOGS=null;return render()}
 if(D.pe)return prodDlg(D.pe);
 if(D.se)return staffDlg(D.se);
 if(D.te)return tableDlg(D.te);
 if(D.bok)return approve(D.bok,true);
 if(D.bno)return approve(D.bno,false);
 if(D.pw){PR.w=+D.pw;lsSet('kafe_fis_w',D.pw);return render()}
 const o=ACIK[arg];
 switch(D.a){
 case'google':return AUTH.google();
 case'ereg':return AUTH.email($('#em').value,$('#ep').value,true,$('#en').value.trim());
 case'ereset':{const m=$('#em').value;if(!m){toast('Önce e-postanı yaz');return}return AUTH.reset(m)}
 case'out':return confirmDlg('Çıkış yapılsın mı?','','Çıkış yap',()=>{PEND={};AUTH.out()});
 case'send':return sendKit(arg);
 case'pay':return payDlg();
 case'bill':return mutO(arg,x=>{x.hesapIste=x.hesapIste?0:Date.now();return true}).then(()=>toast(o.hesapIste?'Hesap isteği geri alındı':'Kasaya hesap isteği gitti'));
 case'manual':return manualDlg((n,p,qq)=>addPend(null,{name:n,price:p,qty:qq}));
 case'disc':return discDlg();
 case'move':return moveDlg(false);
 case'merge':return moveDlg(true);
 case'guests':{const m=modal(`${mh('Kişi sayısı')}<div class="row">${[1,2,3,4,5,6,7,8,10,12].map(n=>`<button data-gn="${n}" class="${n===o.guests?'pri':''}" style="width:52px">${n}</button>`).join('')}</div>`);m.onclick=e=>{const x=e.target.closest('[data-gn]');if(!x)return;closeAll();mutO(arg,z=>{z.ev.push({t:Date.now(),by:ME.ad,x:`Kişi sayısı ${z.guests} → ${x.dataset.gn}`});z.guests=+x.dataset.gn;return true})};return}
 case'fis':return printFis(o,false,false);
 case'cancelT':return confirmDlg('Masa kapatılsın mı?','Bu masada ürün yok.','Masayı kapat',async()=>{PEND[arg]=[];await DB.batch([{op:'del',path:'acik/'+arg}]);log('Boş masa kapatıldı',o.tableName);go('masalar')},'bad');
 case'talepler':return talepDlg();
 case'tz':{const k='tz'+uid();createOrder(k,'Tezgah '+hm(Date.now()),'Tezgah','tezgah',1,{id:ME.uid,ad:ME.ad}).then(ok=>ok&&go('adisyon',k));return}
 case'msale':return msaleDlg();
 case'cash-gider':return cashDlg('gider');
 case'cash-giris':return cashDlg('giris');
 case'yazici':{modal(`${mh('Yazıcı')}<div id="pc">${printerCard()}</div>`);return}
 case'closeday':return closeDay();
 case'zfis':{const l=zLines();if(PR.ch)return btPrint(l).catch(()=>htmlPrint(l));const m=modal(`${mh('Gün sonu fişi')}<div class="fis">${esc(l.join('\n'))}</div><button class="pri w100" style="margin-top:10px" data-z>Yazdır</button>`);m.querySelector('[data-z]').onclick=()=>htmlPrint(l);return}
 case'rall':RALL=!RALL;return render();
 case'bt':return btConnect();
 case'ptest':{const l=['DENEME FİŞİ',(AY?AY.kafeAdi:''),trDs(today())+' '+hm(Date.now()),'-'.repeat(PR.w),'Türkçe: çğıöşü ÇĞİÖŞÜ','1234567890'.repeat(Math.ceil(PR.w/10)).slice(0,PR.w)];if(PR.ch)return btPrint(l).then(()=>toast('Gönderildi'),er=>toast(er.message));return htmlPrint(l)}
 case'padd':return prodDlg(null);
 case'zam':return zamDlg();
 case'tadd':return tableDlg(null);
 case'logr':LOGS=null;return render();
 case'ssave':return saveAY({kafeAdi:$('#sk').value.trim()||'Kafe',fisAlt:$('#sf').value.trim(),garsonOdeme:$('#sg').checked,otoFis:$('#so').value},'Ayarlar kaydedildi');
 case'clean':return confirmDlg('Eski kayıtlar silinsin mi?',`${KEEP} günden eski bütün kayıtlar kalıcı olarak silinir.`,'Temizle',()=>cleanup(true),'bad');
 case'csv':return csvRange();
 case'copyrules':return copy(rulesText(),'Kurallar kopyalandı');
 case'reset':return confirmDlg('Demo sıfırlansın mı?','Bu cihazdaki demo verileri silinir.','Sıfırla',()=>{try{localStorage.removeItem(DK);sessionStorage.removeItem('kafe_demo_user')}catch(e){}gcache.clear();scache.clear();dload();bc&&bc.postMessage(1);onUser(null)},'bad');
 }});
document.addEventListener('click',e=>{const b=e.target.closest('.mbg [data-a="bt"],.mbg [data-a="ptest"],.mbg [data-pw]');if(!b)return;const D=b.dataset;
 if(D.pw){PR.w=+D.pw;lsSet('kafe_fis_w',D.pw)}else if(D.a==='bt')btConnect().then(()=>{const p=$('#pc');if(p)p.innerHTML=printerCard()});else{const l=['DENEME FİŞİ','-'.repeat(PR.w),'Türkçe: çğıöşü'];PR.ch?btPrint(l).catch(er=>toast(er.message)):htmlPrint(l)}
 const p=$('#pc');if(p)p.innerHTML=printerCard()});
document.addEventListener('input',e=>{const id=e.target.id;
 if(id==='q'){q=e.target.value;render()}else if(id==='hs'){H.q=e.target.value;render()}
 else if(id==='cnt'){const v=num(e.target.value),s=aggDays(TODAY?[TODAY]:[]),exp=r2(s.nakit+KASA.reduce((x,y)=>x+(y.type==='giris'?y.amount:-y.amount),0));$('#fark').textContent=isNaN(v)?'':`Fark: ${fmt(v-exp)} ${v-exp<0?'(eksik)':v-exp>0?'(fazla)':'(tam)'}`}});
document.addEventListener('change',e=>{const id=e.target.id;
 if(id==='hdate'&&e.target.value){const v=e.target.value;H.d=v<minDate()?minDate():v>today()?today():v;render()}
 else if(id==='hw'){H.w=e.target.value;render()}else if(id==='hp'){H.p=e.target.value;render()}
 else if(id==='rf'||id==='rt'){RP.f=$('#rf').value;RP.t=$('#rt').value;if(RP.f>RP.t)RP.t=RP.f;render()}});
addEventListener('online',()=>render());addEventListener('offline',()=>render());
addEventListener('hashchange',()=>{if(FIXED)return;const a=appFromHash()||'secim';if(a!==APP){APP=a;view='masalar';closeAll();render()}});
addEventListener('beforeunload',e=>{if(Object.values(PEND).some(a=>a.length)){e.preventDefault();e.returnValue=''}});

/* ================= BAŞLAT ================= */
async function start(){
 if(FB){try{const v='10.12.2',b=`https://www.gstatic.com/firebasejs/${v}/`;const[A,F,U]=await Promise.all([import(b+'firebase-app.js'),import(b+'firebase-firestore.js'),import(b+'firebase-auth.js')]);
  fs=F;fa=U;FAPP=A.initializeApp(CFG.firebase);try{fdb=F.initializeFirestore(FAPP,{localCache:F.persistentLocalCache({tabManager:F.persistentMultipleTabManager()})})}catch(e){fdb=F.getFirestore(FAPP)}fauth=U.getAuth(FAPP);
  try{await U.getRedirectResult(fauth)}catch(e){if(e.code)toast(authMsg(e))}}
  catch(e){console.error(e);$('#app').innerHTML='<div class="login"><h1>Bağlanılamadı</h1><p>Firebase yüklenemedi. İnternet bağlantısını ve config.js ayarlarını kontrol et.</p></div>';return}}
 else dload();
 render();AUTH.onChange(u=>onUser(u))}
start();
}
