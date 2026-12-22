import * as THREE from 'three';
import { M, beetleBellyMat, beetleShellMat, mesh } from '../render/materials';

/* ---------- models ---------- */
export interface AxoPalette{body?:number;glow?:number;light?:number;deep?:number;tip?:number;gill?:number;gillTip?:number}
export interface AxoOptions{suit?:boolean}
export function makeAxo(pal: AxoPalette={},opts: AxoOptions={}){
  const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);
  const soft=o=>new THREE.MeshStandardMaterial({flatShading:false,roughness:.45,...o});
  const pink=soft({color:pal.body??0xffaccb,emissive:pal.glow??0xff6f9a,emissiveIntensity:.08}),light=soft({color:pal.light??0xffd6e6}),
        deep=soft({color:pal.deep??0xf0628f}),tip=soft({color:pal.tip??0xff9ec0,emissive:pal.glow??0xff6f9a,emissiveIntensity:.25}),
        dark=soft({color:0x1b2a4a,roughness:.1}),white=soft({color:0xffffff,emissive:0xffffff});
  // gills default to the body's deep/tip colours unless the palette gives them their own
  const gill=pal.gill!==undefined?soft({color:pal.gill,roughness:.3,metalness:.35}):deep,
        gillTip=pal.gillTip!==undefined?soft({color:pal.gillTip,emissive:pal.gill??pal.gillTip,emissiveIntensity:.25,roughness:.3,metalness:.35}):tip;
  // chubby body and soft belly
  const body=mesh(new THREE.SphereGeometry(.5,28,20),pink,0,.48,-.15);body.scale.set(.9,.72,1.25);inner.add(body);
  const belly=mesh(new THREE.SphereGeometry(.45,20,14),light,0,.36,-.05);belly.scale.set(.8,.45,1.05);inner.add(belly);
  // little back fin and freckles
  const fin=mesh(new THREE.SphereGeometry(.5,16,10),tip,0,.84,-.45);fin.scale.set(.06,.22,.8);inner.add(fin);
  [[.18,.8,-.2],[-.2,.78,-.35],[.12,.74,-.6],[-.1,.83,-.05]].forEach(([x,y,z])=>{const f=mesh(new THREE.SphereGeometry(.04,8,6),deep,x,y,z,false);f.scale.y=.5;inner.add(f)});
  // big round head
  const head=new THREE.Group();head.position.set(0,.86,.55);inner.add(head);
  const hm=mesh(new THREE.SphereGeometry(.5,32,24),pink,0,0,0);hm.scale.set(1.25,.98,1.02);head.add(hm);
  const chin=mesh(new THREE.SphereGeometry(.42,20,14),light,0,-.2,.12);chin.scale.set(1.15,.5,.9);head.add(chin);
  // big sparkly eyes (same style as Burbu)
  const eyes: THREE.Group[]=[];
  for(const s of[-1,1]){
    const e=new THREE.Group();e.position.set(s*.27,.08,.43);e.rotation.y=s*.28;
    const w=mesh(new THREE.SphereGeometry(.14,20,14),soft({color:0xffffff}),0,0,0,false);w.scale.set(.9,1.12,.45);e.add(w);
    const p=mesh(new THREE.SphereGeometry(.11,20,14),dark,0,-.012,.035,false);p.scale.set(.9,1.12,.5);e.add(p);
    e.add(mesh(new THREE.SphereGeometry(.04,10,8),white,-.035,.05,.095,false));
    e.add(mesh(new THREE.SphereGeometry(.018,8,6),white,.035,-.045,.095,false));
    head.add(e);eyes.push(e);
  }
  // rosy cheeks and a tiny happy smile
  for(const s of[-1,1]){const c=mesh(new THREE.SphereGeometry(.08,14,10),soft({color:0xff6f9a,transparent:true,opacity:.75,emissive:0xff4f7f,emissiveIntensity:.3}),s*.42,-.1,.38,false);c.scale.set(1,.6,.35);c.rotation.y=s*.5;head.add(c)}
  const smile=mesh(new THREE.TorusGeometry(.07,.018,8,16,Math.PI),dark,0,-.13,.5,false);smile.rotation.z=Math.PI;head.add(smile);
  // shine on the head, like Burbu's
  const hl=mesh(new THREE.SphereGeometry(.07,12,8),soft({color:0xffffff,emissive:0xffffff,transparent:true,opacity:.7}),-.25,.34,.25,false);hl.scale.set(1.4,.7,.5);hl.rotation.z=.5;head.add(hl);
  // fluffy feathery gills: 3 per side, fringes fading to light tips
  const gills: THREE.Group[]=[];
  for(const s of[-1,1])for(let k=0;k<3;k++){
    const p=new THREE.Group();p.position.set(s*.52,.25-k*.15,-.05);p.rotation.x=-.45;
    const len=.62-k*.08;
    p.add(mesh(new THREE.CylinderGeometry(.03,.06,len,8),gill,0,len/2,0));
    for(let j=0;j<5;j++){
      const fy=.12+j*(len-.12)/4,side=j%2?1:-1;
      const f=mesh(new THREE.SphereGeometry(.07,10,8),j>2?gillTip:gill,side*.055,fy,-.02,false);f.scale.set(.6,1.3,.6);f.rotation.z=side*.6;p.add(f);
    }
    p.add(mesh(new THREE.SphereGeometry(.08,12,8),gillTip,0,len+.02,0,false));
    p.userData.base=-s*(.3+k*.6);p.rotation.z=p.userData.base;head.add(p);gills.push(p);
  }
  // soft tail with a lighter fin edge; both skins bend along one bone chain
  const{tail,tailBones}=makeTail(pink,tip);inner.add(tail);
  // stubby two-part legs with little toes
  const legs: THREE.Group[]=[],knees: THREE.Group[]=[],limbs: THREE.Mesh[]=[];
  [[.42,.25],[-.42,.25],[.42,-.5],[-.42,-.5]].forEach(([x,z])=>{
    const{hip,knee,parts}=makeLeg(pink,light);hip.position.set(x,.34,z);
    inner.add(hip);legs.push(hip);knees.push(knee);limbs.push(...parts);
  });
  const thrusters=opts.suit?addSpaceSuit(inner,head,knees,limbs,soft):[];
  return{g,inner,gills,tail,tailBones,legs,knees,eyes,head,thrusters};
}
// Leg proportions, shared with the motion solver: hip -> knee length, and the foot's offset from the knee.
export const LEG={upper:.15,footY:-.16,footZ:.04};
function makeLeg(skin: THREE.Material,sole: THREE.Material){
  const hip=new THREE.Group(),knee=new THREE.Group();knee.position.y=-LEG.upper;hip.add(knee);
  const thigh=mesh(new THREE.CylinderGeometry(.08,.09,LEG.upper,10),skin,0,-LEG.upper/2,0);hip.add(thigh);
  // ball joint so no gap opens when the knee bends
  const joint=mesh(new THREE.SphereGeometry(.089,10,8),skin,0,0,0);
  const shin=mesh(new THREE.CylinderGeometry(.09,.1,.15,10),skin,0,-.075,0);
  const foot=mesh(new THREE.SphereGeometry(.11,12,8),sole,0,LEG.footY,LEG.footZ);foot.scale.set(1,.55,1.1);
  const parts=[thigh,joint,shin,foot];
  for(let t=-1;t<=1;t++)parts.push(mesh(new THREE.SphereGeometry(.035,8,6),sole,t*.06,LEG.footY,.15,false));
  knee.add(...parts.slice(1));
  return{hip,knee,parts};
}
const TAIL_BONES=5,TAIL_SEG=.2;
// The tail runs along -z. Scale and offset are baked into the geometry (which also fixes the normals) so
// the skin binds with an identity matrix; that keeps skinning correct at any model scale.
function makeTail(skin: THREE.MeshStandardMaterial,fin: THREE.MeshStandardMaterial){
  const tail=new THREE.Group();tail.position.set(0,.5,-.72);
  const bones: THREE.Bone[]=[],inverses: THREE.Matrix4[]=[];
  for(let i=0;i<TAIL_BONES;i++){
    const bone=new THREE.Bone();bone.position.z=i?-TAIL_SEG:0;(i?bones[i-1]:tail).add(bone);bones.push(bone);
    inverses.push(new THREE.Matrix4().makeTranslation(0,0,i*TAIL_SEG));
  }
  const skeleton=new THREE.Skeleton(bones,inverses);
  const add=(around: number,along: number,mat: THREE.MeshStandardMaterial,sx: number,sy: number,sz: number,y: number,z: number)=>{
    // poles turned onto z so the height segments subdivide the length
    const geo=new THREE.SphereGeometry(.5,around,along).rotateX(Math.PI/2).scale(sx,sy,sz).translate(0,y,z);
    const pos=geo.attributes.position,index: number[]=[],weight: number[]=[];
    for(let i=0;i<pos.count;i++){
      // linear blend between the two neighbouring bones
      const u=Math.max(0,Math.min(TAIL_BONES-1,-pos.getZ(i)/TAIL_SEG)),b=Math.min(TAIL_BONES-2,Math.floor(u));
      index.push(b,b+1,0,0);weight.push(1-(u-b),u-b,0,0);
    }
    geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(index,4));
    geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weight,4));
    const m=mat.clone();m.skinning=true;
    const part=new THREE.SkinnedMesh(geo,m);part.castShadow=part.receiveShadow=true;
    part.frustumCulled=false;   // the culling sphere ignores the bones
    part.bind(skeleton,new THREE.Matrix4());tail.add(part);
  };
  add(20,20,skin,.26,.42,.9,0,-.4);
  add(16,18,fin,.05,.62,.95,.02,-.55);
  return{tail,tailBones: bones};
}
/* ---------- Axo's space-explorer outfit (original design) ---------- */
// White suit vest with jade trim, a glass bubble helmet, a backpack with twin thrusters and white boots.
// Returns the thruster flames so the controller can light them while Axo is airborne.
function addSpaceSuit(inner: THREE.Group,head: THREE.Group,knees: THREE.Group[],limbs: THREE.Mesh[],soft: (o: object)=>THREE.MeshStandardMaterial){
  const suit=soft({color:0xf4f6fb,roughness:.35}),trim=soft({color:0x1f9f7c,roughness:.35,metalness:.15}),   // jade trim; low metalness: no env map, so high values read as brown
        
        jade=soft({color:0x1fc79c,emissive:0x1fc79c,emissiveIntensity:.5}),metal=soft({color:0x8a93a8,roughness:.3,metalness:.6});
  // vest over the top of the body (an upper sphere cap with the body's proportions, a touch larger)
  const vest=mesh(new THREE.SphereGeometry(.5,28,16,0,Math.PI*2,0,Math.PI*.62),suit,0,.48,-.15);vest.scale.set(.95,.77,1.3);inner.add(vest);
  // jade belt around the middle of the body and a trim line along the vest's edge
  const belt=mesh(new THREE.TorusGeometry(.5,.035,8,32),trim,0,.46,-.15);belt.rotation.x=Math.PI/2;belt.scale.set(.93,1.3,1);inner.add(belt);
  // backpack on Axo's back with a jade sun emblem and two thrusters pointing backwards
  const pack=new THREE.Group();pack.position.set(0,.9,-.3);pack.rotation.x=-.12;inner.add(pack);
  const box=mesh(new THREE.BoxGeometry(.46,.2,.5),suit,0,0,0);pack.add(box);
  pack.add(mesh(new THREE.BoxGeometry(.5,.05,.54),trim,0,.11,0));
  const emblem=mesh(new THREE.CylinderGeometry(.09,.09,.03,16),jade,0,.15,.02,false);pack.add(emblem);
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2,r=mesh(new THREE.BoxGeometry(.025,.02,.07),trim,Math.cos(a)*.13,.15,.02+Math.sin(a)*.13,false);r.rotation.y=-a;pack.add(r)}
  const flames: THREE.Mesh[]=[];
  const flameMat=new THREE.MeshBasicMaterial({color:0xffb347,transparent:true,opacity:.85});
  for(const sx of[-.15,.15]){
    const nz=mesh(new THREE.CylinderGeometry(.07,.09,.2,12),metal,sx,-.02,-.32);nz.rotation.x=Math.PI/2;pack.add(nz);
    pack.add(mesh(new THREE.TorusGeometry(.08,.018,6,14),trim,sx,-.02,-.42,false));
    const f=mesh(new THREE.ConeGeometry(.07,.35,10),flameMat,sx,-.02,-.6,false);f.rotation.x=-Math.PI/2;f.visible=false;pack.add(f);flames.push(f);
  }
  // glass bubble helmet over the head. Axo walks on all fours, so the neck is behind the head:
  // the dome is a sphere cap turned to face forward, open at the back where it sits on an upright collar ring.
  // (scale is applied before the rotation: geometry y becomes depth, geometry z becomes height)
  const glass=new THREE.MeshStandardMaterial({color:0xdff6ff,transparent:true,opacity:.18,roughness:.05,metalness:.1,depthWrite:false});
  const dome=mesh(new THREE.SphereGeometry(.5,32,20,0,Math.PI*2,0,Math.PI*.74),glass,0,.04,.02,false);dome.rotation.x=Math.PI/2;dome.scale.set(1.62,1.46,1.4);head.add(dome);
  const shine=mesh(new THREE.SphereGeometry(.08,12,8),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.55}),-.42,.48,.38,false);shine.scale.set(2.2,.6,.4);shine.rotation.z=.6;head.add(shine);
  // the dome's open rim sits about .5 behind the head centre with half-widths of about .59 x .51
  const collar=mesh(new THREE.TorusGeometry(.59,.07,10,32),suit,0,.04,-.5);collar.scale.set(1,.87,1);head.add(collar);
  const collarTrim=mesh(new THREE.TorusGeometry(.6,.025,6,32),trim,0,.04,-.44,false);collarTrim.scale.set(1,.87,1);head.add(collarTrim);
  // white sleeves and boots with jade cuffs on every leg
  limbs.forEach(m=>m.material=suit);
  knees.forEach(k=>{
    const cuff=mesh(new THREE.TorusGeometry(.105,.025,6,14),trim,0,-.09,0,false);cuff.rotation.x=Math.PI/2;k.add(cuff);
    const boot=mesh(new THREE.SphereGeometry(.13,14,10),suit,0,-.15,.04);boot.scale.set(1,.6,1.2);k.add(boot);
  });
  return flames;
}
export function makeCrown(y){
  const c=new THREE.Group();c.position.y=y;
  for(const s of[-1,1])for(let k=0;k<3;k++){const p=mesh(new THREE.CylinderGeometry(.04,.07,.5,6),M(0xe0507c),s*.18,.2,0);p.rotation.z=-s*(.3+k*.5);p.position.x+=s*Math.sin(.3+k*.5)*.25;c.add(p)}
  const b=mesh(new THREE.SphereGeometry(.18,10,8),new THREE.MeshStandardMaterial({color:0xbff3ff,transparent:true,opacity:.6,emissive:0x2a6f80}),0,.1,0);c.add(b);
  c.visible=false;return c;
}
// Frog proportions, shared with the motion solver: joint positions on the body and segment lengths.
export const FROG={
  hip:{x:.34,y:.3,z:-.3},thigh:.42,shin:.44,
  shoulder:{x:.28,y:.3,z:.32},upperArm:.2,foreArm:.19,
  eye:{x:.26,y:.74,z:.28},centreY:.45,
};
/** One jointed limb. Every segment runs along its own +z, so a joint's rotation aims its segment. */
export interface FrogLimb{root:THREE.Group;mid:THREE.Group;end:THREE.Group}
export interface FrogRig{
  /** posed by frog-motion; the outer group keeps position, yaw and the kill squash */
  body: THREE.Group;
  /** front +x, front -x, hind +x, hind -x */
  limbs: FrogLimb[];
  eyes: THREE.Group[];
  /** half shells that roll forward over the eyeballs to blink */
  lids: THREE.Mesh[];
  pupils: THREE.Mesh[];
  throat: THREE.Mesh;
  sac: THREE.Mesh;
}
export const frogRig=(g: THREE.Group)=>g.userData.rig as FrogRig;
const blob=(r: number,mat: THREE.Material,sx: number,sy: number,sz: number,x=0,y=0,z=0,shadow=true)=>{
  const m=mesh(new THREE.SphereGeometry(r,14,10),mat,x,y,z,shadow);m.scale.set(sx,sy,sz);return m;
};
// a tapered segment from a joint along +z
const bone=(from: number,to: number,len: number,mat: THREE.Material)=>mesh(new THREE.CylinderGeometry(to,from,len,10).rotateX(Math.PI/2),mat,0,0,len/2);
function makeLimb(x: number,y: number,z: number,upper: number,lower: number){
  const root=new THREE.Group(),mid=new THREE.Group(),end=new THREE.Group();
  root.position.set(x,y,z);mid.position.z=upper;end.position.z=lower;
  root.add(mid);mid.add(end);
  return{root,mid,end};
}
function addToes(end: THREE.Group,mat: THREE.Material,z: number,spread: number,len: number,r: number){
  for(let t=-1;t<=1;t++){
    const toe=new THREE.Group();toe.position.set(0,-.015,z);toe.rotation.y=t*spread;
    toe.add(blob(r,mat,.8,.65,len/(2*r),0,0,len/2,false),blob(r,mat,1,.8,1,0,0,len,false));
    end.add(toe);
  }
}
function makeHindLimb(s: number,skin: THREE.Material){
  const{hip,thigh,shin}=FROG,l=makeLimb(s*hip.x,hip.y,hip.z,thigh,shin);
  // a ball at every joint so no gap opens as it bends
  l.root.add(blob(.11,skin,1,1,1),blob(.5,skin,.25,.25,thigh+.08,0,0,thigh*.48));
  l.mid.add(blob(.075,skin,1,1,1),bone(.07,.05,shin,skin));
  l.end.add(blob(.05,skin,1,1,1),blob(.5,skin,.11,.06,.26,0,-.015,.11));
  addToes(l.end,skin,.19,.42,.16,.028);
  l.end.add(blob(.5,skin,.19,.018,.13,0,-.02,.25,false));   // web between the toes
  return l;
}
function makeFrontLimb(s: number,skin: THREE.Material){
  const{shoulder,upperArm,foreArm}=FROG,l=makeLimb(s*shoulder.x,shoulder.y,shoulder.z,upperArm,foreArm);
  l.root.add(blob(.085,skin,1,1,1),bone(.075,.058,upperArm,skin));
  l.mid.add(blob(.058,skin,1,1,1),bone(.056,.045,foreArm,skin));
  l.end.add(blob(.046,skin,1,1,1),blob(.5,skin,.11,.055,.1,0,-.015,.025));
  addToes(l.end,skin,.04,.65,.075,.022);
  return l;
}
export function makeFrog(){
  const g=new THREE.Group(),body=new THREE.Group(),gr=M(0x5cbf3a,{flatShading:false}),bl=M(0xd8f0a0,{flatShading:false});
  g.add(body);
  const b=mesh(new THREE.SphereGeometry(.55,28,20),gr,0,FROG.centreY,0);b.scale.set(1,.7,1.1);body.add(b);
  const be=mesh(new THREE.SphereGeometry(.45,20,14),bl,0,.35,.15);be.scale.set(.85,.5,.9);body.add(be);
  const throat=blob(.22,bl,1.1,.6,.8,0,.34,.4,false);body.add(throat);
  const eyes: THREE.Group[]=[],lids: THREE.Mesh[]=[],pupils: THREE.Mesh[]=[],{eye}=FROG;
  for(const s of[-1,1]){
    const e=new THREE.Group();e.position.set(s*eye.x,eye.y,eye.z);
    e.add(mesh(new THREE.SphereGeometry(.19,18,14),M(0xffffff,{flatShading:false}),0,.11,0));
    const pupil=mesh(new THREE.SphereGeometry(.09,14,10),M(0x111111,{flatShading:false}),s*.01,.14,.16);
    const lid=mesh(new THREE.SphereGeometry(.202,20,10,0,Math.PI*2,0,Math.PI/2),gr,0,.11,0);
    e.add(pupil,lid);body.add(e);eyes.push(e);lids.push(lid);pupils.push(pupil);
  }
  const limbs=[makeFrontLimb(1,gr),makeFrontLimb(-1,gr),makeHindLimb(1,gr),makeHindLimb(-1,gr)];
  for(const l of limbs)body.add(l.root);
  // vocal sac under the chin that puffs up while croaking
  const sac=mesh(new THREE.SphereGeometry(.22,14,10),M(0xf3efc4,{flatShading:false,roughness:.3}),0,.33,.52,false);sac.scale.setScalar(.35);body.add(sac);
  const rig: FrogRig={body,limbs,eyes,lids,pupils,throat,sac};
  g.userData.rig=rig;
  return g;
}
export function makeBeetle(){
  const g=new THREE.Group();
  const sh=mesh(new THREE.SphereGeometry(.7,16,10,0,Math.PI*2,0,Math.PI/2),beetleShellMat(),0,.25,0);sh.scale.set(1,.85,1.2);g.add(sh);
  g.add(mesh(new THREE.CylinderGeometry(.72,.72,.18,16),beetleBellyMat(),0,.25,0));   // glowing lava belly under the obsidian shell
  g.add(mesh(new THREE.BoxGeometry(.04,.5,1.5),M(0x1d1630),0,.6,0,false));
  g.add(mesh(new THREE.SphereGeometry(.3,10,8),M(0x1d1630),0,.42,.85));
  // horns: a big curved rhinoceros horn on the head, a back horn arching forward from the thorax,
  // and a pair of pincers. Each horn is a chain of tapering segments, each bent a little more.
  const hornMat=M(0x2b2140,{metalness:.45,roughness:.3,flatShading:false}),tipMat=M(0xe8b830,{metalness:.5,roughness:.3,emissive:0x3a2800,flatShading:false});
  const horn=(x,y,z,startTilt,bend,segs,len,r0)=>{
    let parent=new THREE.Group();parent.position.set(x,y,z);parent.rotation.x=startTilt;g.add(parent);
    for(let k=0;k<segs;k++){
      const rA=r0*(1-k/segs),rB=r0*(1-(k+1)/segs)+.012,last=k===segs-1;
      parent.add(mesh(last?new THREE.ConeGeometry(rA,len,8):new THREE.CylinderGeometry(rB,rA,len,8),last?tipMat:hornMat,0,len/2,0));
      const nxt=new THREE.Group();nxt.position.y=len;nxt.rotation.x=bend;parent.add(nxt);parent=nxt;
    }
  };
  horn(0,.5,1.02,1.15,-.32,5,.2,.11);      // head horn: juts forward, curls up
  horn(0,.78,.4,.35,.28,5,.2,.09);          // thorax horn: rises, arches forward over the head
  for(const s of[-1,1]){const p=new THREE.Group();p.position.set(s*.16,.36,1.1);p.rotation.set(1.45,0,0);g.add(p);
    const pin=mesh(new THREE.ConeGeometry(.05,.3,6),hornMat,0,.15,0);pin.rotation.z=s*.45;p.add(pin)}
  for(const s of[-1,1]){g.add(mesh(new THREE.SphereGeometry(.07,6,4),M(0xffe14a,{emissive:0x886600}),s*.14,.52,1.08,false));
    for(let k=0;k<3;k++){const l=mesh(new THREE.BoxGeometry(.5,.07,.07),M(0x1d1630),s*.8,.12,-.35+k*.35);l.rotation.z=s*-.5;g.add(l)}}
  [[.3,.55,.1],[-.3,.5,-.3]].forEach(([x,y,z])=>g.add(mesh(new THREE.SphereGeometry(.12,6,4),M(0x8f7ae0),x,y,z,false)));
  return g;
}
export function makeSun(){
  const g=new THREE.Group();
  g.add(mesh(new THREE.IcosahedronGeometry(.6,0),M(0x1fc79c,{emissive:0x0b7a5a,roughness:.3,metalness:.2})));
  const ray=new THREE.ConeGeometry(.17,.55,5),gold=M(0xffc83d,{emissive:0x8a5a00,roughness:.3,metalness:.4});
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2,r=mesh(ray,gold,Math.cos(a)*.95,Math.sin(a)*.95,0);r.rotation.z=a-Math.PI/2;g.add(r)}
  g.add(mesh(new THREE.TorusGeometry(.72,.07,6,24),gold));
  return g;
}
