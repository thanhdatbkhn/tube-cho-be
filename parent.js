// Tube Cho Bé — phần Bố mẹ: PIN, danh sách kênh, thêm kênh, tài khoản, góp ý.
// ---- parent area ----
const sheet=$('#sheet'),panel=$('#panel');
const close0=()=>{sheet.classList.add('hide');renderGrid()};
const close=()=>{close0();if(typeof pendingUpdate!=='undefined'&&pendingUpdate)setTimeout(applyUpdate,300)}; // đóng cài đặt xong thì áp dụng bản mới nếu có
sheet.addEventListener('click',e=>{if(e.target===sheet)close()});
$('#gear').onclick=()=>S.pinH?askPin():setPin();
function pinBoxes(){return `<div class="pin">${[0,1,2,3].map(i=>`<input type="password" inputmode="numeric" maxlength="1" data-p="${i}">`).join('')}</div>`}
function wirePin(cb){
  const ins=[...panel.querySelectorAll('[data-p]')];ins[0].focus();
  ins.forEach((el,i)=>{el.oninput=()=>{el.value=el.value.replace(/\D/g,'');if(el.value&&i<3)ins[i+1].focus();const v=ins.map(x=>x.value).join('');if(v.length===4)cb(v,()=>{ins.forEach(x=>x.value='');ins[0].focus()})};
    el.onkeydown=e=>{if(e.key==='Backspace'&&!el.value&&i)ins[i-1].focus()}});
}
// khối tài khoản nhỏ hiện dưới ô nhập PIN
function acctMini(){
  if(!G.cid())return '';
  if(!authReady)return `<div class="acm"><span class="sub">Đang kiểm tra tài khoản…</span></div>`;
  if(G.tok()){const u=fbUser||{},nm=u.displayName||'',em=u.email||'';
    return `<div class="acm">${u.photoURL?`<img src="${esc(u.photoURL)}" referrerpolicy="no-referrer" width="40" height="40" alt="">`:`<i class="av" style="width:40px;height:40px;background:#ff6a3c;font-style:normal;font-size:18px">${esc((nm||em||'?')[0].toUpperCase())}</i>`}
      <div><b>${esc(nm||em)}</b>${nm?`<small>${esc(em)}</small>`:''}<small>Đã đồng bộ PIN và danh sách kênh</small></div>
      <button class="btn ghost" id="mout">Đăng xuất</button></div>`}
  return `<div class="acm"><div><b>Chưa đăng nhập</b><small>Đăng nhập để lưu PIN, danh sách kênh và dùng trên nhiều máy</small></div>
    <button class="btn" id="min">Đăng nhập</button></div>`;
}
function wireMini(){
  const i=$('#min'),o=$('#mout'),m=()=>$('#acmsg');
  if(i)i.onclick=async()=>{m().textContent='';try{await G.login()}catch(e){m().textContent='Đăng nhập lỗi: '+(e.code||e.message)}};
  if(o)o.onclick=async()=>{await G.logout();m().textContent='Đã đăng xuất. Cài đặt vẫn giữ trên máy này.'};
}
function refreshMini(){const el=$('#acct');if(el){el.innerHTML=acctMini();wireMini()}}
const miniBlock=()=>G.cid()?`<div class="acwrap"><div id="acct">${acctMini()}</div><div class="msg" id="acmsg"></div></div>`:'';
function setPin(){
  sheet.classList.remove('hide');
  const first=!S.pinH;
  panel.innerHTML=`<h2>${first?'Tạo mã PIN phụ huynh':'Đặt mã PIN mới'}</h2><p>4 số, dùng để vào phần cài đặt. Bé sẽ không đổi được danh sách kênh.</p>${pinBoxes()}<div class="msg" id="m"></div>
  ${first&&G.cid()&&!G.tok()?'<p style="text-align:center;margin-top:18px">Đã có tài khoản? Đăng nhập để dùng PIN và danh sách kênh đã lưu.</p>':''}${miniBlock()}`;
  wireMini();
  wirePin(async v=>{S.pinH=await sha(v);save();settings()});
}
function askPin(){
  sheet.classList.remove('hide');
  panel.innerHTML=`<h2>Dành cho bố mẹ</h2><p>Nhập mã PIN</p>${pinBoxes()}<div class="msg" id="m"></div>${miniBlock()}`;
  wireMini();
  wirePin(async(v,reset)=>{if(await checkPin(v)){track('parent_open');settings()}else{$('#m').textContent='Sai mã PIN';reset()}});
}
function accountHTML(){
  if(!G.cid())return `<p>Chưa cấu hình FIREBASE_CONFIG trong code. Cài đặt chỉ lưu trên máy này.</p>`;
  return (G.tok()?`<p>Đang đăng nhập: <b>${esc(G.email()||'Google')}</b>. PIN và danh sách kênh được lưu theo tài khoản này, dùng chung trên mọi máy đăng nhập cùng tài khoản.</p><div class="row"><button class="btn ghost" id="gsync">Đồng bộ ngay</button><button class="btn ghost" id="gout">Đăng xuất</button></div>`
  :`<p>Đăng nhập bằng Gmail để lưu PIN và danh sách kênh, cài lại hay dùng máy khác không phải thiết lập lại.</p><div class="row"><button class="btn" id="gin">Đăng nhập bằng Google</button></div>`)
  +`<div class="msg" id="gm">${esc(syncMsg)}</div>`;
}
function wireAccount(){
  const on=(id,f)=>{const el=$('#'+id);if(el)el.onclick=f};
  on('gin',async()=>{try{await G.login()}catch(e){$('#gm').textContent='Đăng nhập lỗi: '+(e.code||e.message)}});
  on('gout',async()=>{await G.logout();syncMsg='Đã đăng xuất. Cài đặt vẫn giữ trên máy này.';settings()});
  on('gsync',async()=>{$('#gm').textContent='Đang đồng bộ…';await sync();settings()});
}
// ---- danh sách kênh: danh mục (channels.json) + kênh bố mẹ tự thêm ----
const allCh=()=>{const seen=new Set(),out=[];
  for(const c of CFG.channels){seen.add(c.id);out.push(c)}
  for(const c of [...S.extra,...S.channels])if(!seen.has(c.id)){seen.add(c.id);out.push({...c,group:'Đã thêm thủ công'})}
  return out};
