// combat.js — ordinary encounters with a real tactical choice. Every beast telegraphs
// its intent one turn ahead, so Strike / Brace / Throw rock / Use the ground is a
// decision you read, not a dice roll you watch.
import { ri } from './rng.js';

export const BEAST_STATS = {
  wolf:   { hp: 7,  dmg: 3, label: 'Wolf',        moves: ['lunge', 'circle', 'howl'] },
  bandit: { hp: 9,  dmg: 3, label: 'Pass bandit', moves: ['lunge', 'guard', 'circle'] },
  wraith: { hp: 8,  dmg: 4, label: 'Rock wraith', moves: ['guard', 'lunge', 'howl'] },
  beast:  { hp: 14, dmg: 4, label: 'Great beast', moves: ['lunge', 'howl', 'guard'] },
};

export const INTENT_TEXT = {
  lunge:  (b, d) => `${b} will LUNGE next turn (${d + 1} dmg) — brace, sidestep, or kill it first!`,
  circle: b => `${b} is CIRCLING for your back — a strike now lands clean, waiting does not.`,
  howl:   b => `${b} will HOWL next turn (drains stamina, calls trouble) — a thrown rock interrupts it.`,
  guard:  b => `${b} is GUARDING (strikes glance off) — throw a rock or use the ground instead.`,
};

export function spawnBeast(def, id) {
  const s = BEAST_STATS[def.kind];
  return { id, kind: def.kind, glyph: def.glyph, x: def.x, y: def.y,
           hp: s.hp, maxHp: s.hp, dmg: s.dmg, label: def.label || s.label,
           intent: s.moves[0], intentStep: 0, alive: true, quest: !!def.quest };
}

const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// What the ground under / beside you offers as choice [4] right now.
export function terrainTrick(state, beast) {
  const g = state.world.grid, p = state.player;
  const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => g[p.y + dy]?.[p.x + dx]);
  if (near.includes('=')) return { name: 'shove it onto the ice', effect: 'ice' };
  if (near.includes('-') || near.includes('~')) return { name: 'force it toward the ledge', effect: 'ledge' };
  if (near.includes('"')) return { name: 'vanish into the brush', effect: 'brush' };
  if (near.includes('+')) return { name: 'brandish a campfire brand', effect: 'fire' };
  if (state.gear.has('axe')) return { name: 'hook it with the ice axe', effect: 'axe' };
  return { name: 'kick scree in its eyes', effect: 'scree' };
}

// Resolve one of the four encounter choices. Returns log lines; mutates state.
export function encounterChoice(state, beast, choice) {
  const rng = state.rng, p = state.player, log = [];
  let braced = false;
  if (choice === 1) { // Strike
    if (p.stamina < 1) { log.push('Too winded to strike! Brace to breathe.'); return log; }
    p.stamina -= 1;
    let dmg = ri(rng, 2, 4);
    if (beast.intent === 'guard') { dmg = 1; log.push(`Your strike glances off the guarding ${beast.label} (1 dmg).`); }
    else if (beast.intent === 'circle') { dmg += 1; log.push(`Clean hit as it circles! ${beast.label} takes ${dmg}.`); }
    else log.push(`You strike the ${beast.label} for ${dmg}.`);
    hurtBeast(state, beast, dmg, log);
  } else if (choice === 2) { // Brace
    braced = true;
    p.stamina = Math.min(p.maxStamina, p.stamina + 2);
    log.push('You brace behind your pack and breathe (+2 stamina, next hit halved).');
  } else if (choice === 3) { // Throw rock
    if (p.rocks < 1) { log.push('No rocks left! Brace or use the ground.'); return log; }
    p.rocks -= 1;
    const dmg = ri(rng, 1, 2);
    log.push(`Rock thrown: ${beast.label} takes ${dmg}, no counter. (${p.rocks} rocks left)`);
    if (beast.intent === 'howl') { beast.intent = 'circle'; log.push('The rock interrupts its howl!'); }
    hurtBeast(state, beast, dmg, log);
  } else if (choice === 4) { // Use the ground / gear
    const trick = terrainTrick(state, beast);
    if (trick.effect === 'ice' || trick.effect === 'ledge') {
      const dmg = ri(rng, 3, 5);
      log.push(`You ${trick.name}: it crashes down for ${dmg}!`);
      hurtBeast(state, beast, dmg, log);
    } else if (trick.effect === 'brush') {
      log.push('You vanish into the brush. It loses your scent — encounter over.');
      beast.x += beast.x < p.x ? -3 : 3; state.encounter = null; return log;
    } else if (trick.effect === 'fire') {
      log.push('Firebrand waved: it flinches back, burned for 2.');
      hurtBeast(state, beast, 2, log);
    } else if (trick.effect === 'axe') {
      log.push('Ice-axe hook: 2 dmg and it stumbles, losing its lunge.');
      if (beast.intent === 'lunge') beast.intent = 'circle';
      hurtBeast(state, beast, 2, log);
    } else {
      log.push('Scree in its eyes: it shakes its head, intent broken.');
      beast.intent = 'circle';
    }
  }
  if (beast.alive && state.encounter) beastActs(state, beast, braced, log);
  return log;
}

