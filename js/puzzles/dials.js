// Safe Dials.
//   SAFE:  sees the dials, each ringed with symbols in its own order, and (on
//          harder safes) a plate on the door. Turns the dials and opens it.
//   NOTES: sees where each dial must point, described in ways that only make
//          sense together with what the safe holder sees.
// A wrong try costs a life (the dials stay where they are).

import { h } from '../dom.js';
import { seeded, shuffled, sample, pick, whole } from '../game/random.js';
import { PLAIN_SHAPES, symbolTile } from './glyphs.js';

const LEVELS = {
  1: { dials: 3, symbols: 6, kinds: ['is'] },
  2: { dials: 3, symbols: 6, kinds: ['from'] },
  3: { dials: 3, symbols: 8, kinds: ['from', 'same'], plate: true, ifs: 1 },
  // Expert: four dials, and every note depends on the plate on the door.
  4: { dials: 4, symbols: 8, kinds: ['from', 'same'], plate: true, ifs: 4 },
  // Master: as expert, and notes that point across the ring of another dial.
  5: { dials: 4, symbols: 8, kinds: ['from', 'same', 'across'], plate: true, ifs: 4 },
};

export const METALS = ['brass', 'silver'];
const NUMBER = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];

// ---------- Working out where a dial points ----------

// Which symbol a plain note means, given the rings and the symbols already chosen.
// Notes: { kind: 'is', symbol } | { kind: 'from', symbol, steps, way } |
//        { kind: 'same', dial } | { kind: 'across', dial }
function symbolFor(note, puzzle, chosen) {
  const ringOf = (d) => puzzle.rings[d];
  switch (note.kind) {
    case 'is': return note.symbol;
    case 'from': {
      const ring = ringOf(note.ring);
      const n = ring.length;
      const at = ring.indexOf(note.symbol);
      return ring[(at + (note.way === 'clockwise' ? note.steps : -note.steps) + n * 2) % n];
    }
    case 'same': return chosen[note.dial];
    case 'across': {
      const ring = ringOf(note.dial);
      return ring[(ring.indexOf(chosen[note.dial]) + ring.length / 2) % ring.length];
    }
    default: throw new Error(`unknown note ${note.kind}`);
  }
}

export function plateMatches(condition, plate) {
  return condition.kind === 'metal' ? plate.metal === condition.metal : plate.symbol === condition.symbol;
}

// Works out the symbol for every dial from the notes and what the safe shows.
export function solve(puzzle) {
  const chosen = [];
  puzzle.notes.forEach((entry, d) => {
    const note = entry.kind === 'if' ? (plateMatches(entry.when, puzzle.plate) ? entry.then : entry.otherwise) : entry;
    chosen[d] = symbolFor(note, puzzle, chosen);
  });
  return chosen;
}

// ---------- Making a puzzle ----------

function makeNote(rand, kinds, d, puzzle, symbols) {
  const kind = pick(rand, kinds.filter((k) => (k !== 'same' && k !== 'across') || d > 0));
  if (kind === 'is') return { kind, symbol: pick(rand, symbols) };
  if (kind === 'from') return { kind, ring: d, symbol: pick(rand, symbols), steps: 1 + whole(rand, 3), way: pick(rand, ['clockwise', 'anticlockwise']) };
  return { kind, dial: whole(rand, d) };
}

