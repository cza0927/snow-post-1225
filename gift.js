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
  gift=JSON.parse(new TextDecoder().decode(clear));
  txt('address',gift.to+'，你有一封圣诞来信');
  txt('from',gift.from+' 寄于　'+stampDate(gift.sent));
  txt('range',stampDate(gift.start)+'　—　'+stampDate(gift.sent));
  txt('readLabel','给'+gift.to+'的信');
  txt('love',gift.to+'，圣诞快乐。\n下一张照片，等我们一起拍。');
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
function pic(el,i){el.style.backgroundPosition=(i%3*50)+'% '+(Math.floor(i/3)*100)+'%'}
function build(){
 $('lights').replaceChildren();$('grid').replaceChildren();
 gift.memories.forEach(([date,title],i)=>{
  const btn=document.createElement('button'),number=document.createElement('span');
  btn.className='bauble';number.textContent=i+1;btn.append(number);
  btn.style.cssText='left:'+coordinates[i][0]+'%;top:'+coordinates[i][1]+'%;--delay:-'+i*.46+'s';
  btn.setAttribute('aria-label',title);btn.onclick=()=>memory(i);$('lights').append(btn);
  const card=document.createElement('button'),tile=document.createElement('span');
  tile.className='stamp';pic(tile,i);card.append(tile,stampDate(date));card.setAttribute('aria-label',title);
  card.onclick=()=>memory(i);$('grid').append(card)
 });
 let star=document.createElement('button');star.id='star';star.setAttribute('aria-label','再点亮一次圣诞树');star.onclick=illuminate;$('lights').append(star)
}
function panel(id,label){
 if(!openPanel)prevFocus=document.activeElement;
 openPanel=id;show('dialog');
 for(const el of ['index','memory','letter','missing'])show(el,el===id);
 txt('heading',label);qs('.scroll').scrollTop=0;qs('.close').focus({preventScroll:true});
 $('forest').inert=$('cover').inert=qs('.top').inert=true;
}
function closePanel(){
 show('dialog',false);openPanel='';$('forest').inert=$('cover').inert=qs('.top').inert=false;
 if(prevFocus?.isConnected)prevFocus.focus({preventScroll:true});
}
function memory(i){
 const count=gift.memories.length;
 active=(i+count)%count;
 const [date,title,caption]=gift.memories[active];
 const yearDiff=Number(date.slice(0,4))-Number(gift.start.slice(0,4));
 const day=date.length===10?dayNumber(date):null;
 const mark=day?(date.slice(5)===gift.start.slice(5)&&yearDiff>0?yearDiff+' 周年':'第 '+day+' 天'):'旅行来信';
 txt('meta',stampDate(date)+'　·　'+mark);txt('title',title);txt('caption',caption);
 seen.add(active);$('lights').children[active].classList.add('seen');
 txt('hint',seen.size===count?'六枚邮票，全部签收了 ♡':'已收集 '+seen.size+' / '+count+' 枚邮票');
 pic($('print'),active);panel('memory','MEMORIES　/　'+pad(active+1)+' — '+pad(count));chime(76+active*.5);
 if(!reduced)$('memory').animate([{opacity:.35,transform:'translateX(6px)'},{opacity:1,transform:'none'}],{duration:240});
}
function index(){panel('index','NORTH POLE　/　POSTAGE')}
function letter(){panel('letter','CHRISTMAS　/　'+stampDate(gift.sent));chime(81)}
button('album',index);button('all',index);button('read',letter);
button('prev',()=>memory(active-1));button('nextBtn',()=>memory(active+1));
let bag=[];
button('random',()=>{
 if(!bag.length)bag=gift.memories.map((_,i)=>i);
 let i=Math.floor(Math.random()*bag.length);
 if(bag[i]===active&&bag.length>1)i=(i+1)%bag.length;
 memory(bag.splice(i,1)[0])
});
qs('.close').onclick=closePanel;
$('dialog').onclick=e=>{if(e.target===$('dialog'))closePanel()};
let touch;
$('memory').addEventListener('touchstart',e=>{touch=e.touches[0]},{passive:true});
$('memory').addEventListener('touchend',e=>{
 if(!touch)return;
 const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
 if(Math.abs(dx)>46&&Math.abs(dx)>1.5*Math.abs(dy))memory(active+(dx<0?1:-1));touch=null;
},{passive:true});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(openPanel)closePanel();else if(view==='final')again();else if(opening)finish();else if(view==='tree')home()}
 if(openPanel==='memory'&&['ArrowLeft','ArrowRight'].includes(e.key))memory(active+(e.key==='ArrowLeft'?-1:1))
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
 closePanel();view='final';$('stage').classList.add('final');$('forest').inert=true;show('ending');startTime=performance.now();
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

