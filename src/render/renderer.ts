import * as THREE from 'three';

/* ---------- renderer / scene ---------- */
export const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
export const scene=new THREE.Scene();
export const SKY=new THREE.Color(0x92d8ea), DEEP=new THREE.Color(0x1f7f7a);
scene.background=SKY.clone();scene.fog=new THREE.Fog(0x92d8ea,70,240);
export const camera=new THREE.PerspectiveCamera(60,1,0.1,600);
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
addEventListener('resize',resize);resize();
