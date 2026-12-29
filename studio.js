import * as THREE from './vendor/three.module.js';
import {MODELS,PAINTS,WHEELS,buildCar,modelById,paintById} from './models.js';
import {getTransitionPose,orbitPosition,shortestAngle} from './camera-motion.js';
import {CompatRenderer,buildCompatCar} from './compat-renderer.js';
import {ASSETS,loadAssetCar} from './asset-car.js';
import {EXTRA_CARS} from './extra-cars.js';
import {loadCompatAsset} from './compat-asset.js';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const STORAGE_KEY='motion3d-v3';
const DEFAULT={model:'bmw',paint:'graphite',wheel:'milled',light:'studio',headlights:true};
const PRESETS={
  studio:{label:'Studio',ambient:1.6,hemiSky:'#c0d9ff',hemiGround:'#29323d',key:'#f1f6ff',keyPower:3.7,fill:'#90b6ea',fillPower:2.0,rim:'#c3e6ff',rimPower:3.2,env:1.2,exposure:1.04,floor:'#222e3f',ring:'#48647e'},
  daylight:{label:'Daylight',ambient:2.4,hemiSky:'#e1edff',hemiGround:'#525754',key:'#fff3ce',keyPower:4.7,fill:'#c6deff',fillPower:1.7,rim:'#e2f4ff',rimPower:2.2,env:1.1,exposure:1.12,floor:'#637b8e',ring:'#adbfc9'},
  night:{label:'Night',ambient:.67,hemiSky:'#6c98fb',hemiGround:'#17223a',key:'#90b1ff',keyPower:2.5,fill:'#294aab',fillPower:1.7,rim:'#6de4ff',rimPower:4.6,env:.70,exposure:.95,floor:'#151f36',ring:'#4664bb'}
};
function featuredIds(){return ['bmw',...Object.keys(EXTRA_CARS)];}
function readState(){
  try {
    const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}');
    return {model:featuredIds().includes(saved.model)?saved.model:DEFAULT.model,
      paint:PAINTS.some(p=>p.id===saved.paint)?saved.paint:DEFAULT.paint,
      wheel:WHEELS.some(w=>w.id===saved.wheel)?saved.wheel:DEFAULT.wheel,
      light:PRESETS[saved.light]?saved.light:DEFAULT.light,
      headlights:typeof saved.headlights==='boolean'?saved.headlights:DEFAULT.headlights};
  }catch{return {...DEFAULT};}
}
let config=readState();
let car=null, scene=null, renderer=null, camera=null, lights=null, floorMat=null,ringMat=null;
let envRT=null, playing=true, mode='exterior', interiorView='dashboard', transition=null, orbitTransition=null, lookTransition=null;
let azimuth=-.94, elevation=.25, zoom=1, baseRadius=7.8;
let autoOrbit=false, doorTarget=0, doorAmount=0, pointerDown=false;
let lookYaw=0,lookPitch=0,lastPointer=null,dragTravel=0,lastPinch=null;
let stageReady=false, compatibility=false, assetRequest=0, lastChapter=-1, chapterMode=true;
const target=new THREE.Vector3(),raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
const pressedPointers=new Map();
const viewport=$('#viewport'),stage=$('#stage');
const now=()=>performance.now();
function announce(text){$('#live-status').textContent=text;}
function persist(){
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(config));$('#saved-note').textContent='Saved on this device';}
  catch{$('#saved-note').textContent='Session configuration';}
}
const silhouettes={
  coupe:'M11 43 16 34 37 30 57 15 85 13 111 20 131 34 146 37 151 43 151 50 9 50Z',
  sedan:'M11 43 17 34 36 31 54 14 94 13 113 23 126 31 144 34 151 43 151 50 9 50Z',
  touring:'M11 43 16 34 31 31 50 15 124 15 137 28 143 34 151 43 151 50 9 50Z',
  suv:'M10 42 16 30 29 25 51 9 124 10 140 25 147 35 152 43 152 52 8 52Z',
  roadster:'M10 43 16 34 47 31 58 29 75 13 82 15 72 30 106 29 120 32 144 35 151 43 151 50 9 50Z'
};
const glassProfiles={
  coupe:'M44 31 60 18 83 17 104 23 116 31Z',
  sedan:'M43 31 57 18 91 17 107 23 116 31Z',
  touring:'M39 31 53 18 121 18 133 31Z',
  suv:'M35 26 54 13 121 14 132 26Z',
  roadster:'M65 30 77 15 81 16 72 30Z'
};
silhouettes.bmw=silhouettes.coupe;glassProfiles.bmw=glassProfiles.coupe;
for(const [id,shape] of Object.entries({lexus:'sedan',mustang:'coupe',mercedes:'coupe',audi:'suv'})){silhouettes[id]=silhouettes[shape];glassProfiles[id]=glassProfiles[shape];}
const featured=MODELS.filter(m=>m.id==='bmw'||EXTRA_CARS[m.id]);
function carIcon(model){
  const suv=model.id==='suv';
  return `<svg viewBox="0 0 160 65" fill="none" aria-hidden="true"><path d="${silhouettes[model.id]}" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="${glassProfiles[model.id]}" fill="currentColor" fill-opacity=".20" stroke="currentColor" stroke-width="1.15"/><path d="M15 ${suv?39:39}h129" stroke="currentColor" stroke-opacity=".56" stroke-width="1.2"/><circle cx="34" cy="48" r="${suv?12:10}" fill="#101924" stroke="currentColor" stroke-width="1.8"/><circle cx="127" cy="48" r="${suv?12:10}" fill="#101924" stroke="currentColor" stroke-width="1.8"/><circle cx="34" cy="48" r="5" stroke="currentColor" stroke-width="1.1"/><circle cx="127" cy="48" r="5" stroke="currentColor" stroke-width="1.1"/></svg>`;
}
function wheelIcon(id){
  const ns=id==='turbine'?10:id==='forged'?6:5;
  let spokes='';
  for(let i=0;i<ns;i++){
    const a=i*360/ns;
    if(id==='milled')spokes+=`<g transform="rotate(${a} 25 25)"><path d="M22 21 18 7 22 6 25 20Z" fill="#aabbd1"/><path d="M26 20 29 6 33 8 29 22Z" fill="#d1e2f0"/></g>`;
    else if(id==='turbine')spokes+=`<g transform="rotate(${a} 25 25)"><path d="M24 21 24 10 32 7 28 23Z" fill="#8596aa"/></g>`;
    else spokes+=`<g transform="rotate(${a} 25 25)"><path d="M23 22 18 9 20 8 25 18 30 8 32 9 27 22Z" fill="#c9aa82"/></g>`;
  }
  const rim=id==='forged'?'#cfb18b':id==='turbine'?'#74899e':'#b9cadd';
  return `<svg viewBox="0 0 50 50" fill="none" aria-hidden="true"><circle cx="25" cy="25" r="23" fill="#090d14" stroke="#34445a" stroke-width="1.5"/><circle cx="25" cy="25" r="19.5" fill="#2a3643" stroke="${rim}" stroke-width="1.7"/><circle cx="25" cy="25" r="14.5" fill="#141c26" stroke="#647080" stroke-width="1"/>${spokes}<circle cx="25" cy="25" r="5.7" fill="${rim}" stroke="#0d1520"/><circle cx="25" cy="25" r="2.6" fill="#132030"/></svg>`;
}
function renderButtons(){
  $('#hero-model').innerHTML=featured.map(m=>'<option value="'+m.id+'">'+m.name+'</option>').join('');
  $('#model-options').innerHTML=featured.map(m=>`<button class="model-btn" data-model="${m.id}" aria-pressed="false" aria-label="${m.name}: ${m.type}"><span class="model-code">${m.code}</span>${carIcon(m)}<span class="model-name">${m.name}</span><span class="model-type">${m.type}</span></button>`).join('');
  $('#paint-options').innerHTML=PAINTS.map(p=>`<button class="paint-btn" data-paint="${p.id}" aria-pressed="false" style="--swatch:${p.hex}"><span class="paint-dot" aria-hidden="true"></span><span>${p.name}</span></button>`).join('');
  $('#wheel-options').innerHTML=WHEELS.map(w=>`<button class="wheel-btn" data-wheel="${w.id}" aria-pressed="false">${wheelIcon(w.id)}<span><span class="wheel-title">${w.label}</span><span class="wheel-desc">${w.desc}</span></span></button>`).join('');
}
function activate(selector,key,val){
  $$(selector).forEach(b=>{const active=b.dataset[key]===val;b.classList.toggle('is-active',active);b.setAttribute('aria-pressed',String(active));});
}
function syncUI(){
  const m=modelById(config.model),p=paintById(config.paint),w=WHEELS.find(w=>w.id===config.wheel)||WHEELS[0];
  $('#hero-model').value=m.id;
  $('#model-code').textContent=m.code;
  $('#model-title').textContent=m.name;
  $('#model-type').textContent=m.type;
  $('#paint-current').textContent=p.name;
  $('#wheel-current').textContent=w.label;
  $('#light-current').textContent=PRESETS[config.light].label;
  $('#stage-light').textContent=PRESETS[config.light].label.toUpperCase()+' LIGHT';
  $('#summary-text').textContent=m.name+' · '+p.name+' · '+w.label;
  $('#headlights').checked=config.headlights;
  stage.dataset.light=config.light;
  activate('[data-model]','model',config.model);
  activate('[data-paint]','paint',config.paint);
  activate('[data-wheel]','wheel',config.wheel);
  activate('button[data-light]','light',config.light);
  persist();
}
function syncMode(){
  stage.dataset.mode=mode;
  const inside=mode==='interior',moving=mode==='entering'||mode==='exiting';const ext=!!EXTRA_CARS[config.model];const loaded=stage.dataset.assetState==='detailed';
  $('#exterior-views').classList.toggle('hidden',inside);
  $('#interior-views').classList.toggle('hidden',!inside);
  $('#orbit-toggle').classList.toggle('hidden',inside);
  $('#door-preview').classList.toggle('hidden',inside);
  $('#mode-label').textContent=inside?'INTERIOR VIEW':moving?'CAMERA TRANSITION':'EXTERIOR VIEW';
  const button=$('#enter-cabin');
  button.querySelector('span').textContent=mode==='entering'?'Entering cockpit…':mode==='exiting'?'Returning outside…':inside?'Exit cabin':'Open door & enter';
  button.disabled=moving||!stageReady||ext||!loaded;
  if(ext)button.querySelector('span').textContent='Exterior preview only';
  $$('[data-wheel]').forEach(b=>b.disabled=ext);
  $$('[data-paint]').forEach(b=>b.disabled=ext&&!EXTRA_CARS[config.model].paintMat);
  $('#headlights').disabled=ext;
  $('#stage-hint').textContent=inside?'Drag to look around · Dashboard or seats · Escape to exit':moving?'Cinematic camera transition':ext?'Drag to orbit · + / − to zoom · Exterior model':'Drag to orbit · + / − to zoom · Click driver door to enter';
  $('#zoom-in').disabled=inside||moving||!stageReady;$('#zoom-out').disabled=inside||moving||!stageReady;
  $('#door-preview').disabled=moving||inside||!stageReady||ext||!loaded;
  $('#door-preview').setAttribute('aria-pressed',String(doorTarget===1));
  $('#door-preview span').textContent=doorTarget===1?'Close door':'Door only';
  $('#orbit-toggle').disabled=moving||inside||!stageReady;
  $('#orbit-toggle').setAttribute('aria-pressed',String(autoOrbit));
  $$('#exterior-views button').forEach(b=>b.disabled=moving||!stageReady);
  $$('#interior-views button').forEach(b=>b.disabled=moving||!stageReady);
}
function setView(name){
  if(!stageReady||mode!=='exterior')return;
  const angles={front:0,'three-quarter':-.94,side:-Math.PI/2,rear:Math.PI};
  if(!(name in angles))return;
  autoOrbit=false;
  const to=angles[name];
  // Always take the shortest rotation path.
  const delta=shortestAngle(azimuth,to);
  orbitTransition={from:azimuth,to:azimuth+delta,at:now(),duration:reduceMotion?1:720,fromEl:elevation,toEl:.23};
  activate('[data-view]','view',name);syncMode();announce(name==='three-quarter'?'Three-quarter exterior view':name+' exterior view');
}
function setCabinView(name){
  if(mode!=='interior'||!stageReady)return;
  interiorView=name;
  lookYaw=0;lookPitch=0;
  const pose=interiorPose(name);
  lookTransition={start:camera.position.clone(),end:pose.pos,lookFrom:target.clone(),lookTo:pose.look,at:now(),duration:reduceMotion?1:750};
  activate('[data-cabin-view]','cabinView',name);
  announce(name==='seats'?'Interior seat view':'Cockpit dashboard view');
}
function interiorPose(name=interiorView){
  const C=car.cockpit;
  const pos=new THREE.Vector3(...(name==='seats'?C.seats:C.driver)), look=new THREE.Vector3(...(name==='seats'?C.seatTarget:C.dashboardTarget));
  return {pos,look};
}
function cameraTarget(){return new THREE.Vector3(0,car.model.height*.43,0);}
function orbitPose(){
  const h=baseRadius*zoom;
  const look=cameraTarget();
  return {pos:orbitPosition(h,azimuth,elevation,look),look};
}
function updateRadius(){
  if(!car)return;
  const aspect=viewport.clientWidth/Math.max(1,viewport.clientHeight);
  const scale=car.model.length/4.66;
  baseRadius=Math.max(5.8*scale,6.60*scale/Math.max(.70,aspect));
}
function applyCamera(pos,look){
  camera.position.copy(pos);target.copy(look);camera.lookAt(target);
}
function startEnter(){
  if(!stageReady||mode!=='exterior'||EXTRA_CARS[config.model]||stage.dataset.assetState!=='detailed')return;
  autoOrbit=false;orbitTransition=null;lookTransition=null;
  doorTarget=1;mode='entering';interiorView='dashboard';lookYaw=lookPitch=0;
  transition={at:now(),duration:reduceMotion?1:2800,from:camera.position.clone(),lookFrom:target.clone(),center:cameraTarget(),
    through:new THREE.Vector3(...car.cockpit.approach),end:new THREE.Vector3(...car.cockpit.driver),
    lookTo:new THREE.Vector3(...car.cockpit.dashboardTarget),kind:'in'};
  syncMode();announce('Driver door opening. Camera is entering the cockpit.');
}
function startExit(){
  if(!stageReady||mode!=='interior')return;
  lookTransition=null;autoOrbit=false;mode='exiting';doorTarget=1;
  const pose=orbitPose(),outside=pose.pos;
  transition={at:now(),duration:reduceMotion?1:2400,from:camera.position.clone(),lookFrom:target.clone(),center:cameraTarget(),
    through:new THREE.Vector3(...car.cockpit.approach),end:outside,
    lookTo:pose.look,kind:'out'};
  syncMode();announce('Returning to the exterior view.');
}
function switchModel(id,{keepPaint=false,announceChange=true}={}){
  if(!MODELS.some(m=>m.id===id))return;
  const m=modelById(id);
  config.model=m.id;if(!keepPaint)config.paint=m.paint;
  // Abort any camera sequence on model changes before removing geometry.
  transition=null;lookTransition=null;orbitTransition=null;mode='exterior';interiorView='dashboard';
  doorTarget=doorAmount=0;autoOrbit=false;lookYaw=lookPitch=0;azimuth=-.94;elevation=.25;zoom=1;
  if(stageReady){
    if(car){scene.remove(car.root);car.dispose();}
    car=(compatibility?buildCompatCar:buildCar)(config.model,config.paint,config.wheel);
    if(compatibility)renderer.setCar(car);
    scene.add(car.root);car.lights(config.headlights);updateRadius();const p=orbitPose();applyCamera(p.pos,p.look);applyLighting();
    const request=++assetRequest;
    {
      stage.dataset.assetState='loading';
      (compatibility?loadCompatAsset:loadAssetCar)(config.model,config.paint,config.wheel).then(next=>{
        if(request!==assetRequest){next.dispose();return;}
        if(mode!=='exterior'){next.dispose();return;}
        scene.remove(car.root);car.dispose();car=next;scene.add(car.root);if(compatibility)renderer.setCar(car);
        car.setPaint(config.paint);car.setWheel(config.wheel);car.lights(config.headlights);car.setDoor(doorAmount);
        updateRadius();const pose=orbitPose();applyCamera(pose.pos,pose.look);applyLighting();
        stage.dataset.assetState='detailed';syncMode();announce(ASSETS[config.model].title+' detailed model ready.');
      }).catch(e=>{console.error('Licensed vehicle asset:',e);stage.dataset.assetState='procedural';announce('Detailed model could not load. Please retry.');syncMode();});
    }
  }
  activate('[data-view]','view','three-quarter');activate('[data-cabin-view]','cabinView','dashboard');
  syncUI();syncMode();
  if(announceChange)announce(m.name+' loaded. '+m.desc);
}
function setPaint(id){
  if(!PAINTS.some(p=>p.id===id))return;
  config.paint=id;if(car)car.setPaint(id);syncUI();announce(paintById(id).name+' paint selected.');
}
function setWheel(id){
  if(!WHEELS.some(w=>w.id===id))return;
  config.wheel=id;if(car){car.setWheel(id);applyLighting();}syncUI();announce(WHEELS.find(w=>w.id===id).label+' wheels selected.');
}
function setLighting(id){
  if(!PRESETS[id])return;
  config.light=id;applyLighting();syncUI();announce(PRESETS[id].label+' light environment.');
}
function applyLighting(){
  if(compatibility){renderer.setLighting(config.light);return;}
  if(!lights||!renderer)return;
  const p=PRESETS[config.light];
  lights.hemi.color.set(p.hemiSky);lights.hemi.groundColor.set(p.hemiGround);lights.hemi.intensity=p.ambient;
  lights.key.color.set(p.key);lights.key.intensity=p.keyPower;
  lights.fill.color.set(p.fill);lights.fill.intensity=p.fillPower;
  lights.rim.color.set(p.rim);lights.rim.intensity=p.rimPower;
  if(lights.cabin)lights.cabin.intensity=config.light==='night'?1.5:.48;
  floorMat.color.set(p.floor);
  ringMat.color.set(p.ring);
  renderer.toneMappingExposure=p.exposure;
  if(car)car.root.traverse(o=>{if(o.isMesh && o.material && 'envMapIntensity' in o.material)o.material.envMapIntensity=p.env;});
}
function resetAll(){
  config={...DEFAULT};switchModel(config.model,{keepPaint:true,announceChange:false});applyLighting();
  syncUI();announce('Default configuration restored.');
}

