import { S } from '../core/state';
import { $ } from '../core/util';


export function toast(t,big=false,dur=3.2){const el=$('toast');el.textContent=t;el.className='on'+(big?' big':'');S.toastT=dur}
const hinted: Record<string, number>={};
export function hint(k,t){if(!hinted[k]){hinted[k]=1;toast(t,false,4.5)}}
