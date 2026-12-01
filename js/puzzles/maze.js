// Hidden Maze.
//   WALLS:  sees the whole maze from above: walls, the way out, and (on the
//           harder mazes) gates and a key.
//   WALKER: sees an empty grid with their own marker, and moves.
// The walls holder talks the walker out. Walking into a wall or a shut gate
// costs a life (you stay where you are).
//
// Squares are (x, y), x growing east and y growing south; north is up on both phones.

import { h } from '../dom.js';
import { seeded, shuffled, whole, pick } from '../game/random.js';

const LEVELS = {
  1: { size: 5 },
  2: { size: 6 },
  // Expert: the walls holder cannot see where the walker is.
  3: { size: 7, dark: true },
  // Expert: gates open and shut with every move; the walker can wait a move.
  4: { size: 7, gates: 3, longest: 34 },
  // Master: gates, and a key to find before the way out unlocks.
  5: { size: 8, gates: 4, key: true, longest: 48 },
};

const DIRS = { north: [0, -1, 1], east: [1, 0, 2], south: [0, 1, 4], west: [-1, 0, 8] }; // dx, dy, wall bit
const OPPOSITE = { 1: 4, 2: 8, 4: 1, 8: 2 };
const same = (a, b) => a.x === b.x && a.y === b.y;
const edgeKey = (a, b) => [`${a.x},${a.y}`, `${b.x},${b.y}`].sort().join('|');

// ---------- Making a puzzle ----------

// A maze with exactly one way between any two squares. open[y][x] holds the
// directions you can leave that square by, as bits (north 1, east 2, south 4, west 8).
function carve(rand, size) {
  const open = Array.from({ length: size }, () => Array(size).fill(0));
  const seen = new Set(['0,0']);
  const stack = [{ x: 0, y: 0 }];
  while (stack.length) {
    const here = stack[stack.length - 1];
    const ways = shuffled(rand, Object.values(DIRS)).filter(([dx, dy]) => {
      const x = here.x + dx;
      const y = here.y + dy;
      return x >= 0 && y >= 0 && x < size && y < size && !seen.has(`${x},${y}`);
    });
    if (!ways.length) {
      stack.pop();
      continue;
    }
    const [dx, dy, bit] = ways[0];
    const next = { x: here.x + dx, y: here.y + dy };
    open[here.y][here.x] |= bit;
    open[next.y][next.x] |= OPPOSITE[bit];
    seen.add(`${next.x},${next.y}`);
    stack.push(next);
  }
  return open;
}

// Steps from `from` to every square, through open walls.
function distances(open, from) {
  const size = open.length;
  const dist = new Map([[`${from.x},${from.y}`, 0]]);
  const queue = [from];
  while (queue.length) {
    const here = queue.shift();
    for (const [dx, dy, bit] of Object.values(DIRS)) {
      if (!(open[here.y][here.x] & bit)) continue;
      const next = { x: here.x + dx, y: here.y + dy };
      const key = `${next.x},${next.y}`;
      if (next.x < 0 || next.y < 0 || next.x >= size || next.y >= size || dist.has(key)) continue;
      dist.set(key, dist.get(`${here.x},${here.y}`) + 1);
      queue.push(next);
    }
  }
  return dist;
}

// The squares along the only path between two squares.
function pathBetween(open, from, to) {
  const back = distances(open, to);
  const path = [from];
  let here = from;
  while (!same(here, to)) {
    const d = back.get(`${here.x},${here.y}`);
    const [dx, dy] = Object.values(DIRS).find(([ddx, ddy, bit]) => (open[here.y][here.x] & bit) && back.get(`${here.x + ddx},${here.y + ddy}`) === d - 1);
    here = { x: here.x + dx, y: here.y + dy };
    path.push(here);
  }
  return path;
}

export function deal(level, seed) {
  const rand = seeded(seed);
  const spec = LEVELS[level];
  // Long enough to be hard, never so long it drags: deal again if the walk is too long.
  for (;;) {
    const puzzle = dealOnce(rand, level, spec);
    if (!spec.longest || puzzle.walk <= spec.longest) return puzzle;
  }
}