function createEnvironment(){
  // Procedural photographic studio reflection map, built entirely from geometry.
  const room=new THREE.Scene();room.background=new THREE.Color('#202936');
  const panels=[];
  function panel(w,h,color,intensity,pos,look=[0,0,0]){
    const mat=new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(intensity),side:THREE.DoubleSide});
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);mesh.position.set(...pos);mesh.lookAt(new THREE.Vector3(...look));room.add(mesh);panels.push(mesh);
  }
  panel(8,3,'#dcecff',2.5,[-6,3,1]);
  panel(7,2,'#ffffff',2.8,[0,6,0]);
  panel(5,3,'#b5d8ff',1.8,[6,2,-2]);
  panel(3,6,'#f4f7ff',2.2,[3,1,7]);
  panel(6,2,'#647eac',.9,[0,1,-7]);
  const gen=new THREE.PMREMGenerator(renderer);
  envRT=gen.fromScene(room,.06);
  scene.environment=envRT.texture;
  gen.dispose();
  for(const p of panels){p.geometry.dispose();p.material.dispose();}
}

function initRenderer(){
  try{
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));
    renderer.setClearColor(0x000000,0);
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute('aria-hidden','true');renderer.domElement.id='three-canvas';
    viewport.appendChild(renderer.domElement);
    scene=new THREE.Scene();
    camera=new THREE.PerspectiveCamera(39,1,.045,80);
    const hemi=new THREE.HemisphereLight(0xc9ddfc,0x273449,1.7);scene.add(hemi);
    const key=new THREE.DirectionalLight(0xf0f5ff,3.4);key.position.set(-3.5,7,5.5);key.castShadow=true;
    key.shadow.mapSize.set(1536,1536);
    Object.assign(key.shadow.camera,{left:-4.6,right:4.6,top:4.6,bottom:-4.6,near:1,far:18});
    key.shadow.normalBias=.024;key.shadow.bias=-.0003;key.shadow.radius=3.2;scene.add(key);
    const fill=new THREE.DirectionalLight(0x9cc8ff,2);fill.position.set(5,2.2,1.7);scene.add(fill);
    const rim=new THREE.DirectionalLight(0xd3eaff,3.5);rim.position.set(2,4,-6.5);scene.add(rim);
    // Subtle overhead cockpit fill; it reveals details as you enter rather than substituting a different scene.
    const cabinGlow=new THREE.PointLight(0xa7d9ff,.55,3.3,1.5);cabinGlow.position.set(0,1.35,-.1);scene.add(cabinGlow);
    lights={hemi,key,fill,rim,cabin:cabinGlow};
    createEnvironment();
    floorMat=new THREE.MeshStandardMaterial({color:'#222e3f',metalness:.35,roughness:.52});
    const floor=new THREE.Mesh(new THREE.CircleGeometry(5.4,128),floorMat);
    floor.rotation.x=-Math.PI/2;floor.position.y=-.012;floor.receiveShadow=true;scene.add(floor);
    // Ring markings on the 3D turntable, not overlays, rotate perspective correctly.
    ringMat=new THREE.MeshBasicMaterial({color:'#526b87',transparent:true,opacity:.46,side:THREE.DoubleSide});
    for(const [r,w] of [[3.12,.012],[3.21,.008],[4.26,.011]]) {
      const ring=new THREE.Mesh(new THREE.RingGeometry(r,r+w,120),ringMat);
      ring.rotation.x=-Math.PI/2;ring.position.y=.002;scene.add(ring);
    }
    const tickMat=new THREE.MeshBasicMaterial({color:'#a0bbd5',transparent:true,opacity:.35});
    for(let i=0;i<48;i++){
      const angle=i/48*Math.PI*2, mesh=new THREE.Mesh(new THREE.BoxGeometry(.012,.002,i%6===0?.16:.075),tickMat);
      mesh.position.set(3.15*Math.sin(angle),.004,3.15*Math.cos(angle));mesh.rotation.y=angle;scene.add(mesh);
    }
    stageReady=true;
    const ro=new ResizeObserver(resize);ro.observe(viewport);
    window.addEventListener('resize',resize);
    resize();
    switchModel(config.model,{keepPaint:true,announceChange:false});applyLighting();
    $('#render-notice').classList.add('hidden');
    viewport.classList.add('is-ready');
    stage.dataset.renderState='ready';
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();playing=false;$('#render-notice').classList.remove('hidden');$('#render-notice').classList.add('error');$('#render-notice').textContent='The graphics connection was interrupted. Reload the page to restore the 3D viewer.';stage.dataset.renderState='lost';announce('Graphics connection interrupted.');});
    let lastTime=0;
    const loop=t=>{
      if(!playing)return;
      const dt=Math.min(.04,(t-(lastTime||t))/1000);lastTime=t;
      animate(t,dt);renderer.render(scene,camera);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    announce('3D viewer ready. '+modelById(config.model).name+' loaded.');
  }catch(e){
    console.error('MOTION 3D renderer error:',e);
    try {initCompatibility();return;}catch(fallbackError){console.error('Canvas compatibility renderer failed:',fallbackError);}
    stageReady=false;
    stage.dataset.renderState='unavailable';
    const info=$('#render-notice');info.textContent='3D rendering needs WebGL. Try a recent Chrome, Safari, Firefox or Edge browser with graphics acceleration enabled.';
    info.classList.add('error');info.classList.remove('hidden');
    announce('WebGL is unavailable in this browser.');syncMode();
  }
}
function initCompatibility(){
  compatibility=true;playing=true;lights=null;
  viewport.querySelectorAll('canvas').forEach(c=>c.remove());
  renderer=new CompatRenderer();viewport.appendChild(renderer.domElement);
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(39,1,.045,80);
  stageReady=true;
  const ro=new ResizeObserver(resize);ro.observe(viewport);window.addEventListener('resize',resize);
  resize();switchModel(config.model,{keepPaint:true,announceChange:false});applyLighting();
  $('#render-notice').classList.add('hidden');viewport.classList.add('is-ready');
  stage.dataset.renderState='compatibility';
  const badge=document.createElement('span');badge.className='compat-badge';badge.textContent='SOFTWARE 3D · REDUCED DETAIL';
  badge.title='Live 3D: reduced-detail licensed geometry when WebGL is unavailable.';stage.appendChild(badge);
  let lastTime=0,lastDraw=0;
  const loop=t=>{
    if(!playing)return;
    const dt=Math.min(.06,(t-(lastTime||t))/1000);lastTime=t;
    animate(t,dt);
    if(t-lastDraw>40){renderer.render(scene,camera);lastDraw=t;}
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);announce('Software 3D compatibility viewer ready. All controls available.');
}
function resize(){
  if(!renderer||!camera)return;
  const w=viewport.clientWidth,h=viewport.clientHeight;if(w<2||h<2)return;
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);updateRadius();
  if(car&&mode==='exterior'&&!transition){const p=orbitPose();applyCamera(p.pos,p.look);}
}
function animate(t,dt){
  if(!car)return;
  if(zoomTransition&&mode==='exterior'){const f=clamp((t-zoomTransition.at)/zoomTransition.duration,0,1);zoom=lerp(zoomTransition.from,zoomTransition.to,ease(f));if(f===1)zoomTransition=null;}
  const diff=doorTarget-doorAmount;
  const speed=reduceMotion?100:4.4;
  doorAmount=Math.abs(diff)<.002?doorTarget:doorAmount+diff*(1-Math.exp(-dt*speed));
  car.setDoor(doorAmount);
  if(transition){
    const f=clamp((t-transition.at)/transition.duration,0,1);
    const tr=transition;
    const pose=getTransitionPose(tr,f);applyCamera(pose.pos,pose.look);
    if(f>=1){
      mode=tr.kind==='in'?'interior':'exterior';transition=null;
      if(mode==='exterior')doorTarget=0;
      else activate('[data-cabin-view]','cabinView','dashboard');
      syncMode();announce(mode==='interior'?'Inside the cabin. Explore the dashboard or seats.':'Exterior view, driver door closing.');
    }
  }else if(mode==='exterior'){
    if(orbitTransition){
      const f=clamp((t-orbitTransition.at)/orbitTransition.duration,0,1),e=ease(f);
      azimuth=lerp(orbitTransition.from,orbitTransition.to,e);
      elevation=lerp(orbitTransition.fromEl,orbitTransition.toEl,e);
      if(f>=1)orbitTransition=null;
    }else if(autoOrbit&&!pointerDown)azimuth-=dt*.26;
    const p=orbitPose();applyCamera(p.pos,p.look);
  }else if(mode==='interior'){
    if(lookTransition){
      const f=clamp((t-lookTransition.at)/lookTransition.duration,0,1);
      const p=lookTransition.start.clone().lerp(lookTransition.end,ease(f)),look=lookTransition.lookFrom.clone().lerp(lookTransition.lookTo,ease(f));
      applyCamera(p,look);if(f>=1)lookTransition=null;
    }else{
      const pose=interiorPose();
      const dir=pose.look.clone().sub(pose.pos);
      dir.applyAxisAngle(new THREE.Vector3(0,1,0),lookYaw);
      const side=new THREE.Vector3().crossVectors(dir,new THREE.Vector3(0,1,0)).normalize();
      dir.applyAxisAngle(side,lookPitch);
      applyCamera(pose.pos,pose.pos.clone().add(dir));
    }
  }
}
function manualOrbit(){
  zoomTransition=null;orbitTransition=null;autoOrbit=false;
  $$('#exterior-views button').forEach(b=>{b.classList.remove('is-active');b.setAttribute('aria-pressed','false');});
  syncMode();
}
function doZoom(factor){
  if(mode!=='exterior'||!stageReady)return;
  zoom=clamp(zoom*factor,.68,1.48);
  announce('Zoom '+Math.round(100/zoom)+' percent');
}
function pointerStart(e){
  if(!stageReady||!['exterior','interior'].includes(mode))return;
  if(e.button!==undefined&&e.button!==0&&e.pointerType==='mouse')return;
  viewport.setPointerCapture(e.pointerId);
  pressedPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pressedPointers.size===1){pointerDown=true;lastPointer={x:e.clientX,y:e.clientY};dragTravel=0;}
  if(pressedPointers.size===2){const a=[...pressedPointers.values()];lastPinch=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);dragTravel=20;}
}
function pointerMove(e){
  if(!pressedPointers.has(e.pointerId)||!stageReady)return;
  pressedPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pressedPointers.size===2&&mode==='exterior'){
    const a=[...pressedPointers.values()],dist=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);
    if(lastPinch>0)zoom=clamp(zoom*lastPinch/Math.max(1,dist),.68,1.48);
    lastPinch=dist;dragTravel=20;manualOrbit();return;
  }
  if(pressedPointers.size!==1||!pointerDown||!lastPointer)return;
  const dx=e.clientX-lastPointer.x,dy=e.clientY-lastPointer.y;
  lastPointer={x:e.clientX,y:e.clientY};dragTravel+=Math.hypot(dx,dy);
  if(dragTravel<4)return;
  if(mode==='exterior'){
    manualOrbit();azimuth-=dx*.007;elevation=clamp(elevation+dy*.005,.045,.69);
  }else if(mode==='interior'){
    lookTransition=null;lookYaw=clamp(lookYaw+dx*.005,-1.1,1.1);lookPitch=clamp(lookPitch-dy*.005,-.44,.38);
  }
}
function pointerEnd(e){
  if(!pressedPointers.has(e.pointerId))return;
  pressedPointers.delete(e.pointerId);
  try{viewport.releasePointerCapture(e.pointerId);}catch{}
  if(pressedPointers.size){lastPointer=[...pressedPointers.values()][0];lastPinch=null;return;}
  pointerDown=false;lastPinch=null;
  if(e.type==='pointercancel'||dragTravel>=5||mode!=='exterior'||!stageReady)return;
  // Pick the actual moving door. Ignore distant surfaces hidden behind the entered point.
  const box=viewport.getBoundingClientRect();
  if(compatibility){if(renderer.pickDoor(e.clientX-box.left,e.clientY-box.top))startEnter();return;}
  pointer.set((e.clientX-box.left)/box.width*2-1,-(e.clientY-box.top)/box.height*2+1);
  raycaster.setFromCamera(pointer,camera);
  const hits=raycaster.intersectObjects(car.root.children,true);
  const nearest=hits.find(h=>h.object.isMesh&&!h.object.material?.transparent);
  if(nearest?.object.userData.doorControl)startEnter();
}
function bindEvents(){
  $('#hero-model').addEventListener('change',e=>switchModel(e.target.value));
  $('#model-options').addEventListener('click',e=>{const b=e.target.closest('[data-model]');if(b&&b.dataset.model!==config.model){switchModel(b.dataset.model);window.scrollTo({top:0,behavior:'smooth'});}});
  $('#paint-options').addEventListener('click',e=>{const b=e.target.closest('[data-paint]');if(b)setPaint(b.dataset.paint);});
  $('#wheel-options').addEventListener('click',e=>{const b=e.target.closest('[data-wheel]');if(b)setWheel(b.dataset.wheel);});
  $('#lighting-options').addEventListener('click',e=>{const b=e.target.closest('button[data-light]');if(b)setLighting(b.dataset.light);});
  $('#exterior-views').addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b)setView(b.dataset.view);});
  $('#interior-views').addEventListener('click',e=>{const b=e.target.closest('[data-cabin-view]');if(b)setCabinView(b.dataset.cabinView);});
  $('#headlights').addEventListener('change',e=>{config.headlights=e.target.checked;if(car)car.lights(config.headlights);syncUI();announce(config.headlights?'Vehicle lights on':'Vehicle lights off');});
  $('#enter-cabin').addEventListener('click',()=>{if(mode==='exterior')startEnter();else if(mode==='interior')startExit();});
  $('#door-preview').addEventListener('click',()=>{
    if(mode!=='exterior'||!stageReady)return;
    doorTarget=doorTarget===1?0:1;autoOrbit=false;syncMode();announce(doorTarget?'Driver door opening':'Driver door closing');
  });
  $('#orbit-toggle').addEventListener('click',()=>{
    if(mode!=='exterior'||!stageReady)return;
    orbitTransition=null;autoOrbit=!autoOrbit;syncMode();announce(autoOrbit?'Automatic orbit on':'Automatic orbit paused');
    if(autoOrbit)$$('#exterior-views button').forEach(b=>{b.classList.remove('is-active');b.setAttribute('aria-pressed','false');});
  });
  $('#zoom-in').addEventListener('click',()=>doZoom(.87));$('#zoom-out').addEventListener('click',()=>doZoom(1.15));
  $('#reset').addEventListener('click',resetAll);
  viewport.addEventListener('pointerdown',pointerStart);viewport.addEventListener('pointermove',pointerMove);
  viewport.addEventListener('pointerup',pointerEnd);viewport.addEventListener('pointercancel',pointerEnd);
  viewport.addEventListener('wheel',e=>{if(e.ctrlKey&&mode==='exterior'&&stageReady){e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.00065),.68,1.48);}}, {passive:false});
  viewport.addEventListener('keydown',e=>{
    if(!stageReady)return;
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','=','Home','Enter','Escape'].includes(e.key)){
      e.preventDefault();
      if(mode==='exterior'){
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'){manualOrbit();azimuth+=e.key==='ArrowLeft'?.17:-.17;}
        else if(e.key==='ArrowUp'||e.key==='ArrowDown'){manualOrbit();elevation=clamp(elevation+(e.key==='ArrowUp'?.07:-.07),.045,.69);}
        else if(e.key==='+'||e.key==='=')doZoom(.89);
        else if(e.key==='-')doZoom(1.12);
        else if(e.key==='Home')setView('three-quarter');
        else if(e.key==='Enter')startEnter();
      }else if(mode==='interior'){
        if(e.key==='ArrowLeft'||e.key==='ArrowRight')lookYaw=clamp(lookYaw+(e.key==='ArrowLeft'?-.12:.12),-1.1,1.1);
        else if(e.key==='ArrowUp'||e.key==='ArrowDown')lookPitch=clamp(lookPitch+(e.key==='ArrowUp'?.08:-.08),-.44,.38);
        else if(e.key==='Escape'||e.key==='Enter')startExit();
      }
    }
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mode==='interior')startExit();});
}
const chapters=[
  {word:'MOTION',title:'Made to move.',copy:'An independent collection of sculpted automotive concepts.',angle:-.94,el:.16,zoom:1},
  {word:'SCULPT',title:'Shape in motion.',copy:'Follow the flowing silhouette from nose to tail.',angle:-2.15,el:.19,zoom:.88},
  {word:'DETAIL',title:'Every curve matters.',copy:'Explore the wheel finish, reflections and the stance.',angle:-1.44,el:.10,zoom:.72},
  {word:'INSIDE',title:'Step inside.',copy:'Open the hinged door and take the driver’s seat.',angle:-Math.PI/2,el:.22,zoom:.90}
];
function showChapter(index){
  if(index===lastChapter)return;lastChapter=index;
  const c=chapters[index];
  $('#hero-type').textContent=c.word;$('#chapter-title').textContent=c.title;$('#chapter-copy').textContent=index===3&&EXTRA_CARS[config.model]?'Explore this car from every exterior angle. Choose the BMW M4 for the cabin experience.':c.copy;
  $('#chapter-count').textContent='0'+(index+1)+' / 04';
  $$('[data-chapter]').forEach(b=>{b.classList.toggle('active',+b.dataset.chapter===index);b.setAttribute('aria-current',+b.dataset.chapter===index?'step':'false');});
  if(!stageReady)return;
  if(mode==='interior'&&index!==3){startExit();return;}
  if(mode!=='exterior')return;
  autoOrbit=false;doorTarget=index===3&&!EXTRA_CARS[config.model]?1:0;
  orbitTransition={from:azimuth,to:azimuth+shortestAngle(azimuth,c.angle),at:now(),duration:reduceMotion?1:1100,fromEl:elevation,toEl:c.el};
  zoomTransition={from:zoom,to:c.zoom,at:now(),duration:reduceMotion?1:1100};syncMode();
}
let zoomTransition=null;
function scrollChapter(){
  const section=$('#showroom-scroll'),range=Math.max(1,section.offsetHeight-innerHeight);
  const t=clamp((scrollY-section.offsetTop)/range,0,1);
  showChapter(Math.min(3,Math.floor(t*4)));
}
function goChapter(i){
  const section=$('#showroom-scroll'),range=Math.max(1,section.offsetHeight-innerHeight);
  if(reduceMotion){showChapter(i);return;}
  window.scrollTo({top:section.offsetTop+range*Math.min(.99,(i+.10)/4),behavior:'smooth'});
}
function bindShowroom(){
  const panel=$('#config-panel'),toggle=$('#customize-toggle');
  function panelState(open){panel.classList.toggle('open',open);toggle.setAttribute('aria-expanded',open);}
  toggle.addEventListener('click',()=>panelState(!panel.classList.contains('open')));
  $('#panel-close').addEventListener('click',()=>panelState(false));
  $$('[data-chapter]').forEach(b=>b.addEventListener('click',()=>goChapter(+b.dataset.chapter)));
  $('#chapter-next').addEventListener('click',()=>{if(lastChapter===3)$('#collection-title').scrollIntoView({behavior:'smooth'});else goChapter(lastChapter+1);});
  window.addEventListener('scroll',scrollChapter,{passive:true});
  showChapter(0);
}
renderButtons();syncUI();syncMode();bindEvents();bindShowroom();initRenderer();
