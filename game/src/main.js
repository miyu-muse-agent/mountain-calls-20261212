// main.js — game state and the turn loop. Ties world, quest, combat, render and
// input together; also stages the four deterministic ?shot= scenes for screenshots
// by putting the real game into those states (never a mock-up).
import { makeRng, seedFromText, chance } from './rng.js';
import { buildWorld, regionAt, centerOf, REGIONS, WALKABLE, isWall } from './world.js';
import { makeQuest, changeThePass } from './quest.js';
import { spawnBeast, encounterChoice, beastsMove } from './combat.js';
import { drawMap, drawPanel, drawEncounter, drawLog, drawEnd } from './render.js';
import { bindKeys } from './input.js';

const els = {
  map: document.getElementById('map'), panel: document.getElementById('panel'),
  encounter: document.getElementById('encounter'), log: document.getElementById('log'),
  end: document.getElementById('end'), cols: document.getElementById('cols'),
  seedline: document.getElementById('seedline'),
};
const params = new URLSearchParams(location.search);
const seed = seedFromText(params.get('seed') || '12');

function newGame(seedValue) {
  const rng = makeRng(seedValue * 2654435761);
  const world = buildWorld(rng);
  const quest = makeQuest(seedValue, rng, world);
  const beasts = world.beasts.map((def, i) => spawnBeast(def, i));
  if (quest.kind === 'beast')
    beasts.push(spawnBeast({ kind: 'beast', glyph: 'B', x: quest.x + 1, y: quest.y,
                             label: quest.name, quest: true }, 99));
  const state = {
    seed: seedValue, rng, world, quest, beasts,
    player: { x: world.start.x, y: world.start.y, hp: 16, maxHp: 16,
              stamina: 6, maxStamina: 6, rocks: 3 },
    gear: new Set(), visited: new Set([1]), turn: 0, log: [],
    encounter: null, changed: false, over: false, won: false, cause: null,
  };
  state.say = line => state.log.push(line);
  state.die = cause => { state.over = true; state.won = false; state.cause = cause;
                         state.say(`You die: ${cause}. The run ends.`); };
  state.completeQuest = () => {
    if (quest.done) return;
    quest.done = true;
    const buried = changeThePass(state);
    // New wolves answer the mountain's call, on the road home.
    for (const n of [3, 6]) {
      const c = centerOf(REGIONS[n]);
      state.beasts.push(spawnBeast({ kind: 'wolf', glyph: 'w', x: c.x + 2, y: c.y }, 50 + n));
    }
    state.say(`QUEST DONE! THE PASS CHANGES: avalanche buried ${buried} road tiles (% between regions 5 and 4), storm spread, new wolves prowl.`);
    state.say('A goat-track shortcut opened from region 4 down to region 1. RETURN to the trailhead >.');
  };
  state.say(`Seed ${seedValue}. One quest: ${quest.title}. The clue is true — trust it.`);
  state.say('Walk the winding road 1-2-3-6-5-4-7-8-9. Gear found early gates danger later.');
  return state;
}

let state = newGame(seed);

const tile = (x, y) => state.world.grid[y]?.[x];
function canStand(x, y) {
  const ch = tile(x, y);
  if (ch === undefined || isWall(ch)) return false;
  if (ch === '~') return state.gear.has('rope');
  return WALKABLE.has(ch);
}

function refresh() {
  els.seedline.innerHTML = `SEED <b>${state.seed}</b> · turn ${state.turn} · ?seed=N for another pass`;
  if (state.over) drawEnd(state, els);
  else { drawMap(state, els.map); drawPanel(state, els.panel); drawEncounter(state, els.encounter); }
  drawLog(state, els.log);
}

function afterTurn() {
  state.turn += 1;
  const p = state.player, here = regionAt(p.x, p.y);
  if (!state.visited.has(here.n)) {
    state.visited.add(here.n);
    state.say(`Region ${here.n}/9: ${here.name} — ${here.note}.`);
  }
  // Pick up gear underfoot.
  for (const g of state.world.gear)
    if (!g.taken && g.x === p.x && g.y === p.y) {
      g.taken = true; state.gear.add(g.id);
      state.say(`Picked up the ${g.name} (${g.glyph}) — ${g.helps}.`);
    }
  const ch = tile(p.x, p.y);
  if (ch === '+' && p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + 2); state.say('Campfire warmth: +2 HP.'); }
  if (ch === '*' && !state.gear.has('cloak') && chance(state.rng, 0.4)) {
    p.hp -= 1; state.say('Storm bites bare skin: -1 HP. A warm cloak (region 6) would stop this.');
    if (p.hp <= 0) state.die('frozen on the storm ridge');
  }
  if (ch === '-' && chance(state.rng, 0.3)) {
    p.hp -= 2; state.say('The cracked ledge slips! -2 HP. A rope (region 3) makes the chasm safe.');
    if (p.hp <= 0) state.die('fallen from the chasm ledge');
  }
  if (state.changed && ch === '>' && here.n === 1) {
    state.over = true; state.won = true;
    state.say('Home. The mountain closes behind you.');
  }
  if (!state.over && !state.encounter) {
    beastsMove(state, canStand);
    const adjacent = state.beasts.find(b => b.alive &&
      Math.abs(b.x - p.x) + Math.abs(b.y - p.y) <= 1);
    if (adjacent && tile(p.x, p.y) !== '"') {
      state.encounter = adjacent;
      state.say(`A ${adjacent.label} is on you! Read its intent, then choose 1-4.`);
    } else if (adjacent) state.say('Hidden in the brush — it cannot find you.');
  }
  refresh();
}

