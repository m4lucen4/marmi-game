import { S } from '../core/state';

/* ---------- audio ---------- */

export function sfx(f,d=.12,type: OscillatorType='square',v=.05,slide=0,delay=0){
  const AC=S.AC;if(!AC)return;const t=AC.currentTime+delay,o=AC.createOscillator(),g=AC.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(f*slide,t+d);
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+d+.02);
}
// Synthesised "rib-bit": two buzzy pulses (sawtooth chopped by a fast LFO) through a resonant
// low-pass, placed left/right with a stereo panner. vol 0..1, pan -1..1, pitch ~1.
export function croak(vol,pan,pitch=1){
  const AC=S.AC;if(!AC||vol<=.002)return;
  const t=AC.currentTime,out=AC.createGain();out.gain.value=vol;
  if(AC.createStereoPanner){const p=AC.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));out.connect(p);p.connect(AC.destination)}
  else out.connect(AC.destination);
  const lp=AC.createBiquadFilter();lp.type='lowpass';lp.Q.value=8;lp.connect(out);
  const pulses=Math.random()<.3?[[0,.16]]:[[0,.12],[.16,.14]];
  pulses.forEach(([d,len],i)=>{
    const s=t+d,f=(i?135:110)*pitch;
    const o=AC.createOscillator();o.type='sawtooth';
    o.frequency.setValueAtTime(f*1.35,s);o.frequency.exponentialRampToValueAtTime(f,s+len);
    lp.frequency.setValueAtTime(500,s);lp.frequency.exponentialRampToValueAtTime(1300,s+len*.6);
    const chop=AC.createGain();chop.gain.value=.5;
    const lfo=AC.createOscillator();lfo.type='square';lfo.frequency.value=34*pitch;
    const depth=AC.createGain();depth.gain.value=.5;lfo.connect(depth);depth.connect(chop.gain);
    const env=AC.createGain();env.gain.setValueAtTime(.0001,s);env.gain.exponentialRampToValueAtTime(1,s+.015);env.gain.exponentialRampToValueAtTime(.0001,s+len);
    o.connect(chop);chop.connect(env);env.connect(lp);
    o.start(s);o.stop(s+len+.03);lfo.start(s);lfo.stop(s+len+.03);
  });
}
export const jingle=()=>[523,659,784,1047,1319].forEach((f,i)=>sfx(f,.22,'triangle',.08,0,i*.09));
