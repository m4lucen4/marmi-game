import './styles/main.css';

// Module evaluation order matters: the original script built the whole scene at load time, top to bottom.
// Each module below does the same at import time, and the import graph is acyclic (the only late-bound
// calls are the three in core/late.ts), so evaluation follows this list: core -> render/audio -> terrain
// and physics -> player + Burbu -> UI helpers and actions -> world props -> enemies/NPCs -> pickups ->
// tubes, lair, cave, boss -> camera/warp -> overlays/input -> controllers and the main loop.
import { S, suns } from './core/state';
import './core/util';
import './core/constants';
import { scene } from './render/renderer';
import './render/lights';
import './render/materials';
import './render/textures';
import './render/scatter';
import './audio/sfx';
import './core/pointer';
import './world/terrain';
import './core/physics';
import './entities/characters';
import { P } from './entities/player';
import './entities/companion';
import './ui/toast';
import './world/collectibles';
import { hud } from './ui/hud';
import { breakCrate } from './entities/actions';
import './world/island-props';
import './world/palette';
import './world/pyramid';
import './world/landmarks';
import './world/docks';
import { stoneCrate } from './world/crates';
import './world/trees';
import './world/scenery';
import './world/water';
import './world/sealife';
import './entities/enemies';
import './entities/critters';
import './npcs/fisherman';
import { BABY_PALS, VILLAGE, VILLAGE_SPOTS, villager } from './npcs/village';
import './entities/crocs';
import './world/collectible-spawns';
import { showTube, tubeArena, tubeWorld } from './world/tubes';
import './world/lair';
import './world/cave';
import './entities/boss';
import './render/camera';
import './world/warp';
import './ui/overlays';
import './core/input';
import './entities/player-controller';
import { loop } from './core/loop';

function boot(d){
  d=d||{};
  if(Array.isArray(d.suns))for(const id of d.suns){const s=suns.find(x=>x.id===id);if(!s||s.taken)continue;s.taken=true;scene.remove(s.m);scene.remove(s.beam);if(id==='crate')breakCrate(stoneCrate,true)}
  if(typeof d.scales==='number')P.scales=d.scales;
  if(suns.every(s=>s.taken)){S.won=true;showTube(tubeWorld,true)}
  if(d.boss){S.bossBeaten=true;showTube(tubeArena,true)}
  if(typeof d.born==='number')for(let i=0;i<Math.min(5,d.born);i++){VILLAGE.born++;const s=VILLAGE_SPOTS[i];villager(BABY_PALS[i],s[0]+.8,s[1]+.8,.55,true)}
  hud();
  requestAnimationFrame(t=>{S.last=t;loop(t)});
}
window.claude?.hot?.snapshot?.(()=>S.gameOver?{}:({suns:suns.filter(s=>s.taken).map(s=>s.id),scales:P.scales,boss:S.bossBeaten,born:VILLAGE.born}));
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data??{});
