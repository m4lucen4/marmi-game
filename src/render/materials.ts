import * as THREE from 'three';

const mats={};
export const M=(c,o={})=>{const k=c+JSON.stringify(o);return mats[k]||(mats[k]=new THREE.MeshStandardMaterial({color:c,roughness:.85,metalness:0,flatShading:true,...o}))};
export const mesh=(geo,mat,x=0,y=0,z=0,shadow=true)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=shadow;return m};
// Original 16x16 pixel-art obsidian: near-black purples in blotchy clusters, a few violet glints and
// shards, drawn pixel by pixel and shown with nearest-neighbour filtering for a crisp blocky look.
const OBSIDIAN=(()=>{
  const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d')!;
  const pal=['#0b0712','#120b1d','#181028','#1f1534','#271b42','#322352'];
  let s=1337;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  // smooth-ish value noise on a 4x4 lattice, wrapped so the tile repeats seamlessly
  const L=[...Array(16)].map(()=>r());const lat=(i,j)=>L[((j&3)<<2)|(i&3)];
  const nz=(x,y)=>{const fx=x/4,fy=y/4,i=Math.floor(fx),j=Math.floor(fy),u=fx-i,v=fy-j,a=lat(i,j),b=lat(i+1,j),cc=lat(i,j+1),d=lat(i+1,j+1);return(a*(1-u)+b*u)*(1-v)+(cc*(1-u)+d*u)*v};
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){const v=Math.min(.999,Math.max(0,nz(x,y)*.8+r()*.35-.08));g.fillStyle=pal[Math.floor(v*pal.length)];g.fillRect(x,y,1,1)}
  // violet glints and short diagonal shards
  const glint=['#4a3378','#6a4aa8','#8f6fd6'];
  for(let k=0;k<7;k++){const x=Math.floor(r()*16),y=Math.floor(r()*16),len=1+Math.floor(r()*3);for(let i=0;i<len;i++){g.fillStyle=glint[Math.min(2,i+(r()<.3?1:0))];g.fillRect((x+i)&15,(y+i)&15,1,1)}}
  return c;
})();
export function obsidianMat(rx,ry,o={}){
  const t=new THREE.CanvasTexture(OBSIDIAN);t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestMipmapLinearFilter;
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);
  return new THREE.MeshStandardMaterial({map:t,roughness:.35,metalness:.25,...o});
}
// one shared obsidian shell for every beetle (the King gets his own, shinier copy)
let beetleShell: THREE.MeshStandardMaterial|null=null;
export const beetleShellMat=()=>beetleShell??(beetleShell=obsidianMat(3,2,{roughness:.22,metalness:.45}));
// Original 16x16 pixel-art lava: glowing yellow-orange pools broken up by dark red crust, with a few
// white-hot pixels. Scrolled and pulsed every frame so it seems to flow.
const LAVA=(()=>{
  const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d')!;
  const pal=['#5c0d00','#8f1a00','#c43200','#ec5a00','#ff8a00','#ffb81f','#ffe14a'];
  let s=4242;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const L=[...Array(16)].map(()=>r());const lat=(i,j)=>L[((j&3)<<2)|(i&3)];
  const nz=(x,y)=>{const fx=x/4,fy=y/4,i=Math.floor(fx),j=Math.floor(fy),u=fx-i,v=fy-j,a=lat(i,j),b=lat(i+1,j),cc=lat(i,j+1),d=lat(i+1,j+1);return(a*(1-u)+b*u)*(1-v)+(cc*(1-u)+d*u)*v};
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){const v=Math.min(.999,Math.max(0,nz(x,y)*.85+r()*.3-.05));g.fillStyle=pal[Math.floor(v*pal.length)];g.fillRect(x,y,1,1)}
  for(let k=0;k<6;k++){g.fillStyle='#fff6c8';g.fillRect(Math.floor(r()*16),Math.floor(r()*16),1,1)}
  return c;
})();
export const lavaMats: THREE.MeshBasicMaterial[]=[];
export function lavaMat(rx,ry){
  const t=new THREE.CanvasTexture(LAVA);t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestMipmapLinearFilter;
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);
  const m=new THREE.MeshBasicMaterial({map:t});lavaMats.push(m);return m;
}
// one shared lava belly for every beetle; registered in lavaMats so it flows with the lair's lava
let beetleBelly: THREE.MeshBasicMaterial|null=null;
export const beetleBellyMat=()=>beetleBelly??(beetleBelly=lavaMat(3,1));