export function deal(level, seed) {
  const rand = seeded(seed);
  const spec = LEVELS[level];
  for (;;) {
    const symbols = sample(rand, PLAIN_SHAPES, spec.symbols);
    const rings = Array.from({ length: spec.dials }, () => shuffled(rand, symbols));
    const plate = spec.plate ? { symbol: pick(rand, symbols), metal: pick(rand, METALS) } : null;
    const puzzle = { level, rings, plate, symbols, notes: [] };
    const ifDials = new Set(sample(rand, Array.from({ length: spec.dials }, (_, i) => i), spec.ifs || 0));

    for (let d = 0; d < spec.dials; d++) {
      const plainNote = () => makeNote(rand, spec.kinds, d, puzzle, symbols);
      if (!ifDials.has(d)) {
        puzzle.notes.push(plainNote());
        continue;
      }
      // "If the plate is brass, … Otherwise, …": the two must lead to different symbols.
      // On the expert safes the notes take turns asking about the metal and the
      // symbol. Half the time the plate matches, so neither answer can be guessed.
      const when = level >= 4 && d % 2 === 0
        ? { kind: 'metal', metal: pick(rand, METALS) }
        : { kind: 'symbol', symbol: rand() < 0.5 ? plate.symbol : pick(rand, symbols.filter((symbol) => symbol !== plate.symbol)) };
      puzzle.notes.push({ kind: 'if', when, then: plainNote(), otherwise: plainNote() });
    }

    // Both halves of every "if" must lead to different symbols, or the plate would not matter.
    const chosen = solve(puzzle);
    const ifsDiffer = puzzle.notes.every((entry, d) => {
      if (entry.kind !== 'if') return true;
      const before = chosen.slice(0, d);
      return symbolFor(entry.then, puzzle, before) !== symbolFor(entry.otherwise, puzzle, before);
    });
    if (!ifsDiffer) continue;

    puzzle.answer = chosen.map((symbol, d) => rings[d].indexOf(symbol));
    // The dials start somewhere other than the answer.
    puzzle.start = puzzle.answer.map((at) => (at + 1 + whole(rand, spec.symbols - 1)) % spec.symbols);
    return puzzle;
  }
}

// Where each dial points, as "2,5,0".
export function initialState(puzzle) {
  return { pos: puzzle.start.join(',') };
}

export const positions = (state, puzzle) => (state && state.pos ? String(state.pos).split(',').map(Number) : puzzle.start.slice());

export function hints(puzzle) {
  const first = {
    1: 'Notes holder: read each note out. Safe holder: turn each dial until that symbol is under the pointer.',
    2: 'Safe holder: clockwise means moving round the ring the way a clock goes, starting from the named symbol.',
    3: 'Safe holder: describe the plate on the door first. Notes holder: it decides whether you follow "Yes" or "No".',
    4: 'Safe holder: say the plate\'s metal and symbol. Then do the dials in order: some notes need the symbol an earlier dial points at.',
    5: '"Across" means directly opposite on that dial\'s ring, halfway round. Safe holder: do the dials in order.',
  }[puzzle.level];
  return [first, `Dial 1 should point at the ${solve(puzzle)[0]}.`];
}

// ---------- Drawing it ----------

const icon = (shape) => {
  const tile = symbolTile({ shape, color: 'cream', flipped: false });
  tile.classList.add('tile--inline');
  return tile;
};

// A note, written out with little pictures of the symbols.
function noteWords(note) {
  switch (note.kind) {
    case 'is': return ['the ', icon(note.symbol), ` ${note.symbol}`];
    case 'from': return [`${note.steps} ${note.steps === 1 ? 'step' : 'steps'} ${note.way} from `, icon(note.symbol), ` ${note.symbol}`];
    case 'same': return [`same symbol as dial ${note.dial + 1}`];
    case 'across': return [`opposite dial ${note.dial + 1}'s symbol, on dial ${note.dial + 1}`];
    default: return [];
  }
}

function conditionWords(when) {
  return when.kind === 'metal' ? [`Plate is ${when.metal}?`] : ['Plate shows ', icon(when.symbol), ` ${when.symbol}?`];
}

// The NOTES half: the dial number on the left, and for notes that depend on
// the plate, the question followed by what to do for yes and for no.
function notesView(puzzle) {
  const lines = puzzle.notes.map((entry, d) => h('li', { class: 'dialnote', 'data-note': JSON.stringify(entry) },
    h('strong', { class: 'dialnote__dial' }, `Dial ${d + 1}`),
    entry.kind === 'if'
      ? h('span', { class: 'dialnote__text' },
        h('span', { class: 'dialnote__ask' }, conditionWords(entry.when)),
        h('span', { class: 'dialnote__branch' }, h('b', null, 'Yes: '), noteWords(entry.then)),
        h('span', { class: 'dialnote__branch' }, h('b', null, 'No: '), noteWords(entry.otherwise)))
      : h('span', { class: 'dialnote__text' }, noteWords(entry)),
  ));
  const el = h('div', { class: 'dials-notes' },
    h('div', { class: 'card dialcard' },
      h('p', { class: 'rulecard__lead dialcard__lead' }, 'Each dial points at the symbol under its pointer. Clockwise is the way a clock goes.'),
      h('ol', { class: 'dialnotes' }, lines),
    ),
  );
  return { el, update() {}, onMiss() {} };
}

