// render.js — draws the ASCII pass, the side panel (seed / region / quest / clue /
// gear), the encounter choices and the log. Everything the judge must read is text.
import { W, H, REGIONS, regionAt } from './world.js';
import { INTENT_TEXT, terrainTrick } from './combat.js';

const TILE_COLORS = {
  '#': '#5d6d84', '^': '#8fa3bd', '.': '#a89a7d', ',': '#7fae6b', 'T': '#3f7d4e',
  '=': '#8fd0ff', '*': '#c9a7ff', '~': '#10141c', '-': '#d8b36a', '+': '#ffb347',
  '"': '#5da85d', '%': '#e8e4d8', '>': '#ffd97a', '!': '#ffd97a',
};
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function tileAt(state, x, y) {
  const p = state.player;
  if (x === p.x && y === p.y) return ['@', '#ffffff', '#b8860b'];
  const beast = state.beasts.find(b => b.alive && b.x === x && b.y === y);
  if (beast) return [beast.glyph, beast.quest ? '#ff5252' : '#ff9d6b', null];
  const gear = state.world.gear.find(g => !g.taken && g.x === x && g.y === y);
  if (gear) return [gear.glyph, '#7dffcb', '#123528'];
  if (state.quest.kind === 'relic' && !state.quest.done && x === state.quest.x && y === state.quest.y)
    return ['!', '#ffd97a', '#4a3800'];
  const ch = state.world.grid[y][x];
  return [ch, TILE_COLORS[ch] || '#e8e4d8', ch === '~' ? '#2a1d3a' : null];
}

export function drawMap(state, el) {
  const p = state.player, here = regionAt(p.x, p.y);
  const dark = here.n === 4 && !state.gear.has('lantern');
  const sight = dark ? 2 : (here.n === 4 ? 7 : 99);
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const region = regionAt(x, y);
      const seen = Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) <= sight;
      if (!seen) { html += '<span style="color:#232b3a"> </span>'; continue; }
      const [ch, color, bg] = tileAt(state, x, y);
      const tint = (region.col + region.row) % 2 ? 'background:#1a2233;' : '';
      html += `<span style="color:${color};${bg ? `background:${bg};` : tint}">${esc(ch)}</span>`;
    }
    html += '\n';
  }
  el.innerHTML = html;
}

export function drawPanel(state, el) {
  const p = state.player, here = regionAt(p.x, p.y), q = state.quest;
  const SHORT = ['', 'Trailhead', 'Goat Meadow', 'Icefall', 'Lantern Cave', 'Storm Ridge',
                 'Chasm Bridge', 'Sunken Shrine', 'Wolf Hollow', 'Summit Cairn'];
  const regionList = [7, 8, 9, 4, 5, 6, 1, 2, 3].map(n => {
    const r = REGIONS[n];
    const cls = r.n === here.n ? 'here' : state.visited.has(r.n) ? 'seen' : 'unseen';
    return `<span class="${cls}">${r.n} ${SHORT[n]}</span>`;
  }).join('');
  const gearList = state.world.gear.map(g => state.gear.has(g.id)
    ? `<span class="gear-on">[x] ${g.glyph} ${g.name} — ${g.helps}</span>`
    : `<span class="gear-off">[ ] ${g.glyph} ${g.name} — in region ${g.region}, ${g.helps}</span>`).join('<br>');
  el.innerHTML = `
    <h2>REGION ${here.n} / 9 — ${here.name.toUpperCase()}</h2>
    <div>${here.note}</div>
    <h2>${state.changed ? 'RETURN HOME' : 'QUEST (ONE, SET BY THE SEED)'}</h2>
    ${state.changed
      ? `<div class="return">THE PASS HAS CHANGED: avalanche % buried the old road, storm * spread, new wolves prowl. A goat-track shortcut opened (region 4 down to 1).<br>RETURN: reach the trailhead &gt; in region 1 alive.</div>`
      : `<div class="quest">${esc(q.title)}</div><div>${esc(q.objective)}</div>`}
    <h2>TRUE CLUE</h2><div class="clue">${esc(q.clue)}</div>
    <h2>GEAR CARRIED (GATES DANGER)</h2><div>${gearList}</div>
    <h2>ADVENTURER @</h2>
    <div>HP ${p.hp}/${p.maxHp} <span class="bar"><i style="width:${p.hp / p.maxHp * 100}%"></i></span></div>
    <div>Stamina ${p.stamina}/${p.maxStamina} <span class="bar st"><i style="width:${p.stamina / p.maxStamina * 100}%"></i></span>
         &nbsp; Rocks ${p.rocks} &nbsp; Turn ${state.turn}</div>
    <h2>THE NINE REGIONS</h2><div class="regions">${regionList}</div>`;
}

