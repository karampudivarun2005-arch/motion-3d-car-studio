/*
 * Five original procedural concept cars. Coordinates are metres.
 * Z points forward, Y points up. The driver's side is -X.
 * Every car is assembled from actual geometry, not pre-rendered views.
 */
import * as THREE from './vendor/three.module.js';

const D2R = Math.PI / 180;
const TAU = Math.PI * 2;
const EPS = .0001;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a,b,t) => a+(b-a)*t;

import {EXTRA_CARS} from './extra-cars.js';
export const MODELS = Object.freeze([
  {id:'bmw',name:'BMW M4 F82',code:'F82',type:'2014–2020 performance coupé',desc:'Detailed licensed BMW M4 with amber halo headlights, configurable paint and a modeled interior.',length:4.701,width:2.032,height:1.428,wheelbase:2.811,radius:.30,shoulder:.91,floor:.39,frontCabin:.89,rearCabin:-1.43,roofFront:.36,roofRear:-.53,roofWidth:.70,doorRear:-.76,grille:.31,doors:2,roof:true,paint:'graphite'},
  ...Object.entries(EXTRA_CARS).map(([id,a],i)=>({id,name:a.title,code:['ES','GT500','AMG','RSQ8'][i],type:['Luxury hybrid sedan','American muscle coupé','Grand touring sport coupé','Performance SUV'][i],desc:'Licensed detailed exterior geometry. Drag to explore every angle.',length:a.length,width:a.width,height:a.height,wheelbase:2.82,radius:.36,shoulder:.91,floor:.39,frontCabin:.89,rearCabin:-1.43,roofFront:.36,roofRear:-.53,roofWidth:.70,doorRear:-.76,grille:.31,doors:2,roof:true,paint:['titanium','sapphire','crimson','forest'][i],exteriorOnly:true})),
  {id:'coupe', name:'Sport Coupé', code:'M-01', type:'Two-door grand tourer',
    desc:'Low roofline, broad stance and long sculpted bonnet.',
    length:4.66,width:1.90,height:1.37,wheelbase:2.82,radius:.36,shoulder:.91,floor:.39,frontCabin:.89,rearCabin:-1.43,roofFront:.36,roofRear:-.53,roofWidth:.70,doorRear:-.76,grille:.31,doors:2,roof:true,paint:'sapphire'},
  {id:'sedan', name:'Sedan', code:'M-02', type:'Four-door executive concept',
    desc:'Balanced proportions, a taller rear cabin and refined saloon silhouette.',
    length:4.92,width:1.89,height:1.49,wheelbase:2.98,radius:.36,shoulder:.96,floor:.41,frontCabin:.94,rearCabin:-1.43,roofFront:.41,roofRear:-.93,roofWidth:.74,doorRear:-.36,grille:.30,doors:4,roof:true,paint:'titanium'},
  {id:'touring', name:'Electric Fastback',code:'M-03',type:'Four-door electric concept',
    desc:'Sloping roofline, a clean electric silhouette and a refined cabin.',
    length:4.96,width:1.90,height:1.53,wheelbase:2.98,radius:.37,shoulder:.96,floor:.43,frontCabin:.92,rearCabin:-2.10,roofFront:.41,roofRear:-1.76,roofWidth:.77,doorRear:-.39,grille:.30,doors:4,roof:true,rail:true,paint:'forest'},
  {id:'suv', name:'SUV',code:'M-04',type:'Raised all-terrain concept',
    desc:'Elevated driving position, wide wheel arches and an upright cabin.',
    length:4.94,width:2.04,height:1.83,wheelbase:2.98,radius:.43,shoulder:1.17,floor:.57,frontCabin:1.0,rearCabin:-2.01,roofFront:.47,roofRear:-1.53,roofWidth:.81,doorRear:-.34,grille:.38,doors:4,roof:true,rail:true,paint:'graphite'},
  {id:'roadster', name:'Supercar',code:'M-05',type:'Two-seat performance concept',
    desc:'Compact proportions, a low windscreen and a driver-focused cockpit.',
    length:4.26,width:1.86,height:1.29,wheelbase:2.52,radius:.35,shoulder:.87,floor:.36,frontCabin:.65,rearCabin:-.92,roofFront:.16,roofRear:-.15,roofWidth:.68,doorRear:-.71,grille:.26,doors:2,roof:false,paint:'crimson'},
]);

export const PAINTS = Object.freeze([
  {id:'sapphire',name:'Sapphire Blue',hex:'#145bd7'},
  {id:'titanium',name:'Titanium Silver',hex:'#a5aeba'},
  {id:'graphite',name:'Graphite Black',hex:'#303238'},
  {id:'crimson',name:'Crimson Red',hex:'#b91132'},
  {id:'forest',name:'Forest Green',hex:'#245a4f'},
  {id:'ceramic',name:'Ceramic White',hex:'#e6e7e3'},
]);

export const WHEELS = Object.freeze([
  {id:'milled',label:'Twin-spoke',desc:'Five pairs · polished metal'},
  {id:'turbine',label:'Turbine',desc:'Ten swept blades · gunmetal'},
  {id:'forged',label:'Forged mesh',desc:'Six Y-spokes · satin bronze'}
]);

export const modelById = id => MODELS.find(m=>m.id===id)||MODELS[0];
export const paintById = id => PAINTS.find(p=>p.id===id)||PAINTS[0];

function material(color, roughness=.4, metalness=0, opts={}) {
  return new THREE.MeshStandardMaterial({color,roughness,metalness, ...opts});
}

function addMesh(parent, geometry, mat, position=[0,0,0], rotation=null, name='') {
  const m=new THREE.Mesh(geometry,mat);
  m.position.set(...position);
  if(rotation) m.rotation.set(...rotation);
  m.name=name;
  // Solid model meshes contribute real contact and directional shadows.
  m.castShadow=!mat.transparent;
  m.receiveShadow=true;
  parent.add(m);
  return m;
}

