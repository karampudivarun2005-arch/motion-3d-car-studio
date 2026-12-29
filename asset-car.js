import * as THREE from './vendor/three.module.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.module.js';
import {modelById,paintById} from './models.js';
import {EXTRA_CARS} from './extra-cars.js';
export const ASSETS={
 ...EXTRA_CARS,
 bmw:{file:'bmw-m4-f82',title:'BMW M4 F82',width:2.032,length:4.701,height:1.428,door:'ARm4_door_L',steer:[.361,.933,.143]},
 coupe:{file:'v12-grand-tourer',title:'V12 Grand Tourer',width:2.08,length:4.78,height:1.33,door:'Door_L',steer:[.36,.73,.17]},
 sedan:{file:'flagship-luxury-saloon',title:'Flagship Luxury Saloon',width:2.30,length:5.46,height:1.64,door:'Door_FL',steer:[.40,.89,.58]},
 touring:{file:'electric-luxury-fastback',title:'Electric Luxury Fastback',width:2.10,length:4.60,height:1.40,door:'Door_FL',steer:[.37,.78,.37]},
 suv:{file:'luxury-suv',title:'Luxury Seven-Seat SUV',width:2.35,length:5.16,height:1.85,door:'Door_FL',steer:[.42,1.1,.52]},
 roadster:{file:'mid-engine-supercar',title:'Mid-Engine Supercar',width:2.15,length:4.46,height:1.16,door:'Door_L',steer:[.35,.60,.37]},
};
function rim(radius,style,side){
  const g=new THREE.Group(),color=style==='forged'?0xc2a070:style==='turbine'?0x708394:0xc8d1df;
  const metal=new THREE.MeshStandardMaterial({color,metalness:.91,roughness:.23});
  const ring=new THREE.Mesh(new THREE.TorusGeometry(radius*.83,radius*.045,10,48),metal);
  ring.rotation.y=Math.PI/2;g.add(ring);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(radius*.19,radius*.19,.07,24),metal);
  hub.rotation.z=Math.PI/2;g.add(hub);
  const count=style==='forged'?6:10;
  for(let i=0;i<count;i++){
    const a=i/count*Math.PI*2+(style==='milled'&&i%2?.11:0),r=radius*.46;
    const spoke=new THREE.Mesh(new THREE.BoxGeometry(.04,radius*.68,style==='turbine'?.078:.045),metal);
    spoke.position.set(0,Math.cos(a)*r,Math.sin(a)*r);spoke.rotation.x=a+(style==='turbine'?.21:0);g.add(spoke);
    if(style==='forged'){const fork=spoke.clone();fork.scale.y=.6;fork.position.y=Math.cos(a-.14)*radius*.61;fork.position.z=Math.sin(a-.14)*radius*.61;fork.rotation.x=a-.21;g.add(fork);}
  }
  return g;
}
export function assetCockpit(id,doorPos){
  if(id==='bmw')return {driver:[-.36,1.12,-.33],dashboardTarget:[-.02,.92,.52],approach:[-1.5,1.12,.08],seats:[.03,1.12,.46],seatTarget:[0,.66,-.95]};
  const a=ASSETS[id],m=modelById(id),[sx,sy,sz]=a.steer;
  const x=-sx,z=sz-.50,y=Math.min(a.height-.16,sy+.37);
  return {driver:[x,y,z],dashboardTarget:[-.04,sy-.03,sz+.23],approach:[-a.width*.78,y,doorPos?.[2]??z],seats:[.06,y,sz+.23],seatTarget:[0,sy-.13,z-.62]};
}
export async function loadAssetCar(id,paint,wheel){
  if(id==='bmw')return loadBMW(paint,wheel);
  if(EXTRA_CARS[id])return loadExteriorCar(id,paint);
  const a=ASSETS[id]; const gltf=await new GLTFLoader().loadAsync('./assets/'+a.file+'.glb');
  const root=new THREE.Group();const model={...modelById(id),width:a.width,length:a.length,height:a.height};
  const vehicle=gltf.scene;vehicle.scale.x=-1;root.add(vehicle);
  const door=vehicle.getObjectByName(a.door);
  if(!door)throw Error('Door node missing');
  door.traverse(o=>{if(o.isMesh)o.userData.doorControl=true;});
  const q=door.quaternion.clone(),opening=door.userData.open;const rotationAxis=new THREE.Vector3(...opening.axis).normalize();
  const paints=new Set(),lights=new Set();
  vehicle.traverse(o=>{
    if(!o.isMesh)return;
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(/^Paint_/.test(m.name)){paints.add(m);m.roughness=.25;m.metalness=.66;}
      if(/^LED/.test(m.name))lights.add(m);
    }
  });
  const wheels=['FL','FR','RL','RR'].map(s=>vehicle.getObjectByName('Wheel_'+s)).filter(Boolean);
  const rimGroups=[];
  function setPaint(id){for(const m of paints){m.color.set(paintById(id).hex);m.map=null;m.needsUpdate=true;}}
  function setWheel(style){
    for(const g of rimGroups){g.removeFromParent();g.traverse(o=>{if(o.isMesh)o.geometry.dispose();});}rimGroups.length=0;
    for(const w of wheels){
      const side=Math.sign(w.position.x),r=w.position.y*.81;
      w.traverse(o=>{if(o.isMesh&&/^Alloy|^Cap$/.test(o.material?.name||''))o.visible=false;});
      const g=rim(r,style,side);g.position.x=side*.145;w.add(g);rimGroups.push(g);
    }
  }
  function setDoor(t){door.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(rotationAxis,THREE.MathUtils.degToRad(opening.deg*t)));}
  function setLights(on){for(const m of lights)m.emissiveIntensity=on?2.0:.05;}
  setPaint(paint);setWheel(wheel);setLights(true);
  return {root,model,cockpit:assetCockpit(id,door.position.toArray()),setPaint,setWheel,setDoor,lights:setLights,dispose(){root.removeFromParent();root.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});}};
}

