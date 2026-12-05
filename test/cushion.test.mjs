import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {clock,dock,height,ids,launcher,originalTick,start,width} from '../src/stock.mjs';
import {sample,touches} from '../src/rebound.mjs';
import {apply,read,setup} from '../src/bench.mjs';
import {nativeHeight,nativeWidth,ticket,traceCsv} from '../src/paper.mjs';
import {resume,save} from '../src/archive.mjs';
const go=id=>apply(setup(id),'launch');
const finish=id=>apply(go(id),'finish');
const step=(state,count)=>Array.from({length:count}).reduce(current=>apply(current,'step'),state);
const text=path=>readFile(new URL('../'+path,import.meta.url),'utf8');

test('stock | one original extent and origin support all four launchers',()=>{
  assert.deepEqual([width,height,clock],[8,4,48]);assert.deepEqual(start,{x:2,y:1});assert.equal(ids.length,4);
});
test('stock | fast launchers carry opposite signed horizontal velocities',()=>{
  assert.equal(launcher('copper').vx,8);assert.equal(launcher('slate').vx,-8);assert.equal(launcher('copper').end,launcher('slate').end);
});
test('stock | ivory uses two beats and demonstrator uses one beat',()=>{
  assert.equal(launcher('ivory').end,96);assert.equal(launcher('ash').end,48);
});
test('stock | borrowed object properties do not mount as a launcher',()=>{
  assert.throws(()=>launcher('constructor'),RangeError);assert.throws(()=>setup('wood'),RangeError);
});
test('stock | clocks are original bounded nonnegative integer ticks',()=>{
  assert.equal(originalTick(48,48),48);for(const t of [-1,7.5,49,NaN])assert.throws(()=>originalTick(t,48));
});

test('rebound | copper touches the right cushion at original tick 36',()=>{
  assert.deepEqual(touches('copper',48),[{tick:36,x:8,y:2.5,vx:-8,vy:2,pads:['E'],inVx:8,inVy:2}]);
});
test('rebound | slate touches the left cushion and returns with positive velocity',()=>{
  assert.deepEqual(touches('slate',48),[{tick:12,x:0,y:1.5,vx:8,vy:2,pads:['W'],inVx:-8,inVy:2}]);
});
test('rebound | the exact northeast corner flips both physical axes once',()=>{
  assert.deepEqual(touches('ash',48),[{tick:48,x:8,y:4,vx:-6,vy:-3,pads:['E','N'],inVx:6,inVy:3}]);
});
test('rebound | first collision is included at the exact sampling time',()=>{
  assert.equal(touches('copper',35).length,0);assert.equal(touches('copper',36).length,1);assert.equal(touches('copper',37).length,1);
});
test('rebound | physical positions and speed signs remain continuous through a rebound',()=>{
  const before=sample('slate',11),after=sample('slate',13);
  assert.equal(before.x,after.x);assert.equal(before.vx,-after.vx);assert.ok(before.y<after.y);
});

test('bench | ivory arrives at the real dock after two beats with zero touched pads',()=>{
  const result=read(finish('ivory'));assert.equal(result.point.tick,96);assert.deepEqual([result.point.x,result.point.y],[dock.x,dock.y]);
  assert.equal(result.count,0);assert.ok(result.delivered);
});
test('bench | advancing across a precise collision does not reopen or duplicate it',()=>{
  const first=step(go('copper'),6);const next=step(first,1);
  assert.equal(read(first).count,1);assert.equal(read(next).count,1);assert.deepEqual(read(first).hits,read(next).hits);
});
test('bench | starting again without resetting or moving an unlaunched puck is blocked',()=>{
  assert.throws(()=>apply(go('slate'),'launch'));assert.throws(()=>apply(setup(),'step'));assert.throws(()=>apply(finish('ash'),'finish'));
});
test('bench | an exact corner is two touched pads but one moment',()=>{
  const result=read(finish('ash'));assert.equal(result.count,2);assert.equal(result.hits.length,1);assert.equal(result.delivered,false);
});
test('bench | quick completion and real eighth-beat advances reach identical physical state',()=>{
  assert.deepEqual(read(step(go('copper'),8)),read(finish('copper')));
});

