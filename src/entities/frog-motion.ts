import * as THREE from 'three';
import { TERRAIN, terrainH } from '../world/terrain';
import { TAU, clamp, damp, mix, smooth, spring, stepSpring, unit, wrapAngle } from '../core/motion';
import { FROG, frogRig, type FrogLimb, type FrogRig } from './characters';
import type { Body, Enemy } from '../core/types';

/* ---------- the frogs' procedural motion ----------
   Visual only: reads the frog (or the player riding it) and poses the rig. As for Axo, a ground and an
   air pose are built and blended by smoothed weights, so a change of state never pops. Limbs are posed
   by where the ankle / wrist, the knee / elbow and the foot point, and solved with two-bone IK.
   Frogs face +z: positive x rotation is nose down. */

const FULL_SPEED=5.5;
// idle
const THROAT_RATE=3,THROAT_PULSE=.06,BREATH_RATE=.4,BREATH_SIZE=.018;
const BLINK_TIME=.17,BLINK_MIN=1.6,BLINK_SPAN=3.4,DROOP=.55;
const LID_OPEN=-1.3,LID_SHUT=1.35;   // tilt of the eyelid shells
// crouch before a wild hop
const CROUCH_AHEAD=.28,CROUCH_RATE=14,CROUCH_SQUASH=.16,CROUCH_PITCH=.26;
// visual hop while ridden: cycles per second, share of the cycle on the ground, height, leg kick
const HOP_RATE_MIN=1.8,HOP_RATE_FULL=2.6,HOP_CONTACT=.28,HOP_HEIGHT=.36,HOP_KICK=.4,HOP_SQUASH=.14,HOP_PITCH=.24;
const LEAN_PER_ACCEL=.004,LEAN_MAX=.15,BANK_PER_RATE=.035,BANK_MAX=.22;
const SLOPE_MAX=.35,SLOPE_PROBE=.5;
// flight: the vertical speed at which the rise / fall poses are complete
const RISE_VY=6,FALL_VY=6,PITCH_RISE=.45,PITCH_FALL=.3,STRETCH=.1,STRETCH_MEGA=.12;
// blends: legs snap out at takeoff; on landing the front feet settle before the haunches
const TAKEOFF_RATE=45,GROUND_RATE=22,FRONT_RATE=32,HIND_RATE=15;
const LAND_OMEGA=22,LAND_ZETA=.5,LAND_KICK=14,LAND_VY=22,SQUASH_MAX=.3,STRETCH_MAX=.2;

/* Limb poses, 9 numbers: ankle or wrist from the hip or shoulder (xyz), where the knee or elbow points
   (xyz), and where the foot points (xyz). Written for the +x side and mirrored for the other. */
type Shape=readonly number[];
const HIND_RISE: Shape=[.12,-.1,-.84, 1,.2,.1, .05,-.5,-.85],
      HIND_APEX: Shape=[.27,-.12,-.32, 1,.2,.55, .15,-.6,-.6],
      HIND_FALL: Shape=[.22,-.24,-.04, .45,.2,1, .15,-.35,1],
      FRONT_RISE: Shape=[.1,-.14,-.3, 1,0,.1, 0,-.8,-.6],
      FRONT_APEX: Shape=[.12,-.27,.02, 1,0,-.5, -.1,-.7,.6],
      FRONT_FALL: Shape=[.07,-.09,.33, 1,0,-.3, -.15,-.3,1];
// planted: ankle / wrist in the frog's own space (not relative to the joint), knee and foot directions
const HIND_REST: Shape=[.56,.05,-.33, .3,.2,1, .12,-.02,1],
      FRONT_REST: Shape=[.37,.045,.5, 1,.1,-.7, -.35,-.05,1];

// pose channels
const PITCH=0,YAW=1,ROLL=2,DX=3,DY=4,SQUASH=5,STRETCHED=6,LIMBS=7,LIMB=9,CHANNELS=LIMBS+4*LIMB;
const air=new Float64Array(CHANNELS),pose=new Float64Array(CHANNELS);   // scratch, shared by all frogs