function box(parent, w,h,d, mat, x=0,y=0,z=0, rotation=null, name='') {
  return addMesh(parent,new THREE.BoxGeometry(w,h,d),mat,[x,y,z],rotation,name);
}
function roundedShape(w,h,r) {
  const x=-w/2,y=-h/2;
  r=Math.min(r,w/2-EPS,h/2-EPS);
  const s=new THREE.Shape();
  s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);
  s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);
  s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
  return s;
}
function roundedBox(parent,w,h,d,r,mat,x,y,z,rotation=null,name='') {
  const bevel=Math.min(r*.45, w*.11,h*.11,d*.11);
  const geo=new THREE.ExtrudeGeometry(roundedShape(w-bevel*2,h-bevel*2,Math.max(.003,r-bevel)),{
    depth:Math.max(.003,d-bevel*2),steps:1,curveSegments:5,
    bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3
  });
  geo.translate(0,0,-(d-bevel*2)/2);
  geo.computeVertexNormals();
  return addMesh(parent,geo,mat,[x,y,z],rotation,name);
}

function quad(parent,pts,mat,name='') {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pts.flat(),3));
  g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();
  return addMesh(parent,g,mat,[0,0,0],null,name);
}
function triangular(parent,pts,mat,name='') {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pts.flat(),3));
  g.computeVertexNormals();
  return addMesh(parent,g,mat,[0,0,0],null,name);
}
function panel2D(parent, points, mat, pos, rotation=null, depth=.025,name='') {
  const shape=new THREE.Shape();
  for(let i=0;i<points.length;i++) {
    if(i===0) shape.moveTo(...points[i]);else shape.lineTo(...points[i]);
  }
  shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:2,curveSegments:4});
  return addMesh(parent,g,mat,pos,rotation,name);
}

function tube(parent, points, radius, mat, name='') {
  const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  const g=new THREE.TubeGeometry(path,Math.max(12,points.length*7),radius,8,false);
  return addMesh(parent,g,mat,[0,0,0],null,name);
}

function connector(parent,a,b,r,mat,name='') {
  const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),
  direction=vb.clone().sub(va),center=va.clone().lerp(vb,.5);
  const mesh=addMesh(parent,new THREE.CylinderGeometry(r,r,direction.length(),10),mat,center.toArray(),null,name);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());
  return mesh;
}

function grid(parent, n, m, getPoint, mat, name) {
  const vertices=[],indices=[];
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++)vertices.push(...getPoint(i/n,j/m));
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const a=i*(m+1)+j,b=a+m+1;
    indices.push(a,b,a+1,b,b+1,a+1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);g.computeVertexNormals();
  return addMesh(parent,g,mat,[0,0,0],null,name);
}

// Interpolate the designer's longitudinal sections with a smooth Catmull-Rom curve.
function spline(keys,t) {
  let i=0;while(i<keys.length-2&&t>keys[i+1][0])i++;
  const a=keys[Math.max(0,i-1)][1], b=keys[i][1],c=keys[i+1][1],d=keys[Math.min(keys.length-1,i+2)][1];
  const u=clamp((t-keys[i][0])/(keys[i+1][0]-keys[i][0]),0,1);
  return .5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u*u*u);
}

function profile(m) {
  const Z=m.length/2, H=m.width/2;
  const zFront=m.wheelbase/2,zRear=-m.wheelbase/2;
  const low=m.floor-.12;
  const widths=[[-1,.72],[-.91,.91],[-.68,.995],[-.25,.955],[.25,.95],[.66,1.0],[.89,.90],[1,.73]];
  const ys=[[-1,m.shoulder-.105],[-.89,m.shoulder-.035],[-.66,m.shoulder+.025],[-.25,m.shoulder-.005],[.3,m.shoulder],[.62,m.shoulder+.04],[.88,m.shoulder-.045],[1,m.shoulder-.13]];
  if(m.id==='suv'){widths[0][1]=.83;widths[7][1]=.81;ys[7][1]=m.shoulder-.07;}
  if(m.id==='roadster'){ys[5][1]-=.012;ys[7][1]-=.02;}
  const width=z=>H*spline(widths,z/Z);
  const top=z=>spline(ys,z/Z);
  function bottom(z) {
    const a=m.radius+.055;
    let b=low;
    for (const wz of [zFront,zRear]){
      const delta=z-wz;
      if(Math.abs(delta)<a){
        // Wheel opening follows the tire's circular silhouette.
        b=Math.max(b,m.radius+Math.sqrt(a*a-delta*delta));
      }
    }
    return Math.min(top(z)-.045,b);
  }
  function sidePoint(z,v,side,offset=0) {
    const y=lerp(bottom(z),top(z),v);
    const x=width(z)*(.915+.085*Math.sin(Math.PI*v*.88+.20));
    return [side*(x+offset),y,z];
  }
  return {Z,H,zFront,zRear,low,width,top,bottom,sidePoint};
}
export {profile as getBodyProfile};

function exteriorMaterials(paintColor) {
  const paint=new THREE.MeshPhysicalMaterial({
    color:paintColor,metalness:.55,roughness:.23,clearcoat:1,clearcoatRoughness:.16,side:THREE.DoubleSide
  });
  return {
    paint,
    paintTrim:material('#1a2029',.34,.52),
    black:material('#101318',.55,.18,{side:THREE.DoubleSide}),
    blackGloss:new THREE.MeshPhysicalMaterial({color:'#0b0d10',roughness:.22,metalness:.5,clearcoat:.55}),
    rubber:material('#14161a',.91,.0),
    chrome:material('#b7c3cf',.24,.93),
    brushed:material('#69727c',.35,.85),
    brake:material('#929aa2',.45,.72),
    caliper:material('#cb3b34',.32,.42),
    glass:new THREE.MeshPhysicalMaterial({color:'#6689a9',metalness:.15,roughness:.11,transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false}),
    headlight:material('#d8f3ff',.20,.15,{emissive:'#93cdff',emissiveIntensity:1.1}),
    rearLight:material('#c11a32',.23,.18,{emissive:'#f3233d',emissiveIntensity:.95}),
    seam:material('#15191e',.8,.1),
    leather:material('#41464f',.83,.0),
    leatherDark:material('#20242b',.82,.0),
    accent:material('#a28365',.7,.25),
    display:material('#0d1c27',.27,.35,{emissive:'#133a55',emissiveIntensity:.60}),
    displayBright:material('#75e1ff',.3,.1,{emissive:'#64d7ff',emissiveIntensity:1.5}),
    carpet:material('#24272d',.94),
  };
}

