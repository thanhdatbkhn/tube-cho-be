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
    v=await channelVideos(ch.id,50,2);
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

