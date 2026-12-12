// input.js — keyboard turns only. Arrows / WASD / hjkl move, 1-4 answer an
// encounter, E acts on the quest, . waits, R starts a new seed.
const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};

export function bindKeys(game) {
  window.addEventListener('keydown', ev => {
    const key = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (DIRS[key]) { ev.preventDefault(); game.move(...DIRS[key]); }
    else if (key === '.' || key === ' ') { ev.preventDefault(); game.wait(); }
    else if (key === 'e') game.act();
    else if (key === 'r') game.restart();
    else if (['1', '2', '3', '4'].includes(key)) game.choose(Number(key));
  });
}
