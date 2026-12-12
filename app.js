// Tube Cho Bé — phần chính: tiện ích, đăng nhập/đồng bộ, tải video YouTube, giao diện xem.
// Cấu hình (API key, Firebase) nằm ở config.js.
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=localStorage.getItem('bx_'+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem('bx_'+k,JSON.stringify(v))}catch(e){}}};

// Danh mục kênh: đọc từ file channels.json (cùng thư mục); nếu không có thì dùng khối <script id="cfg"> trong trang
let CFG={channels:[]};
const okId=id=>/^UC[\w-]{22}$/.test(id||'');
const setCfg=j=>{if(!j||typeof j!=='object')return false;CFG={channels:(Array.isArray(j.channels)?j.channels:[]).filter(c=>c&&okId(c.id))
  .map(c=>({id:c.id,name:String(c.name||c.id),img:String(c.img||''),group:String(c.group||''),desc:String(c.desc||''),default:!!c.default}))};return true};
try{setCfg(JSON.parse(document.getElementById('cfg').textContent))}catch(e){}
const cfgP=fetch('channels.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(setCfg).catch(()=>false);
const KEY=()=>YT_API_KEY;
function applyDefaults(){ // kênh mặc định: thêm 1 lần; nếu bố mẹ đã xoá thì không tự thêm lại
  const seen=new Set(store.get('seenDef',[]));let add=false;
  for(const c of CFG.channels)if(c.default&&!seen.has(c.id)){seen.add(c.id);if(!S.channels.some(x=>x.id===c.id)){S.channels.push({id:c.id,name:c.name,img:c.img});add=true}}
  store.set('seenDef',[...seen]);if(add){if(S.updated)S.updated=Date.now();writeLocal()}
}
// ===========================================================================
const sha=async s=>{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('bexem:'+s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')};
let S={pinH:store.get('pinH',null),channels:store.get('channels',[]),extra:store.get('extra',[]),updated:store.get('updated',0)};
let cache=store.get('cache',{});
let cur=S.channels[0]?.id||null, list=[], idx=0, player=null, ytReady=false, tick=null;
const writeLocal=()=>{store.set('pinH',S.pinH);store.set('channels',S.channels);store.set('extra',S.extra);store.set('updated',S.updated)};
const save=()=>{S.updated=Date.now();writeLocal();push()};
const checkPin=async v=>S.pinH===await sha(v);
// chuyển PIN cũ (bản trước lưu dạng số) sang dạng mã hoá
(async()=>{const old=store.get('pin',null);if(old&&!S.pinH){S.pinH=await sha(old);writeLocal()}try{localStorage.removeItem('bx_pin')}catch(e){}})();

// ---- Đăng nhập Google qua Firebase Auth, dữ liệu mỗi người lưu ở Firestore: users/{uid} ----
const FBV='13.3.0',onFbHost=/\.(web\.app|firebaseapp\.com)$/.test(location.hostname);
const fbOn=()=>!!(FIREBASE_CONFIG.apiKey&&FIREBASE_CONFIG.projectId);
let fb=null,fbUser=null,unsub=null,syncMsg='',authReady=false;
async function fbInit(){
  if(fb||!fbOn())return fb;
  let A,Au,F,mod;
  try{const base=`https://www.gstatic.com/firebasejs/${FBV}/`; // nguồn chính của Google
    [A,Au,F]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-firestore.js')]);mod=n=>import(base+'firebase-'+n+'.js')}
  catch(e){const base=`https://cdn.jsdelivr.net/npm/firebase@${FBV}/`; // nguồn dự phòng
    [A,Au,F]=await Promise.all([import(base+'app/+esm'),import(base+'auth/+esm'),import(base+'firestore/+esm')]);mod=n=>import(base+n+'/+esm')}
  const cfg={...FIREBASE_CONFIG};if(onFbHost)cfg.authDomain=location.hostname; // chạy trên Firebase Hosting: đăng nhập kiểu chuyển trang ổn định hơn
  const app=A.initializeApp(cfg);
  fb={app,mod,Au,F,auth:Au.getAuth(app),db:F.getFirestore(app)};fb.auth.languageCode='vi';
  return fb;
}
const G={
  cid:()=>fbOn(),
  tok:()=>!!fbUser,
  email:()=>fbUser?.email||'',
  async login(){
    await fbInit();const p=new fb.Au.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
    store.set('pendingLogin',1);
    if(onFbHost)return fb.Au.signInWithRedirect(fb.auth,p);
    try{await fb.Au.signInWithPopup(fb.auth,p)}
    catch(e){
      if(['auth/popup-blocked','auth/operation-not-supported-in-this-environment','auth/web-storage-unsupported'].includes(e.code))return fb.Au.signInWithRedirect(fb.auth,p);
      store.set('pendingLogin',0);
      if(e.code==='auth/popup-closed-by-user'||e.code==='auth/cancelled-popup-request')return;
      throw e;
    }
  },
  async logout(){if(unsub){unsub();unsub=null}track('logout');if(an)an.props({signed_in:'no'});if(fb)await fb.Au.signOut(fb.auth)}
};
const pack=()=>({v:3,pinH:S.pinH||null,channels:S.channels,extra:S.extra,updated:S.updated||Date.now()});
const ref=()=>fb.F.doc(fb.db,'users',fbUser.uid);
function applyRemote(r){
  S.pinH=r.pinH||S.pinH;if(Array.isArray(r.channels))S.channels=r.channels;if(Array.isArray(r.extra))S.extra=r.extra;
  S.updated=r.updated||Date.now();writeLocal();
}
async function push(){if(!fbUser)return;
  try{await fb.F.setDoc(ref(),{...pack(),email:fbUser.email||''});syncMsg='Đã đồng bộ lúc '+new Date().toLocaleTimeString('vi-VN')}
  catch(e){syncMsg='Chưa đồng bộ: '+(e.code||e.message)}}
async function sync(){ // đổi tài khoản thì lấy dữ liệu của tài khoản đó; cùng tài khoản thì bản mới hơn thắng
  if(!fbUser)return false;
  try{
    const s=await fb.F.getDoc(ref()),r=s.exists()?s.data():null,same=store.get('uid','')===fbUser.uid;
    if(r&&(!same||(r.updated||0)>=(S.updated||0)||!S.channels.length)){applyRemote(r);syncMsg='Đã tải cài đặt từ tài khoản'}
    else{await push();syncMsg='Đã lưu cài đặt lên tài khoản'}
    store.set('uid',fbUser.uid);
    if(!unsub)unsub=fb.F.onSnapshot(ref(),d=>{ // cập nhật ngay khi máy khác thay đổi
      if(d.metadata.hasPendingWrites||!d.exists())return;const x=d.data();
      if((x.updated||0)>(S.updated||0)){applyRemote(x);if($('#sheet').classList.contains('hide'))render()}
    });
    return true;
  }catch(e){syncMsg='Lỗi đồng bộ: '+(e.code||e.message);return false}
}
// góp ý: mã máy ngẫu nhiên + ngày (theo UTC, khớp với Rules)
const devId=()=>{let d=store.get('dev','');if(!/^[a-z0-9]{20}$/.test(d)){d=Array.from(crypto.getRandomValues(new Uint8Array(20)),x=>'abcdefghijklmnopqrstuvwxyz0123456789'[x%36]).join('');store.set('dev',d)}return d};
const fbDay=()=>Math.floor(Date.now()/86400000);
const sentToday=force=>force||store.get('fbDay',-1)===fbDay();
const nextFbTime=()=>{const t=new Date((fbDay()+1)*86400000);return t.toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})+(t.getDate()!==new Date().getDate()?' ngày mai':' hôm nay')};
async function sendFeedback({type,msg,contact}){
  await fbInit();if(!fb)throw new Error('Chưa cấu hình Firebase');if(!fbUser)throw new Error('Cần đăng nhập để gửi góp ý');
  const dev=devId(),day=fbDay(),data={dev,day,type,msg:msg.slice(0,1000),contact:contact.slice(0,200),ua:navigator.userAgent.slice(0,300),at:fb.F.serverTimestamp()};
  data.uid=fbUser.uid;data.email=fbUser.email||'';
  await fb.F.setDoc(fb.F.doc(fb.db,'feedback',dev+'_'+day),data);
  store.set('fbDay',day);
}
// ---- Thống kê (Firebase Analytics / Google Analytics 4) ----
// App cho trẻ em: tắt Google signals và cá nhân hoá quảng cáo; không gửi email, tên hay nội dung cá nhân.
let an=null;const anQ=[];
function track(name,params){try{if(an)an.log(an.inst,name,params||{});else if(anQ.length<60)anQ.push([name,params])}catch(e){}}
async function initAnalytics(){
  if(an||!fb||!FIREBASE_CONFIG.measurementId)return;
  try{
    const M=await fb.mod('analytics');if(!(await M.isSupported()))return;
    const inst=M.initializeAnalytics(fb.app,{config:{allow_google_signals:false,allow_ad_personalization_signals:false}});
    an={inst,log:M.logEvent,props:p=>M.setUserProperties(inst,p)};
    an.props({display_mode:isStandalone()?'standalone':'browser',platform:isIOS?'ios':isAndroid?'android':'other',signed_in:fbUser?'yes':'no',app_version:typeof APP_VERSION==='string'?APP_VERSION:'',channel_count:String(S.channels.length)});
    anQ.splice(0).forEach(([n,p])=>track(n,p));
  }catch(e){}
}
async function startAuth(){
  if(!fbOn())return;
  try{
    await fbInit();initAnalytics();
    if(onFbHost)await fb.Au.getRedirectResult(fb.auth).catch(e=>{syncMsg='Đăng nhập lỗi: '+(e.code||e.message)});
    fb.Au.onAuthStateChanged(fb.auth,async u=>{
      fbUser=u;authReady=true;
      if(!u){if(unsub){unsub();unsub=null}refreshMini();return}
      await sync();render();
      if(an)an.props({signed_in:'yes'});
      if(store.get('pendingLogin',0)){store.set('pendingLogin',0);track('login',{method:'google'});S.pinH?askPin():setPin()} // vừa đăng nhập: mở phần bố mẹ (vẫn cần PIN)
      else if(!$('#sheet').classList.contains('hide')&&$('#acct'))refreshMini();
      else if(!$('#sheet').classList.contains('hide')&&typeof ptab!=='undefined'&&ptab==='acc')settings();
    });
  }catch(e){authReady=true;refreshMini();syncMsg='Không tải được Firebase (kiểm tra mạng, trình chặn quảng cáo, hoặc phải mở app bằng link github.io): '+e.message}
}

const thumb=id=>`https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
const fmt=t=>{t=Math.max(0,Math.floor(t||0));const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0')};
const ago=d=>{if(!d)return '';const s=(Date.now()-new Date(d))/1e3;for(const [n,l] of [[31536000,'năm'],[2592000,'tháng'],[604800,'tuần'],[86400,'ngày'],[3600,'giờ'],[60,'phút']])if(s>=n)return Math.floor(s/n)+' '+l+' trước';return 'Vừa xong'};
const chOf=id=>S.channels.find(c=>c.id===id)||{id,name:''};
const avatar=(c,sz)=>{if(c.img)return `<img class="av" src="${esc(c.img)}" width="${sz}" height="${sz}" alt="">`;
  let h=0;for(const ch of c.id||'')h=(h*31+ch.charCodeAt(0))%360;
  return `<i class="av" style="width:${sz}px;height:${sz}px;background:hsl(${h} 55% 50%);font-size:${sz*.45}px;font-style:normal">${esc((c.name||'?').trim()[0]||'?')}</i>`};

const tagS=document.createElement('script');tagS.src='https://www.youtube.com/iframe_api';document.body.appendChild(tagS);
const ytWait=new Promise(r=>{window.onYouTubeIframeAPIReady=()=>{ytReady=true;r()}});
// ---- channel parsing ----
function parseInput(v){
  v=v.trim();
  let m=v.match(/(UC[\w-]{22})/); if(m) return {id:m[1]};
  m=v.match(/@([\w.\-]+)/); if(m) return {handle:m[1]};
  return null;
}
async function api(path){
  const r=await fetch('https://www.googleapis.com/youtube/v3/'+path+'&key='+encodeURIComponent(KEY()));
  const j=await r.json();
  if(j.error){const e=new Error(String(j.error.message||'Lỗi YouTube API').replace(/<[^>]*>/g,''));e.status=j.error.code;e.reason=j.error.errors?.[0]?.reason||'';throw e}
  return j;
}
// Video mới nhất của 1 kênh. Kênh tự động (vd "… - Topic") không có danh sách tải lên → tìm video theo kênh thay thế.
const notFound=e=>e.status===404||/notFound/i.test(e.reason||'');
const okVid=t=>t&&t!=='Private video'&&t!=='Deleted video';
async function channelVideos(cid,max,pages){
  const v=[];let tok='';
  try{
    for(let p=0;p<(pages||1);p++){
      const j=await api(`playlistItems?part=snippet&maxResults=${max}&playlistId=UU${cid.slice(2)}${tok?'&pageToken='+tok:''}`);
      for(const it of j.items||[]){const id=it.snippet?.resourceId?.videoId;if(id&&okVid(it.snippet.title))v.push({id,t:it.snippet.title,d:it.snippet.publishedAt||''})}
      if(!j.nextPageToken)break;tok=j.nextPageToken;
    }
    if(v.length)return v;
  }catch(e){if(!notFound(e))throw e}
  const j=await api(`search?part=snippet&type=video&order=date&safeSearch=strict&maxResults=${Math.min(max,50)}&channelId=${cid}`);
  return (j.items||[]).map(it=>({id:it.id?.videoId,t:it.snippet?.title||'',d:it.snippet?.publishedAt||''})).filter(x=>x.id);
}
async function resolveChannel(inp,name){
  if(KEY()){
    const q=inp.id?'id='+inp.id:'forHandle=@'+encodeURIComponent(inp.handle);
    const j=await api('channels?part=snippet&'+q);
    const it=j.items&&j.items[0]; if(!it) throw new Error('Không tìm thấy kênh');
    return {id:it.id,name:name||it.snippet.title,img:it.snippet.thumbnails?.default?.url||''};
  }
  if(!inp.id) throw new Error('Không có API key nên cần ID kênh dạng UC… (hoặc link /channel/UC…)');
  return {id:inp.id,name:name||'Kênh '+(S.channels.length+1),img:''};
}

// ---- load videos of a channel ----
async function loadVideos(ch,force){
  const c=cache[ch.id];
  if(!force&&c&&Date.now()-c.t<3600e3) return c.v;
  const pl='UU'+ch.id.slice(2);
  let v=[];
  if(KEY()){
    v=await channelVideos(ch.id,50,4); // tối đa 200 video/kênh để trộn được đa dạng
  } else {
    await ytWait;
    v=await new Promise(res=>{
      const d=document.createElement('div');$('#hidden').appendChild(d);
      let done=false,tries=0;
      const fin=ids=>{if(done)return;done=true;try{p.destroy()}catch(e){}res((ids||[]).map(id=>({id,t:''})))};
      const p=new YT.Player(d,{width:200,height:120,playerVars:{listType:'playlist',list:pl,autoplay:0},
        events:{onReady:()=>{const iv=setInterval(()=>{const ids=p.getPlaylist&&p.getPlaylist();if((ids&&ids.length)||++tries>25){clearInterval(iv);fin(ids)}},200)},onError:()=>fin([])}});
      setTimeout(()=>fin([]),9000);
    });
    fillTitles(ch.id,v);
  }
  cache[ch.id]={t:Date.now(),v};store.set('cache',cache);
  return v;
}
async function fillTitles(cid,v){
  for(const x of v.slice(0,40)){
    if(x.t) continue;
    try{const r=await fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+x.id));
      const j=await r.json();x.t=j.title||'';
      document.querySelectorAll(`[data-v="${x.id}"] .vt`).forEach(el=>el.textContent=x.t);
    }catch(e){return}
  }
  store.set('cache',cache);
}


// ---- giao diện kiểu YouTube ----
let tab='home',filter='all',feed=[],queue=[],nowV=null,hideT=null;
async function vidsOf(c,force){const v=await loadVideos(c,force);v.forEach(x=>x.c=c.id);return v}
// trộn ngẫu nhiên có "hạt giống": danh sách giữ nguyên khi cuộn/quay lại, chỉ đổi khi bấm Trộn hoặc mở lại app
let shSeed=(Math.random()*2**32)>>>0;
function shuffled(arr,seed){
  let s=seed>>>0;const rnd=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};
  const a=[...arr];for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  for(let i=1;i<a.length;i++)if(a[i].c===a[i-1].c){const k=a.findIndex((x,j)=>j>i&&x.c!==a[i-1].c);if(k>0)[a[i],a[k]]=[a[k],a[i]]} // tránh 2 video liền nhau cùng kênh
  return a;
}
async function buildFeed(force){
  if(filter==='all'){
    const arrs=[];for(const c of S.channels){try{arrs.push(await vidsOf(c,force))}catch(e){arrs.push([])}}
    feed=shuffled(arrs.flat(),shSeed);
  } else feed=await vidsOf(chOf(filter),force); // trong 1 kênh: mới nhất trước
}
const card=x=>{const c=chOf(x.c);return `<button class="card" data-v="${esc(x.id)}"><div class="th"><img loading="lazy" src="${thumb(x.id)}" alt="">${pgBar(x.id)}</div>
  <div class="meta">${avatar(c,36)}<div><div class="vt">${esc(x.t)}</div><div class="sub">${esc(c.name)}${x.d?' · '+ago(x.d):''}</div></div></div></button>`};
const skel=()=>`<div class="feed">${'<div class="card sk"><div class="th"></div><div class="meta"><i class="av" style="width:36px;height:36px;background:var(--chip)"></i><div style="flex:1"><div class="vt"></div></div></div></div>'.repeat(4)}</div>`;
function renderChips(){
  const ch=$('#chips');ch.classList.toggle('hide',tab!=='home'||!S.channels.length);
  ch.innerHTML=`<button class="chip ${filter==='all'?'on':''}" data-c="all">Tất cả</button>`+S.channels.map(c=>`<button class="chip ${c.id===filter?'on':''}" data-c="${esc(c.id)}">${esc(c.name)}</button>`).join('');
}
function renderGrid(force){return render(force)}
async function render(force){
  if(filter!=='all'&&!S.channels.some(c=>c.id===filter))filter='all';
  renderChips();$('#tHome').classList.toggle('on',tab==='home');$('#tCh').classList.toggle('on',tab==='ch');
  const m=$('#main');
  if(!S.channels.length){m.innerHTML='<div class="empty">Chưa có kênh nào.<br>Bố mẹ bấm <b>Bố mẹ</b> ở dưới để thêm kênh được phép xem.</div>';return}
  if(tab==='ch'){m.innerHTML=`<ul class="chl">${S.channels.map(c=>`<li><button data-open="${esc(c.id)}">${avatar(c,48)}${esc(c.name)}</button></li>`).join('')}</ul>`;return}
  m.innerHTML=skel();
  try{await buildFeed(force)}catch(e){m.innerHTML=`<div class="empty">Không tải được video.<br>${esc(e.message)}</div>`;return}
  if(tab!=='home')return;
  const c=filter==='all'?null:chOf(filter);
  m.innerHTML=(c?`<div class="chhead">${avatar(c,64)}<div><b>${esc(c.name)}</b><span class="sub">${feed.length} video</span></div></div>`:'')+
    (feed.length?`<div class="feed">${feed.map(card).join('')}</div>`:'<div class="empty">Chưa có video (hoặc ID kênh sai).</div>');
}
$('#chips').addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;filter=b.dataset.c;track('select_channel',{channel_id:filter==='all'?'all':filter,channel_name:filter==='all'?'Tất cả':chOf(filter).name});scrollTo(0,0);render()});
$('#main').addEventListener('click',e=>{const o=e.target.closest('[data-open]');if(o){filter=o.dataset.open;tab='home';scrollTo(0,0);render();return}
  const b=e.target.closest('.card[data-v]');if(b)openV(feed.find(x=>x.id===b.dataset.v))});
$('#tHome').onclick=()=>{if(tab==='home'){filter='all';scrollTo({top:0,behavior:'smooth'})}tab='home';render()};
$('#tCh').onclick=()=>{tab='ch';render()};
$('#reload').onclick=()=>{shSeed=(Math.random()*2**32)>>>0;render(true)};
$('#shuf').onclick=()=>{track('shuffle');shSeed=(Math.random()*2**32)>>>0;if(filter!=='all'){filter='all'}tab='home';scrollTo(0,0);render()};

let upNext=[];
// ---- trang xem (giống app YouTube): mini player, chạm đúp tua, tự phát tiếp, xem tiếp, vuốt, xoay ----
const W=$('#watch'),vb=$('#vbox');
// nhớ vị trí đang xem: prog[id]={t,d,at,done}
let prog=store.get('prog',{}),lastSave=0;
const pgPct=id=>{const p=prog[id];return p&&p.d?Math.min(100,Math.max(3,p.t/p.d*100)):0};
const pgBar=id=>{const v=pgPct(id);return v?`<i class="pg" style="width:${v.toFixed(1)}%"></i>`:''};
function saveProg(){
  if(!player||!nowV||!player.getDuration)return;const d=player.getDuration()||0,t=player.getCurrentTime()||0;if(d<30||t<5)return;
  prog[nowV.id]=t>d-20?{t:d,d,at:Date.now(),done:1}:{t:Math.floor(t),d:Math.floor(d),at:Date.now()};
  const ks=Object.keys(prog);if(ks.length>300)ks.sort((x,y)=>prog[x].at-prog[y].at).slice(0,ks.length-300).forEach(k=>delete prog[k]);
  store.set('prog',prog);
  document.querySelectorAll(`.card[data-v="${CSS.escape(nowV.id)}"] .th`).forEach(th=>{th.querySelector('.pg')?.remove();th.insertAdjacentHTML('beforeend',pgBar(nowV.id))});
}
const isMini=()=>W.classList.contains('mini'),isOpen=()=>!W.classList.contains('hide');
// khoá cuộn trang bên dưới khi đang xem (iOS bỏ qua overflow:hidden trên body nên phải ghim body lại)
let lockY=0;
function lockScroll(){const b=document.body;if(b.classList.contains('locked'))return;lockY=scrollY;b.style.top=-lockY+'px';b.classList.add('locked')}
function unlockScroll(){const b=document.body;if(!b.classList.contains('locked'))return;b.classList.remove('locked');b.style.top='';scrollTo(0,lockY)}
// animation bằng Web Animations API (chạy trên GPU, mượt hơn transition)
const EASE='cubic-bezier(.2,.8,.2,1)',reduceMo=matchMedia('(prefers-reduced-motion: reduce)');
function anim(frames,ms,ease){if(reduceMo.matches||!W.animate)return Promise.resolve();try{const a=W.animate(frames,{duration:ms,easing:ease||EASE});return a.finished.catch(()=>{})}catch(e){return Promise.resolve()}}
const ty=v=>`translate3d(0,${v},0)`;
// màu thanh trạng thái (giờ, pin): đen khi đang xem như app YouTube, trả lại màu nền khi thoát
function statusBar(dark){document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.setAttribute('content',dark?'#000000':m.dataset.def))}
function expand(how){statusBar(true);
  const fromMini=isMini();
  W.classList.remove('mini');document.body.classList.remove('mini');lockScroll();$('#wscroll').scrollTop=0;$('.side').scrollTop=0;
  if(!(history.state&&history.state.bx))try{history.pushState({bx:1},'')}catch(e){}
  if(landQ.matches)W.classList.add('full');showOv();
  if(how==='open')anim([{transform:ty('100%')},{transform:'none'}],320);           // mở video: trượt lên từ dưới
  else if(fromMini)anim([{transform:ty('45%'),opacity:.4},{transform:'none',opacity:1}],280); // mở lại từ mini player
}
function minimize(){if(!isOpen()||isMini())return;statusBar(false);track('mini_player');exitFull();W.classList.add('mini');document.body.classList.add('mini');unlockScroll();setCtl(false);hideCd();saveProg()}
let skipPop=false,busy=false;
// thu nhỏ có animation: video trượt xuống rồi hiện mini player
async function goMini(fromDy,popped){
  if(busy||!isOpen()||isMini())return;busy=true;
  if(!popped&&history.state&&history.state.bx){skipPop=true;try{history.back()}catch(e){skipPop=false}}
  await anim([{transform:ty((fromDy||0)+'px'),opacity:1},{transform:ty('72%'),opacity:.15}],220,'cubic-bezier(.4,0,1,1)');
  minimize();busy=false;
  anim([{transform:ty('28px'),opacity:0},{transform:'none',opacity:1}],220);
}
const minimizeUI=()=>goMini(0); // nút ˅ và nút quay lại của Android đều thu nhỏ
async function closeW(fromDy){
  saveProg();try{player.pauseVideo()}catch(e){}clearInterval(tick);hideCd();
  if(isMini())await anim([{transform:ty((fromDy||0)+'px'),opacity:Math.max(.2,1-(fromDy||0)/100)},{transform:ty('110%'),opacity:0}],200,'ease-in');
  statusBar(false);W.classList.add('hide');W.classList.remove('mini','full','ctl');document.body.classList.remove('mini');unlockScroll();
  if(pendingUpdate)setTimeout(applyUpdate,300);
}
addEventListener('popstate',()=>{
  if(skipPop){skipPop=false;return}
  if(isOpen()&&!isMini()){if(W.classList.contains('full')){exitFull();try{history.pushState({bx:1},'')}catch(e){}return}goMini(0,true)}
});

async function openV(x){
  if(!x)return;if(nowV&&player)saveProg();nowV=x;const c=chOf(x.c);
  try{queue=await vidsOf(c)}catch(e){queue=[x]}
  const i=queue.findIndex(q=>q.id===x.id),nxt=i<0?queue:queue.slice(i+1).concat(queue.slice(0,i));
  const wasHidden=!isOpen();W.classList.remove('hide');expand(wasHidden?'open':'');
  $('#wt').textContent=$('#ovt').textContent=x.t||'';$('#ovc').textContent=c.name||'';$('#wm').textContent=x.d?ago(x.d):'';$('#mt').textContent=x.t||'';$('#mc').textContent=c.name||'';
  $('#wch').innerHTML=avatar(c,40)+`<span>${esc(c.name)}</span>`;
  upNext=nxt.filter(q=>q.id!==x.id).slice(0,30);hideRow();
  if(upNext[0])$('#fsimg').src=thumb(upNext[0].id);else $('#fsimg').removeAttribute('src');
  $('#up').innerHTML=`<div class="feed">${upNext.map(card).join('')}</div>`;$('#wscroll').scrollTop=0;$('.side').scrollTop=0;
  hideCd();showOv();await ytWait;
  const p=prog[x.id],start=p&&!p.done&&p.t>10?Math.max(0,p.t-3):0; // xem tiếp từ chỗ dừng
  if(!player){player=new YT.Player('yt',{videoId:x.id,host:'https://www.youtube-nocookie.com',
    playerVars:{controls:0,rel:0,playsinline:1,modestbranding:1,disablekb:1,fs:0,iv_load_policy:3,autoplay:1,cc_load_policy:0,start:Math.floor(start)},
    events:{onStateChange:onState,onError:()=>step(1)}})}
  else player.loadVideoById({videoId:x.id,startSeconds:start});
  if(start)toast('Xem tiếp từ '+fmt(start));
  track('video_start',{video_id:x.id,channel_id:c.id,channel_name:c.name,resume:start?1:0});
  clearInterval(tick);tick=setInterval(upd,500);
}
function step(d){const i=queue.findIndex(q=>q.id===nowV?.id);if(queue.length)openV(queue[(i+d+queue.length)%queue.length])}
const nextV=()=>{const i=queue.findIndex(q=>q.id===nowV?.id);return queue.length>1?queue[(i+1)%queue.length]:null};
const playing=()=>player&&player.getPlayerState&&player.getPlayerState()===1;
const PLAY='<path d="M7 4.5v15L19.5 12z"/>',PAUSE='<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>';
function onState(e){
  const st=e.data;$('#ppi').innerHTML=$('#mppi').innerHTML=st===1?PAUSE:PLAY;
  if(st===1){hideCd();const d=player.getVideoData&&player.getVideoData();if(d&&d.title&&!nowV.t){nowV.t=d.title;$('#wt').textContent=$('#mt').textContent=$('#ovt').textContent=d.title}scheduleHide()}
  if(st===2){saveProg();if(!isMini())showOv(true)}
  if(st===0){track('video_complete',{video_id:nowV.id,channel_id:nowV.c||''});saveProg();isMini()?step(1):startCd()}
}
// đếm ngược tự phát video tiếp
let cdT=null;
function startCd(){const n=nextV();if(!n)return showOv(true);let k=5;if(isFull())setTimeout(showRow,50);
  $('#cd').style.backgroundImage=`url("${thumb(n.id)}")`;$('#cdt').textContent=n.t||'Video tiếp theo';$('#cdn').textContent=k;$('#cd').classList.remove('hide');setCtl(false);
  clearInterval(cdT);cdT=setInterval(()=>{k--;$('#cdn').textContent=k;if(k<=0){hideCd();step(1)}},1000)}
function hideCd(){clearInterval(cdT);cdT=null;$('#cd').classList.add('hide')}
$('#cdgo').onclick=e=>{e.stopPropagation();hideCd();step(1)};
$('#cdx').onclick=e=>{e.stopPropagation();hideCd();showOv(true)};
function upd(){if(!player||!player.getDuration)return;const d=player.getDuration()||0,t=player.getCurrentTime()||0,p=d?t/d:0;
  if(!seeking)setPr(p);$('#tcur').textContent=fmt(t);$('#tdur').textContent=fmt(d);
  try{$('#prb').style.width=Math.min(100,(player.getVideoLoadedFraction()||0)*100)+'%'}catch(e){}
  if(Date.now()-lastSave>5000&&playing()){lastSave=Date.now();saveProg()}}
function setCtl(on){$('#ov').classList.toggle('show',on);W.classList.toggle('ctl',on);if(!on)$('#spm').classList.add('hide')}
function showOv(stay){if(isMini())return;setCtl(true);clearTimeout(hideT);if(!stay)scheduleHide()}
function scheduleHide(){clearTimeout(hideT);hideT=setTimeout(()=>{if(playing()&&!seeking&&$('#spm').classList.contains('hide'))setCtl(false)},3000)}
let seeking=false;
function setPr(p){p=Math.min(1,Math.max(0,p||0));$('#prp').style.width=(p*100)+'%';$('#prh').style.left=(p*100)+'%'}
// kéo thanh tiến độ (giống app: nút đỏ to lên, hiện thời gian đang tua tới)
const PR=$('#pr');
function prFrac(e){const r=PR.querySelector('.prt').getBoundingClientRect();return Math.min(1,Math.max(0,(e.clientX-r.left)/r.width))}
function prShow(f){setPr(f);const d=player&&player.getDuration?player.getDuration()||0:0,tip=$('#prtip');tip.textContent=fmt(f*d);
  const r=PR.getBoundingClientRect(),x=f*r.width,half=tip.offsetWidth/2+4;tip.style.left=Math.min(r.width-half,Math.max(half,x))+'px';$('#tcur').textContent=fmt(f*d)}
PR.addEventListener('pointerdown',e=>{if(!W.classList.contains('ctl')||!player)return;e.preventDefault();e.stopPropagation();seeking=true;clearTimeout(hideT);PR.classList.add('drag');try{PR.setPointerCapture(e.pointerId)}catch(x){}prShow(prFrac(e))});
PR.addEventListener('pointermove',e=>{if(seeking&&PR.classList.contains('drag'))prShow(prFrac(e))});
function prEnd(e){if(!PR.classList.contains('drag'))return;const f=prFrac(e);PR.classList.remove('drag');const d=player.getDuration()||0;player.seekTo(f*d,true);seeking=false;scheduleHide()}
PR.addEventListener('pointerup',prEnd);PR.addEventListener('pointercancel',prEnd);
// menu tốc độ phát
$('#spd').onclick=e=>{e.stopPropagation();$('#spm').classList.toggle('hide');clearTimeout(hideT)};
$('#spm').addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('[data-r]');if(!b)return;
  try{player.setPlaybackRate(+b.dataset.r)}catch(x){}
  $('#spm').querySelectorAll('[data-r]').forEach(x=>x.classList.toggle('on',x===b));$('#spm').classList.add('hide');track('playback_speed',{rate:+b.dataset.r});scheduleHide()});
const toggle=()=>{if(!player||!player.getPlayerState)return;const s=player.getPlayerState();if(s===1)player.pauseVideo();else{if(s===0)player.seekTo(0,true);player.playVideo()}};
$('#pp').onclick=()=>{toggle();scheduleHide()};
$('#mpp').onclick=e=>{e.stopPropagation();toggle()};
$('#mx').onclick=e=>{e.stopPropagation();closeW(0)};
$('#next').onclick=()=>step(1);$('#prev').onclick=()=>{player&&player.getCurrentTime&&player.getCurrentTime()>5?player.seekTo(0,true):step(-1)};
$('#up').addEventListener('click',e=>{const b=e.target.closest('.card[data-v]');if(b)openV(queue.find(q=>q.id===b.dataset.v))});
$('#back').onclick=e=>{e.stopPropagation();if(W.classList.contains('full')){exitFull();return}minimizeUI()};
$('#mbar').onclick=()=>expand();

// chạm 1 lần: hiện/ẩn nút; chạm đúp bên trái/phải: tua 10 giây (chạm tiếp để tua thêm)
let tapT=null,lastTap=0,lastSide=0,seekUntil=0,seekSide=0,seekSum=0,skHide=null;
function onTap(e){
  if(isMini())return expand();
  if(rowOn()){hideRow();return}
  const r=vb.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,side=x<.35?-1:x>.65?1:0,now=Date.now();
  if(side&&((now-lastTap<320&&side===lastSide)||(now<seekUntil&&side===seekSide))){clearTimeout(tapT);tapT=null;lastTap=now;seekBy(side);return}
  lastTap=now;lastSide=side;clearTimeout(tapT);
  const single=()=>{tapT=null;const ov=$('#ov');if(ov.classList.contains('show')&&(e.target===ov||e.target.classList.contains('mid')))setCtl(false);else showOv()};
  if(side)tapT=setTimeout(single,280);else single();
}
function seekBy(side){
  if(!(seekSide===side&&Date.now()<seekUntil))track('double_tap_seek',{direction:side>0?'forward':'back'});
  if(!player||!player.getCurrentTime)return;const d=player.getDuration()||0,t=player.getCurrentTime()||0;
  player.seekTo(Math.min(Math.max(0,t+10*side),Math.max(0,d-1)),true);
  seekSum=side===seekSide&&Date.now()<seekUntil?seekSum+10:10;seekSide=side;seekUntil=Date.now()+700;
  const el=$(side<0?'#skl':'#skr');el.querySelector('b').textContent=seekSum+' giây';el.classList.remove('on');void el.offsetWidth;el.classList.add('on');
  clearTimeout(skHide);skHide=setTimeout(()=>{$('#skl').classList.remove('on');$('#skr').classList.remove('on')},700);
}
$('#shield').addEventListener('click',onTap);
$('#ov').addEventListener('click',e=>{if(e.target.id==='ov'||e.target.classList.contains('mid'))onTap(e)});

// vuốt video xuống: thu nhỏ; vuốt mini player xuống: đóng, vuốt lên: mở lại.
// Bám theo ngón tay từng khung hình (requestAnimationFrame) và chặn cuộn trang khi đang kéo.
let drag=null,raf=0;
function tStart(e){
  if(busy||e.touches.length>1)return;
  if(e.target.closest('input,.fsl,.pr')||(!isMini()&&e.target.closest('button')))return;
  const t=e.touches[0];drag={x:t.clientX,y:t.clientY,dy:0,on:false,t:performance.now()};
}
function paint(){raf=0;if(!drag||!drag.on)return;const d=drag.dy,mini=isMini();
  const v=mini?Math.max(0,d):d;W.style.transform=ty(v+'px');
  W.style.opacity=mini?String(Math.max(.2,1-Math.max(0,d)/100)):String(Math.max(.4,1-d/(innerHeight*1.1)));}
function tMove(e){
  if(!drag)return;const t=e.touches[0],dx=t.clientX-drag.x,dy=t.clientY-drag.y;
  if(isFull()){ // toàn màn hình: chỉ nhận vuốt dọc, không kéo cả khung
    if(Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>6){if(e.cancelable)e.preventDefault();drag.on=true;drag.dy=dy;clearTimeout(tapT);tapT=null}
    return;
  }
  if(!drag.on){
    if(Math.abs(dx)<6&&Math.abs(dy)<6)return;
    if(Math.abs(dx)>Math.abs(dy)||(dy<0&&!isMini())){drag=null;return} // kéo ngang hoặc kéo lên ở video lớn: bỏ qua
    drag.on=true;clearTimeout(tapT);tapT=null;setCtl(false);
  }
  if(e.cancelable)e.preventDefault(); // chặn trang bên ngoài cuộn theo
  drag.dy=isMini()?dy:Math.max(0,dy);
  if(!raf)raf=requestAnimationFrame(paint);
}
function tEnd(){
  if(!drag)return;const d=drag;drag=null;if(raf){cancelAnimationFrame(raf);raf=0}
  if(!d.on)return;
  if(isFull()){
    if(d.dy<-40){showRow();return}                 // vuốt lên: hiện video gợi ý
    if(d.dy>40){rowOn()?hideRow():exitFull()}      // vuốt xuống: ẩn gợi ý, hoặc thoát toàn màn hình
    return;
  }
  const vel=d.dy/Math.max(1,performance.now()-d.t);W.style.transform='';W.style.opacity='';
  if(isMini()){
    if(d.dy<-24){expand();return}                                   // vuốt mini lên: mở lại
    if(d.dy>36||vel>.5){closeW(d.dy);return}                         // vuốt mini xuống: đóng
    anim([{transform:ty(Math.max(0,d.dy)+'px')},{transform:'none'}],180);return;
  }
  if(d.dy>innerHeight*.18||(d.dy>30&&vel>.55))goMini(d.dy);         // kéo đủ xa hoặc vuốt nhanh: thu nhỏ
  else anim([{transform:ty(d.dy+'px'),opacity:Math.max(.4,1-d.dy/(innerHeight*1.1))},{transform:'none',opacity:1}],240); // chưa đủ: bật về chỗ cũ
}
[vb,$('#mbar')].forEach(el=>{el.addEventListener('touchstart',tStart,{passive:true});el.addEventListener('touchmove',tMove,{passive:false});el.addEventListener('touchend',tEnd);el.addEventListener('touchcancel',tEnd)});

// toàn màn hình: nút bấm, hoặc tự vào khi xoay ngang điện thoại
const landQ=matchMedia('(orientation: landscape) and (max-height: 520px)');
function exitFull(){hideRow();W.classList.remove('full');if(document.fullscreenElement||document.webkitFullscreenElement)try{(document.exitFullscreen||document.webkitExitFullscreen).call(document)}catch(e){}}
(landQ.addEventListener?landQ.addEventListener.bind(landQ,'change'):landQ.addListener.bind(landQ))(()=>{if(!isOpen()||isMini())return;landQ.matches?W.classList.add('full'):exitFull()});
$('#fs').onclick=()=>{
  if(W.classList.contains('full')||document.fullscreenElement||document.webkitFullscreenElement)return exitFull();
  const rq=vb.requestFullscreen||vb.webkitRequestFullscreen;
  if(rq&&!/iPhone|iPod/.test(navigator.userAgent)){ // iPad và máy tính: toàn màn hình thật; iPhone: phóng to bằng CSS
    try{const r=rq.call(vb);if(r&&r.catch)r.catch(()=>W.classList.add('full'))}catch(e){W.classList.add('full')}}else W.classList.add('full');
  try{screen.orientation.lock('landscape').catch(()=>{})}catch(e){}
};
// ---- gợi ý video khi xem toàn màn hình (giống app YouTube khi xoay ngang) ----
const isFull=()=>W.classList.contains('full')||!!(document.fullscreenElement||document.webkitFullscreenElement);
const rowOn=()=>$('#fsr').classList.contains('on');
function showRow(){
  if(!isFull()||!upNext.length)return;
  $('#fsl').innerHTML=upNext.slice(0,20).map(q=>`<button class="fsc" data-v="${esc(q.id)}"><span class="fth"><img loading="lazy" src="${thumb(q.id)}" alt="">${pgBar(q.id)}</span><span class="fst">${esc(q.t||'')}</span></button>`).join('');
  $('#fsl').scrollLeft=0;setCtl(false);$('#fsr').classList.add('on');W.classList.add('rowon');track('fullscreen_suggestions');
}
function hideRow(){$('#fsr').classList.remove('on');W.classList.remove('rowon')}
$('#fsbtn').onclick=e=>{e.stopPropagation();showRow()};
$('#fsl').addEventListener('click',e=>{const b=e.target.closest('.fsc');if(!b)return;e.stopPropagation();hideRow();hideCd();openV(upNext.find(q=>q.id===b.dataset.v))});
$('#fsh').addEventListener('click',e=>{e.stopPropagation();hideRow()});
document.addEventListener('fullscreenchange',()=>{if(!isFull())hideRow()});
document.addEventListener('webkitfullscreenchange',()=>{if(!isFull())hideRow()});
let toastT=null;
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2200)}

// ---- tự kiểm tra bản mới: khi mở app lên lại từ nền (iOS không tự tải lại trang) ----
let lastVerCheck=0,pendingUpdate=false;
async function checkUpdate(){
  if(typeof APP_VERSION!=='string'||Date.now()-lastVerCheck<60e3)return;lastVerCheck=Date.now();
  try{const t=await (await fetch('version.js?t='+Date.now(),{cache:'no-store'})).text(),m=t.match(/APP_VERSION='([\d.]+)'/);
    if(m&&m[1]!==APP_VERSION){pendingUpdate=true;applyUpdate()}}catch(e){}
}
function applyUpdate(){ // chỉ tải lại khi bé không đang xem video và bố mẹ không đang mở cài đặt
  if(!pendingUpdate)return;
  const watching=isOpen()&&(!isMini()||playing()),busySheet=!$('#sheet').classList.contains('hide');
  if(watching||busySheet){toast('Có bản cập nhật, sẽ áp dụng khi đóng video');return}
  track('app_update',{from:APP_VERSION});location.reload();
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checkUpdate()});
// khởi động khi mọi file script đã chạy xong
document.addEventListener('DOMContentLoaded',async()=>{
  await cfgP;applyDefaults();
  render();
  track('app_open',{display_mode:isStandalone()?'standalone':'browser'});
  setTimeout(checkUpdate,8000);
  startAuth();
});
