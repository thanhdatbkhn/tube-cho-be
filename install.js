// ---- hướng dẫn cài lên màn hình chính (tự nhận biết thiết bị) ----
const ua=navigator.userAgent;
const isIOS=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isAndroid=/Android/i.test(ua);
const inApp=(ua.match(/Zalo|FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\/|TikTok|musical_ly/i)||[''])[0];
const appName=/zalo/i.test(inApp)?'Zalo':/insta/i.test(inApp)?'Instagram':/line/i.test(inApp)?'LINE':/tiktok|musical/i.test(inApp)?'TikTok':inApp?'Facebook/Messenger':'';
const iosBr=!isIOS?'':/CriOS/.test(ua)?'Chrome':/FxiOS/.test(ua)?'Firefox':/EdgiOS/.test(ua)?'Edge':'Safari';
const samsung=/SamsungBrowser/.test(ua);
const isStandalone=()=>{try{return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}catch(e){return false}};
let bip=null;
const IC={
  share:'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M8 10H6a1.5 1.5 0 0 0-1.5 1.5v8A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 18 10h-2"/></svg>',
  add:'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
  dots:'<svg class="ic" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18.5" cy="12" r="1.8"/></svg>',
  kebab:'<svg class="ic" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5.5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="18.5" r="1.8"/></svg>'
};
const steps=a=>`<ol class="isteps">${a.map(s=>`<li>${s}</li>`).join('')}</ol>`;
function guideHTML(){
  const link=location.href.split('#')[0];
  if(isStandalone())return `<h2>Tube Cho Bé đã được cài</h2><p>Bạn đang mở Tube Cho Bé từ màn hình chính. Không cần làm gì thêm.</p>`;
  if(inApp)return `<h2>Mở bằng trình duyệt trước</h2><p>Bạn đang mở link trong <b>${esc(appName)}</b>. Ứng dụng này không cho cài lên màn hình chính, hãy mở bằng ${isIOS?'<b>Safari</b>':'<b>Chrome</b>'}.</p>`+
    steps([`Bấm nút ${isIOS?IC.dots:IC.kebab} ở góc ${isIOS?'dưới hoặc trên bên phải':'trên bên phải'} màn hình.`,
      `Chọn <b>${isIOS?'Mở bằng Safari / Mở trong trình duyệt':'Mở bằng trình duyệt'}</b>.`,
      'Trong trình duyệt, bấm lại nút <b>Cài Tube Cho Bé</b> để xem bước tiếp theo.'])+
    `<p>Không thấy lựa chọn đó? Sao chép link rồi dán vào ${isIOS?'Safari':'Chrome'}:</p><div class="row"><button class="btn" id="icopy">Sao chép link</button></div><p class="sub" style="word-break:break-all">${esc(link)}</p><div class="msg" id="icm"></div>`;
  if(isIOS){
    const s=iosBr==='Safari'?[
      `Bấm nút <b>Chia sẻ</b> ${IC.share} ở thanh dưới cùng. Nếu không thấy, bấm ${IC.dots} trước rồi chọn <b>Chia sẻ</b>.`,
      `Kéo xuống, chọn <b>Thêm vào MH chính</b> ${IC.add}.`,
      'Bấm <b>Thêm</b> ở góc trên bên phải.',
      'Mở <b>Tube Cho Bé</b> từ biểu tượng chiếc TV trên màn hình chính.'
    ]:[
      `Bấm nút <b>Chia sẻ</b> ${IC.share} trên thanh địa chỉ của ${esc(iosBr)}.`,
      `Chọn <b>Thêm vào MH chính</b> ${IC.add} (có thể phải bấm <b>Xem thêm</b>).`,
      'Bấm <b>Thêm</b>, rồi mở Tube Cho Bé từ màn hình chính.'
    ];
    return `<h2>Cài lên màn hình chính ${/iPad/.test(ua)||navigator.maxTouchPoints>1&&!/iPhone/.test(ua)?'iPad':'iPhone'}</h2>`+steps(s)+
      (iosBr!=='Safari'?`<p class="sub">iOS cũ (trước 16.4) chỉ cài được bằng Safari. Nếu không thấy mục trên, hãy mở link bằng Safari.</p>`:'')+
      `<p class="sub">Trên iPhone, app ở màn hình chính có bộ nhớ riêng, tách khỏi Safari. Sau khi cài, vào <b>Bố mẹ → Tài khoản</b> đăng nhập Google để lấy lại PIN và danh sách kênh.</p>`;
  }
  if(isAndroid){
    if(bip)return `<h2>Cài Tube Cho Bé</h2><p>Bấm nút dưới đây rồi chọn <b>Cài đặt</b>.</p><div class="row"><button class="btn" id="inow">Cài đặt ngay</button></div>`;
    return `<h2>Cài lên màn hình chính</h2>`+steps(samsung?[
      'Bấm nút <b>☰</b> ở thanh dưới của Samsung Internet.',
      'Chọn <b>Thêm trang vào</b> → <b>Màn hình chờ</b> (Màn hình chính).',
      'Bấm <b>Thêm</b>.'
    ]:[
      `Bấm nút ${IC.kebab} ở góc trên bên phải Chrome.`,
      'Chọn <b>Cài đặt ứng dụng</b> hoặc <b>Thêm vào màn hình chính</b>.',
      'Bấm <b>Cài đặt</b> / <b>Thêm</b>, rồi mở Tube Cho Bé từ màn hình chính.'
    ]);
  }
  if(bip)return `<h2>Cài Tube Cho Bé lên máy tính</h2><div class="row"><button class="btn" id="inow">Cài đặt ngay</button></div>`;
  return `<h2>Cài Tube Cho Bé</h2>`+steps([
    'Chrome / Edge: bấm biểu tượng cài đặt ở cuối thanh địa chỉ, hoặc menu ⋮ → <b>Truyền, lưu và chia sẻ</b> → <b>Cài đặt trang dưới dạng ứng dụng</b>.',
    'Safari trên Mac: menu <b>Tệp</b> → <b>Thêm vào Dock</b>.',
    'Trên điện thoại: mở link này bằng Safari (iPhone) hoặc Chrome (Android) để cài lên màn hình chính.'
  ]);
}
function openGuide(){
  sheet.classList.remove('hide');
  panel.innerHTML=`<div style="display:flex;justify-content:flex-end;margin:-8px -8px 0"><button class="ib" id="gclose" aria-label="Đóng"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`+guideHTML();
  $('#gclose').onclick=close;
  const n=$('#inow');if(n)n.onclick=installNow;
  const c=$('#icopy');if(c)c.onclick=async()=>{try{await navigator.clipboard.writeText(location.href.split('#')[0]);$('#icm').textContent='Đã sao chép link'}catch(e){$('#icm').textContent='Bấm giữ vào link ở trên để sao chép'}};
}
async function installNow(){if(!bip)return openGuide();bip.prompt();try{const r=await bip.userChoice;if(r.outcome==='accepted'){bip=null;hideBar();close()}}catch(e){}}
const ibar=$('#ibar');
function hideBar(){ibar.classList.add('hide');document.body.classList.remove('hasbar')}
function maybeBar(){
  if(isStandalone()||store.get('installed',0))return;
  const off=store.get('ibarOff',0);if(off&&Date.now()-off<3*86400e3)return; // tắt thì 3 ngày sau mới nhắc lại
  if(!(isIOS||isAndroid||bip))return;
  $('#ibt').textContent=inApp?'Mở bằng trình duyệt để cài Tube Cho Bé':'Cài Tube Cho Bé lên màn hình chính';
  ibar.classList.remove('hide');document.body.classList.add('hasbar');
}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();bip=e;maybeBar()});
addEventListener('appinstalled',()=>{store.set('installed',1);bip=null;hideBar()});
$('#ibtn').onclick=()=>bip&&!inApp?installNow():openGuide();
$('#ix').onclick=()=>{store.set('ibarOff',Date.now());hideBar()};
setTimeout(maybeBar,1500);