function dealOnce(rand, level, spec) {
  const { size } = spec;
  const open = carve(rand, size);

  const corners = [{ x: 0, y: 0 }, { x: size - 1, y: 0 }, { x: 0, y: size - 1 }, { x: size - 1, y: size - 1 }];
  const start = pick(rand, corners);
  const fromStart = distances(open, start);
  const cells = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) cells.push({ x, y, d: fromStart.get(`${x},${y}`) });

  // The way out is one of the furthest squares from the start.
  const longest = Math.max(...cells.map((cell) => cell.d));
  const exit = pick(rand, cells.filter((cell) => cell.d >= longest - 2 && !same(cell, start)));
  const puzzle = { level, size, open, start: { x: start.x, y: start.y }, exit: { x: exit.x, y: exit.y }, dark: !!spec.dark, gates: [], key: null };

  // The key sits off the way out, a fair walk from the start.
  let route = pathBetween(open, start, exit);
  if (spec.key) {
    const onRoute = new Set(route.map((cell) => `${cell.x},${cell.y}`));
    const choices = cells.filter((cell) => !onRoute.has(`${cell.x},${cell.y}`) && cell.d >= size && cell.d <= size * 2);
    const keyCell = choices.length ? pick(rand, choices) : pick(rand, cells.filter((cell) => !onRoute.has(`${cell.x},${cell.y}`)));
    puzzle.key = { x: keyCell.x, y: keyCell.y };
    route = [...pathBetween(open, start, puzzle.key), ...pathBetween(open, puzzle.key, exit).slice(1)];
  }

  // Gates go on the way you have to walk, so their timing matters. Each one
  // is open on every other move: phase 0 means open when the move count is even.
  if (spec.gates) {
    const steps = [];
    for (let i = 0; i + 1 < route.length; i++) steps.push([route[i], route[i + 1]]);
    const used = new Set();
    for (const [a, b] of shuffled(rand, steps.slice(1))) {
      const key = edgeKey(a, b);
      if (used.has(key)) continue;
      used.add(key);
      puzzle.gates.push({ a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, phase: whole(rand, 2) });
      if (puzzle.gates.length >= spec.gates) break;
    }
  }
  puzzle.walk = route.length - 1; // squares to walk, not counting waits
  return puzzle;
}

// Where the walker is, how many moves have been made (gates follow this), and whether the key is found.
export function initialState(puzzle) {
  return { x: puzzle.start.x, y: puzzle.start.y, moves: 0, key: false };
}

export const gateOpen = (gate, moves) => (moves + gate.phase) % 2 === 0;

function gateBetween(puzzle, a, b) {
  const key = edgeKey(a, b);
  return puzzle.gates.find((gate) => edgeKey(gate.a, gate.b) === key) || null;
}

// What happens if the walker tries `direction` (or 'wait') from `state`:
// { ok: true, state } for a move, or { ok: false, why } for a bump.
export function tryMove(puzzle, state, direction) {
  const moves = state.moves || 0;
  if (direction === 'wait') return { ok: true, state: { ...state, moves: moves + 1 } };
  const [dx, dy, bit] = DIRS[direction];
  const next = { x: state.x + dx, y: state.y + dy };
  if (next.x < 0 || next.y < 0 || next.x >= puzzle.size || next.y >= puzzle.size || !(puzzle.open[state.y][state.x] & bit)) {
    return { ok: false, why: 'wall' };
  }
  const gate = gateBetween(puzzle, state, next);
  if (gate && !gateOpen(gate, moves)) return { ok: false, why: 'gate' };
  const key = state.key || (!!puzzle.key && same(next, puzzle.key));
  return { ok: true, state: { x: next.x, y: next.y, moves: moves + 1, key } };
}

export const isOut = (puzzle, state) => same(state, puzzle.exit) && (!puzzle.key || state.key);

// The quickest way out from `state`, as a list of moves ('north', 'wait', ...).
export function bestRoute(puzzle, state) {
  const start = { x: state.x, y: state.y, moves: state.moves || 0, key: !!state.key };
  const id = (s) => `${s.x},${s.y},${s.moves % 2},${s.key}`;
  const cameFrom = new Map([[id(start), null]]);
  const queue = [start];
  while (queue.length) {
    const here = queue.shift();
    if (isOut(puzzle, here)) {
      const steps = [];
      for (let k = id(here); cameFrom.get(k); k = cameFrom.get(k).from) steps.unshift(cameFrom.get(k).move);
      return steps;
    }
    for (const move of [...Object.keys(DIRS), ...(puzzle.gates.length ? ['wait'] : [])]) {
      const result = tryMove(puzzle, here, move);
      if (!result.ok || cameFrom.has(id(result.state))) continue;
      cameFrom.set(id(result.state), { from: id(here), move });
      queue.push(result.state);
    }
  }
  return null;
}

