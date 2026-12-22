import * as THREE from 'three';
import { TERRAIN, terrainH } from '../world/terrain';
import { LEG } from './characters';
import { P, axo } from './player';
import { TAU, clamp, damp, mix, smooth, spring, stepSpring, unit, wrapAngle } from '../core/motion';

/* ---------- Axo's procedural motion ----------
   Visual only: reads P and poses the rig. Every frame a ground, an air and a swim pose are built and
   blended by smoothed weights, so a change of state never pops. Axo faces +z: positive x rotation is
   nose down (and foot back on a hip), positive yaw turns to Axo's left (+x). */

const FULL_SPEED=8.5;
// gait
const CADENCE_FULL=2.7,CADENCE_MIN=.9,CADENCE_POW=.55;   // cycles per second
const DUTY_WALK=.6,DUTY_RUN=.45;                          // fraction of the cycle a foot is planted
const STRIDE_MIN=.05,STRIDE_MAX=.15;                      // half stride
const LIFT_WALK=.06,LIFT_RUN=.075;
const TROT=[0,.5,.5,0],GALLOP=[0,.1,.5,.6];               // footfall offsets: +x front, -x front, +x back, -x back
const CROUCH_WALK=.025,CROUCH_RUN=.045;                   // gives the short legs room to stride
// body
const LEAN_PER_ACCEL=.003,LEAN_MAX=.18,BANK_PER_RATE=.02,BANK_MAX=.2,HEAD_LEAD=.04,HEAD_LIMIT=.3;
const SLOPE_MAX=.35,SLOPE_PROBE=.5;
const DIVE_PITCH=.5,SPIN_RATE=28;
const SWIM_PITCH_MAX=.9,SWIM_BANK_MAX=.4;
// springs and blends
const LAND_OMEGA=24,LAND_ZETA=.45,LAND_KICK=16,TAKEOFF_KICK=4,SQUASH_MAX=.3,STRETCH_MAX=.18;
const TAIL_OMEGA=18,TAIL_ZETA=.6,TAIL_TRAIL=.03;
const AIR_RATE=14,GROUNDING_RATE=22,SWIM_RATE=10;

// air and swim leg poses as [hip, knee] for a front and a back leg
const RISE=[-.9,-.2, 1,.1],APEX=[.4,-1.3, -.6,1.4],FALL=[-.5,-.15, -.35,.25];
const HANG=[.4,-1.5, -.8,1.6],DIVE=[.9,-1, .8,.8],FOLD=[1.35,-.15, 1.45,.15];

// pose channels
const PITCH=0,YAW=1,ROLL=2,DX=3,DY=4,HEAD_Y=5,HEAD_X=6,TAIL_Y=7,TAIL_X=12,LEGS=17,CHANNELS=29;   // legs: hip, knee, splay x4
const BONES=axo.tailBones.length;
const ground=new Float64Array(CHANNELS),air=new Float64Array(CHANNELS),swimming=new Float64Array(CHANNELS),pose=new Float64Array(CHANNELS);

const squash=spring(),gillBounce=spring();
const tailTrail=axo.tailBones.map(spring);
// phases are accumulated, so a change of speed changes the rate without jumping the phase
let gait=0,tailPhase=0,swimPhase=0,paddlePhase=0,flutter=0,clock=0,breath=0;
let speed=0,accel=0,yawRate=0,slope=0,airW=0,swimW=0,diveW=0,hangW=0,airVy=0,swimVy=0,swimFlat=0,spin=0,thrust=0;
let prevSpeed=0,prevYaw=P.yaw,prevVy=0,spinning=false;

/** Landing squash, proportional to the impact (0..1). */
export function axoLand(impact: number){squash.v=Math.max(squash.v,LAND_KICK*impact)}