function createFrogMotion(yaw: number){
  const ground=new Float64Array(CHANNELS);
  // start from the resting limbs, in case a frog is first seen in the air
  for(let leg=0;leg<4;leg++){
    const front=leg<2,rest=front?FRONT_REST:HIND_REST,joint=front?FROG.shoulder:FROG.hip,o=LIMBS+leg*LIMB,s=leg%2?-1:1;
    for(let i=0;i<LIMB;i++)ground[o+i]=(i%3?1:s)*rest[i];
    ground[o]-=s*joint.x;ground[o+1]-=joint.y;ground[o+2]-=joint.z;
  }
  return{
    ground,squash:spring(),haunch:spring(),
    // random offsets, so no two frogs breathe, blink or look about together
    clock:Math.random()*100,breath:Math.random()*TAU,throat:Math.random()*TAU,
    blinkIn:Math.random()*BLINK_SPAN,blinkT:0,
    ridden:false,grounded:true,airTime:0,lastVy:0,prevSpeed:0,prevYaw:yaw,
    speed:0,accel:0,yawRate:0,slope:0,airW:0,frontW:0,hindW:0,airVy:0,
    crouchW:0,rideW:0,stunW:0,swell:0,hop:0,hopW:0,
  };
}
type State=ReturnType<typeof createFrogMotion>;
const states=new WeakMap<Enemy,State>();

/** Forget the frog's motion, after a respawn. */
export function resetFrogMotion(e: Enemy){states.delete(e)}

/** `src` is what moves the frog: its own body, or the player riding it. `hopIn` is the time left before
 *  a wild hop (Infinity when none is coming). */
export function updateFrogMotion(e: Enemy,dt: number,src: Body,yaw: number,grounded: boolean,hopIn: number){
  if(!(dt>0))return;
  let s=states.get(e);
  if(!s){s=createFrogMotion(yaw);states.set(e,s)}
  const rig=frogRig(e.mesh);
  measure(s,e,dt,src,yaw,grounded,hopIn);
  groundBody(s,dt);
  airPose(s);
  for(let i=0;i<LIMBS;i++)pose[i]=mix(s.ground[i],air[i],s.airW);
  placeBody(s,rig);
  // after the body is placed, so planted feet stay put whatever the torso does; airborne, the last
  // planted pose is kept to blend out from
  if(s.grounded)plantFeet(s,rig);
  for(let leg=0;leg<4;leg++){
    const w=leg<2?s.frontW:s.hindW,o=LIMBS+leg*LIMB;
    for(let i=o;i<o+LIMB;i++)pose[i]=mix(s.ground[i],air[i],w);
    solveLimb(rig.limbs[leg],leg<2,o);
  }
  poseFace(s,e,dt,rig);
}

function measure(s: State,e: Enemy,dt: number,src: Body,yaw: number,grounded: boolean,hopIn: number){
  const v=src.vel,flat=Math.min(FULL_SPEED,Math.hypot(v.x,v.z));
  if(s.ridden!==e.captured){
    // capture and release teleport the frog and change who drives it: restart the derivatives, and
    // keep the old footing for this frame (the new source's one is still stale)
    s.ridden=e.captured;s.speed=s.prevSpeed=flat;s.prevYaw=yaw;s.accel=s.yawRate=0;s.lastVy=0;s.airTime=0;
    grounded=s.grounded;
  }
  s.clock+=dt;
  s.speed=damp(s.speed,flat,10,dt);
  s.accel=damp(s.accel,clamp((flat-s.prevSpeed)/dt,-60,60),10,dt);s.prevSpeed=flat;
  s.yawRate=damp(s.yawRate,clamp(wrapAngle(yaw-s.prevYaw)/dt,-12,12),10,dt);s.prevYaw=yaw;
  // physics has already zeroed vel.y on the landing frame, so the impact is the last one seen in the air
  if(grounded&&!s.grounded&&s.airTime>.06&&s.lastVy<-2)s.squash.v=Math.max(s.squash.v,LAND_KICK*unit(-s.lastVy/LAND_VY));
  if(grounded)s.airTime=0;
  else{
    s.airTime+=dt;s.lastVy=v.y;
    // vel.y jumps in a single frame, so poses follow a smoothed copy, held while the air pose blends out
    s.airVy=s.airW<.02?v.y:damp(s.airVy,v.y,22,dt);
  }
  s.grounded=grounded;
  s.airW=damp(s.airW,grounded?0:1,grounded?GROUND_RATE:TAKEOFF_RATE,dt);
  s.frontW=damp(s.frontW,grounded?0:1,grounded?FRONT_RATE:TAKEOFF_RATE,dt);
  s.hindW=damp(s.hindW,grounded?0:1,grounded?HIND_RATE:TAKEOFF_RATE,dt);
  stepSpring(s.squash,0,LAND_OMEGA,LAND_ZETA,dt);
  stepSpring(s.haunch,s.squash.x,26,.8,dt);   // the rear lags the front
  s.rideW=damp(s.rideW,e.captured?1:0,8,dt);
  s.stunW=damp(s.stunW,!e.captured&&e.stun>0?1:0,8,dt);
  s.crouchW=damp(s.crouchW,grounded&&hopIn<CROUCH_AHEAD?1:0,CROUCH_RATE,dt);
  stepHop(s,dt);
  let slope=0;
  if(grounded&&src.ground===TERRAIN){
    const fx=Math.sin(yaw)*SLOPE_PROBE,fz=Math.cos(yaw)*SLOPE_PROBE,p=src.pos;
    slope=clamp(-Math.atan((terrainH(p.x+fx,p.z+fz)-terrainH(p.x-fx,p.z-fz))/(2*SLOPE_PROBE)),-SLOPE_MAX,SLOPE_MAX);
  }
  s.slope=damp(s.slope,slope,8,dt);
}

