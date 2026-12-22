import * as THREE from 'three';

export const V=THREE.Vector3, $=(id: string)=>document.getElementById(id)!;
export const lerpAng=(a,b,t)=>{let d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return a+d*t};
