import {clock,dock,height,ids,launcher,start,width} from './stock.mjs';
import {apply,read,setup} from './bench.mjs';
import {nativeHeight,nativeWidth,ticket,traceCsv} from './paper.mjs';
import {resume,save} from './archive.mjs';
import {mountHandoverBoard} from './handover-view.mjs';

const at=id=>document.getElementById(id);
const track=at('track');
const face=track.getContext('2d');
const size=50;
const margin=26;
const plot=({x,y})=>[margin+size*x,margin+size*(height-y)];
const ratio=tick=>String(tick/clock);
let state=setup();
let selectedHit=-1;
let lastResults=null;

const PAD_CN={W:'西轨垫 W（左）',E:'东轨垫 E（右）',S:'南轨垫 S（下）',N:'北轨垫 N（上）'};

function renderTouchDetail(results){
  const box=at('touch-detail');
  const hit=selectedHit>=0?results.hits[selectedHit]:null;
  if(!hit){box.hidden=true;box.replaceChildren();return;}
  box.hidden=false;
  const row=(label,value,cls='')=>{
    const d=document.createElement('div');d.className=`td-row ${cls}`;
    const k=document.createElement('span');k.className='td-k';k.textContent=label;
    const v=document.createElement('span');v.className='td-v';v.textContent=value;
    d.append(k,v);return d;
  };
  box.replaceChildren();
  const head=document.createElement('div');head.className='td-head';
  const title=document.createElement('strong');
  title.textContent=`原触 #${selectedHit+1} · 原钟格 ${hit.tick}（${ratio(hit.tick)} 拍）`;
  const close=document.createElement('button');close.type='button';close.className='td-close';close.textContent='×';
  close.setAttribute('aria-label','Close touch detail');
  close.addEventListener('click',()=>{selectedHit=-1;draw();});
  head.append(title,close);box.append(head);
  box.append(row('垫号',hit.pads.map(p=>`${p} · ${PAD_CN[p]}`).join('；')));
  box.append(row('原触位',`(${hit.x}, ${hit.y})（左下原点，台宽 8 高 4）`));
  box.append(row('来件方向',`(${hit.inVx}, ${hit.inVy})　触前速度，对应轴未翻`));
  box.append(row('去件方向',`(${hit.vx}, ${hit.vy})　触后速度，触垫轴已翻一次`,'td-out'));
  if(hit.pads.length>1){
    const note=document.createElement('p');note.className='td-note';
    note.textContent='角上同一时刻发生的两条触边在此合并为一条原触记录：两条边都记入，同一轴只反一次（Ash 的 E+N 即此情形）。';
    box.append(note);
  }
}

function renderTrack(results){
  face.clearRect(0,0,track.width,track.height);
  face.fillStyle='#204854';
  face.fillRect(margin,margin,width*size,height*size);
  face.strokeStyle='#3d6270';face.lineWidth=1;
  for(let x=1;x<width;x++){
    face.beginPath();face.moveTo(margin+x*size,margin);face.lineTo(margin+x*size,margin+height*size);face.stroke();
  }
  for(let y=1;y<height;y++){
    face.beginPath();face.moveTo(margin,margin+y*size);face.lineTo(margin+width*size,margin+y*size);face.stroke();
  }
  face.lineWidth=4;
  face.strokeStyle='#9cc6c1';
  face.strokeRect(margin,margin,width*size,height*size);
  face.strokeStyle='#e5bc71';
  face.beginPath();face.moveTo(...plot(start));
  for(const point of [...results.hits,results.point])face.lineTo(...plot(point));
  face.stroke();
  face.fillStyle='#ffbc84';
  for(const [index,hit] of results.hits.entries()){
    face.beginPath();face.arc(...plot(hit),6,0,2*Math.PI);face.fill();
    if(index===selectedHit){
      face.strokeStyle='#fff3d6';face.lineWidth=2.5;
      face.beginPath();face.arc(...plot(hit),11,0,2*Math.PI);face.stroke();
    }
  }
  face.strokeStyle='#8ff8de';
  face.beginPath();face.arc(...plot(dock),10,0,2*Math.PI);face.stroke();
  face.fillStyle='#f0f7e9';
  face.beginPath();face.arc(...plot(results.point),7,0,2*Math.PI);face.fill();
}