function shell(parent,m,P,M) {
  const {Z,H,width,top,bottom,low,sidePoint,zFront,zRear}=P;
  const core=new THREE.Shape(); // floor is a six-sided hidden chassis that clears the wheels
  core.moveTo(-H*.61,-Z*.88);core.lineTo(H*.61,-Z*.88);core.lineTo(H*.69,Z*.84);core.lineTo(-H*.69,Z*.84);core.closePath();
  const chassisGeo=new THREE.ExtrudeGeometry(core,{depth:.16,bevelEnabled:false});
  chassisGeo.rotateX(Math.PI/2);
  const base=addMesh(parent,chassisGeo,M.black,[0,m.floor,0],null,'chassis-floor');
  // Floor pans and sills; the driver door can leave a real entrance.
  roundedBox(parent,m.width*.70,.12,(m.frontCabin-m.rearCabin)+.18,.07,M.carpet,0,m.floor+.035,(m.frontCabin+m.rearCabin)/2,null,'cabin-floor');
  for(const side of [-1,1]){
    roundedBox(parent,.13,.16,m.length*.69,.045,M.paint,side*H*.91,low+.07,0,null,'sill');
  }

  // Real side-shell strips with a driver door cutout. All wheel arches are geometrically cut.
  for(const side of [-1,1]){
    const sections=side===-1?[[-Z,m.doorRear],[m.frontCabin,Z]]:[[-Z,Z]];
    for(const [a,b] of sections){
      grid(parent,Math.max(12,Math.ceil((b-a)*21)),6,(u,v)=>sidePoint(lerp(a,b,u),v,side),M.paint,'body-side');
    }
    // lower-body character line / wheel-arch rims.
    for (const wZ of [zFront,zRear]){
      const a=m.radius+.058;
      const pts=[];
      for(let k=0;k<=22;k++){
        const ang=k/22*Math.PI;
        const z=wZ+a*Math.cos(ang);
        const y=Math.max(low,m.radius+a*Math.sin(ang));
        if(y>top(z)-.05)continue;
        pts.push([side*width(z)*(.93+.02*Math.sin(ang)),y,z]);
      }
      if(pts.length>3) tube(parent,pts,.019,m.id==='suv'?M.blackGloss:M.paint,'wheel-arch-lip');
    }
    // Front and rear bumper side skirts and lower black inserts.
    for(const end of [-1,1])box(parent,.065,.12,.34,M.blackGloss,side*H*.82,low+.07,end*(Z-.22));
  }

  // Hood and trunk lids are curved transverse grids; the cabin area remains open.
  function cap(a,b,name) {
    grid(parent,36,20,(u,v)=>{
      const z=lerp(a,b,u),x=(v*2-1)*width(z)*.97;
      const crown=(1-Math.pow(Math.abs(v*2-1),1.65))*.06;
      const crease=Math.sin(Math.PI*u)*(.035*Math.exp(-Math.pow((Math.abs(v-.5)-.22)*19,2)));
      return [x,top(z)+crown+crease,z];
    },M.paint,name);
  }
  cap(m.frontCabin,Z,'bonnet');
  cap(-Z,m.rearCabin,'rear-deck');
  // The front/rear faces match the section endpoints.
  for (const end of [-1,1]){
    const z=end*Z;
    grid(parent,18,8,(u,v)=>{
      const x=(u*2-1)*width(z)*.98;
      return [x,lerp(low+.02,top(z)+.045*(1-Math.pow(Math.abs(u*2-1),2)),v),z+end*.045*Math.sin(Math.PI*v)*Math.cos((u-.5)*Math.PI)];
    },M.paint,'bumper-face');
  }
  // Bright, narrow body crease running along the bonnet and the trunk lid.
  for(const side of [-1,1]){
    const edgePts=Array.from({length:8},(_,i)=>{
      const z=lerp(m.frontCabin,Z-.07,i/7);
      return [side*width(z)*.58,top(z)+.045,z];
    });
    tube(parent,edgePts,.007,M.paint,'hood-crease');
    const seamZ=m.frontCabin+.045;
    tube(parent,[[-width(seamZ)*.94,top(seamZ)+.012,seamZ],[0,top(seamZ)+.063,seamZ],[width(seamZ)*.94,top(seamZ)+.012,seamZ]],.006,M.seam,'bonnet-shutline');
  }
}

