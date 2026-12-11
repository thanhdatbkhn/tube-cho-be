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
// hình minh hoạ nhỏ cho từng bước
const MK={
  shareBtn:`<span class="mock"><span class="blue">${IC.share}</span><span>Chia sẻ</span></span>`,
  addCell:`<span class="mock cell"><span>Thêm vào MH chính</span>${IC.add}</span>`,
  addBtn:`<span class="mock tbar"><span class="mut">Huỷ</span><b>Thêm vào MH chính</b><span class="blue">Thêm</span></span>`,
  kebab:`<span class="mock round">${IC.kebab}</span>`,
  dots:`<span class="mock round">${IC.dots}</span>`,
  installCell:`<span class="mock cell"><span>Cài đặt ứng dụng</span>${IC.add}</span>`,
  installBtn:`<span class="mock tbar"><b>Cài đặt ứng dụng?</b><span class="blue">Cài đặt</span></span>`,
  icon:`<span class="mapp"><img src="logo/be-xem-logo-180.png" alt=""><small>Tube Cho Bé</small></span>`,
  openBr:a=>`<span class="mock cell"><span>${a}</span><span class="blue">↗</span></span>`
};
// mỗi bước: [nội dung, hình minh hoạ]
function guideData(){
  const link=location.href.split('#')[0],dev=isIOS?(/iPad/.test(ua)||navigator.maxTouchPoints>1&&!/iPhone/.test(ua)?'iPad':'iPhone'):isAndroid?'điện thoại':'máy';
  if(isStandalone())return {done:true,title:'Tube Cho Bé đã được cài',sub:'Bạn đang mở Tube Cho Bé từ màn hình chính. Không cần làm gì thêm.',steps:[]};
  if(inApp)return {title:'Mở bằng trình duyệt trước',sub:`Bạn đang mở link trong <b>${esc(appName)}</b>. Ứng dụng này không cho thêm vào màn hình chính, hãy mở bằng ${isIOS?'<b>Safari</b>':'<b>Chrome</b>'}:`,
    steps:[[`Bấm nút ${isIOS?'•••':'⋮'} ở góc màn hình.`,isIOS?MK.dots:MK.kebab],
      [`Chọn <b>${isIOS?'Mở bằng Safari':'Mở bằng trình duyệt'}</b>.`,MK.openBr(isIOS?'Mở bằng Safari':'Mở bằng trình duyệt')],
      ['Trang sẽ mở trong trình duyệt và hiện tiếp hướng dẫn thêm vào màn hình chính.','']],
    extra:`<p class="sub">Không thấy lựa chọn đó? Sao chép link rồi dán vào ${isIOS?'Safari':'Chrome'}:</p><div class="row"><button class="btn" id="icopy">Sao chép link</button></div><p class="sub" style="word-break:break-all">${esc(link)}</p><div class="msg" id="icm"></div>`};
  if(isIOS){
    const st=iosBr==='Safari'?[
      ['Bấm nút <b>Chia sẻ</b> ở thanh dưới cùng của Safari. Nếu không thấy, bấm <b>•••</b> trước rồi chọn <b>Chia sẻ</b>.',MK.shareBtn],
      ['Kéo danh sách lên, chọn <b>Thêm vào MH chính</b>.',MK.addCell],
      ['Bấm <b>Thêm</b> ở góc trên bên phải.',MK.addBtn],
      ['Xong! Mở <b>Tube Cho Bé</b> từ biểu tượng chiếc TV trên màn hình chính.',MK.icon]
    ]:[
      [`Bấm nút <b>Chia sẻ</b> trên thanh địa chỉ của ${esc(iosBr)}.`,MK.shareBtn],
      ['Chọn <b>Thêm vào MH chính</b> (có thể phải bấm <b>Xem thêm</b>).',MK.addCell],
      ['Bấm <b>Thêm</b>.',MK.addBtn],
      ['Xong! Mở <b>Tube Cho Bé</b> từ màn hình chính.',MK.icon]
    ];
    return {title:`Thêm vào màn hình chính ${dev}`,steps:st,
      extra:(iosBr!=='Safari'?`<p class="sub">iOS cũ (trước 16.4) chỉ thêm được bằng Safari. Nếu không thấy mục trên, hãy mở link bằng Safari.</p>`:'')+
        `<div class="gnote">Trên ${dev}, app ở màn hình chính có bộ nhớ riêng, tách khỏi Safari. Sau khi thêm, vào <b>Bố mẹ</b> và đăng nhập Google để lấy lại PIN và danh sách kênh.</div>`};
  }
  if(isAndroid){
    if(bip)return {title:'Cài Tube Cho Bé',sub:'Bấm nút dưới đây rồi chọn <b>Cài đặt</b>. Biểu tượng sẽ xuất hiện trên màn hình chính.',steps:[],install:true};
    return {title:'Thêm vào màn hình chính',steps:samsung?[
      ['Bấm nút <b>☰</b> ở thanh dưới của Samsung Internet.',`<span class="mock round">☰</span>`],
      ['Chọn <b>Thêm trang vào</b> → <b>Màn hình chờ</b>.',MK.openBr('Thêm trang vào')],
      ['Bấm <b>Thêm</b>.',MK.icon]
    ]:[
      ['Bấm nút <b>⋮</b> ở góc trên bên phải Chrome.',MK.kebab],
      ['Chọn <b>Cài đặt ứng dụng</b> hoặc <b>Thêm vào màn hình chính</b>.',MK.installCell],
      ['Bấm <b>Cài đặt</b>.',MK.installBtn],
      ['Xong! Mở <b>Tube Cho Bé</b> từ màn hình chính.',MK.icon]
    ]};
  }
  if(bip)return {title:'Cài Tube Cho Bé lên máy tính',steps:[],install:true};
  return {title:'Cài Tube Cho Bé',steps:[
    ['Chrome / Edge: bấm biểu tượng cài đặt ở cuối thanh địa chỉ, hoặc menu ⋮ → <b>Truyền, lưu và chia sẻ</b> → <b>Cài đặt trang dưới dạng ứng dụng</b>.',''],
    ['Safari trên Mac: menu <b>Tệp</b> → <b>Thêm vào Dock</b>.',''],
    ['Trên điện thoại: mở link này bằng Safari (iPhone) hoặc Chrome (Android).','']]};
}
function guideHTML(welcome){
  const g=guideData();
  return `<div class="ghero"><img src="logo/be-xem-logo-180.png" alt="" width="72" height="72"><h2>${welcome&&!g.done?'Chào mừng đến Tube Cho Bé':g.title}</h2>
    <p>${welcome&&!g.done&&!inApp?'Thêm vào màn hình chính để mở nhanh như một app và xem toàn màn hình. Chỉ mất 10 giây:':g.sub||''}</p></div>`+
    (g.steps.length?`<ol class="gst">${g.steps.map((x,i)=>`<li><span class="n">${i+1}</span><div><p>${x[0]}</p>${x[1]?`<div class="mk">${x[1]}</div>`:''}</div></li>`).join('')}</ol>`:'')+
    (g.extra||'')+
    `<div class="gfoot">${g.install?'<button class="btn wide" id="inow">Cài đặt ngay</button>':''}<button class="btn ghost wide" id="glater">${g.done?'Đóng':welcome?'Để sau':'Đóng'}</button></div>`;
}
function openGuide(welcome){
  if(welcome!==true)track('install_guide');
  sheet.classList.remove('hide');panel.scrollTop=0;
  panel.innerHTML=guideHTML(welcome===true);
  const done=()=>{store.set('welcomed',1);close()};
  $('#glater').onclick=done;
  const n=$('#inow');if(n)n.onclick=installNow;
  const c=$('#icopy');if(c)c.onclick=async()=>{try{await navigator.clipboard.writeText(location.href.split('#')[0]);$('#icm').textContent='Đã sao chép link'}catch(e){$('#icm').textContent='Bấm giữ vào link ở trên để sao chép'}};
}
async function installNow(){if(!bip)return openGuide();bip.prompt();try{const r=await bip.userChoice;track('install_prompt',{outcome:r.outcome});if(r.outcome==='accepted'){bip=null;hideBar();close()}}catch(e){}}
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
addEventListener('appinstalled',()=>{track('app_installed');store.set('installed',1);bip=null;hideBar()});
$('#ibtn').onclick=()=>bip&&!inApp?installNow():openGuide();
$('#ix').onclick=()=>{store.set('ibarOff',Date.now());hideBar()};
// lần đầu mở trên trình duyệt: tự hiện màn chào mừng + hướng dẫn; đóng rồi thì chỉ nhắc bằng thanh nhỏ
setTimeout(()=>{
  if(!isStandalone()&&!store.get('installed',0)&&!store.get('welcomed',0)&&(isIOS||isAndroid||inApp||bip)&&sheet.classList.contains('hide')){store.set('welcomed',1);openGuide(true);track('welcome_guide',{platform:isIOS?'ios':isAndroid?'android':'other',in_app:inApp?1:0})}
  else maybeBar();
},700);
