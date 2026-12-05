import {dock,launcher,quantum} from './stock.mjs';
import {sample,touches} from './rebound.mjs';

export function setup(id='copper'){
  launcher(id);
  return {id,mode:'ready',tick:0,actions:[]};
}

export function apply(state, type){
  if(type==='launch' && state.mode==='ready'){
    return {...state,mode:'moving',actions:[...state.actions,type]};
  }
  if(state.mode!=='moving' || !['step','finish'].includes(type)){
    throw new RangeError('Start a new run before moving the puck.');
  }
  const {end}=launcher(state.id);
  const tick=type==='finish'?end:Math.min(state.tick+quantum,end);
  return {...state,tick,mode:tick===end?'done':'moving',actions:[...state.actions,type]};
}

export function read(state){
  const point=sample(state.id,state.tick);
  const hits=touches(state.id,state.tick);
  const count=hits.reduce((total,touch)=>total+touch.pads.length,0);
  return {point,hits,count,delivered:state.mode==='done' && point.x===dock.x && point.y===dock.y};
}