function fascias(parent,m,P,M) {
  const {Z,H,width,top,low}=P;
  const z=Z+.065, zRear=-Z-.052, y=top(Z)-.17;
  const gW=m.id==='suv'?.32:.29;
  for (const side of [-1,1]){
    // Independent twin grille geometry, with rounded surround, dark opening and individual fins.
    const gx=side*(gW/2+.035);
    roundedBox(parent,gW,m.grille,.044,.055,M.chrome,gx,y+.02,z,null,'grille-surround');
    roundedBox(parent,gW-.028,m.grille-.031,.053,.05,M.blackGloss,gx,y+.02,z+.027,null,'grille-opening');
    for(let i=0;i<7;i++) {
      const xx=gx+(i-3)*(gW-.065)/6;
      box(parent,.012,m.grille-.061,.023,M.brushed,xx,y+.02,z+.060,null,'grille-fin');
    }
    const lightY=top(Z)-.095;
    const a=side*.35,b=side*(H*.78),w=side*(H*.88);
    const shape=[[a,-.035],[b,-.047],[w,.047],[side*.38,.045]];
    panel2D(parent,shape,M.blackGloss,[0,lightY,z-.004],null,.035,'headlamp-housing');
    tube(parent,[[a,lightY+.011,z+.05],[side*.52,lightY-.015,z+.055],[b,lightY-.01,z+.047],[w,lightY+.03,z+.035]],.014,M.headlight,'led-strip');
    tube(parent,[[side*.46,lightY+.024,z+.05],[side*.57,lightY+.007,z+.057],[side*.67,lightY+.01,z+.05]],.009,M.headlight,'lamp-accent');
    roundedBox(parent,.30,.12,.05,.022,M.blackGloss,side*H*.62,low+.14,z-.004,null,'lower-intake');
    for(let j=0;j<4;j++)box(parent,.016,.084,.025,M.brushed,side*H*.62+(j-1.5)*.060,low+.14,z+.036);
    // Rear wraparound lamp with red LED shapes.
    const ry=top(-Z)-.095;
    panel2D(parent,[[side*.26,-.035],[side*.69,-.036],[side*H*.88,.02],[side*.32,.055]],M.blackGloss,[0,ry,zRear],[0,Math.PI,0],.045,'tail-light-housing');
    tube(parent,[[side*.26,ry+.01,zRear-.05],[side*.55,ry-.01,zRear-.065],[side*H*.82,ry+.022,zRear-.035]],.020,M.rearLight,'red-taillight');
    tube(parent,[[side*.61,ry+.04,zRear-.033],[side*H*.84,ry+.044,zRear-.026]],.009,M.rearLight);
    roundedBox(parent,.22,.105,.07,.035,M.blackGloss,side*H*.70,low+.10,zRear,null,'exhaust-recess');
    // Circular exhaust outlet visible from the back, without depicting a particular production car.
    const out=addMesh(parent,new THREE.TorusGeometry(.039,.009,9,28),M.chrome,[side*H*.7,low+.108,zRear-.043],null,'exhaust-tip');
  }
  roundedBox(parent,m.width*.72,.10,.075,.03,M.blackGloss,0,low+.04,z+.025,null,'front-splitter');
  roundedBox(parent,.38,.11,.035,.02,M.blackGloss,0,low+.18,zRear-.045,null,'rear-plate');
  // Abstract numberplate detail, no production-car logos or badges.
  for(let i=0;i<5;i++)box(parent,.027,.033,.005,M.chrome,(i-2)*.055,low+.18,zRear-.067);
  roundedBox(parent,.16,.024,.22,.012,M.chrome,0,top(Z)+.04,Z-.13,null,'bonnet-marker');
}