function allow(c){ // bật 1 kênh; kênh ngoài danh mục thì nhớ vào "extra" để còn hiện trong danh sách khi bỏ tích
  track('add_channel',{channel_id:c.id,channel_name:c.name});
  if(!CFG.channels.some(x=>x.id===c.id)&&!S.extra.some(x=>x.id===c.id))S.extra.push({id:c.id,name:c.name,img:c.img||''});
  if(!S.channels.some(x=>x.id===c.id))S.channels.push({id:c.id,name:c.name,img:c.img||''});
  save();
}
function setAllowed(ids){ // giữ thứ tự theo danh sách
  const map=new Map(allCh().map(c=>[c.id,c]));
  S.channels=allCh().filter(c=>ids.has(c.id)).map(c=>{const o=map.get(c.id);return {id:o.id,name:o.name,img:o.img||''}});save();
}
function chTabHTML(){
  const all=allCh();
  if(!all.length)return '<p>Chưa có kênh nào. Thêm kênh vào file <b>channels.json</b> hoặc dùng tab <b>Thêm kênh</b>.</p>';
  const on=new Set(S.channels.map(c=>c.id)),groups=[...new Set(all.map(c=>c.group||'Kênh'))];
  return `<p>Tích chọn kênh bé được xem. Đang bật ${on.size}/${all.length} kênh.</p>`+groups.map(g=>`${groups.length>1?`<div class="grp">${esc(g)}</div>`:''}<ul class="list ck">${all.filter(c=>(c.group||'Kênh')===g).map(c=>
    `<li><label class="ckl"><input type="checkbox" data-ck="${esc(c.id)}"${on.has(c.id)?' checked':''}>${avatar(c,36)}<div><b>${esc(c.name)}</b>${c.desc?`<small>${esc(c.desc)}</small>`:''}</div></label>${S.extra.some(x=>x.id===c.id)?`<button class="del" data-rm="${esc(c.id)}" aria-label="Xoá khỏi danh sách">✕</button>`:''}</li>`).join('')}</ul>`).join('');
}
function addTabHTML(){
  return `<h3>Tìm trên YouTube</h3>${searchHTML()}
  <h3>Thêm bằng ID hoặc link kênh</h3>
  <input type="text" id="cin" placeholder="${KEY()?'@tenkenh, link kênh hoặc ID UC…':'Link /channel/UC… hoặc ID UC…'}" autocapitalize="off" autocorrect="off">
  <input type="text" id="cname" placeholder="Tên hiển thị (không bắt buộc)" style="margin-top:8px">
  <div class="row"><button class="btn" id="add">Thêm</button></div><div class="msg" id="m"></div>`;
}
let ptab=store.get('ptab','ch');
const TABS=[['ch','Kênh'],['add','Thêm kênh'],['acc','Tài khoản'],['fb','Góp ý']];
// ---- góp ý: lưu vào Firestore feedback/{máy}_{ngày}; mỗi máy 1 lần/ngày (Rules cũng chặn) ----
const FB_TYPES=[['gopy','Góp ý'],['loi','Báo lỗi'],['kenh','Đề xuất kênh']];
let fbType='gopy',fbDraft=store.get('fbDraft',''),fbContact=null;
function fbTabHTML(){
  if(!G.tok())return '<p>Đăng nhập Google ở tab Tài khoản để gửi góp ý.</p>';
  if(sentToday())return `<div class="fbdone"><b>Cảm ơn bạn đã góp ý!</b><p>Mỗi máy gửi được 1 góp ý mỗi ngày. Bạn có thể gửi tiếp sau ${nextFbTime()}.</p></div>`;
  if(fbContact===null)fbContact=G.email()||'';
  return `<p>Góp ý, báo lỗi hoặc đề xuất kênh hay cho Tube Cho Bé. Mỗi máy gửi được 1 lần mỗi ngày.</p>
  <div class="sortrow">${FB_TYPES.map(([k,l])=>`<button class="chip${fbType===k?' on':''}" data-ft="${k}">${l}</button>`).join('')}</div>
  <label for="fbmsg">Nội dung</label><textarea id="fbmsg" rows="6" maxlength="1000" placeholder="${fbType==='kenh'?'Tên kênh hoặc link kênh, và lý do bạn thấy kênh hay cho bé':fbType==='loi'?'Lỗi xảy ra ở đâu, khi bạn làm gì, trên máy nào':'Bạn muốn Tube Cho Bé có thêm gì hoặc thay đổi gì?'}">${esc(fbDraft)}</textarea>
  <div class="cnt"><span id="fbcnt">${fbDraft.length}</span>/1000</div>
  <label for="fbct">Email liên hệ (không bắt buộc)</label><input type="text" id="fbct" value="${esc(fbContact)}" placeholder="Để trống nếu không cần phản hồi" autocapitalize="off" autocorrect="off" inputmode="email">
  <div class="row"><button class="btn" id="fbsend">Gửi góp ý</button></div><div class="msg" id="fbm"></div>`;
}
function wireFb(){
  panel.querySelectorAll('[data-ft]').forEach(b=>b.onclick=()=>{fbType=b.dataset.ft;fbDraft=$('#fbmsg').value;fbContact=$('#fbct').value;settings()});
  const ta=$('#fbmsg');if(!ta)return;
  ta.oninput=()=>{fbDraft=ta.value;store.set('fbDraft',fbDraft);$('#fbcnt').textContent=ta.value.length};
  $('#fbct').oninput=e=>{fbContact=e.target.value};
  $('#fbsend').onclick=async()=>{
    const m=$('#fbm'),msg=ta.value.trim(),ct=$('#fbct').value.trim();
    if(msg.length<5){m.textContent='Bạn viết thêm một chút nhé (ít nhất 5 ký tự).';return}
    if(ct&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ct)){m.textContent='Email liên hệ chưa đúng.';return}
    const b=$('#fbsend');b.disabled=true;m.textContent='Đang gửi…';
    try{await sendFeedback({type:fbType,msg,contact:ct});track('feedback_send',{type:fbType});fbDraft='';store.set('fbDraft','');settings()}
    catch(e){b.disabled=false;
      m.textContent=e.code==='permission-denied'?'Chưa gửi được: máy này đã gửi góp ý hôm nay, hoặc Firestore Rules chưa được cập nhật.':'Chưa gửi được: '+(e.code||e.message)}
  };
}
const tabs=()=>TABS.filter(t=>t[0]!=='fb'||G.tok()); // Góp ý chỉ hiện khi đã đăng nhập
function settings(){
  if(!tabs().some(t=>t[0]===ptab))ptab='ch';
  panel.innerHTML=`<div class="ptop"><div class="seg">${tabs().map(([k,l])=>`<button data-tab="${k}" class="${k===ptab?'on':''}">${l}</button>`).join('')}</div><button class="ib" id="done" aria-label="Đóng"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
  <div class="ptb">${ptab==='ch'?chTabHTML():ptab==='add'?addTabHTML():ptab==='fb'?fbTabHTML():`<h3>Đồng bộ Google</h3>${accountHTML()}<h3>Khác</h3><div class="row"><button class="btn ghost" id="ginst">Cài lên màn hình chính</button><button class="btn ghost" id="cpin">Đổi PIN</button><button class="btn ghost" id="refresh">Làm mới video</button></div><p class="ver">Tube Cho Bé · Phiên bản ${esc(typeof APP_VERSION==='string'?APP_VERSION:'không rõ')}</p>`}</div>`;
  panel.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{ptab=b.dataset.tab;store.set('ptab',ptab);settings();panel.scrollTop=0});
  $('#done').onclick=close;
  if(ptab==='ch'){
    panel.querySelectorAll('[data-ck]').forEach(cb=>cb.onchange=()=>{track('channel_toggle',{channel_id:cb.dataset.ck,enabled:cb.checked?1:0});setAllowed(new Set([...panel.querySelectorAll('[data-ck]:checked')].map(x=>x.dataset.ck)));
      const p=panel.querySelector('.ptb>p');if(p)p.textContent=`Tích chọn kênh bé được xem. Đang bật ${S.channels.length}/${allCh().length} kênh.`});
    panel.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{const id=b.dataset.rm;S.extra=S.extra.filter(x=>x.id!==id);S.channels=S.channels.filter(x=>x.id!==id);delete cache[id];store.set('cache',cache);save();settings()});
  }
  if(ptab==='add'){
    wireSearch();
    $('#add').onclick=async()=>{
      const m=$('#m'),inp=parseInput($('#cin').value);
      if(!inp){m.textContent='Không nhận ra kênh. Dán link kênh hoặc ID UC…';return}
      m.textContent='Đang kiểm tra…';
      try{const c=await resolveChannel(inp,$('#cname').value.trim());
        if(S.channels.some(x=>x.id===c.id)){m.textContent='Kênh đã có trong danh sách';return}
        allow(c);$('#cin').value='';$('#cname').value='';m.textContent='Đã thêm '+c.name;
      }catch(e){m.textContent=e.message}
    };
  }
  if(ptab==='fb'&&G.tok())wireFb();
  if(ptab==='acc'){
    wireAccount();
    $('#cpin').onclick=setPin;$('#ginst').onclick=openGuide;
    $('#refresh').onclick=()=>{cache={};store.set('cache',cache);close()};
  }
}
// ---- tìm kênh (cần API key) ----
let sQ='',sRes=[],sMsg='',sSort=store.get('sSort','subs');
const sorted=()=>sSort==='subs'?[...sRes].sort((a,b)=>b.subs-a.subs):sRes; // YouTube không cho sắp theo người đăng ký nên sắp trên kết quả trả về
const fmtN=n=>{try{return new Intl.NumberFormat('vi',{notation:'compact',maximumFractionDigits:1}).format(n)}catch(e){return n}};
function resHTML(r){const has=S.channels.some(c=>c.id===r.id);
  return `<li class="res">${r.img?`<img src="${esc(r.img)}" width="44" height="44" style="border-radius:50%;flex:none" alt="">`:''}<div><b>${esc(r.name)}</b>
  <small>${r.subs?fmtN(r.subs)+' người đăng ký':''}${r.kids?(r.subs?' · ':'')+'Dành cho trẻ em':''}</small><small class="desc">${esc(r.desc)}</small>
  <button class="lnk" data-pv="${esc(r.id)}">Xem thử video</button><div class="pv" data-pvbox="${esc(r.id)}"></div></div>
  <button class="btn${has?' ghost':''}" data-addr="${esc(r.id)}"${has?' disabled':''}>${has?'Đã thêm':'Thêm'}</button></li>`}