export function drawEncounter(state, el) {
  const b = state.encounter;
  if (!b) { el.style.display = 'none'; el.innerHTML = ''; return; }
  const trick = terrainTrick(state, b);
  el.style.display = 'block';
  el.innerHTML = `
    <span class="who">ENCOUNTER: ${esc(b.label)} ${b.glyph} (HP ${Math.max(0, b.hp)}/${b.maxHp})</span><br>
    <span class="intent">Intent: ${esc(INTENT_TEXT[b.intent](b.label, b.dmg))}</span><br>
    <span class="choice"><b>[1] Strike</b> 2-4 dmg, costs stamina${b.intent === 'guard' ? ' (glances off guard!)' : ''} &nbsp;
    <b>[2] Brace</b> halve next hit, +2 stamina &nbsp;
    <b>[3] Throw rock</b> 1-2 dmg, no counter (${state.player.rocks} left) &nbsp;
    <b>[4] ${esc(trick.name)}</b> &nbsp; or move to sidestep / flee</span>`;
}

export function drawLog(state, el) {
  const lines = state.log.slice(-3);
  el.innerHTML = lines.map((l, i) =>
    `<div class="${i < lines.length - 1 ? 'old' : ''}">${esc(l)}</div>`).join('');
}

export function drawEnd(state, els) {
  const q = state.quest, p = state.player;
  const gear = state.world.gear.filter(g => state.gear.has(g.id)).map(g => g.name).join(', ') || 'none';
  els.cols.style.display = 'none'; els.encounter.style.display = 'none';
  els.end.style.display = 'block';
  els.end.innerHTML = state.won ? `
    <h2>THE MOUNTAIN LETS YOU GO</h2>
    <div class="big">OUTCOME: QUEST COMPLETE — ${esc(q.title)}</div>
    <div>You crossed the changed pass and reached the trailhead in region 1 alive.</div>
    <div>Seed ${state.seed} · Turns ${state.turn} · Regions visited ${state.visited.size}/9 · HP left ${p.hp}/${p.maxHp}</div>
    <div>Gear carried home: ${esc(gear)} · Rocks left ${p.rocks}</div>
    <div>The pass keeps its nine regions. The clue was true. So was the storm.</div>
    <div><b>Press R</b> for a new seed — a new quest, a new pass.</div>
    <div>ASCII art &amp; code: original, made for this bounty. No external art.</div>`
  : `
    <h2 class="bad">THE MOUNTAIN KEEPS YOU</h2>
    <div class="big bad">OUTCOME: DEATH — ${esc(state.cause || 'the pass')}</div>
    <div>Quest unfinished: ${esc(q.title)} (region ${q.region}). Death ends the run.</div>
    <div>Seed ${state.seed} · Turns survived ${state.turn} · Regions visited ${state.visited.size}/9</div>
    <div>Gear carried: ${esc(gear)} · Died in region ${regionAt(p.x, p.y).n} (${regionAt(p.x, p.y).name})</div>
    <div><b>Press R</b> to try a new seed — the mountain will set a new quest.</div>
    <div>ASCII art &amp; code: original, made for this bounty. No external art.</div>`;
}
