// quest.js — the seed sets exactly ONE quest, its true clue, and how the pass
// changes once the deed is done and you turn for home.
import { REGIONS, centerOf } from './world.js';
import { pick } from './rng.js';

const RELICS = ['the Sun Bell', 'the Moon Astrolabe', 'the First Climber\u2019s Pick'];
const CURSE_WORDS = ['THAW', 'EMBER', 'STILLWATER', 'FIRSTLIGHT'];
const BEASTS = ['Old Scar, the pass-wolf', 'the Hollow Howler', 'Grey Mother of the Ridge'];

export function makeQuest(seed, rng, world) {
  const kind = ['relic', 'curse', 'beast'][seed % 3];
  if (kind === 'relic') {
    const atSummit = seed % 2 === 0;
    const lm = atSummit ? world.landmarks.cairn : world.landmarks.den;
    const region = atSummit ? 9 : 8;
    const name = pick(rng, RELICS);
    return {
      kind, name, region, x: lm.x, y: lm.y, done: false,
      title: `RECOVER ${name.toUpperCase()}`,
      clue: `True clue: ${name} rests at ${lm.label} in region ${region} (${REGIONS[region].name}). Take it, then walk home to region 1.`,
      objective: `Reach ${lm.label} (region ${region}) and take ${name} with E.`,
    };
  }
  if (kind === 'curse') {
    const word = pick(rng, CURSE_WORDS), lm = world.landmarks.shrine;
    return {
      kind, name: 'the shrine curse', word, region: 7, x: lm.x, y: lm.y, done: false,
      title: 'BREAK THE SHRINE CURSE',
      clue: `True clue: at ${lm.label} in region 7 (${REGIONS[7].name}), speak the word "${word}" (press E). No other word works.`,
      objective: `Stand at ${lm.label} (region 7) and press E to speak "${word}".`,
    };
  }
  const name = pick(rng, BEASTS), lm = world.landmarks.den;
  return {
    kind, name, region: 8, x: lm.x, y: lm.y, done: false, wounds: 0,
    title: `DRIVE OUT ${name.toUpperCase()}`,
    clue: `True clue: ${name} dens at ${lm.label} in region 8 (${REGIONS[8].name}). Wound it 3 times and it will flee the pass for good.`,
    objective: `Find ${name} in region 8 and wound it 3 times (strike or thrown rocks).`,
  };
}

// The deed is done: the mountain answers. Avalanche, storm, new wolves — and a
// goat-track shortcut opens, so the road home is a different road.
export function changeThePass(state) {
  const { grid, links } = state.world;
  const buried = [];
  // Avalanche: a rubble band % across the whole middle row between regions 4 and 5,
  // sealing the old road west. (links['5-4'] is that road; the band covers its tiles.)
  void links;
  for (let y = 8; y < 16; y++)
    for (const x of [14, 15])
      if (grid[y][x] !== '!') {
        grid[y][x] = '%'; buried.push({ x, y });
      }
  // Storm rolls down over regions 5 and 6.
  let storm = 0;
  for (const n of [5, 6]) {
    const r = REGIONS[n];
    for (let y = r.row * 8 + 1; y < r.row * 8 + 7 && storm < 26; y++)
      for (let x = r.col * 15 + 1; x < r.col * 15 + 14 && storm < 26; x++)
        if (grid[y][x] === '.' && (x + y) % 2 === 0) { grid[y][x] = '*'; storm++; }
  }
  // A goat-track shortcut opens: region 4 straight down to region 1.
  const top = centerOf(REGIONS[4]), bottom = centerOf(REGIONS[1]);
  const sx = top.x - 4;
  for (let y = top.y; y <= bottom.y; y++)
    if (['#', '^', 'T'].includes(grid[y][sx])) grid[y][sx] = ',';
  for (const y of [top.y, bottom.y]) // connectors from the track to each centre
    for (let x = sx; x <= top.x; x++)
      if (['#', '^', 'T'].includes(grid[y][x])) grid[y][x] = ',';
  state.shortcut = { x: top.x - 4, y: top.y };
  state.changed = true;
  return buried.length;
}