export function hurtBeast(state, beast, dmg, log) {
  beast.hp -= dmg;
  if (beast.quest && state.quest.kind === 'beast' && !state.quest.done) {
    state.quest.wounds += 1;
    log.push(`Quest beast wounded ${state.quest.wounds}/3!`);
    if (state.quest.wounds >= 3) {
      beast.alive = false; state.encounter = null;
      log.push(`${state.quest.name} flees the pass for good!`);
      state.completeQuest();
      return;
    }
  }
  if (beast.hp <= 0) {
    beast.alive = false; state.encounter = null;
    state.player.rocks = Math.min(6, state.player.rocks + 1);
    log.push(`The ${beast.label} is down. You pocket a sharp rock (+1).`);
  }
}

// The beast does the thing it telegraphed, then telegraphs the next.
export function beastActs(state, beast, braced, log) {
  const p = state.player;
  if (dist(p, beast) > 1) { log.push(`The ${beast.label} closes in.`); }
  else if (beast.intent === 'lunge') {
    let dmg = beast.dmg + 1;
    if (braced) { dmg = Math.ceil(dmg / 2); log.push(`Its lunge slams your braced pack: only ${dmg} dmg.`); }
    else log.push(`It lunges! You take ${dmg} dmg.`);
    hurtPlayer(state, dmg, `mauled by a ${beast.label}`, log);
  } else if (beast.intent === 'howl') {
    p.stamina = Math.max(0, p.stamina - 2);
    log.push(`Its howl rattles you (-2 stamina). Something answers, far off...`);
  } else if (beast.intent === 'circle') {
    log.push(`It circles, snapping: 1 dmg.`);
    hurtPlayer(state, 1, `bitten by a ${beast.label}`, log);
  } else {
    log.push(`It holds its guard, watching.`);
  }
  const moves = BEAST_STATS[beast.kind].moves;
  beast.intentStep = (beast.intentStep + 1) % moves.length;
  beast.intent = moves[beast.intentStep];
}

export function hurtPlayer(state, dmg, cause, log) {
  state.player.hp -= dmg;
  if (state.player.hp <= 0) { state.player.hp = 0; state.die(cause); }
  else if (state.player.hp <= 4) log.push('You are badly hurt — find a campfire + to heal.');
}

// Free-roam turn: beasts drift toward you when close, wander when far.
export function beastsMove(state, canStand) {
  const p = state.player;
  for (const b of state.beasts) {
    if (!b.alive || (state.encounter && state.encounter.id === b.id)) continue;
    const d = dist(p, b);
    if (d <= 1) continue;
    let dx = 0, dy = 0;
    if (d <= 6) { dx = Math.sign(p.x - b.x); dy = Math.sign(p.y - b.y);
      if (Math.abs(p.x - b.x) < Math.abs(p.y - b.y)) dx = 0; else dy = 0; }
    else { dx = ri(state.rng, -1, 1); dy = dx ? 0 : ri(state.rng, -1, 1); }
    const nx = b.x + dx, ny = b.y + dy;
    if (canStand(nx, ny) && !(nx === p.x && ny === p.y)) { b.x = nx; b.y = ny; }
  }
}
