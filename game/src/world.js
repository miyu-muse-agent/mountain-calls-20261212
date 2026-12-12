// world.js — builds the seeded mountain pass: nine named regions in a 3x3 snake,
// carved rooms, linking corridors, themed danger terrain, gear, landmarks, beasts.
//
//   7 Sunken Shrine   8 Wolf Hollow     9 Summit Cairn
//   4 Lantern Cave    5 Storm Ridge     6 Chasm Bridge
//   1 Trailhead Pines 2 Goat Meadow     3 Icefall
// The only road winds 1-2-3-6-5-4-7-8-9, so the way home crosses your own tracks.
import { ri, pick, chance } from './rng.js';

export const W = 45, H = 24;                 // map tiles
export const RW = 15, RH = 8;                // one region is 15x8 tiles
export const REGIONS = [
  null,
  { n: 1, name: 'Trailhead Pines', col: 0, row: 2, floor: ',', wall: '^', note: 'the way home' },
  { n: 2, name: 'Goat Meadow',     col: 1, row: 2, floor: ',', wall: '^', note: 'goats watch you' },
  { n: 3, name: 'Icefall',         col: 2, row: 2, floor: '.', wall: '#', note: '= ice: slippery!' },
  { n: 4, name: 'Lantern Cave',    col: 0, row: 1, floor: '.', wall: '#', note: 'dark without a lantern' },
  { n: 5, name: 'Storm Ridge',     col: 1, row: 1, floor: '.', wall: '^', note: '* storm bites bare skin' },
  { n: 6, name: 'Chasm Bridge',    col: 2, row: 1, floor: '.', wall: '#', note: '~ chasm: rope or ledge' },
  { n: 7, name: 'Sunken Shrine',   col: 0, row: 0, floor: '.', wall: '#', note: 'old bells, older curse' },
  { n: 8, name: 'Wolf Hollow',     col: 1, row: 0, floor: ',', wall: '^', note: 'brush " hides you' },
  { n: 9, name: 'Summit Cairn',    col: 2, row: 0, floor: '.', wall: '^', note: 'the top of the pass' },
];
export const ROAD = [1, 2, 3, 6, 5, 4, 7, 8, 9]; // the winding order you must walk

export const regionAt = (x, y) => {
  const col = Math.min(2, Math.floor(x / RW)), row = Math.min(2, Math.floor(y / RH));
  return REGIONS.find(r => r && r.col === col && r.row === row);
};
export const centerOf = r => ({ x: r.col * RW + 7, y: r.row * RH + 4 });

// Tiles you may stand on. '~' chasm and '%' rubble are handled by gear / the changed pass.
export const WALKABLE = new Set(['.', ',', '=', '*', '+', '"', '-', '>', '!', '~']);
export const isWall = ch => ch === '#' || ch === '^' || ch === 'T' || ch === '%';

const GEAR_DEFS = [
  { id: 'axe',     glyph: 'i', name: 'ice axe',    region: 2, helps: 'cross = ice without sliding' },
  { id: 'rope',    glyph: 'r', name: 'rope',       region: 3, helps: 'cross ~ chasm anywhere' },
  { id: 'cloak',   glyph: 'c', name: 'warm cloak', region: 6, helps: '* storm cannot bite you' },
  { id: 'lantern', glyph: 'l', name: 'lantern',    region: 6, helps: 'see in the Lantern Cave' },
];

function carveRoom(g, rng, r) {
  const x0 = r.col * RW + ri(rng, 1, 2), x1 = r.col * RW + ri(rng, 12, 13);
  const y0 = r.row * RH + ri(rng, 1, 2), y1 = r.row * RH + ri(rng, 5, 6);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = r.floor;
  return { x0, x1, y0, y1 };
}

function carveCorridor(g, a, b, record) {
  let { x, y } = a;
  const step = () => { if (g[y][x] === '#' || g[y][x] === '^') g[y][x] = '.'; record.push({ x, y }); };
  step();
  while (x !== b.x) { x += Math.sign(b.x - x); step(); }
  while (y !== b.y) { y += Math.sign(b.y - y); step(); }
}

function scatter(g, rng, r, ch, count, onFloorOnly = true) {
  const placed = [];
  for (let tries = 0; tries < 80 && placed.length < count; tries++) {
    const x = r.col * RW + ri(rng, 1, 13), y = r.row * RH + ri(rng, 1, 6);
    if (onFloorOnly && g[y][x] !== r.floor) continue;
    g[y][x] = ch; placed.push({ x, y });
  }
  return placed;
}

function freeTileIn(g, rng, region, taken) {
  for (let tries = 0; tries < 200; tries++) {
    const x = region.col * RW + ri(rng, 2, 12), y = region.row * RH + ri(rng, 1, 6);
    if (WALKABLE.has(g[y][x]) && g[y][x] !== '~' && !taken.has(x + ',' + y)) return { x, y };
  }
  return centerOf(region);
}

