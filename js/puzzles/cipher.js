// Cipher Note.
//   NOTE:    sees a coded message (on the harder notes, hidden in a grid of
//            coloured letters, with a stamp in the corner).
//   DECODER: sees how the code works, and types the answer.
// The note holder reads the letters out; the decoder cracks each one and
// spells the hidden word. A wrong word costs a life.

import { h } from '../dom.js';
import { seeded, pick, shuffled, sample, whole } from '../game/random.js';

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const INKS = ['amber', 'rose', 'teal'];

export const WORDS = {
  4: ['MOON', 'STAR', 'HOME', 'KISS', 'ROSE', 'HOPE', 'SONG', 'WISH', 'WARM', 'GLOW', 'NEST', 'SAIL', 'LAKE', 'TIDE', 'RAIN',
    'SNOW', 'LEAF', 'BIRD', 'BEAR', 'CAKE', 'MINT', 'LAMP', 'SOUP', 'FERN', 'WAVE', 'HILL', 'ROAD', 'DOOR', 'GOLD', 'BLUE',
    'PINK', 'SOFT', 'HUGS', 'TRUE', 'DUSK', 'DAWN', 'FIRE', 'KITE', 'BOAT', 'PEAR', 'PLUM', 'SILK', 'WOOL', 'BELL', 'RING',
    'BARN', 'CAVE', 'PALM', 'SAND', 'MILK', 'HONK', 'JAZZ', 'QUIZ', 'YARN', 'VASE', 'OWLS', 'FOXY', 'COZY', 'TOWN', 'MAPS'],
  5: ['HEART', 'SMILE', 'DREAM', 'CLOUD', 'OCEAN', 'BEACH', 'LIGHT', 'NIGHT', 'SWEET', 'HONEY', 'PEACH', 'LEMON', 'MAPLE',
    'CANDY', 'BREAD', 'TOAST', 'CHAIR', 'TABLE', 'PIANO', 'MUSIC', 'DANCE', 'PARTY', 'RIVER', 'STONE', 'FIELD', 'GRASS',
    'TRAIN', 'PLANE', 'TOWER', 'CROWN', 'JEWEL', 'PEARL', 'CORAL', 'QUILT', 'TULIP', 'DAISY', 'LILAC', 'OLIVE', 'MANGO',
    'GRAPE', 'BERRY', 'SUGAR', 'SPICE', 'STORM', 'FROST', 'SHORE', 'CLIFF', 'TRAIL', 'MOOSE', 'OTTER', 'ROBIN', 'EAGLE',
    'WHALE', 'ZEBRA', 'KOALA', 'VOICE', 'LAUGH', 'BRAVE', 'HAPPY', 'CABIN'],
  6: ['GARDEN', 'SUNSET', 'CANDLE', 'PILLOW', 'COFFEE', 'COOKIE', 'BUTTER', 'WINTER', 'SUMMER', 'SPRING', 'FOREST', 'ISLAND',
    'HARBOR', 'BRIDGE', 'CASTLE', 'TICKET', 'POCKET', 'LETTER', 'ROCKET', 'PLANET', 'SILVER', 'GOLDEN', 'PURPLE', 'ORANGE',
    'VELVET', 'COTTON', 'BASKET', 'PICNIC', 'TRAVEL', 'FLOWER', 'MEADOW', 'BREEZE', 'LAGOON', 'CANYON', 'VALLEY', 'MARKET',
    'MUSEUM', 'GUITAR', 'VIOLIN', 'POETRY', 'SKETCH', 'BUTTON', 'MITTEN', 'SCARF', 'JACKET', 'TEAPOT', 'MUFFIN', 'WAFFLE',
    'NOODLE', 'CHERRY', 'BANANA', 'TOMATO', 'PEPPER', 'WALRUS', 'RABBIT', 'KITTEN', 'PUPPY', 'DRAGON', 'WIZARD', 'TREATY',
  ].filter((word) => word.length === 6),
};

const LEVELS = {
  1: { length: 4, method: 'shift', shift: [3, 3] },
  2: { length: 5, method: 'shift', shift: [4, 11] },
  3: { length: 6, method: 'table' },
  // Expert: the word is hidden among coloured letters.
  4: { length: 5, method: 'grid', rows: 4, cols: 4, shift: [2, 6] },
  // Master: the stamp says which colour, and the shift changes letter by letter.
  5: { length: 6, method: 'grid', rows: 4, cols: 5, steps: true, stamp: true },
};

const forward = (letter, n) => ABC[(ABC.indexOf(letter) + n) % 26];
const back = (letter, n) => ABC[(ABC.indexOf(letter) - n + 26 * 2) % 26];

// ---------- Making a puzzle ----------

