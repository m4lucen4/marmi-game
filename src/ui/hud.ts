import { S, suns } from '../core/state';
import { $ } from '../core/util';
import { P } from '../entities/player';

/* ---------- HUD ---------- */
const sunSvg=(on: boolean)=>`<svg width="22" height="22" viewBox="0 0 22 22"><g stroke="${on?'#ffc83d':'#5d8c86'}" stroke-width="2">${[0,1,2,3,4,5,6,7].map(i=>{const a=i*Math.PI/4;return`<line x1="${11+Math.cos(a)*7}" y1="${11+Math.sin(a)*7}" x2="${11+Math.cos(a)*10}" y2="${11+Math.sin(a)*10}"/>`}).join('')}</g><circle cx="11" cy="11" r="5.5" fill="${on?'#1fc79c':'none'}" stroke="${on?'#ffc83d':'#5d8c86'}" stroke-width="2"/></svg>`;
// fill: 1 = full, .5 = left half, 0 = empty
const HEART_D='M11 18 2.5 9.5A5 5 0 0 1 11 3.6a5 5 0 0 1 8.5 5.9Z';
const heart=(fill: number,i: number)=>`<svg width="22" height="20" viewBox="0 0 22 20"><defs><clipPath id="hh${i}"><rect x="0" y="0" width="11" height="20"/></clipPath></defs>`+
  (fill>=1?`<path d="${HEART_D}" fill="#ff6f9a"/>`:fill>0?`<path d="${HEART_D}" fill="#ff6f9a" clip-path="url(#hh${i})"/>`:'')+
  `<path d="${HEART_D}" fill="none" stroke="${fill>0?'#fff':'#5d8c86'}" stroke-width="2"/></svg>`;
// whole seconds since Play was pressed, frozen once the King is defeated
export const runSeconds=()=>Math.floor(((S.finished||performance.now())-S.started)/1000);
let shownSec=-1;
export function timerHUD(){
  const el=$('timer');
  if(!S.started){el.style.display='none';return}
  el.style.display='flex';el.classList.toggle('done',!!S.finished);
  const s=runSeconds();if(s!==shownSec){shownSec=s;$('timerTxt').textContent=`${s} s`}
}
export function hud(){
  $('suns').innerHTML=suns.map(s=>sunSvg(s.taken)).join('');
  $('sc').textContent=String(P.scales);
  $('hp').innerHTML=[0,1,2].map(i=>heart(Math.max(0,Math.min(1,P.hp-i)),i)).join('');
}
