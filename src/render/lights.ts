import * as THREE from 'three';
import { scene } from './renderer';

scene.add(new THREE.HemisphereLight(0xfff1d6,0x3d7a5c,0.8));
export const sunL=new THREE.DirectionalLight(0xfff4e0,0.95);
sunL.castShadow=true;sunL.shadow.mapSize.set(2048,2048);
Object.assign(sunL.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:160});
sunL.shadow.bias=-0.0008;
scene.add(sunL,sunL.target);
