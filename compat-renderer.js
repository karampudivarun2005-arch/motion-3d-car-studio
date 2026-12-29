/* CPU software 3D rasterizer with real world polygons, perspective projection,
   near-plane clipping, per-pixel depth testing, and articulated driver door. */
import * as THREE from './vendor/three.module.js';
import {modelById,paintById,getBodyProfile} from './models.js';
const mix=(a,b,t)=>a+(b-a)*t, TAU=Math.PI*2;
const v=(x,y,z)=>[x,y,z];
export function buildCompatCar(modelId,paintId,wheelId){
  const model=modelById(modelId),m=model,P=getBodyProfile(m),{Z,H,width,top,low}=P;
  const staticFaces=[],doorFaces=[];let wheelFaces=[],doorAmount=0,headlights=true;
  const hinge=v(-width(m.frontCabin)*.947,m.floor+.08,m.frontCabin-.006);
  const colors={rubber:'#10141a',alloy:'#bdc9d6',black:'#121a24',trim:'#668498',glass:'#45677c',cabin:'#262d36',seat:'#a87048',seatDark:'#653e2b',screen:'#14364a',cyan:'#8ee9ff',paint:paintById(paintId).hex};
  function face(out,pts,mat){out.push({pts,mat});}
  function grid(out,a,b,n,j,mat,point){
    for(let i=0;i<n;i++)for(let k=0;k<j;k++){
      const u0=mix(a,b,i/n),u1=mix(a,b,(i+1)/n),v0=k/j,v1=(k+1)/j;
      face(out,[point(u0,v0),point(u1,v0),point(u1,v1),point(u0,v1)],mat);
    }
  }
  function box(out,x,y,z,w,h,d,mat){
    const a=v(x-w/2,y-h/2,z-d/2),b=v(x+w/2,y-h/2,z-d/2),c=v(x+w/2,y+h/2,z-d/2),e=v(x-w/2,y+h/2,z-d/2);
    const A=a.map((k,i)=>i===2?k+d:k),B=b.map((k,i)=>i===2?k+d:k),C=c.map((k,i)=>i===2?k+d:k),E=e.map((k,i)=>i===2?k+d:k);
    for(const p of [[a,b,c,e],[A,E,C,B],[a,A,B,b],[e,c,C,E],[a,e,E,A],[b,B,C,c]])face(out,p,mat);
  }
  function ring(out,center,axis,r0,r1,mat,n=24,sweep=TAU){
    const pt=(r,a)=>axis==='x'?v(center[0],center[1]+Math.cos(a)*r,center[2]+Math.sin(a)*r):v(center[0]+Math.cos(a)*r,center[1]+Math.sin(a)*r,center[2]);
    for(let i=0;i<n;i++){const a=i/n*sweep,b=(i+1)/n*sweep;face(out,[pt(r0,a),pt(r1,a),pt(r1,b),pt(r0,b)],mat);}
  }
  const out=staticFaces;
  // Sculpted shell with real cutouts for cabin, door and wheel arches.
  for(const side of [-1,1]){
    const sections=side===-1?[[-Z,m.doorRear],[m.frontCabin,Z]]:[[-Z,Z]];
    for(const [a,b] of sections)grid(out,a,b,Math.ceil((b-a)*11),3,'paint',(z,t)=>P.sidePoint(z,t,side));
    box(out,side*H*.90,low+.055,0,.12,.12,m.length*.64,'paint');
  }
  grid(doorFaces,m.doorRear+.014,m.frontCabin-.013,18,3,'paint',(z,t)=>P.sidePoint(z,t,-1));
  box(doorFaces,-H*.88,m.shoulder-.23,(m.doorRear+m.frontCabin)/2,.055,.30,m.frontCabin-m.doorRear-.12,'cabin');
  box(doorFaces,-H*.83,m.shoulder-.13,(m.doorRear+m.frontCabin)/2,.07,.035,m.frontCabin-m.doorRear-.18,'trim');
  for(const [a,b] of [[-Z,m.rearCabin],[m.frontCabin,Z]])grid(out,a,b,12,8,'paint',(z,t)=>v((t*2-1)*width(z)*.97,top(z)+.065*Math.sin(t*Math.PI),z));
  for(const sign of [-1,1]){
    grid(out,0,1,12,3,'paint',(t,h)=>v((t*2-1)*width(sign*Z),mix(low,top(sign*Z)+.03,h),sign*Z+sign*.03*Math.sin(h*Math.PI)));
    if(sign===1){
      // Two original dark kidney-style grille recesses and slim signature lamps.
      for(const x of [-.18,.18]){
        box(out,x,m.shoulder-.26,Z+.026,.29,m.grille,.025,'black');
        for(let i=0;i<5;i++)box(out,x-.115+i*.057,m.shoulder-.26,Z+.048,.012,m.grille*.85,.012,'trim');
      }
      for(const side of [-1,1])box(out,side*.52,top(Z)-.065,Z+.034,.33,.065,.018,'lightFront');
      box(out,0,low+.075,Z+.035,m.width*.53,.095,.02,'black');
    }else{
      for(const side of [-1,1])box(out,side*.49,top(-Z)-.055,-Z-.035,.38,.065,.024,'lightRear');
      box(out,0,low+.08,-Z-.04,.65,.10,.016,'black');
    }
  }
  box(out,0,m.floor+.025,(m.frontCabin+m.rearCabin)/2,m.width*.80,.10,m.frontCabin-m.rearCabin,'cabin');
  const F=m.frontCabin,R=m.rearCabin,rf=m.roofFront,rb=m.roofRear,Y=m.height-.045,T=H*m.roofWidth;
  const fbl=v(-width(F)*.9,top(F)+.015,F),fbr=v(width(F)*.9,top(F)+.015,F),ftl=v(-T,Y,rf),ftr=v(T,Y,rf);
  face(out,[fbl,fbr,ftr,ftl],'glass');
  if(m.roof){
    const rbl=v(-width(R)*.86,top(R)+.015,R),rbr=v(width(R)*.86,top(R)+.015,R),rtl=v(-T,Y-.015,rb),rtr=v(T,Y-.015,rb);
    face(out,[rbl,rtl,rtr,rbr],'glass');
    grid(out,rb,rf,9,6,'paint',(z,t)=>v((2*t-1)*T,Y+.04*Math.sin(t*Math.PI),z));
    const split=Math.max(rb,Math.min(rf,m.doorRear+.1));
    for(const side of [-1,1]){
      const a=v(side*width(F)*.9,top(F)+.015,F),b=v(side*width(m.doorRear)*.94,top(m.doorRear)+.012,m.doorRear),c=v(side*T,Y,split),d=v(side*T,Y,rf),e=v(side*width(R)*.86,top(R)+.015,R),f=v(side*T,Y,rb);
      face(side===-1?doorFaces:out,[a,b,c,d],'glass');
      face(out,[b,e,f,c],'glass');
      if(m.rail)box(out,side*T*.75,Y+.05,(rf+rb)/2,.045,.055,rf-rb-.15,'trim');
    }
  }
  for(const side of [-1,1]){
    const group=side===-1?doorFaces:out;
    box(group,side*(H+.06),top(F)+.10,F-.08,.17,.085,.14,'paint');
    box(group,side*(width(m.doorRear+.18)*.998+.012),top(m.doorRear+.18)-.07,m.doorRear+.18,.025,.035,.14,'alloy');
  }
  // Cabin furniture, instrument cluster, display, real wheel and passenger seats.
  const floor=m.floor+.08,dashY=m.shoulder+.025,W=H*.84;
  for(const side of [-1,1]){
    const x=side*.42;
    box(out,x,floor+.14,-.04,.39,.16,.48,'seat');
    box(out,x,floor+.37,-.24,.36,.42,.16,'seat');
    box(out,x,floor+.61,-.25,.23,.14,.16,'seatDark');
    for(const s of [-1,1])box(out,x+s*.166,floor+.20,-.04,.07,.08,.43,'seatDark');
  }
  if(m.roof){const z=Math.min(R+.35,-.88);box(out,0,floor+.14,z,1.28,.17,.42,'seat');box(out,0,floor+.36,z-.18,1.28,.41,.15,'seatDark');}
  box(out,0,dashY-.065,F-.18,W*1.92,.18,.265,'cabin');
  box(out,0,dashY-.06,F-.327,W*1.75,.035,.035,'trim');
  box(out,0,dashY-.035,F-.35,W*1.69,.012,.025,'cyan');
  box(out,-.43,dashY+.052,F-.28,.32,.16,.045,'black');
  box(out,-.43,dashY+.052,F-.309,.276,.115,.01,'screen');
  for(const x of [-.49,-.37])ring(out,v(x,dashY+.052,F-.316),'z',.028,.034,'cyan',18);
  box(out,.12,dashY+.064,F-.31,.37,.18,.035,'black');
  box(out,.12,dashY+.064,F-.337,.33,.143,.012,'screen');
  for(let i=0;i<6;i++)box(out,.015+i*.043,dashY+.045+i*.007,F-.347,.021,.035+i*.013,.005,'cyan');
  for(const x of [-.65,.43,.61])box(out,x,dashY-.105,F-.367,.13,.05,.025,'black');
  ring(out,v(-.43,dashY-.014,F-.4),'z',.133,.166,'black',32);
  box(out,-.43,dashY-.014,F-.403,.11,.09,.04,'black');
  box(out,-.43,dashY-.014,F-.408,.27,.025,.025,'trim');
  box(out,-.43,dashY-.087,F-.408,.025,.12,.025,'trim');
  box(out,0,floor+.12,0,.23,.19,.95,'cabin');
  box(out,0,floor+.25,.18,.12,.09,.28,'trim');
  box(out,0,floor+.32,.28,.08,.12,.09,'black');
  function wheel(style){
    const a=[];const r=m.radius;
    for(const z of [-m.wheelbase/2,m.wheelbase/2])for(const side of [-1,1]){
      const x=side*H*.96, inner=x-side*.22,outer=x+side*.012,n=28;
      const pt=(X,R,t)=>v(X,r+R*Math.cos(t),z+R*Math.sin(t));
      for(let i=0;i<n;i++){const u=i/n*TAU,t=(i+1)/n*TAU;
        face(a,[pt(inner,r*.97,u),pt(outer,r*.97,u),pt(outer,r*.97,t),pt(inner,r*.97,t)],'rubber');
        face(a,[pt(inner,0,u),pt(inner,r*.97,u),pt(inner,r*.97,t)],'rubber');
      }
      ring(a,v(outer,r,z),'x',r*.76,r*.97,'rubber',n);
      ring(a,v(outer+side*.005,r,z),'x',r*.66,r*.78,'alloy',n);
      ring(a,v(outer+side*.008,r,z),'x',0,r*.68,'black',n);
      const nsp=style==='turbine'?10:style==='forged'?6:10;
      const metal=style==='forged'?'bronze':style==='turbine'?'gunmetal':'alloy';
      for(let i=0;i<nsp;i++){
        const t=i/nsp*TAU+(style==='milled'&&i%2?.11:-.045),s=style==='turbine'?.16:style==='forged'?.12:.035,xx=outer+side*.014;
        face(a,[pt(xx,r*.15,t-.08),pt(xx,r*.68,t+s-.035),pt(xx,r*.68,t+s+.055),pt(xx,r*.15,t+.06)],metal);
        if(style==='forged')face(a,[pt(xx,r*.33,t),pt(xx,r*.68,t-.16),pt(xx,r*.68,t-.09),pt(xx,r*.29,t+.04)],metal);
      }
      ring(a,v(outer+side*.025,r,z),'x',0,r*.14,metal,16);
    }
    return a;
  }
  wheelFaces=wheel(wheelId);
  const root=new THREE.Group();
  return {root,model,colors,staticFaces,doorFaces,get wheelFaces(){return wheelFaces;},get doorAmount(){return doorAmount;},get headlights(){return headlights;},hinge,
    cockpit:{driver:[-.38,m.height-.16,m.id==='roadster'?-.12:-.10],dashboardTarget:[-.05,m.shoulder-.008,F-.10],approach:[-m.width*.79,m.height-.13,(F+m.doorRear)*.50-.06],seats:[.04,m.height-.19,F-.42],seatTarget:[0,m.floor+.33,-.68]},
    setPaint(id){colors.paint=paintById(id).hex;},setWheel(id){wheelFaces=wheel(id);},setDoor(amount){doorAmount=amount;},lights(on){headlights=on;},dispose(){},};
}
export function transformDoor(p,hinge,amount){
  const t=amount*69*Math.PI/180,c=Math.cos(t),s=Math.sin(t),x=p[0]-hinge[0],z=p[2]-hinge[2];
  return [hinge[0]+x*c+z*s,p[1],hinge[2]-x*s+z*c];
}
export function clipPolygon(points,near=.06){
  const out=[];
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    if(a[2]>=near)out.push(a);
    if((a[2]>=near)!==(b[2]>=near)){const t=(near-a[2])/(b[2]-a[2]);out.push([mix(a[0],b[0],t),mix(a[1],b[1],t),near]);}
  }
  return out;
}
const cache=new Map();
function shade(hex,k){
  if(!cache.has(hex)){const n=parseInt(hex.slice(1),16);cache.set(hex,[n>>16&255,n>>8&255,n&255]);}
  return 'rgb('+cache.get(hex).map(n=>Math.max(0,Math.min(255,Math.round(n*k)))).join(',')+')';
}
function hit(p,x,y){let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){
  const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
}return inside;}
// Depth-buffer rasterizer eliminates the triangle overlaps of painter sorting.
function rasterize(ctx,W,H,faces){
  W=Math.round(W);H=Math.round(H);
  const image=ctx.getImageData(0,0,W,H);if(!image?.data)return null;
  const pixels=image.data,depth=new Float32Array(W*H),doors=new Uint8Array(W*H);
  for(const f of faces){
    const rgb=f.fill.match(/\d+/g).map(Number);
    for(let j=1;j<f.p.length-1;j++){
      const a=f.p[0],b=f.p[j],c=f.p[j+1],za=1/f.depths[0],zb=1/f.depths[j],zc=1/f.depths[j+1];
      const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      if(Math.abs(area)<1e-6)continue;
      const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0])));
      const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])));
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const px=x+.5,py=y+.5;
        const u=((b[0]-px)*(c[1]-py)-(b[1]-py)*(c[0]-px))/area,v=((c[0]-px)*(a[1]-py)-(c[1]-py)*(a[0]-px))/area,w=1-u-v;
        if(u<-.00001||v<-.00001||w<-.00001)continue;
        const z=u*za+v*zb+w*zc,i=y*W+x;if(z<=depth[i])continue;
        depth[i]=z;doors[i]=f.door?1:0;pixels[4*i]=rgb[0];pixels[4*i+1]=rgb[1];pixels[4*i+2]=rgb[2];pixels[4*i+3]=255;
      }
    }
  }
  ctx.putImageData(image,0,0);return doors;
}

