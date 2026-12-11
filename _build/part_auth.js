// ====================== CẤU HÌNH (chỉ sửa ở đây) ======================
// YouTube Data API key: dùng cho "Tìm nâng cao", ảnh kênh, tiêu đề video. Để trống nếu không dùng.
const YT_API_KEY='AIzaSyB2Y7QYlrN1WOXmM85AAEc6Ik6fpviQUgI';
// Firebase: dán cấu hình web app của bạn (Firebase console > Project settings > Your apps). Để trống nếu không dùng đăng nhập.
const FIREBASE_CONFIG={
  apiKey: 'AIzaSyCGa_BxtTDrCF8-CyuwpjN2F7ln7oq9I_4',
  authDomain: 'tube-cho-be.firebaseapp.com',
  projectId: 'tube-cho-be',
  storageBucket: 'tube-cho-be.firebasestorage.app',
  messagingSenderId: '17311591382',
  appId: '1:17311591382:web:6e9be11118d5cefadfd277'
};
// ====================================================================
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
  let A,Au,F;
  try{const base=`https://www.gstatic.com/firebasejs/${FBV}/`; // nguồn chính của Google
    [A,Au,F]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-firestore.js')]);}
  catch(e){const base=`https://cdn.jsdelivr.net/npm/firebase@${FBV}/`; // nguồn dự phòng
    [A,Au,F]=await Promise.all([import(base+'app/+esm'),import(base+'auth/+esm'),import(base+'firestore/+esm')]);}
  const cfg={...FIREBASE_CONFIG};if(onFbHost)cfg.authDomain=location.hostname; // chạy trên Firebase Hosting: đăng nhập kiểu chuyển trang ổn định hơn
  const app=A.initializeApp(cfg);
  fb={Au,F,auth:Au.getAuth(app),db:F.getFirestore(app)};fb.auth.languageCode='vi';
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
  async logout(){if(unsub){unsub();unsub=null}if(fb)await fb.Au.signOut(fb.auth)}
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
async function startAuth(){
  if(!fbOn())return;
  try{
    await fbInit();
    if(onFbHost)await fb.Au.getRedirectResult(fb.auth).catch(e=>{syncMsg='Đăng nhập lỗi: '+(e.code||e.message)});
    fb.Au.onAuthStateChanged(fb.auth,async u=>{
      fbUser=u;authReady=true;
      if(!u){if(unsub){unsub();unsub=null}refreshMini();return}
      await sync();render();
      if(store.get('pendingLogin',0)){store.set('pendingLogin',0);S.pinH?askPin():setPin()} // vừa đăng nhập: mở phần bố mẹ (vẫn cần PIN)
      else if(!$('#sheet').classList.contains('hide')&&$('#acct'))refreshMini();
      else if(!$('#sheet').classList.contains('hide')&&typeof ptab!=='undefined'&&ptab==='acc')settings();
    });
  }catch(e){authReady=true;refreshMini();syncMsg='Không tải được Firebase (kiểm tra mạng, trình chặn quảng cáo, hoặc phải mở app bằng link github.io): '+e.message}
}