function searchHTML(){
  if(!KEY())return `<p>Chưa cấu hình YT_API_KEY trong code nên chưa tìm trên YouTube được. Vẫn thêm bằng ID hoặc link ở dưới.</p>`;
  return `<div class="srow"><input type="text" id="sq" value="${esc(sQ)}" placeholder="Ví dụ: bài hát thiếu nhi" enterkeyhint="search" autocorrect="off"><button class="btn" id="sgo">Tìm</button></div>
  <div class="sortrow"><span>Sắp xếp:</span>${[['subs','Nhiều người đăng ký'],['rel','Liên quan nhất']].map(([k,l])=>`<button class="chip${sSort===k?' on':''}" data-sort="${k}">${l}</button>`).join('')}</div>
  <div class="msg" id="sm">${esc(sMsg)}</div><ul class="list" id="sres">${sorted().map(resHTML).join('')}</ul>`;
}
async function doSearch(){
  const q=$('#sq').value.trim();if(!q)return;track('search',{search_term:q.slice(0,100)});sQ=q;$('#sm').textContent='Đang tìm…';
  try{
    const j=await api('search?part=snippet&type=channel&maxResults=50&safeSearch=strict&relevanceLanguage=vi&q='+encodeURIComponent(q));
    const ids=(j.items||[]).map(i=>i.id?.channelId||i.snippet?.channelId).filter(Boolean);
    if(!ids.length){sRes=[];sMsg='Không tìm thấy kênh nào'}
    else{const d=await api('channels?part=snippet,statistics,status&id='+ids.join(','));
      const m=Object.fromEntries((d.items||[]).map(x=>[x.id,x]));
      sRes=ids.map(id=>m[id]).filter(Boolean).map(x=>({id:x.id,name:x.snippet.title,img:x.snippet.thumbnails?.default?.url||'',
        desc:(x.snippet.description||'').replace(/\s+/g,' ').slice(0,100),subs:x.statistics?.hiddenSubscriberCount?0:+(x.statistics?.subscriberCount||0),kids:!!x.status?.madeForKids}));
      sMsg=sRes.length+' kênh'}
  }catch(e){sMsg='Lỗi: '+e.message}
  settings();const r=$('#sm');if(r)r.scrollIntoView({block:'start'});
}
function wireSearch(){
  const go=$('#sgo');if(!go)return;go.onclick=doSearch;
  panel.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{sSort=b.dataset.sort;store.set('sSort',sSort);
    panel.querySelectorAll('[data-sort]').forEach(x=>x.classList.toggle('on',x===b));$('#sres').innerHTML=sorted().map(resHTML).join('')});
  $('#sq').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#sq').blur();doSearch()}};
  $('#sres').onclick=async e=>{
    const a=e.target.closest('[data-addr]');
    if(a&&!a.disabled){const r=sRes.find(x=>x.id===a.dataset.addr);if(!r||S.channels.some(c=>c.id===r.id))return;
      allow({id:r.id,name:r.name,img:r.img});a.textContent='Đã thêm';a.disabled=true;a.classList.add('ghost');return}
    const p=e.target.closest('[data-pv]');if(!p)return;
    const box=panel.querySelector(`[data-pvbox="${CSS.escape(p.dataset.pv)}"]`);
    if(box.innerHTML){box.innerHTML='';p.textContent='Xem thử video';return}
    box.innerHTML='<small>Đang tải…</small>';
    try{const v=(await channelVideos(p.dataset.pv,6)).slice(0,6);
      box.innerHTML=v.length?v.map(x=>`<div><img src="${thumb(x.id)}" alt=""><span>${esc(x.t)}</span></div>`).join(''):'<small>Kênh chưa có video</small>';
      p.textContent='Ẩn video';
    }catch(err){box.innerHTML=`<small>${esc(err.message)}</small>`}
  };
}
