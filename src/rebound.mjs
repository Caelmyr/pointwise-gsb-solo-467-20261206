import {clock,height,launcher,originalTick,start,width} from './stock.mjs';

function axis(position, speed, size, tick){
  const limit=size*clock;
  const unfolded=position*clock+speed*tick;
  const phase=((unfolded%(2*limit))+2*limit)%(2*limit);
  const at=(phase<=limit?phase:2*limit-phase)/clock;
  if(phase===0) return {at,velocity:Math.abs(speed)};
  if(phase===limit) return {at,velocity:-Math.abs(speed)};
  return {at,velocity:phase<limit?speed:-speed};
}

export function sample(id,tick){
  const {vx,vy,end}=launcher(id);
  originalTick(tick,end);
  const x=axis(start.x,vx,width,tick);
  const y=axis(start.y,vy,height,tick);
  return {tick,x:x.at,y:y.at,vx:x.velocity,vy:y.velocity};
}

function taps(startAt,speed,size,low,high,end){
  if(speed===0)return [];
  const out=[];
  const period=size*clock/Math.abs(speed);
  let far=speed>0;
  const first=(far?size-startAt:startAt)*clock/Math.abs(speed);
  for(let tick=first;tick<=end;tick+=period){
    out.push({tick,pad:far?high:low});far=!far;
  }
  return out;
}

export function touches(id,until){
  const {end,vx,vy}=launcher(id);
  originalTick(until,end);
  const byTick=new Map();
  const hits=[...taps(start.x,vx,width,'W','E',until),...taps(start.y,vy,height,'S','N',until)];
  for(const {tick,pad} of hits){
    if(!byTick.has(tick))byTick.set(tick,[]);
    byTick.get(tick).push(pad);
  }
  return [...byTick].sort(([a],[b])=>a-b).map(([tick,pads])=>{
    const before=sample(id,tick-1);
    return {...sample(id,tick),pads,inVx:before.vx,inVy:before.vy};
  });
}
