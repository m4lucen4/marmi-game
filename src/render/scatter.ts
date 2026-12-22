import * as THREE from 'three';
import { scene } from './renderer';

// instanced scatter for many small props (one draw call each)
export function scatter(geo,list,colors,matOpts={}){
  if(!list.length)return;
  const im=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.8,...matOpts}),list.length),o=new THREE.Object3D(),c=new THREE.Color();
  list.forEach(([x,y,z,s=1,ry=0,sy=1],i)=>{o.position.set(x,y,z);o.rotation.set(0,ry,0);o.scale.set(s,s*sy,s);o.updateMatrix();im.setMatrixAt(i,o.matrix);im.setColorAt(i,c.set(colors[i%colors.length]))});
  im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;scene.add(im);return im;
}
