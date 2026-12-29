/** Camera mathematics kept independent of the DOM and the renderer. */
import * as THREE from './vendor/three.module.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
export const ease=t=>(t=clamp(t,0,1),t*t*(3-2*t));
export const shortestAngle=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));

export function orbitPosition(radius,azimuth,elevation,look){
  const y=radius*Math.sin(elevation),r=radius*Math.cos(elevation);
  return new THREE.Vector3(r*Math.sin(azimuth),look.y+y,r*Math.cos(azimuth));
}

function sideArc(p,fromSide,f){
  // Arc around the vehicle, at a constant radial distance. Unlike a straight
  // line from the far side of the car, this will never cut through the body.
  const radius=Math.hypot(p.x,p.z), angle=Math.atan2(p.x,p.z);
  const a=fromSide?-Math.PI/2:angle, b=fromSide?angle:-Math.PI/2;
  const theta=a+shortestAngle(a,b)*ease(f);
  return new THREE.Vector3(radius*Math.sin(theta),p.y,radius*Math.cos(theta));
}
function vlerp(from,to,f){return from.clone().lerp(to,ease(f));}

export function getTransitionPose(tr,progress){
  const f=clamp(progress,0,1);
  let pos,look;
  if(tr.kind==='in'){
    // Start with an exterior orbit toward the actual door; dolly toward the
    // now-open aperture, and enter the same modeled cabin.
    const aligned=sideArc(tr.from,false,1);
    if(f<.36){
      pos=sideArc(tr.from,false,f/.36);look=vlerp(tr.lookFrom,tr.center,f/.36);
    }else if(f<.66){
      pos=vlerp(aligned,tr.through,(f-.36)/.30);
      look=vlerp(tr.center,vlerp(tr.center,tr.lookTo,.68),(f-.36)/.30);
    }else{
      pos=vlerp(tr.through,tr.end,(f-.66)/.34);
      look=vlerp(vlerp(tr.center,tr.lookTo,.68),tr.lookTo,(f-.66)/.34);
    }
  }else{
    const aligned=sideArc(tr.end,true,0);
    if(f<.29){
      pos=vlerp(tr.from,tr.through,f/.29);look=vlerp(tr.lookFrom,vlerp(tr.lookFrom,tr.center,.64),f/.29);
    }else if(f<.64){
      pos=vlerp(tr.through,aligned,(f-.29)/.35);
      look=vlerp(vlerp(tr.lookFrom,tr.center,.64),tr.center,(f-.29)/.35);
    }else{
      pos=sideArc(tr.end,true,(f-.64)/.36);
      look=vlerp(tr.center,tr.lookTo,(f-.64)/.36);
    }
  }
  return {pos,look};
}