// Cabin geometry: separate windshield, rear glass, pillars, roof, side glass and doors.
function greenhouse(parent,m,P,M) {
  const {H,width,top}=P;
  const fr=m.frontCabin, rr=m.rearCabin, rf=m.roofFront, rb=m.roofRear;
  const hoodY=top(fr)+.015,rearY=top(rr)+.017, roofY=m.height-.04;
  const FW=width(fr)*.90,RW=width(rr)*.86, TW=H*m.roofWidth;
  const fbl=[-FW,hoodY,fr], fbr=[FW,hoodY,fr], ftl=[-TW,roofY,rf], ftr=[TW,roofY,rf];
  quad(parent,[fbl,fbr,ftr,ftl],M.glass,'windscreen');
  for(const [a,b] of [[fbl,ftl],[fbr,ftr],[ftl,ftr],[fbl,fbr]])connector(parent,a,b,.024,M.blackGloss,'windscreen-frame');

  if(m.roof){
    const rbl=[-RW,rearY,rr],rbr=[RW,rearY,rr],
      rtl=[-TW*.99,roofY-.015,rb],rtr=[TW*.99,roofY-.015,rb];
    quad(parent,[rbl,rtl,rtr,rbr],M.glass,'rear-window');
    for (const [a,b] of [[rbl,rtl],[rbr,rtr],[rtl,rtr],[rbl,rbr]])connector(parent,a,b,.024,M.paint,'rear-window-frame');
    // Curved crown roof with paint, shallow central black panoramic panel on touring/SUV.
    grid(parent,27,18,(u,v)=>{
      const z=lerp(rb,rf,u),x=(v*2-1)*TW*(1-.015*Math.cos(u*Math.PI));
      return [x,roofY+.04*Math.sin(Math.PI*v)*Math.sin(Math.PI*(u*.85+.075)),z];
    },M.paint,'roof');
    if(m.id==='touring'||m.id==='suv'){
      grid(parent,18,13,(u,v)=>{
        const z=lerp(rb+.18,rf-.15,u), xv=(v*2-1)*TW*.73;
        return [xv,roofY+.042*Math.sin(Math.PI*(v*.72+.14))*Math.sin(Math.PI*(u*.66+.17))+.007,z];
      },M.blackGloss,'panoramic-roof');
    }
    // Fixed side windows behind the adjustable front door. Side window interpolation at door seam.
    const splitTopZ=clamp(m.doorRear+.1,rb,rf);
    const splitBottomY=top(m.doorRear)+.014;
    for (const side of [-1,1]){
      const meetBottom=[side*width(m.doorRear)*.94,splitBottomY,m.doorRear],
      meetTop=[side*TW,roofY-.006,splitTopZ],
      rearBottom=[side*RW,rearY,rr],
      rearTop=[side*TW*.99,roofY-.015,rb],
      frontBottom=[side*FW,hoodY,fr],frontTop=[side*TW,roofY,rf];
      if(side===1) quad(parent,[frontBottom,meetBottom,meetTop,frontTop],M.glass,'passenger-window');
      if(rr < m.doorRear-.045 && rb < splitTopZ+.02){
        quad(parent,[meetBottom,rearBottom,rearTop,meetTop],M.glass,'rear-side-window');
        connector(parent,meetBottom,meetTop,.021,M.blackGloss,'B-pillar');
      } else if(rr < m.doorRear-.045) {
        triangular(parent,[meetBottom,rearBottom,rearTop],M.glass,'rear-side-quarter-window');
      }
      for(const [a,b] of [[frontTop,rearTop],[rearBottom,meetBottom],[rearBottom,rearTop]]){
        connector(parent,a,b,.018,M.blackGloss,'side-window-frame');
      }
      if(m.rail) {
        // Roof rails, practical silhouette cue for SUV and Touring.
        const x=side*TW*.76;
        connector(parent,[x,roofY+.055,rf-.20],[x,roofY+.055,rb+.20],.025,M.brushed,'roof-rail');
        connector(parent,[x,roofY+.018,rf-.20],[x,roofY+.055,rf-.20],.018,M.blackGloss);
        connector(parent,[x,roofY+.018,rb+.20],[x,roofY+.055,rb+.20],.018,M.blackGloss);
      }
    }
  } else {
    // Open-top roadster: roll hoops and a small rear wind deflector.
    for(const side of [-1,1]){
      tube(parent,[[side*.37-.12,m.shoulder+.015,-.57],[side*.37-.12,m.shoulder+.24,-.57],[side*.37,m.shoulder+.29,-.57],[side*.37+.12,m.shoulder+.24,-.57],[side*.37+.12,m.shoulder+.015,-.57]],.030,M.chrome,'roadster-roll-hoop');
    }
    quad(parent,[[-.20,m.shoulder+.02,-.64],[.20,m.shoulder+.02,-.64],[.20,m.shoulder+.20,-.64],[-.20,m.shoulder+.20,-.64]],M.glass,'roadster-deflector');
  }

  // Driver-side door hinge at the front edge. Mesh is built in world-relative
  // coordinates, then shifted to hinge-local coordinates before being attached.
  const hingePoint=new THREE.Vector3(-width(fr)*.947,m.floor+.08,fr-.006);
  const door=new THREE.Group();door.position.copy(hingePoint);door.name='driver-door-hinge';
  const panel=new THREE.Group();panel.name='driver-door-panel';panel.position.copy(hingePoint).multiplyScalar(-1);
  door.add(panel);parent.add(door);
  const zA=m.doorRear+.009,zB=fr-.012;
  grid(panel,30,7,(u,v)=>P.sidePoint(lerp(zA,zB,u),v,-1),M.paint,'driver-door-outer-skin');
  // A real interior trim panel, beveled armrest, door pull and power-window strip.
  const doorMid=(zA+zB)/2,doorLength=zB-zA,dy=m.shoulder-.15,dx=-H*.915;
  roundedBox(panel,.075,.30,doorLength*.90,.045,M.leatherDark,dx+.045,dy-.08,doorMid,null,'door-card');
  roundedBox(panel,.08,.045,doorLength*.77,.015,M.accent,dx+.086,dy+.01,doorMid,null,'door-armrest');
  roundedBox(panel,.075,.027,.13,.011,M.chrome,dx+.083,dy+.10,zB-.14,null,'door-pull');
  roundedBox(panel,.035,.035,.10,.01,M.blackGloss,dx+.102,dy+.045,zB-.18,null,'window-switches');
  const sp=addMesh(panel,new THREE.CylinderGeometry(.068,.068,.019,24),M.blackGloss,[dx+.092,dy-.10,zA+.15],[0,0,Math.PI/2],'door-speaker');

  if(m.roof){
    const splitTopZ=clamp(m.doorRear+.1,rb,rf),
      frontTop=[-TW,roofY-.008,rf],
      rearTop=[-TW,roofY-.012,splitTopZ],
      frontBottom=[-FW,hoodY,fr-.014],
      rearBottom=[-width(m.doorRear)*.94,top(m.doorRear)+.01,m.doorRear+.012];
    if (Math.abs(rearTop[2]-frontTop[2])>.05){
      quad(panel,[frontBottom,rearBottom,rearTop,frontTop],M.glass,'driver-window');
      connector(panel,rearBottom,rearTop,.014,M.blackGloss,'driver-window-edge');
      if(m.doors===4)connector(panel,frontTop,rearTop,.014,M.blackGloss);
    }
  }
  // Exterior door handles and shut lines for all side doors.
  for(const side of [-1,1]){
    const target=side===-1?panel:parent;
    const z=m.doorRear+.19;
    roundedBox(target,.026,.042,.15,.016,M.chrome,side*(width(z)*.985+.016),top(z)-.065,z,null,'front-door-handle');
    if(m.doors===4){
      const rz=m.rearCabin+.22;
      roundedBox(parent,.026,.042,.14,.014,M.chrome,side*(width(rz)*.985+.015),top(rz)-.071,rz,null,'rear-door-handle');
      tube(parent,[[side*(width(m.doorRear)*.985+.004),top(m.doorRear)-.01,m.doorRear],[side*width(m.doorRear)*.99,m.floor+.12,m.doorRear]],.007,M.seam,'rear-door-seam');
    }
    if(side===1){
      for (const zz of [m.frontCabin,m.doorRear]){
        tube(parent,[[side*(width(zz)*.987+.004),top(zz)-.012,zz],[side*width(zz)*.99,m.floor+.115,zz]],.006,M.seam,'passenger-door-seam');
      }
    }
    // Mirror, sculptural body, reflective glass on rear-facing side.
    const sx=side*(H+.09), sy=hoodY+.10, sz=fr-.08;
    const targetMirror=side===-1?panel:parent;
    connector(targetMirror,[side*H*.9,hoodY+.034,sz],[sx,sy,sz],.024,M.blackGloss,'mirror-stem');
    roundedBox(targetMirror,.20,.10,.14,.038,M.paint,sx,sy,sz,null,'mirror-shell');
    roundedBox(targetMirror,.145,.069,.022,.017,M.chrome,sx,sy,sz-.078,null,'mirror-glass');
  }
  // Clickable descendants identify the actual moving driver door.
  panel.traverse(o=>{if(o.isMesh)o.userData.doorControl=true;});
  return door;
}