// The ridden frog glides physically, so it hops visually. Everything the cycle drives is scaled by hopW.
function stepHop(s: State,dt: number){
  if(!s.grounded){
    s.hopW=damp(s.hopW,0,12,dt);
    if(s.hopW<.002)s.hop=0;
    return;
  }
  const moving=s.ridden&&s.speed>.4,drive=unit(s.speed/FULL_SPEED);
  s.hopW=damp(s.hopW,moving?Math.sqrt(drive):0,moving?9:5,dt);
  // a hop already started is finished after stopping
  if(moving||s.hop>0){
    s.hop+=mix(HOP_RATE_MIN,HOP_RATE_FULL,drive)*dt;
    if(s.hop>=1)s.hop=moving?s.hop-1:0;
  }
}
// share of the airborne part of the hop (0..1), and how far the legs are kicked out
const hopFlight=(u: number)=>unit((u-HOP_CONTACT)/(1-HOP_CONTACT));
const hopKick=(u: number)=>smooth(unit((u-.1)/.25))*(1-smooth(unit((u-.4)/.3)));

/* ---- ground: idle, crouch, hop, landing ---- */
function groundBody(s: State,dt: number){
  const g=s.ground,u=s.hop,w=s.hopW,f=hopFlight(u),kick=hopKick(u);
  const touch=u<HOP_CONTACT?Math.sin(Math.PI*u/HOP_CONTACT):0;
  const still=(1-unit(s.speed/1.2))*(1-s.crouchW);
  s.breath=(s.breath+TAU*BREATH_RATE*dt)%TAU;
  // cubed incommensurate waves: long still stretches with an occasional shift
  const look=Math.pow(Math.sin(s.clock*.47)*.5+Math.sin(s.clock*.31+1.3)*.5,3);
  const nod=Math.pow(Math.sin(s.clock*.39+2.1)*.5+Math.sin(s.clock*.23)*.5,3);
  g[PITCH]=-CROUCH_PITCH*s.crouchW-w*(HOP_PITCH*Math.sin(TAU*f)+.1*kick)
    +clamp(s.accel*LEAN_PER_ACCEL,-LEAN_MAX,LEAN_MAX)*s.rideW+(s.squash.x-s.haunch.x)*.8+nod*.09*still;
  g[YAW]=look*.2*still;
  g[ROLL]=clamp(-s.yawRate*BANK_PER_RATE,-BANK_MAX,BANK_MAX)*w+Math.sin(s.clock*.53)*.02*still;
  g[DX]=Math.sin(s.clock*.61)*.012*still;
  g[DY]=HOP_HEIGHT*w*Math.sin(Math.PI*f)-.035*s.crouchW-Math.max(0,s.haunch.x)*.08;
  g[SQUASH]=s.squash.x+CROUCH_SQUASH*s.crouchW+HOP_SQUASH*w*touch;
  g[STRETCHED]=.08*w*kick;
}

