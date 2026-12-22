import { S } from '../core/state';
import { $ } from '../core/util';
import { sfx } from '../audio/sfx';
import { P, axo } from '../entities/player';
import { B } from '../entities/companion';
import { toast } from '../ui/toast';
import { release } from '../entities/actions';
import { CAVE, clearCave } from './cave';
import { bossHud, resetBoss } from '../entities/boss';
import type { Tube } from '../core/types';
import { camT } from '../render/camera';
import { PYRAMID_XZ } from './layout';

export function enterTube(t: Tube){
  if(S.warp)return;if(P.capture)release();
  S.warp={t:0,to:t.to!,from:t};P.vel.set(0,0,0);P.pound=null;
  sfx(400,.5,'triangle',.07,.25);$('fade').style.opacity='1';
}
export function updateWarp(dt: number){
  const warp=S.warp!;
  warp.t+=dt;
  if(warp.t<.6){P.pos.y-=dt*2.5;P.pos.x+=(warp.from.g.position.x-P.pos.x)*.2;P.pos.z+=(warp.from.g.position.z-P.pos.z)*.2}
  else if(!warp.done){
    warp.done=true;S.zone=warp.to;P.vel.set(0,0,0);
    if(S.zone==='boss'){
      P.pos.set(0,0,-248);P.yaw=Math.PI;S.yaw=0;
      if(!S.bossBeaten&&!S.heartOn){resetBoss();toast('¡El Rey Escarabajo de Obsidiana! Haz que choque contra un pilar y luego salta sobre su lomo brillante.',false,5)}
      else if(S.bossBeaten)toast('La guarida está tranquila ahora.');
    }else if(S.zone==='cave'){
      CAVE.check=CAVE.start;clearCave();P.pos.copy(CAVE.start);P.yaw=Math.PI;S.yaw=0;
      toast('La Caverna de Fuego… ¡cuidado con los murciélagos y las bolas de fuego!',false,4.5);
    }else{P.pos.set(PYRAMID_XZ[0],10.05,PYRAMID_XZ[1])}
    camT.copy(P.pos);B.pos.copy(P.pos);$('fade').style.opacity='0';bossHud();sfx(600,.4,'triangle',.06,1.6);
  }else if(warp.t>1.1)S.warp=null;
  axo.g.position.copy(P.pos);
}