function cabin(parent,m,P,M) {
  const H=P.H, W=H*.84, F=m.frontCabin;
  const floor=m.floor+.08, dashY=m.shoulder+.025, seatZ=(m.id==='roadster'?.03:-.04);
  const frontSeatGroup=new THREE.Group();
  frontSeatGroup.name='front-seats';parent.add(frontSeatGroup);
  const seatW=.40+(m.id==='suv'?.045:0),seatH=Math.min(.45,(m.height-m.shoulder)*.60+.13);
  for(const side of [-1,1]){
    const x=side*.42*(H/.94);
    const seat=new THREE.Group();seat.name=side===-1?'driver-seat':'passenger-seat';seat.position.set(x,floor,seatZ);
    frontSeatGroup.add(seat);
    roundedBox(seat,seatW,.14,.49,.085,M.leather,0,.13,0,null,'seat-cushion');
    for (const bolster of [-1,1]){
      roundedBox(seat,.085,.105,.43,.04,M.leatherDark,bolster*(seatW*.43),.19,.01,[0,0,-bolster*.16],'seat-side-bolster');
      roundedBox(seat,.074,seatH*.80,.095,.038,M.leatherDark,bolster*(seatW*.42),.23+seatH*.38,-.23,[-.15,0,-bolster*.095],'backrest-bolster');
    }
    roundedBox(seat,seatW*.90,seatH,.16,.073,M.leather,0,.19+seatH*.47,-.17,[-.16,0,0],'seat-backrest');
    roundedBox(seat,.22,.115,.13,.047,M.leatherDark,0,.21+seatH,-.212,[-.15,0,0],'headrest');
    connector(seat,[-.073,.19+seatH,-.21],[-.073,.28+seatH,-.22],.01,M.brushed,'headrest-post');
    connector(seat,[.073,.19+seatH,-.21],[.073,.28+seatH,-.22],.01,M.brushed,'headrest-post');
    for(let i=0;i<4;i++) {
      tube(seat,[[-seatW*.27,.206,.12-i*.075],[0,.208,.12-i*.075],[seatW*.27,.206,.12-i*.075]],.005,M.accent,'seat-stitch');
      tube(seat,[[-seatW*.28,.28+i*seatH*.11,-.075-i*.014],[seatW*.28,.28+i*seatH*.11,-.075-i*.014]],.004,M.accent,'backrest-stitch');
    }
    roundedBox(seat,.052,.10,.05,.011,M.rearLight,side*.22,.09,-.19,[.16,0,0],'seatbelt-latch');
    for(const rx of [-.13,.13])box(seat,.035,.028,.43,M.brushed,rx,.04,-.02,null,'seat-track');
  }
  if(m.roof){
    const backZ=Math.min(m.rearCabin+.35,-.88), width=W*1.55;
    roundedBox(parent,width,.14,.37,.075,M.leather,0,floor+.123,backZ+.14,null,'rear-seat-bench');
    roundedBox(parent,width,.38,.15,.07,M.leather,0,floor+.31,backZ-.09,[-.13,0,0],'rear-backrest');
    for(const x of [-.43,0,.43])roundedBox(parent,.20,.10,.13,.035,M.leatherDark,x,floor+.55,backZ-.12,null,'rear-headrest');
  }
  // The dashboard stays convincingly below the base of the windshield.
  roundedBox(parent,W*1.92,.18,.265,.065,M.leatherDark,0,dashY-.065,F-.18,null,'dashboard');
  roundedBox(parent,W*1.77,.044,.20,.02,M.accent,0,dashY-.062,F-.328,null,'dashboard-trim');
  roundedBox(parent,W*1.69,.013,.04,.008,M.displayBright,0,dashY-.033,F-.364,null,'ambient-light-strip');
  // Instrument cluster, digital panels and console are actual meshes.
  const driverX=-.43*(H/.94),centerZ=F-.28;
  roundedBox(parent,.32,.16,.040,.035,M.blackGloss,driverX,dashY+.055,centerZ,[.04,0,0],'instrument-panel');
  roundedBox(parent,.265,.108,.008,.015,M.display,driverX,dashY+.055,centerZ-.026,[.04,0,0],'instrument-screen');
  for(const sx of [-1,1]){
    const a=addMesh(parent,new THREE.TorusGeometry(.031,.0035,7,22),M.displayBright,[driverX+sx*.057,dashY+.058,centerZ-.033],null,'gauge-display');
    for(let j=0;j<4;j++)box(parent,.004,.018,.003,M.displayBright,driverX+sx*.057-.020+j*.013,dashY+.058,centerZ-.036);
  }
  roundedBox(parent,.35,.187,.040,.028,M.blackGloss,.07,dashY+.055,centerZ-.025,[.04,0,0],'infotainment-panel');
  roundedBox(parent,.308,.148,.008,.018,M.display,.07,dashY+.055,centerZ-.053,[.04,0,0],'infotainment-screen');
  for(let j=0;j<4;j++){
    roundedBox(parent,.04,.018,.003,.006,M.displayBright,-.04+j*.062,dashY+.084,centerZ-.060,null,'infotainment-ui-tile');
  }
  for(let j=0;j<5;j++)box(parent,.019,.042+j*.008,.004,M.displayBright,-.03+j*.043,dashY+.023,centerZ-.060,null,'infotainment-ui-graph');
  // Vent modules with trim and slots.
  for(const vx of [-.65,.43,.61]){
    roundedBox(parent,.14,.055,.031,.013,M.blackGloss,vx,dashY-.09,F-.369,null,'vent');
    for(let v=0;v<3;v++)box(parent,.105,.004,.006,M.brushed,vx,dashY-.109+v*.016,F-.390);
  }
  for(const px of [-.06,.05,.16])addMesh(parent,new THREE.CylinderGeometry(.018,.018,.019,16),M.chrome,[px,dashY-.146,F-.371],[Math.PI/2,0,0]);
  // Center tunnel/gear selector, armrest, cup holders.
  roundedBox(parent,.24,.17,.93,.062,M.leatherDark,0,floor+.112,-.02,null,'centre-console');
  roundedBox(parent,.20,.038,.48,.038,M.accent,0,floor+.21,.148,null,'console-trim');
  roundedBox(parent,.10,.11,.09,.028,M.blackGloss,0,floor+.255,.28,[.15,0,0],'gear-selector');
  roundedBox(parent,.066,.02,.066,.012,M.chrome,0,floor+.32,.28,[.15,0,0],'gear-selector-top');
  for(const z of [.01,-.115]){
    addMesh(parent,new THREE.CylinderGeometry(.045,.045,.012,24),M.blackGloss,[0,floor+.231,z],null,'cup-holder');
  }
  roundedBox(parent,.21,.075,.28,.032,M.leather,0,floor+.237,-.33,null,'centre-armrest');

  // Steering wheel is an actual torus, spokes, hub and steering column.
  const wheelY=dashY-.014, wheelZ=F-.40;
  const steering=new THREE.Group();
  steering.name='steering-wheel';steering.position.set(driverX,wheelY,wheelZ);steering.rotation.x=-.20;parent.add(steering);
  addMesh(steering,new THREE.TorusGeometry(.153,.021,12,48),M.leatherDark,[0,0,0],null,'steering-rim');
  roundedBox(steering,.098,.084,.035,.020,M.blackGloss,0,0,-.015,null,'steering-hub');
  for(const theta of [0,Math.PI,Math.PI*1.5]){
    box(steering,.105,.024,.020,M.chrome,.083*Math.cos(theta),.083*Math.sin(theta),.014,[0,0,theta],'steering-spoke');
  }
  const centerBadge=addMesh(steering,new THREE.CylinderGeometry(.025,.025,.007,20),M.brushed,[0,0,-.039],[Math.PI/2,0,0],'abstract-steering-centre');
  connector(parent,[driverX,wheelY,wheelZ+.025],[driverX,dashY-.11,F-.12],.039,M.blackGloss,'steering-column');
  for(const x of [driverX-.065,driverX+.06]){
    roundedBox(parent,.046,.073,.025,.013,M.chrome,x,floor+.075,F-.38,[-.40,0,0],'pedal');
  }
}