export function buildWorld(rng) {
  const g = Array.from({ length: H }, () => Array(W).fill('#'));
  for (const r of REGIONS.slice(1))
    for (let y = r.row * RH; y < (r.row + 1) * RH; y++)
      for (let x = r.col * RW; x < (r.col + 1) * RW; x++)
        g[y][x] = chance(rng, 0.72) ? r.wall : (r.wall === '^' ? '#' : '^');

  const rooms = {};
  for (const r of REGIONS.slice(1)) rooms[r.n] = carveRoom(g, rng, r);

  // The winding road: corridors between consecutive region centres.
  const links = {}; // "5-4" -> corridor tiles (the avalanche later buries one)
  for (let i = 0; i < ROAD.length - 1; i++) {
    const a = REGIONS[ROAD[i]], b = REGIONS[ROAD[i + 1]], tiles = [];
    carveCorridor(g, centerOf(a), centerOf(b), tiles);
    links[a.n + '-' + b.n] = tiles;
  }

  // Themed danger + shelter, region by region. Gear is always found BEFORE its danger.
  scatter(g, rng, REGIONS[1], 'T', 6); scatter(g, rng, REGIONS[1], '"', 3);
  scatter(g, rng, REGIONS[2], 'T', 4); scatter(g, rng, REGIONS[2], '"', 4);
  scatter(g, rng, REGIONS[3], '=', 16);                       // Icefall ice fields
  scatter(g, rng, REGIONS[5], '*', 15);                       // Storm Ridge
  scatter(g, rng, REGIONS[8], '"', 8); scatter(g, rng, REGIONS[8], 'T', 4);
  scatter(g, rng, REGIONS[9], '=', 8); scatter(g, rng, REGIONS[9], '*', 6);
  scatter(g, rng, REGIONS[7], '"', 3);
  // Chasm: a two-wide gash across region 6, one cracked ledge '-' as the poor way over.
  const c6 = centerOf(REGIONS[6]);
  for (let y = REGIONS[6].row * RH + 1; y < REGIONS[6].row * RH + 7; y++)
    for (const dx of [-1, 0]) if (WALKABLE.has(g[y][c6.x + dx])) g[y][c6.x + dx] = '~';
  g[c6.y - 2][c6.x - 1] = '-'; g[c6.y - 2][c6.x] = '-';
  // The ledge must be reachable from both banks: west bank joins the road west,
  // east bank runs south to where the road from region 3 arrives.
  for (let y = c6.y - 2; y <= c6.y; y++) if (isWall(g[y][c6.x - 2])) g[y][c6.x - 2] = '.';
  for (let y = c6.y - 2; y <= c6.y + 3; y++) if (isWall(g[y][c6.x + 1])) g[y][c6.x + 1] = '.';
  // Campfires heal: one early, one deep.
  for (const n of [2, 7]) { const p = freeTileIn(g, rng, REGIONS[n], new Set()); g[p.y][p.x] = '+'; }

  const taken = new Set();
  const gear = GEAR_DEFS.map(def => {
    const p = freeTileIn(g, rng, REGIONS[def.region], taken);
    taken.add(p.x + ',' + p.y);
    return { ...def, x: p.x, y: p.y, taken: false };
  });

  // Landmarks the clue can name truthfully: shrine bell, summit cairn, hollow den.
  const landmarks = {
    shrine: { ...centerOf(REGIONS[7]), label: 'the sunken shrine bell' },
    cairn:  { ...centerOf(REGIONS[9]), label: 'the summit cairn' },
    den:    { ...centerOf(REGIONS[8]), label: 'the wolf den' },
    ice:    { ...centerOf(REGIONS[3]), label: 'the blue icefall' },
  };
  for (const lm of Object.values(landmarks)) g[lm.y][lm.x] = '!';

  const start = centerOf(REGIONS[1]);
  g[start.y][start.x] = '>';
  // Keep the road's centres walkable whatever the scatter did.
  for (const n of ROAD) { const c = centerOf(REGIONS[n]); if (isWall(g[c.y][c.x])) g[c.y][c.x] = '.'; }
  g[start.y][start.x] = '>';

  // Repair pass: scattered pines must never seal the road. Re-carve every corridor
  // tile that became wall/trees (special terrain like ~ chasm is preserved), then
  // flood-fill from the trailhead and carve an L-path to anything still cut off.
  for (const tiles of Object.values(links))
    for (const t of tiles) if (isWall(g[t.y][t.x])) g[t.y][t.x] = '.';
  const flood = () => {
    const seen = new Set([start.x + ',' + start.y]), stack = [start];
    while (stack.length) {
      const { x, y } = stack.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, ch = g[ny]?.[nx];
        if (ch !== undefined && !isWall(ch) && WALKABLE.has(ch) && !seen.has(nx + ',' + ny)) {
          seen.add(nx + ',' + ny); stack.push({ x: nx, y: ny });
        }
      }
    }
    return seen;
  };
  const targets = [...ROAD.map(n => centerOf(REGIONS[n])), ...gear,
                   ...Object.values(landmarks)];
  for (const t of targets) {
    if (flood().has(t.x + ',' + t.y)) continue;
    let { x, y } = start;
    while (x !== t.x) { x += Math.sign(t.x - x); if (isWall(g[y][x])) g[y][x] = '.'; }
    while (y !== t.y) { y += Math.sign(t.y - y); if (isWall(g[y][x])) g[y][x] = '.'; }
    if (isWall(g[t.y][t.x])) g[t.y][t.x] = '.';
  }
  g[start.y][start.x] = '>';

  const beasts = [
    { kind: 'wolf',   glyph: 'w', region: 2 }, { kind: 'wolf', glyph: 'w', region: 8 },
    { kind: 'bandit', glyph: 'b', region: 5 }, { kind: 'wraith', glyph: 'W', region: 4 },
    { kind: 'wolf',   glyph: 'w', region: 9 }, { kind: 'bandit', glyph: 'b', region: 7 },
  ].map(def => {
    const p = freeTileIn(g, rng, REGIONS[def.region], taken);
    taken.add(p.x + ',' + p.y);
    return { ...def, x: p.x, y: p.y };
  });

  return { grid: g, rooms, links, gear, landmarks, start, beasts };
}

export { pick };