export class CompatRenderer {
  constructor(){
    this.domElement=document.createElement('canvas');this.domElement.id='three-canvas';this.domElement.setAttribute('aria-hidden','true');
    this.ctx=this.domElement.getContext('2d');if(!this.ctx)throw Error('Canvas 2D unavailable');
    this.w=1;this.h=1;this.car=null;this.preset='studio';this.faces=[];this.last='';
  }
  setSize(w,h){this.doorBuffer=null;this.w=Math.round(w);this.h=Math.round(h);this.domElement.width=Math.round(w);this.domElement.height=Math.round(h);this.last='';}
  setLighting(p){this.preset=p;this.last='';}
  setCar(car){this.doorBuffer=null;this.car=car;this.last='';}
  pickDoor(x,y){if(this.doorBuffer)return !!this.doorBuffer[Math.floor(y)*this.w+Math.floor(x)];for(let i=this.faces.length-1;i>=0;i--){const f=this.faces[i];if(hit(f.p,x,y))return f.door;}return false;}
  render(_,camera){
    const car=this.car;if(!car)return;
    const key=[...camera.position.toArray(),...camera.quaternion.toArray(),car.doorAmount,car.headlights,car.colors.paint,car.wheelFaces.length,this.preset].map(n=>typeof n==='number'?n.toFixed(4):n).join('|');
    if(this.last===key&&this.lastWheel===car.wheelFaces)return;this.last=key;this.lastWheel=car.wheelFaces;
    camera.updateMatrixWorld(true);
    const matrix=camera.matrixWorldInverse.elements;
    const worldToCamera=p=>[matrix[0]*p[0]+matrix[4]*p[1]+matrix[8]*p[2]+matrix[12],matrix[1]*p[0]+matrix[5]*p[1]+matrix[9]*p[2]+matrix[13],-(matrix[2]*p[0]+matrix[6]*p[1]+matrix[10]*p[2]+matrix[14])];
    const W=this.w,H=this.h,F=H/(2*Math.tan(camera.fov*Math.PI/360)),project=p=>[W/2+F*p[0]/p[2],H/2-F*p[1]/p[2]];
    const inside=Math.abs(camera.position.x)<car.model.width*.57&&Math.abs(camera.position.z)<car.model.length*.43&&camera.position.y<car.model.height+.1;
    const ctx=this.ctx;ctx.clearRect(0,0,W,H);
    if(!inside){
      const circle=(r,y,n=80)=>Array.from({length:n},(_,i)=>worldToCamera([r*Math.sin(i/n*TAU),y,r*Math.cos(i/n*TAU)]));
      const drawPoly=(pts,fill,stroke)=>{const q=clipPolygon(pts).map(project);if(q.length<3)return;ctx.beginPath();ctx.moveTo(...q[0]);q.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}};
      drawPoly(circle(4.5,-.02),this.preset==='daylight'?'rgba(61,81,98,.66)':'rgba(20,33,49,.80)');
      for(const r of [3.1,3.2,4.2])drawPoly(circle(r,.002),null,'rgba(150,193,226,.33)');
      const ground=worldToCamera([0,.012,0]);if(ground[2]>.06){const p=project(ground),s=F/ground[2],g=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],2.5*s);g.addColorStop(0,'rgba(0,0,0,.68)');g.addColorStop(1,'rgba(0,0,0,0)');ctx.save();ctx.translate(p[0],p[1]);ctx.scale(1,.34);ctx.translate(-p[0],-p[1]);ctx.fillStyle=g;ctx.fillRect(p[0]-3*s,p[1]-3*s,6*s,6*s);ctx.restore();}
    }
    const sorted=[];
    for(const [group,door] of [[car.staticFaces,false],[car.wheelFaces,false],[car.doorFaces,true]])for(const f of group){
      if(inside&&f.mat==='glass')continue;
      const pts=door?f.pts.map(p=>car.transformDoor?car.transformDoor(p):transformDoor(p,car.hinge,car.doorAmount)):f.pts;
      if(f.culled&&!door&&!inside){const a=pts[0],n=f.normal,c=camera.position;if(n[0]*(c.x-a[0])+n[1]*(c.y-a[1])+n[2]*(c.z-a[2])<0)continue;}
      const cam=clipPolygon(pts.map(worldToCamera));if(cam.length<3)continue;
      const p=cam.map(project);
      if(p.every(q=>q[0]<0)||p.every(q=>q[0]>W)||p.every(q=>q[1]<0)||p.every(q=>q[1]>H))continue;
      const a=pts[0],b=pts[1],c=pts[2],u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...n)||1;
      const l=Math.abs((-n[0]*.43+n[1]*.86+n[2]*.29)/len);
      const light=(this.preset==='night'?.48:this.preset==='daylight'?.85:.74)+.30*l;
      const custom={bronze:'#c6a06b',gunmetal:'#8094a5',lightFront:car.headlights?(car.model.id==='bmw'?'#ffc34d':'#dcfaff'):'#6f8ca4',lightRear:car.headlights?'#ff3b62':'#69283b'};
      let color=custom[f.mat]||car.colors[f.mat]||'#8e9fac';
      const bright=['lightFront','lightRear','cyan'].includes(f.mat);
      sorted.push({p,depths:cam.map(q=>q[2]),z:cam.reduce((s,p)=>s+p[2],0)/cam.length,fill:shade(color,bright?1:light),door,glass:f.mat==='glass'});
    }
    sorted.sort((a,b)=>b.z-a.z);this.faces=sorted;
    if(car.asset&&ctx.getImageData&&ctx.putImageData){this.doorBuffer=rasterize(ctx,W,H,sorted);if(this.doorBuffer)return;}
    for(const f of sorted){
      ctx.beginPath();ctx.moveTo(...f.p[0]);for(let i=1;i<f.p.length;i++)ctx.lineTo(...f.p[i]);ctx.closePath();
      ctx.globalAlpha=f.glass?.90:1;ctx.fillStyle=f.fill;ctx.fill();ctx.strokeStyle=f.fill;ctx.lineWidth=car.asset?.28:.65;ctx.stroke();
    }ctx.globalAlpha=1;
  }
}