export function hints(puzzle, state) {
  const first = {
    1: 'Walls holder: trace the whole way out with your finger first, then give one step at a time and wait for "done".',
    2: 'Walls holder: trace the whole way out with your finger first, then give one step at a time and wait for "done".',
    3: 'Walker: say your row and column every few steps (counted from the top left), so your partner can follow you in the dark.',
    4: 'Gates open and shut with every move, waits included. Walls holder: if a gate on your way is shut, tell your partner to wait one move.',
    5: 'Find the key first: the way out stays locked until you have it. Gates open and shut with every move; waiting counts as a move.',
  }[puzzle.level];
  const route = bestRoute(puzzle, state && state.x !== undefined ? state : initialState(puzzle));
  const next = route && route.length ? route[0] : null;
  return [first, next === 'wait' ? 'From where the walker is now, the best move is to wait one move.' : `From where the walker is now, the next step is ${next}.`];
}

// ---------- Drawing it ----------

const FLAG = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M12 35V6" stroke="#6a5c72" stroke-width="3" stroke-linecap="round"/><path d="M12 7H29L24 13 29 19H12Z" fill="#7fcbb8"/></svg>';
const DOOR = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="9" y="5" width="22" height="31" rx="3" fill="#f4b860"/><rect x="13" y="9" width="14" height="23" rx="2" fill="#2a2033"/><circle cx="24" cy="21" r="2" fill="#f4b860"/></svg>';
const KEY = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="13" cy="20" r="7" fill="none" stroke="#e9a23b" stroke-width="4"/><path d="M20 20H35M30 20V26M35 20V25" stroke="#e9a23b" stroke-width="4" stroke-linecap="round"/></svg>';
const LOCK = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M14 18v-5a6 6 0 0 1 12 0v5" fill="none" stroke="#2a2033" stroke-width="3.5"/><rect x="10" y="18" width="20" height="16" rx="3" fill="#c9606a"/></svg>';

function board(puzzle, withWalls) {
  const { size } = puzzle;
  const el = h('div', { class: `maze ${withWalls ? 'maze--walls' : 'maze--blank'}`, style: `--size:${size}` });
  const cells = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const o = puzzle.open[y][x];
      const walls = withWalls ? ['n', 'e', 's', 'w'].filter((side, i) => !(o & [1, 2, 4, 8][i])).map((side) => `wall-${side}`).join(' ') : '';
      const cell = h('span', { class: `maze__cell ${walls}`, 'data-x': x, 'data-y': y, 'data-open': withWalls ? o : null });
      cells.push(cell);
      el.append(cell);
    }
  }
  return { el, at: (x, y) => cells[y * size + x] };
}

function marker(seat) {
  return h('span', { class: `maze__pin maze__pin--${seat}`, 'aria-hidden': 'true' });
}

function placeMarker(pin, at, size) {
  pin.style.left = `${((at.x + 0.5) / size) * 100}%`;
  pin.style.top = `${((at.y + 0.5) / size) * 100}%`;
  pin.dataset.x = at.x;
  pin.dataset.y = at.y;
}

// The WALLS half.
function wallsView(puzzle, actions) {
  const { size } = puzzle;
  const maze = board(puzzle, true);
  maze.at(puzzle.start.x, puzzle.start.y).innerHTML = FLAG;
  const exitCell = maze.at(puzzle.exit.x, puzzle.exit.y);
  exitCell.innerHTML = DOOR;
  exitCell.dataset.kind = 'exit';
  maze.at(puzzle.start.x, puzzle.start.y).dataset.kind = 'start';
  let keyCell = null;
  if (puzzle.key) {
    keyCell = maze.at(puzzle.key.x, puzzle.key.y);
    keyCell.innerHTML = KEY;
    keyCell.dataset.kind = 'key';
    exitCell.insertAdjacentHTML('beforeend', `<span class="maze__lock">${LOCK}</span>`);
  }

  // Each gate is a bar across the gap between two squares.
  const bars = puzzle.gates.map((gate, i) => {
    const vertical = gate.a.y === gate.b.y; // squares side by side: the bar stands up
    const x = Math.max(gate.a.x, gate.b.x);
    const y = Math.max(gate.a.y, gate.b.y);
    const bar = h('span', {
      class: `maze__gate maze__gate--${vertical ? 'v' : 'h'}`,
      'data-gate': i,
      'data-phase': gate.phase,
      'data-a': `${gate.a.x},${gate.a.y}`,
      'data-b': `${gate.b.x},${gate.b.y}`,
      style: vertical
        ? `left:${(x / size) * 100}%; top:${((Math.min(gate.a.y, gate.b.y) + 0.12) / size) * 100}%; height:${(0.76 / size) * 100}%`
        : `top:${(y / size) * 100}%; left:${((Math.min(gate.a.x, gate.b.x) + 0.12) / size) * 100}%; width:${(0.76 / size) * 100}%`,
    });
    maze.el.append(bar);
    return bar;
  });

  const pin = puzzle.dark ? null : marker(actions.seat === 'a' ? 'b' : 'a');
  if (pin) maze.el.append(pin);

  const status = h('p', { class: 'map__key maze__status' });
  const legend = h('p', { class: 'map__key' },
    h('span', { class: 'maze__legend maze__legend--door' }, 'the way out'),
    puzzle.gates.length ? h('span', { class: 'maze__legend maze__legend--gate' }, 'gates: open and shut every move') : null,
    puzzle.dark ? h('span', null, 'Your partner is somewhere in the dark.') : null,
  );

  const el = h('div', { class: 'mazeside' }, h('div', { class: 'mapframe' }, maze.el), status, legend);
  return {
    el,
    update(state) {
      const moves = state.moves || 0;
      bars.forEach((bar, i) => {
        const isOpen = gateOpen(puzzle.gates[i], moves);
        bar.classList.toggle('is-open', isOpen);
        bar.dataset.open = String(isOpen);
      });
      if (keyCell) keyCell.classList.toggle('is-taken', !!state.key);
      const bits = [];
      if (puzzle.gates.length) bits.push(`Move ${moves}`);
      if (puzzle.key) bits.push(state.key ? 'Key found: the way out is unlocked' : 'Key not found yet');
      status.textContent = bits.join(' · ');
      if (pin) placeMarker(pin, { x: state.x ?? puzzle.start.x, y: state.y ?? puzzle.start.y }, size);
    },
    onMiss() {},
  };
}

