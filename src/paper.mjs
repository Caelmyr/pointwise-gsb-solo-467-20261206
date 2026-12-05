import {clock,launcher,start} from './stock.mjs';
import {read} from './bench.mjs';
export const nativeWidth=12;
export const nativeHeight=8;

export function ticket(state){
  if(state.mode!=='done') throw new RangeError('Finish the physical run before taking its ticket.');
  const {point,count}=read(state);
  const pixels=new Uint8ClampedArray(nativeWidth*nativeHeight*4);
  for(let y=0;y<nativeHeight;y++){
    for(let x=0;x<nativeWidth;x++){
      const base=x>0 && x<=9 && y>=1 && y<=5?[48,76,72,255]:[24,46,49,255];
      const origin=x===start.x+1 && y===5-start.y;
      const landing=x===point.x+1 && y===5-point.y;
      const pads=y===6 && x>=1 && x<=count;
      const stamps=y===7 && x>=1 && x<=point.tick/clock;
      pixels.set(landing?[252,231,161,255]:origin?[101,184,174,255]:pads?[219,132,83,255]:stamps?[181,187,217,255]:base,(y*nativeWidth+x)*4);
    }
  }
  return pixels;
}

export function traceCsv(state){
  const {point,hits}=read(state);
  const original=launcher(state.id);
  const rows=[[0,start.x,start.y,'start','',original.vx,original.vy]];
  for(const hit of hits){
    rows.push([hit.tick,hit.x,hit.y,hit.pads.join('+'),`${hit.inVx}:${hit.inVy}`,hit.vx,hit.vy]);
  }
  if(point.tick)rows.push([point.tick,point.x,point.y,state.mode==='done'?'end':'check','',point.vx,point.vy]);
  return 'tick48,x,y,role,incoming,out_vx,out_vy\n'+rows.map(row=>row.join(',')+'\n').join('');
}