export function updateAxoMotion(dt: number,grounded: boolean,swim: boolean){
  if(!(dt>0))return;
  measure(dt,grounded,swim);
  groundPose(dt);
  airPose();
  swimPose(dt);
  for(let i=0;i<LEGS;i++){const v=mix(ground[i],air[i],airW);pose[i]=mix(v,swimming[i],swimW)}
  placeBody();
  // after the body is placed, so planted feet stay put whatever the torso does; airborne, the last
  // planted angles are kept to blend out from (a spinning torso has no sensible foot targets)
  if(grounded&&!swim)plantFeet();
  for(let i=LEGS;i<CHANNELS;i++){const v=mix(ground[i],air[i],airW);pose[i]=mix(v,swimming[i],swimW)}
  applyPose();
  poseGills(dt);
  poseThrusters(dt,!grounded&&!swim);
}

function measure(dt: number,grounded: boolean,swim: boolean){
  clock+=dt;
  const v=P.vel,s=Math.min(FULL_SPEED,Math.hypot(v.x,v.z));
  speed=damp(speed,s,10,dt);
  accel=damp(accel,clamp((s-prevSpeed)/dt,-60,60),10,dt);prevSpeed=s;
  // clamped, so a teleport or respawn cannot whip the pose
  yawRate=damp(yawRate,clamp(wrapAngle(P.yaw-prevYaw)/dt,-12,12),10,dt);prevYaw=P.yaw;
  // any sudden upward kick (jump, bubble bounce, leaving the water) stretches the body
  if(v.y>3&&v.y-prevVy>6)squash.v=-TAKEOFF_KICK;
  prevVy=v.y;
  stepSpring(squash,0,LAND_OMEGA,LAND_ZETA,dt);
  airW=damp(airW,grounded||swim?0:1,grounded?GROUNDING_RATE:AIR_RATE,dt);
  swimW=damp(swimW,swim?1:0,SWIM_RATE,dt);
  diveW=damp(diveW,P.pound==='fall'?1:0,18,dt);
  hangW=damp(hangW,P.pound==='hang'?1:0,25,dt);
  // vel.y jumps in a single frame on takeoff, landing and pound, so poses follow a smoothed copy.
  // On the ground the air pose holds its last shape while it blends out.
  if(!grounded)airVy=damp(airVy,v.y,22,dt);else if(airW<.05)airVy=0;
  if(swim){swimVy=damp(swimVy,v.y,9,dt);swimFlat=damp(swimFlat,Math.hypot(v.x,v.z),9,dt)}
  else if(swimW<.05){swimVy=v.y;swimFlat=s}
  if(P.pound==='hang'){spin+=SPIN_RATE*dt;spinning=true}
  else{
    // unwind from the nearest whole turn, so there is no visible reverse whirl
    if(spinning){spin=wrapAngle(spin);spinning=false}
    spin=damp(spin,0,14,dt);
  }
  let target=0;
  if(grounded&&P.ground===TERRAIN){
    const fx=Math.sin(P.yaw)*SLOPE_PROBE,fz=Math.cos(P.yaw)*SLOPE_PROBE;
    target=clamp(-Math.atan((terrainH(P.pos.x+fx,P.pos.z+fz)-terrainH(P.pos.x-fx,P.pos.z-fz))/(2*SLOPE_PROBE)),-SLOPE_MAX,SLOPE_MAX);
  }
  slope=damp(slope,target,8,dt);
  for(let i=0;i<BONES;i++)stepSpring(tailTrail[i],i?tailTrail[i-1].x:yawRate,TAIL_OMEGA,TAIL_ZETA,dt);
}

const moveAmount=()=>smooth(unit(speed/1.2));
const runAmount=()=>smooth(unit((speed-3)/(FULL_SPEED-3)));