function draw(){
  const results=read(state);
  lastResults=results;
  if(selectedHit>=results.hits.length)selectedHit=-1;
  renderTrack(results);
  at('launcher').value=state.id;
  at('launch').disabled=state.mode!=='ready';
  at('launcher').disabled=state.mode==='moving';
  at('step').disabled=state.mode!=='moving';
  at('finish').disabled=state.mode!=='moving';
  at('png').disabled=state.mode!=='done';
  at('csv').disabled=state.mode==='ready';
  at('time').textContent=ratio(results.point.tick);
  at('point').textContent=`(${results.point.x}, ${results.point.y})`;
  at('velocity').textContent=`(${results.point.vx}, ${results.point.vy})`;
  at('contacts').textContent=String(results.count);
  at('outcome').textContent=state.mode==='done'?(results.delivered?'Dock reached':'Run complete outside dock'):(state.mode==='moving'?'In flight':'Ready');
  at('ledger').replaceChildren(...results.hits.map((hit,index)=>{
    const line=document.createElement('li');
    line.dataset.pads=hit.pads.join('+');
    line.tabIndex=0;
    line.setAttribute('role','button');
    line.classList.add('touch-row');
    if(index===selectedHit)line.classList.add('selected');
    line.title='Click to inspect original tick, pad number, position and incoming/outgoing directions';
    line.textContent=`#${index+1} ${hit.pads.join(' + ')} at ${ratio(hit.tick)} · (${hit.x}, ${hit.y})`;
    const inspect=()=>{selectedHit=index;draw();};
    line.addEventListener('click',inspect);
    line.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();inspect();}});
    return line;
  }));
  at('empty-ledger').hidden=results.hits.length>0;
  renderTouchDetail(results);
}

function act(type){
  try{state=apply(state,type);at('message').textContent='';draw();}catch(error){at('message').textContent=error.message;}
}

function download(name,blob){
  const link=document.createElement('a');
  const url=URL.createObjectURL(blob);
  link.href=url;link.download=name;link.hidden=true;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1200);
}

for(const id of ids)at('launcher').add(new Option(launcher(id).label,id));
at('launcher').addEventListener('change',event=>{
  if(state.mode==='moving'){event.target.value=state.id;return;} // a new code never rewrites a flying run
  selectedHit=-1;state=setup(event.target.value);at('message').textContent='';draw();
});
for(const action of ['launch','step','finish'])at(action).addEventListener('click',()=>act(action));
at('reset').addEventListener('click',()=>{selectedHit=-1;state=setup(state.id);at('message').textContent='Run reset.';draw();});
at('save').addEventListener('click',()=>download('cushion-run.json',new Blob([save(state)],{type:'application/json'})));
at('open').addEventListener('change',async event=>{
  const file=event.target.files[0];if(!file)return;
  try{
    if(file.size>18000)throw new RangeError('Choose a Cushion Run file under 18 KB.');
    selectedHit=-1;state=resume(await file.text());at('message').textContent='Run restored.';draw();
  }catch(error){at('message').textContent=error.message;}
  finally{event.target.value='';}
});
at('csv').addEventListener('click',()=>download('cushion-contact.csv',new Blob([traceCsv(state)],{type:'text/csv'})));
at('png').addEventListener('click',()=>{
  const canvas=at('native');
  canvas.getContext('2d').putImageData(new ImageData(ticket(state),nativeWidth,nativeHeight),0,0);
  canvas.toBlob(blob=>download('cushion-ticket.png',blob),'image/png');
});

// Click an actual contact vertex on the track to inspect that original touch.
track.addEventListener('click',event=>{
  if(!lastResults||lastResults.hits.length===0)return;
  const rect=track.getBoundingClientRect();
  const x=(event.clientX-rect.left)*(track.width/rect.width);
  const y=(event.clientY-rect.top)*(track.height/rect.height);
  let best=-1,bestDist=13;
  lastResults.hits.forEach((hit,index)=>{
    const [px,py]=plot(hit);const dist=Math.hypot(px-x,py-y);
    if(dist<bestDist){bestDist=dist;best=index;}
  });
  if(best>=0){selectedHit=best;draw();}
});

// The handover board asks the original table to return to a real run's trajectory.
function openOriginal(id){
  if(!ids.includes(id))throw new RangeError('Unknown original launcher.');
  selectedHit=-1;
  state=apply(apply(setup(id),'launch'),'finish');
  at('message').textContent=`已回到 ${launcher(id).label} 的实际完跑轨迹；点触条或触圆点查看原触详情。`;
  draw();
}
window.addEventListener('cushion:open-original',event=>{
  try{openOriginal(event.detail?.id);}catch(error){at('message').textContent=error.message;}
});

draw();
mountHandoverBoard();