/* ---- air: everything follows the smoothed vertical speed ---- */
function airPose(s: State){
  const vy=s.airVy,rise=smooth(unit(vy/RISE_VY)),fall=smooth(unit(-vy/FALL_VY)),apex=1-rise-fall;
  air[PITCH]=-PITCH_RISE*rise+PITCH_FALL*fall;
  air[YAW]=air[DX]=air[DY]=0;
  air[ROLL]=clamp(-s.yawRate*BANK_PER_RATE,-BANK_MAX,BANK_MAX)*s.rideW;
  air[SQUASH]=s.squash.x;
  // the faster the leap, the longer the body: the megajump stretches further than a wild hop
  air[STRETCHED]=STRETCH*unit(Math.abs(vy)/8)+STRETCH_MEGA*unit((vy-8)/16);
  for(let leg=0;leg<4;leg++){
    const front=leg<2,o=LIMBS+leg*LIMB,side=leg%2?-1:1;
    const a=front?FRONT_APEX:HIND_APEX,r=front?FRONT_RISE:HIND_RISE,d=front?FRONT_FALL:HIND_FALL;
    for(let i=0;i<LIMB;i++)air[o+i]=(i%3?1:side)*(a[i]*apex+r[i]*rise+d[i]*fall);
  }
}

/* ---- apply ---- */
const _euler=new THREE.Euler(0,0,0,'YXZ'),_qBody=new THREE.Quaternion(),_qSlope=new THREE.Quaternion(),
      _axisX=new THREE.Vector3(1,0,0),_centre=new THREE.Vector3(),_turned=new THREE.Vector3(),
      _toLocal=new THREE.Matrix4(),_linear=new THREE.Matrix3(),_v=new THREE.Vector3();

// The torso turns about the body centre; the slope tilts everything about the feet. Volume preserving.
function placeBody(s: State,rig: FrogRig){
  const q=clamp(pose[SQUASH],-STRETCH_MAX,SQUASH_MAX),long=1+pose[STRETCHED];
  const breathing=Math.sin(s.breath)*(1-s.airW)*BREATH_SIZE;
  const sy=(1-q)*(1+breathing)/Math.sqrt(long),side=(1+breathing*.4+s.swell*.08)/Math.sqrt((1-q)*long);
  const body=rig.body;
  body.scale.set(side,sy,long/Math.sqrt(1-q));
  const dazed=s.stunW;
  _qBody.setFromEuler(_euler.set(
    pose[PITCH]-.12*s.swell+Math.sin(s.clock*7.3)*.09*dazed,
    pose[YAW],
    pose[ROLL]+Math.sin(s.clock*9)*.15*dazed));
  _qSlope.setFromAxisAngle(_axisX,s.slope*(1-s.airW));
  _centre.set(0,FROG.centreY*sy,0);
  _turned.copy(_centre).applyQuaternion(_qBody);
  body.position.copy(_centre).sub(_turned);
  body.position.x+=pose[DX];body.position.y+=pose[DY];
  body.position.applyQuaternion(_qSlope);
  body.quaternion.copy(_qSlope).multiply(_qBody);
}

// Where each foot should be on (or hopping above) the ground, expressed in the posed body's space.
function plantFeet(s: State,rig: FrogRig){
  const g=s.ground,w=s.hopW,f=hopFlight(s.hop),arc=Math.sin(Math.PI*f),kick=hopKick(s.hop)*w;
  const rise=-Math.tan(s.slope*(1-s.airW));
  rig.body.updateMatrix();_toLocal.copy(rig.body.matrix).invert();_linear.setFromMatrix4(_toLocal);
  for(let leg=0;leg<4;leg++){
    const front=leg<2,o=LIMBS+leg*LIMB,side=leg%2?-1:1,rest=front?FRONT_REST:HIND_REST;
    const joint=rig.limbs[leg].root.position;
    let y=rest[1],z=rest[2],toeDown=0,toeBack=0;
    if(front){
      // hands tuck back on the way up and reach out to take the landing
      y+=HOP_HEIGHT*w*arc*.9;z-=.14*w*Math.sin(TAU*f);
    }else{
      // hind feet leave late, so the legs stretch out behind before they gather
      y+=HOP_HEIGHT*w*arc*smooth(unit(f*2.5))+.12*kick;z-=HOP_KICK*kick;
      toeDown=.8*kick;toeBack=1.1*kick;
    }
    _v.set(side*rest[0],y+rise*z,z).applyMatrix4(_toLocal).sub(joint);
    g[o]=_v.x;g[o+1]=_v.y;g[o+2]=_v.z;
    for(let i=3;i<6;i++)g[o+i]=(i%3?1:side)*rest[i];
    _v.set(side*rest[6],rest[7]-toeDown+rise*rest[8],rest[8]-toeBack).applyMatrix3(_linear).normalize();
    g[o+6]=_v.x;g[o+7]=_v.y;g[o+8]=_v.z;
  }
}