/* ---- ground: idle, walk, run ---- */
function groundPose(dt: number){
  const move=moveAmount(),run=runAmount(),idle=1-move;
  const cadence=Math.max(CADENCE_MIN,CADENCE_FULL*Math.pow(speed/FULL_SPEED,CADENCE_POW));
  if(speed>.05)gait=(gait+cadence*dt)%1;
  tailPhase=(tailPhase+TAU*mix(.25,cadence,move)*dt)%TAU;
  breath=(breath+TAU*.35*dt)%TAU;
  const beat=gait*TAU,sway=Math.sin(beat)*.07*move*(1-.7*run);
  // trot bobs twice per cycle, gallop once, with the nose dipping as the front pair lands
  const rock=(Math.sin(beat*2)*.02*(1-run)+Math.sin(beat)*.12*run)*move;
  const bob=(Math.cos(beat*2)*.012*(1-run)-Math.cos(beat)*.028*run)*move;
  const shift=Math.sin(clock*.7)*idle;
  // two incommensurate waves, cubed: long still stretches with an occasional glance
  const glance=Math.pow(Math.sin(clock*.43)*.5+Math.sin(clock*.29+1.3)*.5,3);
  const lean=clamp(accel*LEAN_PER_ACCEL,-LEAN_MAX,LEAN_MAX);
  ground[PITCH]=rock+lean;
  ground[YAW]=sway;
  ground[ROLL]=clamp(-yawRate*BANK_PER_RATE*move,-BANK_MAX,BANK_MAX)+shift*.02;
  ground[DX]=shift*.015;
  ground[DY]=bob-mix(CROUCH_WALK,CROUCH_RUN,run)*move-Math.max(0,squash.x)*.1;
  ground[HEAD_Y]=-sway+clamp(yawRate*HEAD_LEAD,-.25,.25)+glance*.28*idle;
  ground[HEAD_X]=-(rock+lean)*.6+Math.sin(clock*.31)*Math.sin(clock*.117)*.08*idle;
  for(let i=0;i<BONES;i++){
    const wave=Math.sin(tailPhase-i*.7)*(mix(.05,.1,move)+i*.008);
    ground[TAIL_Y+i]=wave-clamp(tailTrail[i].x*TAIL_TRAIL,-.3,.3);
    ground[TAIL_X+i]=.07*run;
  }
}

/* ---- air: everything follows vel.y continuously ---- */
function legPose(out: Float64Array,leg: number,hip: number,knee: number,splay: number){
  const i=LEGS+leg*3;out[i]=hip;out[i+1]=knee;out[i+2]=(leg%2?-splay:splay);
}
function airPose(){
  const vy=airVy,rise=unit(vy/12),fall=unit(-vy/14),apex=1-rise-fall;
  air[PITCH]=mix(-.3*rise+.18*fall,DIVE_PITCH,diveW);
  air[YAW]=0;
  air[ROLL]=clamp(-yawRate*BANK_PER_RATE,-BANK_MAX,BANK_MAX);
  air[DX]=0;
  air[DY]=.12*diveW;   // keeps the dipped head clear of the ground at impact
  air[HEAD_Y]=clamp(yawRate*HEAD_LEAD,-.25,.25);
  air[HEAD_X]=.12*rise-.08*fall-.2*diveW;
  for(let leg=0;leg<4;leg++){
    const o=leg<2?0:2;
    let hip=APEX[o]*apex+RISE[o]*rise+FALL[o]*fall,knee=APEX[o+1]*apex+RISE[o+1]*rise+FALL[o+1]*fall;
    hip=mix(mix(hip,DIVE[o],diveW),HANG[o],hangW);knee=mix(mix(knee,DIVE[o+1],diveW),HANG[o+1],hangW);
    legPose(air,leg,hip,knee,.2);
  }
  for(let i=0;i<BONES;i++){
    air[TAIL_Y+i]=Math.sin(tailPhase-i*.7)*.05-clamp(tailTrail[i].x*TAIL_TRAIL,-.3,.3);
    air[TAIL_X+i]=.14*fall-.05*rise;
  }
}