function makeRadialBlade(parent, side, r, a, angleSwept, width, mat, name) {
  // A tapered blade defined in the wheel's YZ plane. Sweep produces a distinct spoke profile.
  const radial=(rr,theta)=>[0,rr*Math.cos(theta),rr*Math.sin(theta)];
  const p0=radial(r*.18,a-width*.85),p1=radial(r*.83,a+angleSwept-width*.50);
  const p2=radial(r*.86,a+angleSwept+width*.50),p3=radial(r*.19,a+width*.85);
  const pts=[p0,p1,p2,p3];
  // Construct front/back extrusion, with width on X. Two side faces and a broad outer face.
  const thickness=.025;
  const pos=[],ix=[];
  for (const x of [side*.013,side*(.013+thickness)])for(const p of pts)pos.push(x,p[1],p[2]);
  ix.push(0,1,2,0,2,3,4,6,5,4,7,6);
  for(let i=0;i<4;i++) {let j=(i+1)%4;ix.push(i,i+4,j,j,i+4,j+4);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();
  return addMesh(parent,g,mat,[0,0,0],null,name);
}

function wheels(parent,m,P,M,style='milled') {
  const result=new THREE.Group();result.name='wheels';parent.add(result);
  const tr=m.radius,r=tr*.79,depth=m.id==='suv'?.27:.235;
  const rimFace=style==='forged'?material('#ad936f',.30,.82,{side:THREE.DoubleSide}):
    style==='turbine'?material('#515d6b',.27,.86,{side:THREE.DoubleSide}):
    material('#bfc6d0',.22,.88,{side:THREE.DoubleSide});
  const rimEdge=style==='forged'?material('#d0b78c',.29,.77):M.chrome;
  for(const side of [-1,1])for(const z of [P.zFront,P.zRear]){
    const wheel=new THREE.Group();wheel.name='wheel';wheel.position.set(side*(P.H*.91),tr,z);result.add(wheel);
    addMesh(wheel,new THREE.CylinderGeometry(tr*.985,tr*.985,depth*.78,48,1,true),M.rubber,[0,0,0],[0,0,Math.PI/2],'tire-tread');
    for(const s of [-1,1]){
      addMesh(wheel,new THREE.TorusGeometry(tr*.90,tr*.10,12,48),M.rubber,[s*depth*.36,0,0],[0,Math.PI/2,0],'rounded-sidewall');
      addMesh(wheel,new THREE.TorusGeometry(r,.014,8,48),M.blackGloss,[s*depth*.47,0,0],[0,Math.PI/2,0],'sidewall-bead');
    }
    // Fine tread grooves visible along the tire circumference, black on charcoal.
    for(let k=0;k<36;k++){
      const theta=TAU*k/36;
      box(wheel,depth*.57,.006,.018,M.black,
        0,(tr*.985+.001)*Math.cos(theta),(tr*.985+.001)*Math.sin(theta),[theta,0,0],'tread-groove');
    }
    const x=side*depth*.52;
    const rim=new THREE.Group();rim.position.set(x,0,0);wheel.add(rim);
    addMesh(rim,new THREE.CylinderGeometry(r*.94,r*.94,.05,40),M.blackGloss,[-side*.027,0,0],[0,0,Math.PI/2],'rim-barrel');
    addMesh(rim,new THREE.CylinderGeometry(r*.76,r*.76,.012,40),M.brake,[0,0,0],[0,0,Math.PI/2],'brake-rotor');
    for(let k=0;k<12;k++){
      const a=TAU*k/12;
      addMesh(rim,new THREE.CylinderGeometry(.008,.008,.005,10),M.black,[side*.007,r*.65*Math.cos(a),r*.65*Math.sin(a)],[0,0,Math.PI/2],'rotor-drill');
    }
    roundedBox(rim,.052,.105,.058,.012,M.caliper,side*.012,-r*.58,r*.28,null,'brake-caliper');
    addMesh(rim,new THREE.TorusGeometry(r*.91,.018,8,48),rimEdge,[side*.045,0,0],[0,Math.PI/2,0],'alloy-rim-lip');
    if(style==='milled'){
      for(let j=0;j<5;j++)for(const off of [-.07,.07])makeRadialBlade(rim,side,r,TAU*j/5+off,off*.8,.10,rimFace,'double-spoke');
    }else if(style==='turbine'){
      for(let j=0;j<10;j++)makeRadialBlade(rim,side,r,TAU*j/10,.22,.145,rimFace,'turbine-spoke');
    }else{
      for(let j=0;j<6;j++)for(const sign of [-1,1])makeRadialBlade(rim,side,r,TAU*j/6,sign*.22,.08,rimFace,'forged-y-spoke');
    }
    addMesh(rim,new THREE.CylinderGeometry(r*.245,r*.245,.052,28),rimEdge,[side*.049,0,0],[0,0,Math.PI/2],'wheel-hub');
    addMesh(rim,new THREE.CylinderGeometry(r*.115,r*.115,.058,20),M.blackGloss,[side*.053,0,0],[0,0,Math.PI/2],'centre-cap');
    for(let k=0;k<5;k++){
      const a=TAU*k/5;
      addMesh(rim,new THREE.CylinderGeometry(.010,.010,.012,8),M.brushed,[side*.084,r*.17*Math.cos(a),r*.17*Math.sin(a)],[0,0,Math.PI/2],'lug-nut');
    }
  }
  for(const wheel of result.children)batchStatic(wheel);
  return result;
}

/**
 * Merge static meshes sharing a material into indexed draw batches. This keeps
 * real geometry while reducing hundreds of tiny hardware draw calls (notably
 * all wheel spokes/tread blocks) to a handful of batches on mobile GPUs.
 * Moving subtrees (the hinged door and replaceable wheels) are merged
 * separately, so they retain their own transforms and can still be replaced.
 */
function batchStatic(group,{exclude=[],doorControl=false}={}){
  group.updateMatrixWorld(true);
  const inverse=group.matrixWorld.clone().invert();
  const buckets=new Map();
  function collect(o){
    if(exclude.includes(o))return;
    if(o.isMesh&&!Array.isArray(o.material)&&!o.material.transparent){
      const m=o.material;
      if(!buckets.has(m))buckets.set(m,[]);
      buckets.get(m).push(o);
    }
    for(const c of o.children)collect(c);
  }
  for(const c of group.children)collect(c);
  for(const [mat,meshes] of buckets){
    if(meshes.length<2)continue;
    let vertices=0,indexCount=0;
    for(const m of meshes){
      vertices+=m.geometry.attributes.position.count;
      indexCount+=m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count;
    }
    let pos=new Float32Array(vertices*3),normal=new Float32Array(vertices*3);
    let uv=new Float32Array(vertices*2),indices=new Uint32Array(indexCount);
    let vo=0,io=0;
    const v=new THREE.Vector3(),n=new THREE.Vector3(),u=new THREE.Vector2();
    const parts=[];
    for(const mesh of meshes){
      const g=mesh.geometry;
      mesh.updateMatrixWorld(true);
      const matrix=new THREE.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld);
      const normMatrix=new THREE.Matrix3().getNormalMatrix(matrix);
      const gp=g.attributes.position,gn=g.attributes.normal,gu=g.attributes.uv;
      for(let i=0;i<gp.count;i++){
        v.fromBufferAttribute(gp,i).applyMatrix4(matrix);
        n.fromBufferAttribute(gn,i).applyNormalMatrix(normMatrix);
        pos.set([v.x,v.y,v.z],(vo+i)*3);
        normal.set([n.x,n.y,n.z],(vo+i)*3);
        if(gu){u.fromBufferAttribute(gu,i);uv.set([u.x,u.y],(vo+i)*2);}
      }
      const ci=g.index?g.index.count:gp.count;
      for(let i=0;i<ci;i++)indices[io+i]=vo+(g.index?g.index.getX(i):i);
      vo+=gp.count;io+=ci;
      if(mesh.name)parts.push(mesh.name);
      mesh.removeFromParent();
      g.dispose();
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    g.setAttribute('normal',new THREE.BufferAttribute(normal,3));
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    g.setIndex(new THREE.BufferAttribute(indices,1));g.computeBoundingSphere();
    const mesh=addMesh(group,g,mat,[0,0,0],null,'batch-'+parts[0]);
    mesh.userData.parts=[...new Set(parts)];
    if(doorControl)mesh.userData.doorControl=true;
  }
}
export function disposeObject(obj, keepMaterials=new Set()) {
  const materials=new Set(), geometries=new Set();
  obj.traverse(o=>{
    if(o.isMesh){if(o.geometry)geometries.add(o.geometry);
      for(const m of Array.isArray(o.material)?o.material:[o.material]) if(m&&!keepMaterials.has(m))materials.add(m);
    }
  });
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
  obj.removeFromParent();
}

export function buildCar(modelId='coupe',paintId='sapphire',wheelId='milled') {
  const model=modelById(modelId), P=profile(model), M=exteriorMaterials(paintById(paintId).hex);
  const root=new THREE.Group();root.name='concept-'+model.id;
  shell(root,model,P,M);
  cabin(root,model,P,M);
  const door=greenhouse(root,model,P,M);
  fascias(root,model,P,M);
  let wheelGroup=wheels(root,model,P,M,wheelId);
  batchStatic(door,{doorControl:true});
  batchStatic(root,{exclude:[door,wheelGroup]});
  const state={modelId:model.id,paintId:paintById(paintId).id,wheelId:WHEELS.some(w=>w.id===wheelId)?wheelId:'milled'};
  function setPaint(id){const p=paintById(id);M.paint.color.set(p.hex);state.paintId=p.id;}
  function setWheel(id){
    if(!WHEELS.some(w=>w.id===id)||id===state.wheelId)return;
    disposeObject(wheelGroup,new Set(Object.values(M)));
    wheelGroup=wheels(root,model,P,M,id);state.wheelId=id;
  }
  function setDoor(amount=0){door.rotation.y=69*D2R*clamp(amount,0,1);}
  function lights(on){M.headlight.emissiveIntensity=on?2.5:.10;M.rearLight.emissiveIntensity=on?1.5:.14;}
  const cockpit={driver:[-.38,model.height-.16,model.id==='roadster'?-.12: -.10],dashboardTarget:[-.05,model.shoulder-.008,model.frontCabin-.10],
    approach:[-model.width*.79,model.height-.13,(model.frontCabin+model.doorRear)*.50-.06],
    seats:[.04,model.height-.19,model.frontCabin-.42],seatTarget:[.0,model.floor+.33,-.68]};
  return {root,model,door,state,materials:M,cockpit,get wheels(){return wheelGroup;},
    setPaint,setWheel,setDoor,lights,dispose(){disposeObject(root);}};
}
