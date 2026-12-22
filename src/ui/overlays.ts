import { S } from '../core/state';
import { $ } from '../core/util';
import { cvs } from '../core/pointer';
import { P } from '../entities/player';
import { toast } from './toast';
import { warmSamples } from '../audio/samples';

/* ---------- start / save ---------- */
export function startGame(){
  $('start').classList.add('hide');S.running=true;S.started=performance.now();
  P.yaw=0;S.yaw=Math.PI;
  try{S.AC=S.AC||new(window.AudioContext||window.webkitAudioContext)();S.AC.resume&&S.AC.resume()}catch(e){S.AC=null}
  warmSamples();
  if(!matchMedia('(pointer:coarse)').matches){try{const p=cvs.requestPointerLock();if(p&&p.catch)p.catch(()=>{})}catch(e){}}
  toast('Habla con el Abuelo Ajolote, que está pescando en la orilla.',false,4.5);
}
$('play').addEventListener('click',startGame);
$('more').addEventListener('click',()=>{$('win').classList.add('hide')});