/* ---- swim: a wave from head to tail, legs folded back ---- */
function swimPose(dt: number){
  const flat=swimFlat,total=Math.hypot(flat,swimVy);
  const drive=unit(total/6),still=1-unit(total/3),amp=.35+.65*drive;
  swimPhase=(swimPhase+TAU*(.8+1.5*drive)*dt)%TAU;
  paddlePhase=(paddlePhase+TAU*1.1*dt)%TAU;
  // point the body along the real 3D velocity
  const pitch=clamp(-Math.atan2(swimVy,Math.max(flat,1.5)),-SWIM_PITCH_MAX,SWIM_PITCH_MAX)*unit(total/3);
  const sway=Math.sin(swimPhase)*.17*amp;
  swimming[PITCH]=pitch;
  swimming[YAW]=sway;
  swimming[ROLL]=Math.sin(swimPhase-.6)*.1*amp+clamp(-yawRate*.06,-SWIM_BANK_MAX,SWIM_BANK_MAX);
  swimming[DX]=0;
  swimming[DY]=Math.sin(clock*1.8)*.04*still;
  swimming[HEAD_Y]=-sway*.8+clamp(yawRate*HEAD_LEAD,-.2,.2);
  swimming[HEAD_X]=.1-pitch*.25;
  for(let leg=0;leg<4;leg++){
    const front=leg<2,o=front?0:2,p=paddlePhase+(leg===0||leg===3?0:Math.PI);
    const hip=mix(FOLD[o],.3+Math.sin(p)*.6,still);
    const knee=mix(FOLD[o+1],(front?-1:1)*(.4+Math.max(0,Math.cos(p))*.6),still);
    legPose(swimming,leg,hip,knee,mix(.45,.6,still));
  }
  for(let i=0;i<BONES;i++){
    swimming[TAIL_Y+i]=Math.sin(swimPhase-.9-i*.8)*(.17+i*.07)*amp-clamp(tailTrail[i].x*TAIL_TRAIL,-.3,.3);
    swimming[TAIL_X+i]=0;
  }
}

/* ---- apply ---- */
const _euler=new THREE.Euler(0,0,0,'YXZ'),_qBody=new THREE.Quaternion(),_qSlope=new THREE.Quaternion(),
      _axisX=new THREE.Vector3(1,0,0),_centre=new THREE.Vector3(),_turned=new THREE.Vector3(),
      _toLocal=new THREE.Matrix4(),_foot=new THREE.Vector3();
// how much of the pose is the planted-feet one
const groundShare=()=>(1-airW)*(1-swimW);

// The torso turns about the body centre; the slope tilts everything about the feet.
function placeBody(){
  const inner=axo.inner,x=clamp(squash.x,-STRETCH_MAX,SQUASH_MAX);
  const breathing=Math.sin(breath)*(1-moveAmount())*groundShare();
  const sy=(1-x)*(1+.018*breathing),side=(1/Math.sqrt(1-x))*(1+.007*breathing);   // volume preserving
  inner.scale.set(side,sy,side);
  _qBody.setFromEuler(_euler.set(pose[PITCH]+spin,pose[YAW],pose[ROLL]));
  _qSlope.setFromAxisAngle(_axisX,slope*groundShare());
  _centre.set(0,.48*sy,-.1*side);
  _turned.copy(_centre).applyQuaternion(_qBody);
  inner.position.copy(_centre).sub(_turned);
  inner.position.x+=pose[DX];inner.position.y+=pose[DY];
  inner.position.applyQuaternion(_qSlope);
  inner.quaternion.copy(_qSlope).multiply(_qBody);
}

// Where each foot should be on the ground, solved into hip and knee angles.
function plantFeet(){
  const move=moveAmount(),run=runAmount(),duty=mix(DUTY_WALK,DUTY_RUN,run);
  const half=mix(STRIDE_MIN,STRIDE_MAX,unit(speed/FULL_SPEED))*move,lift=mix(LIFT_WALK,LIFT_RUN,run)*move;
  const rise=-Math.tan(slope*groundShare());
  axo.inner.updateMatrix();_toLocal.copy(axo.inner.matrix).invert();
  for(let leg=0;leg<4;leg++){
    const hip=axo.legs[leg].position;
    let off=GALLOP[leg]-TROT[leg];off=TROT[leg]+(off-Math.round(off))*run;   // shortest way round the cycle
    const u=(gait+off+1)%1;
    let z: number,y=0;
    if(u<duty)z=half*(1-2*u/duty);                      // stance: planted, pushing back at a steady rate
    else{const s=(u-duty)/(1-duty);z=half*(2*smooth(s)-1);y=lift*Math.sin(Math.PI*s)}   // swing
    const fz=(hip.z+LEG.footZ+z)*axo.inner.scale.z;
    const fx=hip.x*axo.inner.scale.x,fy=hip.y-LEG.upper+LEG.footY+y+rise*fz;
    const angle=solveLeg(leg,_foot.set(fx,fy,fz).applyMatrix4(_toLocal).sub(hip));
    // second pass: raise a tilted foot so neither the toes nor the heel dig into the ground
    solveLeg(leg,_foot.set(fx,fy+soleDrop(angle),fz).applyMatrix4(_toLocal).sub(hip));
  }
}