const _dir=new THREE.Vector3(),_bend=new THREE.Vector3(),_normal=new THREE.Vector3(),
      _upper=new THREE.Vector3(),_lower=new THREE.Vector3(),_toe=new THREE.Vector3(),_up=new THREE.Vector3(),
      _basis=new THREE.Matrix4(),_qUpper=new THREE.Quaternion(),_qLower=new THREE.Quaternion(),_qToe=new THREE.Quaternion();
// rotation whose +z runs along `z` and whose +x is `x` (both unit, at right angles)
function aim(q: THREE.Quaternion,x: THREE.Vector3,z: THREE.Vector3){
  _up.crossVectors(z,x);
  return q.setFromRotationMatrix(_basis.makeBasis(x,_up,z));
}

// Two-bone IK in body space, bending toward the pose's knee / elbow direction.
function solveLimb(limb: FrogLimb,front: boolean,o: number){
  const a=front?FROG.upperArm:FROG.thigh,b=front?FROG.foreArm:FROG.shin,max=a+b-.001,soft=.015;
  _dir.set(pose[o],pose[o+1],pose[o+2]);
  let dist=Math.max(Math.abs(a-b)+.05,_dir.length());
  // ease into full extension: a nearly straight knee would otherwise snap
  if(dist>max-soft)dist=max-soft*Math.exp(-(dist-max+soft)/soft);
  _dir.normalize();
  _bend.set(pose[o+3],pose[o+4],pose[o+5]);
  _bend.addScaledVector(_dir,-_bend.dot(_dir)).normalize();
  const along=(a*a-b*b+dist*dist)/(2*dist),out=Math.sqrt(Math.max(0,a*a-along*along));
  _upper.copy(_dir).multiplyScalar(along).addScaledVector(_bend,out);
  _lower.copy(_dir).multiplyScalar(dist).sub(_upper).normalize();
  _upper.normalize();
  _normal.crossVectors(_dir,_bend);
  aim(_qUpper,_normal,_upper);aim(_qLower,_normal,_lower);
  // the foot keeps its width sideways, so its sole turns over smoothly as the leg trails behind
  _toe.set(pose[o+6],pose[o+7],pose[o+8]).normalize();
  _normal.set(1,0,0).addScaledVector(_toe,-_toe.x).normalize();
  aim(_qToe,_normal,_toe);
  limb.root.quaternion.copy(_qUpper);
  limb.mid.quaternion.copy(_qUpper).invert().multiply(_qLower);
  limb.end.quaternion.copy(_qLower).invert().multiply(_qToe);
}

// Throat, vocal sac and blinking eyes.
function poseFace(s: State,e: Enemy,dt: number,rig: FrogRig){
  const puff=e.puff||0,croak=puff>0?Math.abs(Math.sin(puff*Math.PI*2)):0;
  s.swell=damp(s.swell,croak,30,dt);
  s.throat=(s.throat+TAU*THROAT_RATE*dt)%TAU;
  const pulse=(.5+.5*Math.sin(s.throat))*(1-s.airW);
  rig.sac.scale.setScalar(.35+Math.max(.65*croak,THROAT_PULSE*pulse));
  const chin=1+.1*pulse+.15*s.swell;
  rig.throat.scale.set(1.1,.6*chin,.8*chin);
  if(s.blinkT>0)s.blinkT=Math.max(0,s.blinkT-dt);
  else{s.blinkIn-=dt;if(s.blinkIn<=0){s.blinkIn=BLINK_MIN+Math.random()*BLINK_SPAN;s.blinkT=BLINK_TIME}}
  const blink=Math.sin(Math.PI*s.blinkT/BLINK_TIME),shut=Math.max(blink,DROOP*s.stunW);
  for(let i=0;i<rig.eyes.length;i++){
    rig.lids[i].rotation.x=mix(LID_OPEN,LID_SHUT,shut);
    rig.pupils[i].position.z=.16-.07*shut;      // tuck the pupil in, so the lid can pass over it
    rig.eyes[i].position.y=FROG.eye.y-.05*shut;  // frogs pull their eyes in as they blink
  }
}
