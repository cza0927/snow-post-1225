'use strict';
const $=id=>document.getElementById(id),qs=s=>document.querySelector(s);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const show=(id,on=true)=>$(id).hidden=!on;
const txt=(id,s)=>$(id).textContent=s;
const button=(id,f)=>$(id).addEventListener('click',f);
const pad=n=>String(n).padStart(2,'0');
const stampDate=s=>s.replaceAll('-','.');
const dayNumber=d=>1+Math.round((Date.parse(d)-Date.parse(gift.start))/86400000);
const from64=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
let gift,view='cover',active=-1,prevFocus,openPanel='',seen=new Set(),startTime=0,opening=false;
async function loadGift(link){
 try{
  const keyString=link.split('#').pop().trim().slice(0,43);
  const key=await crypto.subtle.importKey('raw',from64(keyString),'AES-GCM',false,['decrypt']);
  const data=from64(window.parcel);
  const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.subarray(0,12)},key,data.subarray(12));
  albumKey=key;gift=JSON.parse(new TextDecoder().decode(clear));
  txt('address',gift.to+'，你有一封圣诞来信');
  txt('from',gift.from+' 寄于　'+stampDate(gift.sent));
  txt('range',stampDate(gift.start)+'　—　'+stampDate(gift.sent));
  txt('readLabel','给'+gift.to+'的信');
  txt('love',gift.to+'，你有一棵小小的树。\n我有一棵树，挂满了你。');
  const num=document.createElement('b');num.textContent=dayNumber(gift.sent);
  $('days').replaceChildren('在一起的第',num,'天');
  txt('recipient',gift.to);
  $('paragraphs').replaceChildren(...gift.letter.map(s=>{const p=document.createElement('p');p.textContent=s;return p}));
  txt('signature','永远爱你的 '+gift.from+'\n'+stampDate(gift.sent));
  build();return true;
 } catch{ return false; }
}
let loading=loadGift(location.hash);
const coordinates=[[54.6,31.3],[34,42.9],[63.4,47.5],[35.8,52.6],[24.1,66.2],[81,67.6]];
// Only ciphertext is fetched. The decrypted blob URLs exist for this browsing session.
let albumKey;
const photos=new Map(),inflight=new Map(),stale=new WeakMap();
const promiseFor=async id=>{
 if(photos.has(id)){let url=photos.get(id);photos.delete(id);photos.set(id,url);return url}
 if(inflight.has(id))return inflight.get(id);
 const task=(async()=>{
  const ctrl=new AbortController(),limit=setTimeout(()=>ctrl.abort(),22000);
  try{
   const r=await fetch('./parcels/'+id+'.bin',{signal:ctrl.signal,credentials:'omit'});
   if(!r.ok)throw Error('load failed');
   const bytes=new Uint8Array(await r.arrayBuffer());
   const result=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12)},albumKey,bytes.subarray(12));
   const url=URL.createObjectURL(new Blob([result],{type:'image/webp'}));photos.set(id,url);
   if(photos.size>54){const inUse=new Set([...document.images].map(img=>img.getAttribute('src')));
    for(const [old,value] of photos)if(!inUse.has(value)&&photos.size>54){URL.revokeObjectURL(value);photos.delete(old)}}
   return url;
  }finally{clearTimeout(limit);inflight.delete(id)}
 })();inflight.set(id,task);return task;
};
function paint(img,p,big=false){
 const token={};stale.set(img,token);delete img.dataset.fail;
 if(!big||img.dataset.photo!==p.small){img.removeAttribute('src');img.dataset.photo=p.small}
 const current=()=>stale.get(img)===token&&img.isConnected;
 if(big&&!photos.has(p.large)){
  promiseFor(p.small).then(url=>{if(current()&&!img.getAttribute('src'))img.src=url}).catch(()=>{});
 }
 promiseFor(big?p.large:p.small).then(url=>{if(current())img.src=url}).catch(()=>{if(current())img.dataset.fail='1'})
}
const lazy=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
 if(!isIntersecting)return;
 lazy.unobserve(target);paint(target,target.item)
}),{root:qs('.scroll'),rootMargin:'180px 80px'});
function make(tag,cls='',text=''){
 const a=document.createElement(tag);if(cls)a.className=cls;a.textContent=text;return a
}
function thumb(p){
 const img=make('img');img.alt='';img.item=p;lazy.observe(img);return img
}
function numPhotos(){return gift.events.reduce((n,e)=>n+e.list.length,0)}
let filter='全部',scrollPos=0,frame=0,bag=[],visibleIds=[],returnToBook=false;
function build(){
 $('lights').replaceChildren();$('grid').replaceChildren();
 gift.features.forEach((id,i)=>{
  const btn=make('button','bauble'),number=make('span','',i+1);
  btn.append(number);btn.style.cssText='left:'+coordinates[i][0]+'%;top:'+coordinates[i][1]+'%;--delay:-'+i*.46+'s';
  btn.setAttribute('aria-label',gift.events[id].title);btn.onclick=()=>{returnToBook=false;memory(id)};$('lights').append(btn)
 });
 const star=make('button');star.id='star';star.setAttribute('aria-label','再点亮一次圣诞树');star.onclick=illuminate;$('lights').append(star);
 qs('.deck').textContent=gift.events.length+' 封回忆 · '+numPhotos()+' 张照片';
 $('years').replaceChildren();
 const years=[...new Set(gift.events.filter(e=>e.date).map(e=>e.date.slice(0,4)))].sort();
 for(const label of ['全部',...years,'番外','纪念日']){
  const b=make('button','',label);b.onclick=()=>{filter=label;scrollPos=0;renderBook()};$('years').append(b);
 }
}
function panel(id,label){
 if(!openPanel)prevFocus=document.activeElement;
 openPanel=id;show('dialog');
 for(const el of ['index','memory','letter','missing'])show(el,el===id);
 show('all',id==='memory');
 txt('heading',label);qs('.scroll').scrollTop=0;qs('.close').focus({preventScroll:true});
 $('forest').inert=$('cover').inert=qs('.top').inert=true;
}
function closePanel(){
 if(openPanel==='index')scrollPos=qs('.scroll').scrollTop;
 show('dialog',false);openPanel='';$('forest').inert=$('cover').inert=qs('.top').inert=false;
 if(prevFocus?.isConnected)prevFocus.focus({preventScroll:true});
}
function renderBook(){
 const time=filter==='纪念日';
 [...$('years').children].forEach(b=>{b.classList.toggle('selected',b.textContent===filter);b.setAttribute('aria-pressed',String(b.textContent===filter))});
 show('grid',!time);show('timeline',time);$('grid').replaceChildren();$('timeline').replaceChildren();visibleIds=[];
 if(time)calendar();
 else gift.events.forEach((event,i)=>{
  if(filter!=='全部'&&(filter==='番外'?!!event.date:!event.date.startsWith(filter)))return;
  visibleIds.push(i);
  const item=make('button'),cover=make('span','tile'),p=event.list[event.cover];
  const image=thumb(p);
  if(p.w/p.h>1.5)image.style.objectPosition='left center';
  cover.append(image,make('b','',event.list.length+' 张'));
  item.append(cover,make('strong','',event.title),make('small','',event.date?stampDate(event.date):'番外 · '+pad(i-gift.events.findIndex(e=>!e.date)+1)));
  item.onclick=()=>memory(i);$('grid').append(item);
 });
 qs('.scroll').scrollTop=scrollPos;
}
function calendar(){
 const start=Date.parse(gift.start),end=Date.parse(gift.sent),day=86400000,entries=[];
 const add=(t,label,needsPhoto=false)=>entries.push({t,label,needsPhoto});
 add(start,'在一起的第 1 天');
 for(let n=100;start+day*(n-1)<=end;n+=100)add(start+(n-1)*day,'第 '+n+' 天',true);
 for(let k=1;;k++){const d=new Date(start);d.setUTCFullYear(d.getUTCFullYear()+k);if(+d>end)break;add(+d,k+' 周年')}
 add(end,'圣诞节 · 第 '+dayNumber(gift.sent)+' 天');
 entries.sort((a,b)=>a.t-b.t).forEach(({t,label,needsPhoto})=>{
  const matches=[];
  gift.events.forEach((e,id)=>{
   let best=Infinity,f=0;
   e.list.forEach((p,j)=>{const diff=Math.abs(Date.parse(p.date)-t)/day;if(diff<best){best=diff;f=j}});
   if(best<=3)matches.push({id,best,f});
  });
  if(needsPhoto&&!matches.length)return;
  const box=make('div');box.append(make('time','',stampDate(new Date(t).toISOString().slice(0,10))),make('b','',label));
  matches.sort((a,b)=>a.best-b.best);
  matches.filter(m=>m.best===matches[0].best).forEach(({id,f,best})=>{
   const e=gift.events[id],p=e.list[f],jump=make('button');
   const gap=Date.parse(p.date)>t?'后':'前';
   jump.append(thumb(e.list[e.cover].date===p.date?e.list[e.cover]:p),make('span','',e.title+'\n'+(best?stampDate(p.date)+' · '+best+' 天'+gap:'这一天')),make('i','','›'));
   jump.onclick=()=>memory(id,f);box.append(jump)
  });
  if(t===end){const b=make('button');b.append(thumb(gift.surprise),make('span','','打开圣诞来信'),make('i','','›'));b.onclick=letter;box.append(b)}
  else if(!matches.length){
   const next=entries.find(e=>e.t>t&&!e.label.startsWith('第'));
   if(next)box.append(make('small','', '再过 '+Math.round((next.t-t)/day)+' 天，就是我们的'+next.label.split(' · ')[0]+'。'));
  }
  $('timeline').append(box)
 })
}
function memory(i,at=0){
 if(openPanel==='index'){scrollPos=qs('.scroll').scrollTop;returnToBook=true}
 const total=gift.events.length;
 active=(i+total)%total;
 const event=gift.events[active];
 const slot=gift.features.indexOf(active);
 if(slot!==-1){
  seen.add(slot);$('lights').children[slot].classList.add('seen');
  txt('hint',seen.size===gift.features.length?'六枚邮票，全部签收了 ♡':'已收集 '+seen.size+' / '+gift.features.length+' 枚邮票')
 }
 txt('title',event.title);txt('desc',event.description);
 panel('memory','');chime(76+active%6*.5);
 $('strip').replaceChildren();show('strip',event.list.length>1);
 if(event.list.length>1)event.list.forEach((p,j)=>{
  const b=make('button');b.append(thumb(p));b.setAttribute('aria-label','第 '+(j+1)+' 张');b.onclick=()=>setFrame(j);$('strip').append(b)
 });
 setFrame(at);
 if(!reduced)$('memory').animate([{opacity:.35,transform:'translateX(6px)'},{opacity:1,transform:'none'}],{duration:220})
}
function setFrame(n){
 const event=gift.events[active],list=event.list;
 frame=(n+list.length)%list.length;
 const p=list[frame],date=p.date;
 const y=date?Number(date.slice(0,4))-Number(gift.start.slice(0,4)):0;
 const day=date?dayNumber(date):null;
 const badge=day?(date.slice(5)===gift.start.slice(5)&&y>0?y+' 周年 · 第 '+day+' 天':'第 '+day+' 天'+((day-1)%100===0&&day>1?' · 满 '+(day-1)+' 天':'')):'';
 const dateLine=date?stampDate(date)+'　·　'+badge:event.date?stampDate(event.date)+'　·　旅行手记':'番外　·　'+gift.to+'的日常';
 txt('meta',dateLine);txt('fullDate',dateLine);txt('caption',p.caption);
 const pos=pad(frame+1)+' / '+pad(list.length);
 txt('heading','PHOTO　'+pos);txt('count',pos);
 const one=list.length===1;
 txt('continue',active===gift.events.length-1?'打开圣诞信 ♡':'下一封回忆 ›');
 for(const b of ['prev','nextBtn','newer','older'])$(b).style.visibility=one?'hidden':'';
 show('find',active===gift.mirror);
 $('photo').style.setProperty('--pr',p.w+'/'+p.h);
 $('photo').style.setProperty('--pw',Math.round(Math.min(.79*$('stage').clientWidth,.36*p.w/p.h*$('stage').clientHeight))+'px');
 $('photo').alt=event.title+' '+pos;
 paint($('photo'),p,true);
 const strip=$('strip');
 if(!one){
  [...strip.children].forEach((b,j)=>b.classList.toggle('chosen',j===frame));
  const b=strip.children[frame];
  strip.scrollLeft+=b.getBoundingClientRect().left-strip.getBoundingClientRect().left-(strip.clientWidth-b.offsetWidth)/2
 }
 if(!$('full').hidden)fullPhoto();
}
function step(d){setFrame(frame+d)}
function index(){
 if(openPanel==='memory'&&!returnToBook){filter='全部';scrollPos=0}
 panel('index','NORTH POLE　/　POSTAGE');renderBook()
}
function letter(){panel('letter','CHRISTMAS　/　'+stampDate(gift.sent));chime(81)}
button('album',index);button('all',index);button('read',letter);
button('prev',()=>step(-1));button('nextBtn',()=>step(1));
button('continue',()=>active===gift.events.length-1?letter():memory(active+1));
button('random',()=>{
 if(!bag.length)bag=gift.events.map((_,i)=>i);
 let i=Math.floor(Math.random()*bag.length);
 if(bag[i]===active&&bag.length>1)i=(i+1)%bag.length;
 memory(bag.splice(i,1)[0])
});
qs('.close').onclick=closePanel;
$('dialog').onclick=e=>{if(e.target===$('dialog'))closePanel()};
let touch;
$('memory').addEventListener('touchstart',e=>{touch=e.target.closest('#strip')||e.touches.length!==1?null:e.touches[0]},{passive:true});
$('memory').addEventListener('touchend',e=>{
 if(!touch)return;
 const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
 if(Math.abs(dx)>46&&Math.abs(dx)>1.5*Math.abs(dy))step(dx<0?1:-1);touch=null;
},{passive:true});
let scale=1,dx=0,dy=0;
const surface=$('surface'),points=new Map();
function zoomTo(k,x=0,y=0){
 scale=Math.min(6,Math.max(1,k));
 const p=gift.events[active].list[frame],w=surface.clientWidth,h=surface.clientHeight;
 const fit=Math.min(w/p.w,h/p.h),mx=Math.max(0,(p.w*fit*scale-w)/2),my=Math.max(0,(p.h*fit*scale-h)/2);
 dx=Math.min(mx,Math.max(-mx,x));dy=Math.min(my,Math.max(-my,y));
 $('enlarged').style.transform='translate('+dx+'px,'+dy+'px) scale('+scale+')';txt('zoom',scale>1?'1×':'2×')
}
function fullPhoto(mirror=false){
 const p=gift.events[active].list[frame];
 show('full');$('dialog').inert=true;$('shrink').focus({preventScroll:true});
 paint($('enlarged'),p,true);
 if(mirror){
  const fit=Math.min(surface.clientWidth/p.w,surface.clientHeight/p.h);
  const [x,y]=[[.523,.325],[.525,.34],[.61,.32],[.601,.36]][frame]||[.56,.35];
  zoomTo(5.6,(.5-x)*p.w*fit*5.6,(.5-y)*p.h*fit*5.6)
 }else zoomTo(1)
}
function shrink(){show('full',false);$('dialog').inert=false;points.clear();$('print').focus({preventScroll:true})}
button('print',()=>fullPhoto());button('find',()=>fullPhoto(true));
button('shrink',shrink);button('older',()=>step(-1));button('newer',()=>step(1));
button('zoom',()=>zoomTo(scale>1?1:2));
let origin,dist=0,pinched=false,tapTime=0;
const distance=()=>{const [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y)};
surface.onpointerdown=e=>{
 const p={x:e.clientX,y:e.clientY};surface.setPointerCapture(e.pointerId);points.set(e.pointerId,p);
 if(points.size===1){origin=p;pinched=false}else{pinched=true;dist=distance()}
};
surface.onpointermove=e=>{
 if(!points.has(e.pointerId))return;
 const last=points.get(e.pointerId);points.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(points.size===2){const next=distance();if(dist>0)zoomTo(scale*next/dist,dx*next/dist,dy*next/dist);dist=next}
 else if(scale>1)zoomTo(scale,dx+e.clientX-last.x,dy+e.clientY-last.y)
};
surface.onpointercancel=()=>points.clear();
surface.onpointerup=e=>{
 if(!points.delete(e.pointerId)||pinched)return;
 const x=e.clientX-origin.x,y=e.clientY-origin.y;
 if(scale===1&&Math.abs(x)>45&&Math.abs(x)>1.5*Math.abs(y))step(x<0?1:-1);
 else if(Math.hypot(x,y)<8){
  if($('enlarged').dataset.fail)fullPhoto();
  else if(Date.now()-tapTime<320||e.pointerType==='mouse')zoomTo(scale>1?1:2);
  tapTime=Date.now();
 }
};
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(!$('full').hidden)shrink();else if(openPanel)closePanel();else if(view==='final')again();else if(opening)finish();else if(view==='tree')home()}
 if(openPanel==='memory'&&['ArrowLeft','ArrowRight'].includes(e.key))step(e.key==='ArrowLeft'?-1:1)
});