export async function loadBMW(paint,wheel){
 const a=ASSETS.bmw, gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./assets/bmw-m4-f82.glb');
 const root=new THREE.Group(),vehicle=gltf.scene;
 vehicle.scale.x=-1;root.add(vehicle);root.updateMatrixWorld(true);
 const hinge=new THREE.Group();hinge.position.set(-.78,.73,.68);root.add(hinge);root.updateMatrixWorld(true);
 const doorNodes=['ARm4_door_L','ARm4_doorpanel_L','ARm4_doorglass_L','ARm4_door_L_handle_carbon','ARm4_mirror_L_carbon','ARm4_doorpanel_L_rgb'];
 for(const name of doorNodes){const n=vehicle.getObjectByName(name);if(n){hinge.attach(n);n.traverse(o=>{if(o.isMesh)o.userData.doorControl=true;});}}
 const paints=new Set(),lights=new Set(),rims=[],positions=[];
 vehicle.traverse(o=>{
   if(!o.isMesh)return;
   if(/^ARm4_vt_wheel\d*_ARm4_main_0$/.test(o.name)){o.material=o.material.clone();rims.push(o.material);return;}
   for(const m of Array.isArray(o.material)?o.material:[o.material]){
    if(m.name==='ARm4_main'){paints.add(m);m.roughness=.38;m.metalness=.52;}
    if(m.name==='ARm4_runninglight'){m.color.set('#ffc044');m.emissive.set('#ffb221');m.emissiveMap=null;lights.add(m);}
    if(m.name==='ARm4_taillight_alt.001')lights.add(m);
   }
 });
 const rimMeshes=[];
 vehicle.traverse(o=>{if(/^ARm4_vt_wheel\d*$/.test(o.name)&&!o.isMesh){const pos=o.getWorldPosition(new THREE.Vector3());positions.push(pos);}});
 function setPaint(id){for(const m of paints){m.color.set(paintById(id).hex);m.map=null;m.needsUpdate=true;}}
 function setWheel(style){
   for(const g of rimMeshes){g.removeFromParent();g.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});}rimMeshes.length=0;
   vehicle.traverse(o=>{if(/^ARm4_vt_wheel\d*_ARm4_main_0$/.test(o.name))o.visible=false;});
   for(const p of positions){const side=Math.sign(p.x),g=rim(.255,style,side);g.position.set(side*.912,p.y,p.z);root.add(g);rimMeshes.push(g);}
 }
 function setDoor(t){hinge.rotation.y=THREE.MathUtils.degToRad(62*t);}
 function setLights(on){for(const m of lights)m.emissiveIntensity=on?2.4:.04;}
 setPaint(paint);setWheel(wheel);setLights(true);
 return {root,model:{...modelById('bmw'),width:a.width,length:a.length,height:a.height},cockpit:assetCockpit('bmw'),setPaint,setWheel,setDoor,lights:setLights,dispose(){root.removeFromParent();root.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});}};
}

async function loadExteriorCar(id,paint){
 const a=EXTRA_CARS[id],gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./assets/'+a.file+'.glb');
 const root=new THREE.Group(),transform=new THREE.Group(),vehicle=gltf.scene;
 root.add(transform);transform.add(vehicle);transform.rotation.y=a.rotation;root.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(root),size=box.getSize(new THREE.Vector3()),ctr=box.getCenter(new THREE.Vector3()),scale=a.length/size.z;
 transform.scale.setScalar(scale);transform.position.set(-ctr.x*scale,-box.min.y*scale,-ctr.z*scale);root.updateMatrixWorld(true);
 const paints=new Set();vehicle.traverse(o=>{if(o.isMesh){for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.name===a.paintMat)paints.add(m);}});
 function setPaint(id){for(const m of paints){m.color.set(paintById(id).hex);m.map=null;m.roughness=.34;m.metalness=.55;m.needsUpdate=true;}}
 setPaint(paint);
 return {root,model:{...modelById(id),width:size.x*scale,length:size.z*scale,height:size.y*scale},cockpit:assetCockpit(id),setPaint,setWheel(){},setDoor(){},lights(){},dispose(){root.removeFromParent();root.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});}};
}