// The WALKER half.
function walkerView(puzzle, actions) {
  const { size } = puzzle;
  let state = initialState(puzzle);
  let busy = false;
  const maze = board(puzzle, false);
  maze.at(puzzle.start.x, puzzle.start.y).innerHTML = FLAG;
  const pin = marker(actions.seat);
  maze.el.append(pin);

  function bump() {
    maze.el.classList.remove('is-bumped');
    void maze.el.getBoundingClientRect();
    maze.el.classList.add('is-bumped');
  }

  function move(direction) {
    if (busy) return;
    const result = tryMove(puzzle, state, direction);
    if (!result.ok) {
      busy = true;
      bump();
      return actions.miss({ keep: true, note: result.why === 'gate' ? 'A gate was shut' : 'Bumped into a wall' }).finally(() => { busy = false; });
    }
    if (isOut(puzzle, result.state)) {
      busy = true;
      return actions.setState('', result.state).then(() => actions.solve()).finally(() => { busy = false; });
    }
    actions.setState('', result.state);
  }

  const arrow = (direction, letter) => h('button', {
    class: `dpad__key dpad__key--${direction}`,
    type: 'button',
    'aria-label': `Move ${direction}`,
    onclick: () => move(direction),
  }, letter);

  const status = h('p', { class: 'map__key maze__status' });
  const wait = puzzle.gates.length ? h('button', { class: 'btn btn--ghost btn--small', type: 'button', onclick: () => move('wait') }, 'Wait a move') : null;

  const el = h('div', { class: 'compass' },
    h('div', { class: 'mapframe' }, maze.el),
    status,
    h('div', { class: 'seekpad' },
      h('div', { class: 'dpad' }, arrow('north', 'N'), arrow('west', 'W'), h('span', { class: 'dpad__hub', 'aria-hidden': 'true' }), arrow('east', 'E'), arrow('south', 'S')),
      wait,
    ),
  );

  return {
    el,
    update(next) {
      state = { ...initialState(puzzle), ...next };
      placeMarker(pin, state, size);
      const bits = [];
      if (puzzle.gates.length) bits.push(`Move ${state.moves}`);
      if (puzzle.key) bits.push(state.key ? 'You have the key' : 'Find the key first');
      status.textContent = bits.join(' · ') || 'You cannot see the walls. Listen carefully.';
    },
    onMiss: bump,
  };
}

// ---------- What the game engine needs to know ----------

export const maze = {
  type: 'maze',
  name: 'Hidden Maze',
  roles: ['walls', 'walker'],
  roleNames: { walls: 'WALLS', walker: 'WALKER' },
  roleJobs: {
    walls: 'Guide your partner out. They cannot see the walls.',
    walker: 'Move where you are told. A wall costs a life.',
  },
  solvedTitle: 'Out of the maze',
  deal,
  initialState,
  hints,
  // Draws one half only. A phone never draws the half it does not hold.
  mount(role, puzzle, actions) {
    return role === 'walls' ? wallsView(puzzle, actions) : walkerView(puzzle, actions);
  },
};