let revealTimer,playTimer;
function illuminate(){
 clearTimeout(playTimer);clearTimeout(revealTimer);
 opening=true;startTime=performance.now();$('forest').className='playing dark';
 if(reduced){finish();return}
 revealTimer=setTimeout(()=>$('forest').classList.remove('dark'),720);
 playTimer=setTimeout(finish,4700);chime(79);chime(86,.35)
}
function finish(){
 clearTimeout(playTimer);clearTimeout(revealTimer);
 opening=false;$('forest').className='';chime(88);chime(91,.18);
}
function enter(){
 view='tree';$('cover').classList.add('out');$('cover').inert=true;show('forest');show('home');qs('.logo').hidden=true;illuminate();
}
function home(){
 clearTimeout(playTimer);clearTimeout(revealTimer);opening=false;view='cover';
 $('cover').classList.remove('out');$('cover').inert=false;show('forest',false);show('home',false);qs('.logo').hidden=false;
}
button('home',home);button('skip',finish);
button('open',async()=>{
 if(!userMuted&&!enabled)music(true);
 if(await loading){enter()}else panel('missing','NORTH POLE　/　DELIVERY')
});
button('unlock',async()=>{
 const input=qs('#missing input');loading=loadGift(input.value);
 if(await loading){input.value='';closePanel();enter()}else txt('error','这把钥匙没有打开信封，请检查链接是否完整。')
});
window.addEventListener('hashchange',()=>location.reload());
button('kiss',()=>{
 closePanel();view='final';$('stage').classList.add('final');$('forest').inert=true;paint($('secret'),gift.surprise,true);show('ending');startTime=performance.now();
 [72,76,79,83,84].forEach((n,i)=>chime(n,i*.18));$('again').focus({preventScroll:true})
});
function again(){view='tree';$('stage').classList.remove('final');$('forest').inert=false;show('ending',false)}
button('again',again);
// Small original music-box waltz, synthesized on a user gesture.
let ac,master,enabled=false,userMuted=false,beat=0,timer=0;
const score=[[48,67,72,76,79,76,72],[43,71,74,79,83,81,79],[45,69,72,76,81,79,76],[40,67,71,76,79,76,74],[41,65,69,72,77,76,72],[48,67,72,76,79,76,72],[38,65,69,74,77,76,74],[43,67,71,74,79,0,74],[45,69,72,76,81,84,83],[40,67,71,76,79,0,76],[41,65,69,72,81,79,77],[48,67,72,76,79,76,72],[38,65,69,74,77,81,79],[43,67,71,74,76,74,71],[48,64,67,72,76,79,84],[48,67,72,76,0,0,0]];
function tone(n,t,volume,duration){
 if(!n||!enabled)return;
 const fundamental=440*2**((n-69)/12);
 for(const [ratio,level,life] of [[1,1,duration],[2.003,.24,duration*.53],[3.997,.06,.24]]){
  const osc=ac.createOscillator(),g=ac.createGain();
  osc.frequency.value=fundamental*ratio;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(volume*level,t+.016);g.gain.exponentialRampToValueAtTime(.00001,t+life);
  osc.connect(g).connect(master);osc.start(t);osc.stop(t+life+.04)
 }
}
function chime(n,delay=0){if(enabled)tone(n,ac.currentTime+delay,.096,2)}
function tick(){
 if(!enabled||document.hidden)return;
 const bar=score[Math.floor(beat/6)%score.length],i=beat%6;
 tone(bar[i+1],ac.currentTime,i<3?.044:.075,2.3);
 if(!i)tone(bar[0],ac.currentTime,.063,3.4);
 beat++;timer=setTimeout(tick,375);
}
function music(on){
 clearTimeout(timer);
 try{
 if(on){
  if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.connect(ac.destination)}
  ac.resume();master.gain.setTargetAtTime(.72,ac.currentTime,.06);enabled=true;tick()
 }else{enabled=false;if(master)master.gain.setTargetAtTime(0,ac.currentTime,.04)}
 }catch{enabled=false}
 $('audio').setAttribute('aria-pressed',String(enabled));$('audio').setAttribute('aria-label',enabled?'关闭音乐':'开启音乐')
}
button('audio',()=>{userMuted=enabled;music(!enabled)});
document.addEventListener('visibilitychange',()=>{
 if(!enabled)return;
 if(document.hidden){clearTimeout(timer);ac.suspend()}else{ac.resume();clearTimeout(timer);tick()}
});
// Project the falling snow at different depths and reveal the garland from bottom to top.
const canvas=$('snow'),ctx=canvas.getContext('2d');
let w,h,aw,flakes=[],last=0;
function fit(){
 w=canvas.clientWidth;h=canvas.clientHeight;aw=Math.max(w,h*.5628);
 let r=Math.min(window.devicePixelRatio||1,2);
 canvas.width=Math.round(w*r);canvas.height=Math.round(h*r);ctx.setTransform(r,0,0,r,0,0);
 flakes=Array.from({length:96},()=>({x:Math.random()*w,y:Math.random()*h,r:.3+Math.random()**2*1.6,a:Math.random()*6.28}))
}
fit();new ResizeObserver(fit).observe($('stage'));
function glow(x,y,r,amount){
 const grad=ctx.createRadialGradient(x,y,0,x,y,r);
 grad.addColorStop(0,'rgba(255,255,223,'+amount+')');grad.addColorStop(.18,'rgba(255,225,139,'+amount*.83+')');grad.addColorStop(1,'rgba(255,155,38,0)');
 ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,r*2,r*2)
}
function draw(time){
 requestAnimationFrame(draw);
 const dt=Math.min((time-last)/1000,.09);
 if(time-last<(reduced?300:32))return;
 last=time;ctx.clearRect(0,0,w,h);
 if(openPanel)return;
 const t=(time-startTime)/1000;
 if(view==='tree'&&!reduced){
  const p=opening?Math.max(0,Math.min(1,(t-.38)/3.42)):1;
  ctx.globalCompositeOperation='lighter';
  if(opening){
   for(let j=0;j<95;j++){
    const u=p-j/435;if(u<0)break;
    const x=w/2+Math.sin(u*8*Math.PI)*(1-u)*aw*.455,y=h*(.746-.55*u);
    glow(x+Math.sin(time/49+j*3)*j*.09,y+Math.cos(j*11+time/130)*j*.1,j===0?23:7,(1-j/95)*.77)
   }
  }
  if(p>.94){
   const strength=opening?.97:.42+.09*Math.cos(time/430);
   glow(w/2,h*.196,aw*(opening?.25:.13),strength);
  }
  ctx.globalCompositeOperation='source-over';
 }
 if(!reduced){
  for(const f of flakes){
   f.y+=dt*(8+f.r*16);f.x+=dt*(3+7*Math.sin(f.a+time/1780));if(f.y>h){f.y=-2;f.x=Math.random()*w}if(f.x>w)f.x=0;
   ctx.beginPath();ctx.fillStyle='rgba(255,253,240,'+(.26+f.r*.22)+')';ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fill()
  }
 }
 if(view==='final'&&!reduced){
  ctx.globalCompositeOperation='lighter';
  for(let j=0;j<45;j++){
   let a=2*Math.PI*j/45,b=(t*.38+j/45)%1;
   glow(w/2+Math.sin(a)*w*b*.8,h*.46+Math.cos(a)*w*b*.8+55*b*b,5,(1-b)*.9)
  }ctx.globalCompositeOperation='source-over';
 }
}
requestAnimationFrame(draw);

