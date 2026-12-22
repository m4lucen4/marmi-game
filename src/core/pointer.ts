import { renderer } from '../render/renderer';

export const cvs=renderer.domElement,joy={x:0,y:0,id: null as number|null,ox:0,oy:0},camTouch={id: null as number|null,x:0,y:0};
export const locked=()=>document.pointerLockElement===cvs;
