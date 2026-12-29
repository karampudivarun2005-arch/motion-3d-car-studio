import * as THREE from './vendor/three.module.js';
import {ASSETS,assetCockpit} from './asset-car.js';
import {modelById,paintById} from './models.js';
function spokePolygons(wheels,style){
  const faces=[];
  const n=style==='forged'?6:10,mat=style==='forged'?'bronze':style==='turbine'?'gunmetal':'alloy';
  for (const [x,y,z] of wheels){
    const s=Math.sign(x),r=y*.81,xx=x+s*.155,pt=(rr,t)=>[xx,y+rr*Math.cos(t),z+rr*Math.sin(t)];
    for(let k=0;k<36;k++){const a=k/36*Math.PI*2,b=(k+1)/36*Math.PI*2;
      faces.push({pts:[pt(r*.84,a),pt(r*.94,a),pt(r*.94,b),pt(r*.84,b)],mat});}
    for(let k=0;k<n;k++){const a=k/n*Math.PI*2+(style==='milled'&&k%2?.13:0),sweep=style==='turbine'?.26:style==='forged'?.13:.05;
      faces.push({pts:[pt(r*.12,a-.10),pt(r*.85,a+sweep-.045),pt(r*.85,a+sweep+.045),pt(r*.12,a+.07)],mat});
      if(style==='forged')faces.push({pts:[pt(r*.35,a),pt(r*.84,a-.16),pt(r*.84,a-.08),pt(r*.28,a+.04)],mat});
    }
    const pts=Array.from({length:16},(_,i)=>pt(r*.18,i/16*Math.PI*2));
    faces.push({pts,mat});
  }
  return faces;
}
export function makeCompatAsset(data,id,paint,wheel){
  const asset=ASSETS[id],model={...modelById(id),width:asset.width,length:asset.length,height:asset.height};
  const colors={paint:paintById(paint).hex,alloy:'#bfc8d4',bronze:'#c3a16c',gunmetal:'#778799'};
  const staticFaces=[],doorFaces=[],root=new THREE.Group();
  let wheelFaces=spokePolygons(data.wheels,wheel),doorAmount=0,headlights=true;
  for(const g of data.groups){
    if(g.wheel&&(/^Alloy|^Cap$/.test(g.mat)))continue;
    const key=/^Paint_/.test(g.mat)?'paint':/^Glass/.test(g.mat)?'glass':/^LED_Red/.test(g.mat)?'lightRear':/^LED/.test(g.mat)?'lightFront':g.mat;
    const neutral={Plastic:'#242527',Tyre:'#1d1d1d',Sidewall:'#191919',Tread_Car:'#1c1c1c',Tread_Sport:'#1d1d1d',Plate:'#bab8aa',Trim:'#1a1b1d',Skin:'#1a1b1d',Mesh_Hex:'#1a1b1d',Mesh_Square:'#1a1b1d',Wood:'#4e2c16',Screens:'#313232',Carbon:'#27282a',Engine_Cover:'#27282a',Seat:'#181818',Mesh_Chrome:'#c9ced2',Seat_Cream:'#dbcfb7',Seat_Insert_Cream:'#cabfa8',Trim_Tan:'#6f4d32',Skin_Tan:'#6f4d32',Seat_Red:'#760f13',Seat_Insert_Red:'#6b0e12',Headliner_Dark:'#27282a'};
    colors[key]??=neutral[g.mat]||(/^Tread/.test(g.mat)?'#1d1d1d':g.color);const arr=g.door?doorFaces:staticFaces;
    for(let i=0;i<g.i.length;i+=3){
      // X reflection inverted the authored winding; reverse order to restore it.
      const pts=[g.i[i],g.i[i+2],g.i[i+1]].map(j=>g.v.slice(j*3,j*3+3));
      const a=pts[0],b=pts[1],c=pts[2],u=b.map((n,k)=>n-a[k]),v=c.map((n,k)=>n-a[k]);
      const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const len=Math.hypot(...normal);if(len<1e-8)continue;
      arr.push({pts,mat:key,normal:normal.map(n=>n/len),culled:true});
    }
  }
  const hinge=data.hinge, axis=new THREE.Vector3(-data.open.axis[0],data.open.axis[1],data.open.axis[2]).normalize();
  // Reflecting a coordinate basis flips the axis-angle sign.
  let q=new THREE.Quaternion();
  function transform(p){return new THREE.Vector3(p[0]-hinge[0],p[1]-hinge[1],p[2]-hinge[2]).applyQuaternion(q).add(new THREE.Vector3(...hinge)).toArray();}
  return {root,model,colors,staticFaces,doorFaces,hinge,transformDoor:transform,asset:true,
    get wheelFaces(){return wheelFaces;},get doorAmount(){return doorAmount;},get headlights(){return headlights;},
    cockpit:assetCockpit(id,[0,0,hinge[2]]),setPaint(id){colors.paint=paintById(id).hex;},
    setWheel(style){wheelFaces=spokePolygons(data.wheels,style);},
    setDoor(t){doorAmount=t;q.setFromAxisAngle(axis,-data.open.deg*Math.PI/180*t);},lights(on){headlights=on;},dispose(){},
  };
}
export async function loadCompatAsset(id,paint,wheel){
  const res=await fetch('./assets/'+ASSETS[id].file+'.compat.json');
  if(!res.ok)throw Error('Compatibility mesh asset '+res.status);
  return makeCompatAsset(await res.json(),id,paint,wheel);
}
