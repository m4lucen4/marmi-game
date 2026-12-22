import { S } from '../core/state';
import { V } from '../core/util';
import { camera } from './renderer';
import { terrainH } from '../world/terrain';
import { P, SPAWN } from '../entities/player';
import { CAVE } from '../world/cave';

export const camT=SPAWN.clone().add(new V(0,1.4,0));
export function updateCamera(dt){
  camT.lerp(P.pos.clone().add(new V(0,1.4,0)),1-Math.exp(-dt*10));
  const cp=Math.cos(S.pitch);
  camera.position.set(camT.x+Math.sin(S.yaw)*cp*S.camDist,camT.y+Math.sin(S.pitch)*S.camDist,camT.z+Math.cos(S.yaw)*cp*S.camDist);
  if(S.shake>0){camera.position.x+=(Math.random()-.5)*S.shake;camera.position.y+=(Math.random()-.5)*S.shake;S.shake=Math.max(0,S.shake-dt*1.5)}
  if(S.zone==='world'){const th=terrainH(camera.position.x,camera.position.z)+.6;if(camera.position.y<th)camera.position.y=th}
  if(S.zone==='cave'){const c=camera.position;c.x=Math.max(-CAVE.W+.7,Math.min(CAVE.W-.7,c.x));c.z=Math.max(CAVE.Z1+.7,Math.min(CAVE.Z0-.7,c.z));c.y=Math.max(.5,Math.min(CAVE.CEIL-.8,c.y))}
  camera.lookAt(camT);
}
