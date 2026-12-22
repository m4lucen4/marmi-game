import * as THREE from 'three';

/* ---------- textures ---------- */
export function canvasTex(draw){const c=document.createElement('canvas');c.width=c.height=64;draw(c.getContext('2d')!);const t=new THREE.CanvasTexture(c);t.magFilter=THREE.NearestFilter;return t}
const woodTex=canvasTex(g=>{g.fillStyle='#c98a47';g.fillRect(0,0,64,64);g.strokeStyle='#7a4a1f';g.lineWidth=6;g.strokeRect(3,3,58,58);g.lineWidth=4;g.beginPath();g.moveTo(6,6);g.lineTo(58,58);g.moveTo(58,6);g.lineTo(6,58);g.stroke()});
const stoneTex=canvasTex(g=>{g.fillStyle='#8d8a86';g.fillRect(0,0,64,64);g.strokeStyle='#5d5a57';g.lineWidth=4;g.strokeRect(2,2,60,60);g.strokeStyle='#1fc79c';g.lineWidth=3;g.beginPath();g.arc(32,32,10,0,7);g.stroke();for(let i=0;i<8;i++){const a=i*Math.PI/4;g.beginPath();g.moveTo(32+Math.cos(a)*14,32+Math.sin(a)*14);g.lineTo(32+Math.cos(a)*20,32+Math.sin(a)*20);g.stroke()}});
export const woodMat=new THREE.MeshStandardMaterial({map:woodTex,roughness:.9});
export const stoneMat=new THREE.MeshStandardMaterial({map:stoneTex,roughness:1});
