import {apply,setup} from './bench.mjs';
const version='cushion-run-v1';

export function save(state){
  return JSON.stringify({version,launcher:state.id,actions:state.actions},null,2)+'\n';
}

export function resume(text){
  const raw=JSON.parse(text);
  if(raw?.version!==version || !Array.isArray(raw.actions) || raw.actions.length>18){
    throw new RangeError('Choose an intact original run file.');
  }
  return raw.actions.reduce(apply,setup(raw.launcher));
}
