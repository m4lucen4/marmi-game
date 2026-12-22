import * as THREE from 'three';
import { S } from '../core/state';
import { V, lerpAng } from '../core/util';
import { WATER_Y } from '../core/constants';
import { scene } from '../render/renderer';
import { M, mesh } from '../render/materials';
import { islandAt } from './terrain';
import { main } from './layout';
import { P } from '../entities/player';
import { tideAt, tideStrength, waveH } from './water';

/* ---------- sea life on the canal floor ---------- */
interface Fish{g:THREE.Group;tail:THREE.Group;off:number;dr:number;dy:number;ph:number;flee:THREE.Vector3;last:THREE.Vector3}
interface School{c:THREE.Vector3;R:number;sp:number;fish:Fish[]}
const TURTLE_RX=42,TURTLE_Z=66,TURTLE_RZ=13;
const FLOOR=-6,kelps: {segs:THREE.Group[];ph:number}[]=[],anemones: {tents:{t:THREE.Group;bx:number;bz:number;a:number}[];ph:number}[]=[],schools: School[]=[],crabs: {g:THREE.Group;x:number;z:number;ph:number}[]=[],
  jellies: {g:THREE.Group;bell:THREE.Mesh;tents:THREE.Mesh[];y:number;ph:number}[]=[],vents: {x:number;z:number;bs:{m:THREE.Mesh;sp:number;ph:number}[]}[]=[],rays: {m:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;ph:number}[]=[];
