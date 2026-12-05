import {clock,dock,height,ids,launcher,start,width} from './stock.mjs';
import {apply,read,setup} from './bench.mjs';
import {nativeHeight,nativeWidth,ticket,traceCsv} from './paper.mjs';
import {resume,save} from './archive.mjs';

const at=id=>document.getElementById(id);
const track=at('track');
const face=track.getContext('2d');
const size=50;
const margin=26;
const plot=({x,y})=>[margin+size*x,margin+size*(height-y)];
const ratio=tick=>String(tick/clock);
let state=setup();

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
  for(const hit of results.hits){
    face.beginPath();face.arc(...plot(hit),6,0,2*Math.PI);face.fill();
  }
  face.strokeStyle='#8ff8de';
  face.beginPath();face.arc(...plot(dock),10,0,2*Math.PI);face.stroke();
  face.fillStyle='#f0f7e9';
  face.beginPath();face.arc(...plot(results.point),7,0,2*Math.PI);face.fill();
}

function draw(){
  const results=read(state);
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
  at('ledger').replaceChildren(...results.hits.map(hit=>{
    const line=document.createElement('li');
    line.dataset.pads=hit.pads.join('+');
    line.textContent=`${hit.pads.join(' + ')} at ${ratio(hit.tick)} · (${hit.x}, ${hit.y})`;
    return line;
  }));
  at('empty-ledger').hidden=results.hits.length>0;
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
at('launcher').addEventListener('change',event=>{state=setup(event.target.value);at('message').textContent='';draw();});
for(const action of ['launch','step','finish'])at(action).addEventListener('click',()=>act(action));
at('reset').addEventListener('click',()=>{state=setup(state.id);at('message').textContent='Run reset.';draw();});
at('save').addEventListener('click',()=>download('cushion-run.json',new Blob([save(state)],{type:'application/json'})));
at('open').addEventListener('change',async event=>{
  const file=event.target.files[0];if(!file)return;
  try{
    if(file.size>18000)throw new RangeError('Choose a Cushion Run file under 18 KB.');
    state=resume(await file.text());at('message').textContent='Run restored.';draw();
  }catch(error){at('message').textContent=error.message;}
  finally{event.target.value='';}
});
at('csv').addEventListener('click',()=>download('cushion-contact.csv',new Blob([traceCsv(state)],{type:'text/csv'})));
at('png').addEventListener('click',()=>{
  const canvas=at('native');
  canvas.getContext('2d').putImageData(new ImageData(ticket(state),nativeWidth,nativeHeight),0,0);
  canvas.toBlob(blob=>download('cushion-ticket.png',blob),'image/png');
});
draw();