export function deal(level, seed) {
  const rand = seeded(seed);
  const spec = LEVELS[level];
  const word = pick(rand, WORDS[spec.length]);
  const puzzle = { level, word, method: spec.method };

  if (spec.method === 'shift') {
    puzzle.shift = spec.shift[0] + whole(rand, spec.shift[1] - spec.shift[0] + 1);
    puzzle.coded = [...word].map((letter) => forward(letter, puzzle.shift)).join('');
    return puzzle;
  }

  if (spec.method === 'table') {
    // Every letter stands for a different letter, never itself.
    let mixed;
    do mixed = shuffled(rand, [...ABC]);
    while (mixed.some((letter, i) => letter === ABC[i]));
    const code = Object.fromEntries([...ABC].map((letter, i) => [letter, mixed[i]])); // plain -> coded
    puzzle.table = [...ABC].map((letter) => [code[letter], letter]).sort((a, b) => a[0].localeCompare(b[0])); // coded -> plain
    puzzle.coded = [...word].map((letter) => code[letter]).join('');
    return puzzle;
  }

  // Grid: the word's coded letters sit in squares of one colour, in reading order.
  const cells = spec.rows * spec.cols;
  puzzle.rows = spec.rows;
  puzzle.cols = spec.cols;
  puzzle.ink = pick(rand, INKS);
  if (spec.steps) {
    puzzle.steps = sample(rand, [1, 2, 3, 4, 5, 6], 3);
  } else {
    puzzle.shift = spec.shift[0] + whole(rand, spec.shift[1] - spec.shift[0] + 1);
  }
  const shiftAt = (i) => (puzzle.steps ? puzzle.steps[i % puzzle.steps.length] : puzzle.shift);
  const spots = sample(rand, Array.from({ length: cells }, (_, i) => i), spec.length).sort((a, b) => a - b);
  const others = INKS.filter((ink) => ink !== puzzle.ink);
  puzzle.grid = Array.from({ length: cells }, (_, i) => {
    const at = spots.indexOf(i);
    if (at >= 0) return { letter: forward(word[at], shiftAt(at)), ink: puzzle.ink };
    return { letter: pick(rand, [...ABC]), ink: others[whole(rand, others.length)] };
  });
  puzzle.stamp = !!spec.stamp;
  return puzzle;
}

// What has been typed so far.
export function initialState() {
  return { entry: '' };
}

// The answer worked out from the two halves (used by the tests).
export function decode(puzzle) {
  if (puzzle.method === 'shift') return [...puzzle.coded].map((letter) => back(letter, puzzle.shift)).join('');
  if (puzzle.method === 'table') {
    const plain = Object.fromEntries(puzzle.table);
    return [...puzzle.coded].map((letter) => plain[letter]).join('');
  }
  const letters = puzzle.grid.filter((cell) => cell.ink === puzzle.ink).map((cell) => cell.letter);
  return letters.map((letter, i) => back(letter, puzzle.steps ? puzzle.steps[i % puzzle.steps.length] : puzzle.shift)).join('');
}

export function hints(puzzle) {
  const first = {
    1: 'Note holder: read each letter out. Decoder: count back along the alphabet strip for each one.',
    2: 'Decoder: after A comes Z. Count back on the strip, wrapping round from the start to the end.',
    3: 'Note holder: read each coded letter. Decoder: find it in the table and say the letter it stands for.',
    4: 'Decoder: tell your partner the colour. Note holder: read only those squares, from the top row down, left to right.',
    5: 'Note holder: say the stamp colour first, then read only squares of that colour, in order. Decoder: the shift changes with every letter.',
  }[puzzle.level];
  return [first, `The word starts with ${puzzle.word[0]}.`];
}

// ---------- Drawing it ----------

// The colours as a person would say them.
const INK_WORD = { amber: 'yellow', rose: 'pink', teal: 'green' };
const ink = (name) => h('span', { class: `chip chip--${name}` }, INK_WORD[name]);

function slots(length, className) {
  const boxes = Array.from({ length }, () => h('span', { class: 'slot slot--letter' }));
  const el = h('div', { class: `slots ${className || ''}`, style: `--n:${length}` }, boxes);
  return {
    el,
    show(entry) {
      boxes.forEach((box, i) => {
        box.textContent = entry[i] || '';
        box.classList.toggle('slot--next', i === entry.length);
      });
    },
  };
}

// The NOTE half: the coded message, and what the decoder has typed.
function noteView(puzzle) {
  const typed = slots(puzzle.word.length, 'slots--mirror');
  let message;
  if (puzzle.method === 'shift' || puzzle.method === 'table') {
    message = h('div', { class: 'codeword', style: `--n:${puzzle.coded.length}` },
      [...puzzle.coded].map((letter) => h('span', { class: 'codeword__letter' }, letter)));
  } else {
    message = h('div', { class: 'lettergrid', style: `--cols:${puzzle.cols}` },
      puzzle.grid.map((cell, i) => h('span', {
        class: `lettergrid__cell lettergrid__cell--${cell.ink}`,
        'data-index': i,
        'data-ink': cell.ink,
        'aria-label': `${INK_WORD[cell.ink]} ${cell.letter}`,
      }, cell.letter)));
  }
  const stamp = puzzle.stamp
    ? h('span', { class: `stamp stamp--${puzzle.ink}`, 'data-stamp': puzzle.ink, role: 'img', 'aria-label': `A ${INK_WORD[puzzle.ink]} stamp` })
    : null;

  const el = h('div', { class: 'cipher' },
    h('div', { class: 'card note-paper' },
      h('p', { class: 'note-paper__head' }, puzzle.method === 'grid' ? 'A note, written in a grid' : 'A coded note'),
      stamp,
      message,
    ),
    h('div', { class: 'mirror' }, h('p', { class: 'mirror__label' }, 'Typed by your partner'), typed.el),
  );
  return { el, update(state) { typed.show(state.entry || ''); }, onMiss() {} };
}

