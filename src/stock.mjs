export const width=8;
export const height=4;
export const clock=48;
export const quantum=6;
export const start=Object.freeze({x:2,y:1});
export const dock=Object.freeze({x:6,y:3});
export const ids=Object.freeze(['copper','slate','ivory','ash']);
const launches=Object.freeze({
  copper:Object.freeze({label:'Copper',vx:8,vy:2,end:48}),
  slate:Object.freeze({label:'Slate',vx:-8,vy:2,end:48}),
  ivory:Object.freeze({label:'Ivory',vx:2,vy:1,end:96}),
  ash:Object.freeze({label:'Ash',vx:6,vy:3,end:48}),
});

export function launcher(id){
  if(!ids.includes(id)) throw new RangeError('Choose an actual launcher.');
  return launches[id];
}

export function originalTick(tick,end){
  if(!Number.isInteger(tick) || tick<0 || tick>end) throw new RangeError('Choose a clock mark on this run.');
  return tick;
}
