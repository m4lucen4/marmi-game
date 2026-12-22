/* Small maths shared by the procedural motion modules. */
export const TAU=Math.PI*2;

export interface Spring{x:number;v:number}
export const spring=(): Spring=>({x:0,v:0});
// semi-implicit Euler in small substeps: stays stable at the longest frame we allow
export function stepSpring(s: Spring,target: number,omega: number,zeta: number,dt: number){
  const n=Math.ceil(dt/.008),h=dt/n;
  for(let i=0;i<n;i++){s.v+=(omega*omega*(target-s.x)-2*zeta*omega*s.v)*h;s.x+=s.v*h}
}
export const damp=(from: number,to: number,k: number,dt: number)=>from+(to-from)*(1-Math.exp(-k*dt));
export const clamp=(v: number,lo: number,hi: number)=>v<lo?lo:v>hi?hi:v;
export const unit=(v: number)=>clamp(v,0,1);
export const smooth=(t: number)=>t*t*(3-2*t);
export const mix=(a: number,b: number,t: number)=>a+(b-a)*t;
export const wrapAngle=(a: number)=>a-TAU*Math.round(a/TAU);