test('paper | the two real single-contact routes have identical old end tickets',()=>{
  assert.deepEqual(ticket(finish('copper')),ticket(finish('slate')));
});
test('paper | the native format retains start finish time and actual pad count',()=>{
  const image=ticket(finish('copper'));const color=(x,y)=>[...image.slice((y*nativeWidth+x)*4,(y*nativeWidth+x+1)*4)];
  assert.equal(image.length,nativeWidth*nativeHeight*4);assert.deepEqual(color(3,4),[101,184,174,255]);assert.deepEqual(color(7,2),[252,231,161,255]);
  assert.deepEqual(color(1,6),[219,132,83,255]);assert.deepEqual(color(1,7),[181,187,217,255]);
});
test('paper | trace rows identify source pad and preserve signed physical velocity',()=>{
  const trace=traceCsv(finish('copper'));assert.match(trace,/^36,8,2\.5,E,8:2,-8,2$/m);assert.match(trace,/^48,6,3,end,,-8,2$/m);
});
test('paper | intermediate check is a separate raw row from recorded contact',()=>{
  const trace=traceCsv(step(go('slate'),4));assert.match(trace,/^12,0,1\.5,W,-8:2,8,2$/m);assert.match(trace,/^24,2,2,check,,8,2$/m);
});
test('paper | an unfinished run cannot produce an old end ticket',()=>{
  assert.throws(()=>ticket(go('copper')),RangeError);assert.throws(()=>ticket(setup()),RangeError);
});

test('archive | a real half-beat restart keeps its previous cushion and motion',()=>{
  const half=step(go('slate'),4);const opened=resume(save(half));assert.deepEqual(opened,half);
  assert.deepEqual(read(apply(opened,'finish')),read(finish('slate')));
});
test('archive | derived claims about recent points do not change replay',()=>{
  const raw=JSON.parse(save(go('copper')));raw.tick=48;raw.contacts=[{pad:'W'}];assert.equal(resume(JSON.stringify(raw)).tick,0);
});
test('archive | phase and original cartridge continue from replay independently',()=>{
  assert.deepEqual(resume(save(step(go('ivory'),8))),step(go('ivory'),8));
});
test('archive | invalid sequence and actions after a completed replay are rejected',()=>{
  const invalid=JSON.parse(save(finish('ash')));invalid.actions.push('step');assert.throws(()=>resume(JSON.stringify(invalid)));invalid.actions=['step'];assert.throws(()=>resume(JSON.stringify(invalid)));
});
test('archive | replay versions and overlong arrays fail early',()=>{
  assert.throws(()=>resume('{"version":"other","actions":[]}'));const raw=JSON.parse(save(setup()));raw.actions=Array(19).fill('step');assert.throws(()=>resume(JSON.stringify(raw)));
});

test('panel | the reachable real start page connects the canvas and controls',async()=>{
 const html=await text('index.html');assert.match(html,/src="src\/panel.mjs"/);assert.match(html,/id="track"/);assert.match(html,/id="finish"/);
});
test('panel | the interface dispatches launch step and finish through the real bench',async()=>{
 const ui=await text('src/panel.mjs');assert.match(ui,/\['launch','step','finish'\]/);assert.match(ui,/state=apply\(state,type\)/);
});
test('panel | actual contact vertices are drawn rather than a straight chord',async()=>{
 const ui=await text('src/panel.mjs');assert.match(ui,/\.\.\.results\.hits,results\.point/);assert.match(ui,/lineTo/);
});
test('panel | live output and original exports read from the actual current run',async()=>{
 const ui=await text('src/panel.mjs');assert.match(ui,/results\.point\.vx/);assert.match(ui,/traceCsv\(state\)/);assert.match(ui,/ticket\(state\)/);
});
test('panel | portable file open resumes the exact state',async()=>{
 const ui=await text('src/panel.mjs');assert.match(ui,/state=resume\(await file.text\(\)\)/);assert.match(ui,/save\(state\)/);
});