const game = {
  move(dx, dy) {
    if (state.over) return;
    const p = state.player, nx = p.x + dx, ny = p.y + dy;
    const beast = state.beasts.find(b => b.alive && b.x === nx && b.y === ny);
    if (beast) { state.encounter = beast; game.choose(1); return; } // bump = strike
    if (tile(nx, ny) === '~' && !state.gear.has('rope')) {
      state.say('The chasm yawns. Without a rope (region 3), only the cracked ledge - crosses.');
      refresh(); return;
    }
    if (!canStand(nx, ny)) { state.say('Rock. The mountain says no.'); refresh(); return; }
    if (state.encounter && state.encounter.intent === 'lunge' && chance(state.rng, 0.5))
      state.say('You sidestep — its lunge tears empty air!');
    else if (state.encounter) { // fleeing an encounter still costs the telegraphed hit
      const lines = []; const b = state.encounter;
      if (b.intent === 'lunge') { p.hp -= 2; lines.push(`It catches you as you break away: -2 HP.`);
        if (p.hp <= 0) state.die(`mauled by a ${b.label}`); }
      lines.forEach(l => state.say(l));
    }
    state.encounter = null;
    p.x = nx; p.y = ny;
    // Ice: without the axe you slide one extra tile.
    if (tile(p.x, p.y) === '=' && !state.gear.has('axe') && canStand(p.x + dx, p.y + dy)) {
      p.x += dx; p.y += dy;
      state.say('Ice! You slide an extra tile. An ice axe (region 2) would grip.');
    }
    p.stamina = Math.min(p.maxStamina, p.stamina + (state.turn % 3 === 0 ? 1 : 0));
    afterTurn();
  },
  wait() { if (!state.over) { state.player.stamina = Math.min(state.player.maxStamina, state.player.stamina + 1);
                              state.say('You wait, breathing thin air. (+1 stamina)'); afterTurn(); } },
  choose(n) {
    if (state.over || !state.encounter) return;
    encounterChoice(state, state.encounter, n).forEach(l => state.say(l));
    afterTurn();
  },
  act() {
    if (state.over) return;
    const p = state.player, q = state.quest;
    const nearQuest = Math.abs(p.x - q.x) + Math.abs(p.y - q.y) <= 1;
    if (!q.done && nearQuest && q.kind === 'relic') {
      state.say(`You lift ${q.name} from its resting place. It is heavier than it looks.`);
      state.completeQuest();
    } else if (!q.done && nearQuest && q.kind === 'curse') {
      state.say(`You speak "${q.word}". The shrine bell cracks, then sings once, clean.`);
      state.completeQuest();
    } else if (!q.done && q.kind === 'beast') {
      state.say(`No words for this one: wound ${q.name} 3 times (${q.wounds}/3 so far).`);
    } else state.say(state.changed ? 'Home is region 1, the trailhead >.' : q.objective);
    afterTurn();
  },
  restart() {
    const next = (state.seed + 1) % 100000;
    location.search = `?seed=${next}`;
  },
};
bindKeys(game);

// ---- Screenshot scenes: real states of the real game, staged deterministically. ----
function stageShot(name) {
  const p = state.player;
  const give = (...ids) => { for (const g of state.world.gear)
    if (ids.includes(g.id)) { g.taken = true; state.gear.add(g.id); } };
  if (name === 'start') {
    const c = centerOf(REGIONS[2]); p.x = c.x - 3; p.y = c.y;
    state.visited = new Set([1, 2]); state.turn = 9;
    state.say('Region 2/9: Goat Meadow. The ice axe i here gates the Icefall ahead.');
  } else if (name === 'encounter') {
    give('axe');
    const c = centerOf(REGIONS[8]); p.x = c.x - 2; p.y = c.y;
    // Stand on ice-edge ground so choice [4] reads as a real terrain play.
    state.world.grid[p.y][p.x + 1] = '=';
    const wolf = state.beasts.find(b => b.kind === 'wolf' && b.x > 15) || state.beasts[0];
    wolf.x = p.x + 1; wolf.y = p.y - 1; wolf.hp = 5; wolf.intent = 'lunge'; wolf.intentStep = 0;
    p.hp = 11; p.stamina = 4; p.rocks = 2; state.turn = 63;
    state.visited = new Set([1, 2, 3, 6, 5, 4, 7, 8]);
    state.encounter = wolf;
    state.say('A Wolf is on you in Wolf Hollow! Read its intent, then choose 1-4.');
  } else if (name === 'return') {
    give('axe', 'rope', 'cloak', 'lantern');
    state.completeQuest();
    const c = centerOf(REGIONS[5]); p.x = c.x; p.y = c.y;
    p.hp = 9; state.turn = 118;
    state.visited = new Set([1, 2, 3, 6, 5, 4, 7, 8, 9]);
    state.say('RETURN: avalanche % blocks the old road west; the goat-track shortcut runs 4 down to 1.');
  } else if (name === 'end') {
    give('axe', 'rope', 'cloak');
    state.quest.done = true; state.changed = true;
    p.x = state.world.start.x; p.y = state.world.start.y; p.hp = 7; state.turn = 141;
    state.visited = new Set([1, 2, 3, 6, 5, 4, 7, 8, 9]);
    state.over = true; state.won = true;
    state.say('Home. The mountain closes behind you.');
  }
}
if (params.get('shot')) stageShot(params.get('shot'));
refresh();