function alphabetStrip() {
  return h('div', { class: 'abc', 'aria-label': 'The alphabet' }, [...ABC].map((letter) => h('span', null, letter)));
}

// The DECODER half: how the code works, and a keyboard.
function decoderView(puzzle, actions) {
  const length = puzzle.word.length;
  const entrySlots = slots(length);
  let entry = '';
  let busy = false;

  let rules;
  if (puzzle.method === 'shift') {
    rules = [
      h('p', { class: 'decoder__rule', 'data-shift': puzzle.shift }, h('strong', null, `Shift every letter back by ${puzzle.shift}.`), ' After A comes Z.'),
      alphabetStrip(),
    ];
  } else if (puzzle.method === 'table') {
    rules = [
      h('p', { class: 'decoder__rule' }, 'Each letter on the note stands for another letter:'),
      h('div', { class: 'cipher-table' }, puzzle.table.map(([coded, plain]) => h('span', { class: 'cipher-table__pair', 'data-coded': coded, 'data-plain': plain },
        h('b', null, coded), h('span', { 'aria-hidden': 'true' }, '→'), plain))),
    ];
  } else if (!puzzle.steps) {
    rules = [
      h('p', { class: 'decoder__rule', 'data-ink': puzzle.ink, 'data-shift': puzzle.shift },
        'Read only the ', ink(puzzle.ink), ' squares, left to right, top to bottom. ',
        h('strong', null, `Then shift each letter back by ${puzzle.shift}.`)),
      alphabetStrip(),
    ];
  } else {
    rules = [
      h('p', { class: 'decoder__rule', 'data-steps': puzzle.steps.join(',') },
        h('strong', null, 'Ask what colour the stamp is. '), 'Read only squares of that colour, left to right, top to bottom. ',
        h('strong', null, `Shift the 1st letter back by ${puzzle.steps[0]}, the 2nd by ${puzzle.steps[1]}, the 3rd by ${puzzle.steps[2]}`),
        ', then start again.'),
      alphabetStrip(),
    ];
  }

  const keys = {};
  const press = (label) => {
    if (busy) return;
    if (label === 'back') return actions.setState('entry', entry.slice(0, -1));
    if (label === 'go') {
      if (entry.length < length) return;
      busy = true;
      const attempt = entry === puzzle.word ? actions.solve() : actions.miss({ note: 'That is not the word' });
      return attempt.finally(() => { busy = false; });
    }
    if (entry.length < length) actions.setState('entry', entry + label);
  };
  const key = (label) => {
    const text = { back: '⌫', go: 'Try' }[label] || label;
    keys[label] = h('button', {
      class: `letterkey letterkey--${label.length === 1 ? 'letter' : label}`,
      type: 'button',
      'aria-label': { back: 'Delete', go: 'Try the word' }[label] || label,
      onclick: () => press(label),
    }, text);
    return keys[label];
  };
  const keyboard = h('div', { class: 'letterboard' },
    h('div', { class: 'letterboard__row' }, [...'QWERTYUIOP'].map(key)),
    h('div', { class: 'letterboard__row' }, [...'ASDFGHJKL'].map(key)),
    h('div', { class: 'letterboard__row' }, key('back'), [...'ZXCVBNM'].map(key), key('go')),
  );

  const el = h('div', { class: 'cipher' },
    h('div', { class: 'card decoder' }, rules),
    entrySlots.el,
    keyboard,
  );
  return {
    el,
    update(state) {
      entry = state.entry || '';
      entrySlots.show(entry);
      keys.go.disabled = entry.length < length;
      keys.back.disabled = entry.length === 0;
    },
    onMiss() {
      entrySlots.el.classList.remove('is-nudged');
      void entrySlots.el.getBoundingClientRect();
      entrySlots.el.classList.add('is-nudged');
    },
  };
}

// ---------- What the game engine needs to know ----------

export const cipher = {
  type: 'cipher',
  name: 'Cipher Note',
  roles: ['note', 'decoder'],
  roleNames: { note: 'NOTE', decoder: 'DECODER' },
  roleJobs: {
    note: 'Read the coded letters out loud.',
    decoder: 'Crack the code and type the word.',
  },
  solvedTitle: 'Decoded',
  deal,
  initialState,
  hints,
  // Draws one half only. A phone never draws the half it does not hold.
  mount(role, puzzle, actions) {
    return role === 'note' ? noteView(puzzle) : decoderView(puzzle, actions);
  },
};