const SHIN=Math.hypot(LEG.footY,LEG.footZ),SHIN_REST=Math.atan2(LEG.footZ,LEG.footY)-Math.atan2(0,-1);
// how much lower than at rest the sole reaches (below the foot point) when the shin is tilted
function soleReach(a: number){
  const c=Math.cos(a),s=Math.sin(a);
  const boot=-.15*c-.04*s-Math.hypot(.078*c,.156*s),toe=LEG.footY*c-.15*s-.035;
  return LEG.footY*c-LEG.footZ*s-Math.min(boot,toe);
}
const soleDrop=(a: number)=>Math.max(0,soleReach(a)-soleReach(0));

// Two-bone IK. `d` is the foot relative to the hip; front elbows point back, hind knees forward.
// Returns the shin's total tilt.
function solveLeg(leg: number,d: THREE.Vector3){
  const L=LEG.upper,max=L+SHIN-.001,soft=.015;
  let dist=Math.max(.14,d.length());
  // ease into full extension: a nearly straight knee would otherwise snap
  if(dist>max-soft)dist=max-soft*Math.exp(-(dist-max+soft)/soft);
  const bend=(leg<2?-1:1)*Math.acos(clamp((dist*dist-L*L-SHIN*SHIN)/(2*L*SHIN),-1,1));
  const uy=-L-SHIN*Math.cos(bend),uz=-SHIN*Math.sin(bend);
  const splay=Math.asin(clamp(d.x/-uy,-.5,.5));
  const i=LEGS+leg*3;
  ground[i]=wrapAngle(Math.atan2(d.z,d.y)-Math.atan2(uz,Math.cos(splay)*uy));
  ground[i+1]=bend-wrapAngle(SHIN_REST);
  ground[i+2]=splay;
  return ground[i]+ground[i+1];
}

function applyPose(){
  for(let leg=0;leg<4;leg++){
    const i=LEGS+leg*3;
    axo.legs[leg].rotation.set(pose[i],0,pose[i+2]);axo.knees[leg].rotation.x=pose[i+1];
  }
  for(let i=0;i<BONES;i++)axo.tailBones[i].rotation.set(pose[TAIL_X+i],pose[TAIL_Y+i],0);
  // small limits keep the helmet and collar clear of the body
  axo.head.rotation.set(clamp(pose[HEAD_X],-HEAD_LIMIT,HEAD_LIMIT),clamp(pose[HEAD_Y],-HEAD_LIMIT,HEAD_LIMIT),Math.sin(clock*1.6)*.05);
}

// Gills flutter, sweep back with speed and lag behind vertical movement.
function poseGills(dt: number){
  flutter=(flutter+mix(5,9,swimW)*dt)%TAU;
  stepSpring(gillBounce,clamp(P.vel.y*.018,-.3,.3)*(1-swimW),16,.35,dt);
  const drive=unit(speed/FULL_SPEED),sweep=mix(.3,.8,swimW)*drive;
  const hop=Math.sin(gait*TAU*2)*.06*moveAmount()*groundShare();
  for(let i=0;i<axo.gills.length;i++){
    const g=axo.gills[i],base=g.userData.base,wave=Math.sin(flutter+i);
    g.rotation.z=base+wave*mix(.12,.18,swimW)+Math.sign(base)*(gillBounce.x+hop);
    g.rotation.x=-.45-sweep+wave*.08*swimW;
  }
}

// backpack thrusters flare while airborne (not while swimming), flickering a little
function poseThrusters(dt: number,fly: boolean){
  thrust=damp(thrust,fly?1:0,18,dt);
  for(let i=0;i<axo.thrusters.length;i++){
    const f=axo.thrusters[i],k=.8+.35*Math.abs(Math.sin(clock*40+i*1.7));
    f.visible=thrust>.03;f.scale.set(thrust,k*(P.vel.y>0?1.3:.8)*thrust,thrust);
  }
}