// both are assigned inside the build block below, before sealife() can run
let turtle!: {g:THREE.Group;flips:THREE.Group[]},caustics!: THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;
{
  let seed=4242;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const soft=o=>new THREE.MeshStandardMaterial({flatShading:false,roughness:.6,...o});
  // pick a spot in open water, away from islands
  const spot=(rMin=26,rMax=75)=>{for(;;){const a=r()*Math.PI*2,d=rMin+r()*(rMax-rMin),x=Math.cos(a)*d,z=Math.sin(a)*d;if(!islandAt(x,z)&&Math.abs(x)<86&&Math.abs(z)<86)return[x,z]}};
  const CORAL=[0xff7f50,0xff5d8f,0xffc83d,0x9b5de5,0x00bbf9,0xff9f1c];

  // sand patches so the floor isn't one flat colour
  for(let i=0;i<45;i++){const[x,z]=spot(),p=mesh(new THREE.CylinderGeometry(1.5+r()*3,1.5+r()*3,.02,14),M(r()<.5?0xc9b98a:0xa9a070),x,FLOOR+.01,z,false);p.scale.z=.6+r()*.8;scene.add(p)}

  // swaying kelp: chained segments so the sway travels up the strand
  const kelpGeo=new THREE.SphereGeometry(.5,8,6),kelpCols=[0x2f8f4a,0x3fa055,0x5a9a3a,0x6fb04a];
  function kelp(x,z,h){
    const root=new THREE.Group();root.position.set(x,FLOOR,z);scene.add(root);
    let parent=root;const segs: THREE.Group[]=[],n=Math.round(h/.8);
    for(let k=0;k<n;k++){
      const s=new THREE.Group();s.position.y=k?.8:0;parent.add(s);
      const leaf=mesh(kelpGeo,M(kelpCols[(k+Math.floor(x))&3],{flatShading:false}),0,.4,0,false);leaf.scale.set(.18+.1*Math.sin(k),.5,.07);leaf.rotation.y=k*.9;s.add(leaf);
      if(k%2){const bud=mesh(kelpGeo,M(0x7cc05a,{flatShading:false}),.15,.45,0,false);bud.scale.set(.12,.22,.05);s.add(bud)}
      segs.push(s);parent=s;
    }
    kelps.push({segs,ph:r()*6});
  }
  for(let i=0;i<26;i++){const[x,z]=spot(24,70);const c=1+Math.floor(r()*3);for(let j=0;j<c;j++)kelp(x+r()*2-1,z+r()*2-1,2.4+r()*2.6)}

  // coral pieces
  function branchCoral(x,z,c){
    const g=new THREE.Group();g.position.set(x,FLOOR,z);g.rotation.y=r()*6;scene.add(g);
    const mt=soft({color:c,emissive:c,emissiveIntensity:.12});
    const grow=(par,len,rad,depth)=>{
      const b=new THREE.Group();par.add(b);
      b.add(mesh(new THREE.CylinderGeometry(rad*.7,rad,len,7),mt,0,len/2,0,false));
      b.add(mesh(new THREE.SphereGeometry(rad*.8,8,6),mt,0,len,0,false));
      if(depth>0)for(let k=0;k<2;k++){const ch=grow(b,len*.7,rad*.75,depth-1);ch.position.y=len;ch.rotation.set((r()-.5)*1.2,r()*6,(r()-.5)*1.2+(k?.5:-.5))}
      return b;
    };
    grow(g,.7+r()*.4,.12,2);
  }
  function brainCoral(x,z,c){const m=mesh(new THREE.IcosahedronGeometry(.6+r()*.5,2),soft({color:c,roughness:.9}),x,FLOOR+.2,z,false);m.scale.y=.6;scene.add(m)}
  function fanCoral(x,z,c){const m=mesh(new THREE.CircleGeometry(.9+r()*.6,16,0,Math.PI),soft({color:c,side:THREE.DoubleSide,transparent:true,opacity:.9,emissive:c,emissiveIntensity:.15}),x,FLOOR,z,false);m.rotation.y=r()*6;scene.add(m)}
  function anemone(x,z,c){
    const g=new THREE.Group();g.position.set(x,FLOOR,z);scene.add(g);
    g.add(mesh(new THREE.CylinderGeometry(.22,.28,.35,10),soft({color:0xf2e6d0}),0,.17,0,false));
    const tents: {t:THREE.Group;bx:number;bz:number;a:number}[]=[];
    for(let k=0;k<12;k++){const a=k/12*Math.PI*2,t=new THREE.Group();t.position.set(Math.cos(a)*.16,.35,Math.sin(a)*.16);t.rotation.set(Math.sin(a)*.5,0,-Math.cos(a)*.5);
      t.add(mesh(new THREE.CylinderGeometry(.02,.04,.45,5),soft({color:c,emissive:c,emissiveIntensity:.3}),0,.22,0,false));
      t.add(mesh(new THREE.SphereGeometry(.04,6,4),soft({color:0xffffff,emissive:c,emissiveIntensity:.5}),0,.45,0,false));g.add(t);tents.push({t,bx:t.rotation.x,bz:t.rotation.z,a})}
    anemones.push({tents,ph:r()*6});
  }
  function reef(x,z,n){
    for(let i=0;i<n;i++){
      const px=x+(r()-.5)*7,pz=z+(r()-.5)*7;if(islandAt(px,pz))continue;
      const c=CORAL[Math.floor(r()*CORAL.length)],k=r();
      if(k<.35)branchCoral(px,pz,c);else if(k<.55)brainCoral(px,pz,c);else if(k<.75)fanCoral(px,pz,c);else anemone(px,pz,c);
    }
    // rocks with moss, shells and starfish around the reef
    for(let i=0;i<3;i++){const rk=mesh(new THREE.DodecahedronGeometry(.6+r()*.9,0),M(0x7d8a84),x+(r()-.5)*8,FLOOR+.3,z+(r()-.5)*8,false);rk.rotation.set(r()*3,r()*3,0);rk.scale.y=.7;scene.add(rk);
      const moss=mesh(new THREE.SphereGeometry(.5,8,6),M(0x5da04a),rk.position.x,rk.position.y+.35,rk.position.z,false);moss.scale.set(.9,.3,.9);scene.add(moss)}
    for(let i=0;i<3;i++){
      const s=new THREE.Group();s.position.set(x+(r()-.5)*7,FLOOR+.03,z+(r()-.5)*7);s.rotation.y=r()*6;scene.add(s);
      const sc=r()<.5?0xff6f3c:0xffb347;
      for(let k=0;k<5;k++){const ag=new THREE.Group();ag.rotation.y=k/5*Math.PI*2;const arm=mesh(new THREE.ConeGeometry(.1,.42,5),soft({color:sc,roughness:.9}),.2,0,0,false);arm.rotation.z=-Math.PI/2;arm.scale.z=.45;ag.add(arm);s.add(ag)}
      s.add(mesh(new THREE.SphereGeometry(.12,8,6),soft({color:sc}),0,.02,0,false));
    }
    for(let i=0;i<3;i++){const sh=mesh(new THREE.SphereGeometry(.18,10,6,0,Math.PI*2,0,Math.PI/2),soft({color:[0xfff1e0,0xffd6e6,0xf4c27a][i]}),x+(r()-.5)*7,FLOOR,z+(r()-.5)*7,false);sh.scale.set(1,.6,1.2);scene.add(sh)}
  }
  // a showcase reef around the sunken jade sun, plus reefs scattered through the canals
  {const[rx,rz]=main(28,-24);reef(rx,rz,16)}
  for(let i=0;i<7;i++){const[x,z]=spot(28,72);reef(x,z,8)}

  // fish schools that circle and scatter away from Axo
  const fishBody=new THREE.SphereGeometry(.2,10,8),fishTail=new THREE.ConeGeometry(.13,.22,4);
  const FISH=[[0xffb703,0x1b2a4a],[0x00bbf9,0xffffff],[0xff5d8f,0xffd6e6],[0x9b5de5,0xffc83d],[0x40c9a2,0xff9f1c],[0xff7f50,0xffffff]];
  for(let s=0;s<7;s++){
    const[x,z]=spot(28,68),[c1,c2]=FISH[s%FISH.length],fish: Fish[]=[];
    const sch={c:new V(x,FLOOR+1.2+r()*3.2,z),R:2.5+r()*3.5,sp:(r()<.5?-1:1)*(.35+r()*.3),fish};
    for(let k=0;k<9+Math.floor(r()*6);k++){
      const g=new THREE.Group();
      const b=mesh(fishBody,soft({color:c1,emissive:c1,emissiveIntensity:.15}),0,0,0,false);b.scale.set(.45,.85,1.4);g.add(b);
      const stripe=mesh(fishBody,soft({color:c2}),0,0,.02,false);stripe.scale.set(.47,.6,.25);g.add(stripe);
      const tail=new THREE.Group();tail.position.z=-.3;g.add(tail);
      const tm=mesh(fishTail,soft({color:c1}),0,0,-.08,false);tm.rotation.x=Math.PI/2;tm.scale.x=.3;tail.add(tm);
      for(const sd of[-1,1])g.add(mesh(new THREE.SphereGeometry(.035,6,4),M(0x111111),sd*.08,.05,.2,false));
      scene.add(g);fish.push({g,tail,off:k/12*Math.PI*2+r()*.4,dr:(r()-.5)*1.6,dy:(r()-.5)*1.2,ph:r()*6,flee:new V(),last:new V()});
    }
    schools.push(sch);
  }

  // a gentle sea turtle on a long loop
  {
    const g=new THREE.Group(),shell=soft({color:0x6b8f3a}),skin=soft({color:0x9cc47a});
    const sh=mesh(new THREE.SphereGeometry(.9,18,12,0,Math.PI*2,0,Math.PI/2),shell,0,0,0,false);sh.scale.set(1,.55,1.25);g.add(sh);
    for(let i=0;i<6;i++){const a=i/6*Math.PI*2,p=mesh(new THREE.CircleGeometry(.28,6),soft({color:0x4f6f2a,side:THREE.DoubleSide}),Math.cos(a)*.45,.42,Math.sin(a)*.55,false);p.rotation.x=-Math.PI/2+.35*Math.sin(a);g.add(p)}
    g.add(mesh(new THREE.CylinderGeometry(.9,.9,.12,18),skin,0,0,0,false));
    const head=mesh(new THREE.SphereGeometry(.3,12,10),skin,0,.05,1.25,false);head.scale.set(.9,.8,1.1);g.add(head);
    for(const sd of[-1,1])g.add(mesh(new THREE.SphereGeometry(.05,6,4),M(0x111111),sd*.15,.15,1.45,false));
    const flips: THREE.Group[]=[];
    [[.8,.5,1],[-.8,.5,1],[.6,-.7,.6],[-.6,-.7,.6]].forEach(([x,z,s])=>{const p=new THREE.Group();p.position.set(x,0,z);const f=mesh(new THREE.SphereGeometry(.4*s,10,6),skin,Math.sign(x)*.35*s,0,0,false);f.scale.set(1.3,.15,.5);p.add(f);g.add(p);flips.push(p)});
    scene.add(g);turtle={g,flips};
  }

  // crabs scuttling sideways near the reefs
  for(let i=0;i<5;i++){
    const[x,z]=spot(26,60),g=new THREE.Group(),red=soft({color:0xe63946});
    const b=mesh(new THREE.SphereGeometry(.3,12,8),red,0,.2,0,false);b.scale.set(1.3,.55,1);g.add(b);
    for(const sd of[-1,1]){
      g.add(mesh(new THREE.SphereGeometry(.12,8,6),red,sd*.42,.3,.28,false));
      g.add(mesh(new THREE.SphereGeometry(.05,6,4),soft({color:0xffffff}),sd*.1,.4,.25,false));
      g.add(mesh(new THREE.SphereGeometry(.025,6,4),M(0x111111),sd*.1,.42,.29,false));
      for(let k=0;k<3;k++){const l=mesh(new THREE.CylinderGeometry(.025,.025,.35,4),red,sd*.42,.1,-.15+k*.15,false);l.rotation.z=sd*1;g.add(l)}
    }
    g.position.set(x,FLOOR,z);g.rotation.y=r()*6;scene.add(g);crabs.push({g,x,z,ph:r()*6});
  }

  // translucent jellyfish pulsing through the water
  for(let i=0;i<7;i++){
    const[x,z]=spot(30,70),g=new THREE.Group(),c=[0xff9ec0,0xb39ddb,0x9fe8ff][i%3];
    const bell=mesh(new THREE.SphereGeometry(.45,16,10,0,Math.PI*2,0,Math.PI/2),soft({color:c,transparent:true,opacity:.55,emissive:c,emissiveIntensity:.5,side:THREE.DoubleSide,depthWrite:false}),0,0,0,false);g.add(bell);
    const tents: THREE.Mesh[]=[];for(let k=0;k<6;k++){const a=k/6*Math.PI*2,t=mesh(new THREE.CylinderGeometry(.015,.03,1.2,4),soft({color:c,transparent:true,opacity:.6,emissive:c,emissiveIntensity:.4}),Math.cos(a)*.25,-.6,Math.sin(a)*.25,false);g.add(t);tents.push(t)}
    g.position.set(x,-2.5-r()*2.5,z);scene.add(g);jellies.push({g,bell,tents,y:g.position.y,ph:r()*6});
  }

  // bubble vents on the floor
  const bubGeo=new THREE.SphereGeometry(.08,8,6),bubMat=new THREE.MeshStandardMaterial({color:0xdff9ff,transparent:true,opacity:.55,roughness:.1,emissive:0x6fbfcf,emissiveIntensity:.3,depthWrite:false});
  for(let i=0;i<6;i++){
    const[x,z]=i===0?main(29.5,-22.5):spot(26,65),bs: {m:THREE.Mesh;sp:number;ph:number}[]=[];
    scene.add(mesh(new THREE.DodecahedronGeometry(.4,0),M(0x5d6b66),x,FLOOR+.15,z,false));
    for(let k=0;k<7;k++){const m=mesh(bubGeo,bubMat,x,FLOOR+r()*5.5,z,false);m.scale.setScalar(.6+r()*.9);scene.add(m);bs.push({m,sp:1.2+r()*1.2,ph:r()*6})}
    vents.push({x,z,bs});
  }

  // caustic light dancing on the floor
  const ct=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')!;g.fillStyle='#000';g.fillRect(0,0,256,256);
    g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=3;g.filter='blur(1.5px)';
    for(let i=0;i<70;i++){const x=r()*256,y=r()*256,rad=10+r()*26;g.beginPath();for(let a=0;a<=6.3;a+=.35){const rr=rad*(.75+.35*Math.sin(a*3+i));g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}g.closePath();g.stroke()}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(22,22);return t})();
  caustics=mesh((()=>{const g=new THREE.PlaneGeometry(200,230);g.translate(0,25,0);return g})(),new THREE.MeshBasicMaterial({map:ct,color:0x9fffee,transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false}),0,FLOOR+.03,0,false);
  caustics.rotation.x=-Math.PI/2;scene.add(caustics);

  // soft sunbeams that show only underwater
  for(let i=0;i<14;i++){
    const[x,z]=spot(26,70),beam=mesh(new THREE.CylinderGeometry(.6,1.8,6,10,1,true),new THREE.MeshBasicMaterial({color:0xcffff4,transparent:true,opacity:.07,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}),x,WATER_Y-3,z,false);
    beam.rotation.z=.15;beam.visible=false;scene.add(beam);rays.push({m:beam,ph:r()*6});
  }
}
export function sealife(dt,under){
  const tide=tideStrength(),c=tideAt(0,0),tn=Math.hypot(c.x,c.z)||1,lean=tide*.035;
  // kelp sways and leans with the tide
  for(const k of kelps)k.segs.forEach((s,i)=>{const w=Math.sin(S.time*1.3+k.ph+i*.55)*.1;s.rotation.x=w+lean*(c.z/tn)*(i?1:.5);s.rotation.z=Math.cos(S.time*1.1+k.ph+i*.5)*.08-lean*(c.x/tn)*(i?1:.5)});
  for(const a of anemones)a.tents.forEach((t,i)=>{const w=Math.sin(S.time*2+a.ph+i)*.2;t.t.rotation.x=t.bx+w*Math.cos(t.a);t.t.rotation.z=t.bz+w*Math.sin(t.a)});
  // schools
  const ax=P.pos.x,ay=P.pos.y+.5,az=P.pos.z;
  for(const s of schools)for(const f of s.fish){
    const a=S.time*s.sp+f.off,R=s.R+f.dr;
    const tx=s.c.x+Math.cos(a)*R,ty=s.c.y+f.dy+Math.sin(S.time*1.5+f.ph)*.3,tz=s.c.z+Math.sin(a)*R;
    const dx=tx+f.flee.x-ax,dy=ty+f.flee.y-ay,dz=tz+f.flee.z-az,d=Math.hypot(dx,dy,dz);
    if(P.swim&&d<3.5){const k=(3.5-d)*2.5*dt/(d||1);f.flee.x+=dx*k;f.flee.y+=dy*k;f.flee.z+=dz*k}
    f.flee.multiplyScalar(1-Math.min(1,dt*.6));
    f.g.position.set(tx+f.flee.x,Math.max(FLOOR+.3,Math.min(WATER_Y-.4,ty+f.flee.y)),tz+f.flee.z);
    const vx=f.g.position.x-f.last.x,vz=f.g.position.z-f.last.z;
    if(vx*vx+vz*vz>1e-6)f.g.rotation.y=lerpAng(f.g.rotation.y,Math.atan2(vx,vz),Math.min(1,dt*10));
    f.last.copy(f.g.position);f.tail.rotation.y=Math.sin(S.time*14+f.ph)*.5;
  }
  // turtle glides on a long loop off the main island's far shore (loop scaled up with the island)
  {const a=S.time*.07,x=Math.cos(a)*TURTLE_RX,z=TURTLE_Z+Math.sin(a)*TURTLE_RZ,y=-3.4+Math.sin(S.time*.5)*.6,g=turtle.g;
    g.rotation.y=Math.atan2(-Math.sin(a)*TURTLE_RX,Math.cos(a)*TURTLE_RZ);g.position.set(x,y,z);
    turtle.flips.forEach((f,i)=>f.rotation.z=Math.sin(S.time*2.2+(i<2?0:1))*(i<2?.6:.3)*(i%2?-1:1))}
  for(const cr of crabs){const o=Math.sin(S.time*.8+cr.ph)*2.5;cr.g.position.x=cr.x+Math.cos(cr.g.rotation.y)*o;cr.g.position.z=cr.z-Math.sin(cr.g.rotation.y)*o;cr.g.position.y=FLOOR+Math.abs(Math.sin(S.time*9+cr.ph))*.04}
  for(const j of jellies){const p=(Math.sin(S.time*2+j.ph)+1)/2;j.bell.scale.set(1-p*.2,.8+p*.35,1-p*.2);j.g.position.y=j.y+Math.sin(S.time*.6+j.ph)*.8;j.g.position.x+=c.x*dt*.15;j.g.position.z+=c.z*dt*.15;j.tents.forEach((t,i)=>t.rotation.x=Math.sin(S.time*2+i)*.2)}
  for(const v of vents)for(const b of v.bs){b.m.position.y+=b.sp*dt;b.m.position.x=v.x+Math.sin(S.time*3+b.ph)*.15;b.m.position.z=v.z+Math.cos(S.time*2.6+b.ph)*.15;if(b.m.position.y>WATER_Y+waveH(v.x,v.z)-.1)b.m.position.y=FLOOR+.3}
  caustics.material.map!.offset.set(Math.sin(S.time*.13)*.5+S.time*.01,Math.cos(S.time*.11)*.5);
  caustics.material.opacity=.16+.07*Math.sin(S.time*1.7);
  for(const ry of rays){ry.m.visible=under;ry.m.material.opacity=.05+.03*Math.sin(S.time*.8+ry.ph)}
}