// The SAFE half.
function safeView(puzzle, actions) {
  const count = puzzle.rings.length;
  let pos = puzzle.start.slice();
  let busy = false;

  const dials = puzzle.rings.map((ring, d) => {
    const n = ring.length;
    const face = h('div', { class: 'dial__ring' }, ring.map((shape, i) => {
      const spot = h('span', { class: 'dial__symbol', 'data-symbol': shape, 'data-index': i, style: `--turn:${(i * 360) / n}deg` });
      spot.append(icon(shape));
      return spot;
    }));
    const turn = (step) => {
      if (busy) return;
      const next = pos.slice();
      next[d] = (next[d] + step + n) % n;
      actions.setState('pos', next.join(','));
    };
    const el = h('div', { class: 'dial', 'data-dial': d, 'data-ring': ring.join(',') },
      h('div', { class: 'dial__face' }, h('span', { class: 'dial__pointer', 'aria-hidden': 'true' }), face, h('span', { class: 'dial__label' }, d + 1)),
      h('div', { class: 'dial__turns' },
        h('button', { class: 'dial__turn', type: 'button', 'aria-label': `Turn dial ${d + 1} anticlockwise`, onclick: () => turn(1) }, '↺'),
        h('button', { class: 'dial__turn', type: 'button', 'aria-label': `Turn dial ${d + 1} clockwise`, onclick: () => turn(-1) }, '↻'),
      ),
    );
    return { el, face, n, turns: 0 };
  });

  const plate = puzzle.plate
    ? h('div', { class: `plate-door plate-door--${puzzle.plate.metal}`, 'data-metal': puzzle.plate.metal, 'data-symbol': puzzle.plate.symbol, role: 'img', 'aria-label': `A ${puzzle.plate.metal} plate with a ${puzzle.plate.symbol}` }, icon(puzzle.plate.symbol))
    : null;

  const open = h('button', {
    class: 'btn btn--primary',
    type: 'button',
    onclick: () => {
      if (busy) return;
      busy = true;
      const right = pos.every((at, d) => at === puzzle.answer[d]);
      (right ? actions.solve() : actions.miss({ keep: true, note: 'The safe stays shut' })).finally(() => { busy = false; });
    },
  }, 'Open the safe');

  const door = h('div', { class: `safe safe--${count}` }, plate, h('div', { class: 'safe__dials' }, dials.map((dial) => dial.el)));
  const el = h('div', { class: 'safeside' }, door, open);

  return {
    el,
    update(state) {
      const next = positions(state, puzzle);
      dials.forEach((dial, d) => {
        // Turn the shortest way round, so the ring never spins the long way.
        const was = ((pos[d] % dial.n) + dial.n) % dial.n;
        let delta = next[d] - was;
        if (delta > dial.n / 2) delta -= dial.n;
        if (delta < -dial.n / 2) delta += dial.n;
        dial.turns += delta;
        dial.face.style.setProperty('--spin', `${(-dial.turns * 360) / dial.n}deg`);
        dial.el.dataset.points = puzzle.rings[d][next[d]];
      });
      pos = next;
    },
    onMiss() {
      door.classList.remove('is-rattling');
      void door.getBoundingClientRect();
      door.classList.add('is-rattling');
    },
  };
}

// ---------- What the game engine needs to know ----------

export const dials = {
  type: 'dials',
  name: 'Safe Dials',
  roles: ['safe', 'notes'],
  roleNames: { safe: 'SAFE', notes: 'NOTES' },
  roleJobs: {
    safe: 'Describe the dials and the plate, then set them.',
    notes: 'Read the notes. Work out where each dial points.',
  },
  solvedTitle: 'Safe open',
  deal,
  initialState,
  hints,
  // Draws one half only. A phone never draws the half it does not hold.
  mount(role, puzzle, actions) {
    return role === 'safe' ? safeView(puzzle, actions) : notesView(puzzle);
  },
};
