// Light Pattern.
//   LIGHTS:  sees a panel of coloured lamps that flash a sequence, with only
//            a few replays on the harder panels.
//   BUTTONS: sees a panel of buttons, and a card saying how it is wired (on
//            harder panels it is mirrored or turned, and some colours mean
//            something different).
// The lights holder calls out each flash; the buttons holder presses in order.
// A wrong press costs a life and starts the sequence again.

import { h } from '../dom.js';
import { seeded, pick, whole } from '../game/random.js';

export const LAMP_COLORS = ['amber', 'rose', 'teal', 'blue'];
const SAY = { amber: 'yellow', rose: 'pink', teal: 'green', blue: 'blue' };

const LEVELS = {
  1: { size: 3, length: 4, colored: true, panel: 'same', plays: 0, speed: 800 },
  2: { size: 3, length: 5, panel: 'same', plays: 0, speed: 700 },
  3: { size: 3, length: 6, panel: 'mirror', plays: 3, speed: 650 },
  // Expert: a bigger panel, turned, and one colour to ignore.
  4: { size: 4, length: 7, panel: 'quarter', rule: 'skip', plays: 3, speed: 560 },
  // Master: upside down, and one colour that means "press the opposite button".
  5: { size: 4, length: 8, panel: 'half', rule: 'opposite', plays: 2, speed: 480 },
};

const PANELS = {
  same: (r, c) => [r, c],
  mirror: (r, c, n) => [r, n - 1 - c],
  quarter: (r, c, n) => [c, n - 1 - r],
  half: (r, c, n) => [n - 1 - r, n - 1 - c],
};

// ---------- Making a puzzle ----------

// The buttons to press, in order, for a puzzle: worked out from the flashes and the card.
export function presses(puzzle) {
  const n = puzzle.size;
  const out = [];
  for (const lamp of puzzle.sequence) {
    const color = puzzle.colors[lamp];
    if (puzzle.rule && puzzle.rule.kind === 'skip' && color === puzzle.rule.color) continue;
    let r = Math.floor(lamp / n);
    let c = lamp % n;
    if (puzzle.rule && puzzle.rule.kind === 'opposite' && color === puzzle.rule.color) [r, c] = [n - 1 - r, n - 1 - c];
    const [br, bc] = PANELS[puzzle.panel](r, c, n);
    out.push(br * n + bc);
  }
  return out;
}

export function deal(level, seed) {
  const rand = seeded(seed);
  const spec = LEVELS[level];
  const n = spec.size;
  for (;;) {
    // Every colour appears on the panel, more than once on the big ones.
    const colors = Array.from({ length: n * n }, (_, i) => LAMP_COLORS[i % LAMP_COLORS.length]);
    for (let i = colors.length - 1; i > 0; i--) {
      const j = whole(rand, i + 1);
      [colors[i], colors[j]] = [colors[j], colors[i]];
    }
    const sequence = [];
    while (sequence.length < spec.length) {
      const lamp = whole(rand, n * n);
      if (lamp !== sequence[sequence.length - 1]) sequence.push(lamp);
    }
    const rule = spec.rule ? { kind: spec.rule, color: pick(rand, LAMP_COLORS) } : null;
    const puzzle = { level, size: n, colors, sequence, panel: spec.panel, rule, colored: !!spec.colored, plays: spec.plays, speed: spec.speed };
    // The special colour must actually flash (once or twice), and leave enough to press.
    if (rule) {
      const special = sequence.filter((lamp) => colors[lamp] === rule.color).length;
      if (special < 1 || special > 2) continue;
    }
    puzzle.answer = presses(puzzle);
    if (puzzle.answer.length < 4) continue;
    return puzzle;
  }
}

// pressed: the buttons pressed so far, right ones only ("3,7"). plays: how many times the lights were played.
export function initialState() {
  return { pressed: '', plays: 0 };
}

const pressedList = (state) => (state && state.pressed ? String(state.pressed).split(',').map(Number) : []);

function placeName(index, n) {
  const rows = n === 3 ? ['top', 'middle', 'bottom'] : ['top', 'second', 'third', 'bottom'];
  const cols = n === 3 ? ['left', 'middle', 'right'] : ['left', 'second from left', 'second from right', 'right'];
  return `${rows[Math.floor(index / n)]} row, ${cols[index % n]}`;
}

export function hints(puzzle) {
  const first = {
    1: 'Lights holder: play the lights and call out each one as it flashes, by its row and its place in the row.',
    2: 'Lights holder: play the lights and call out each one as it flashes, by its row and its place in the row.',
    3: 'Buttons holder: your panel is a mirror image. Whatever side a light is on, your button is on the other side.',
    4: 'Lights holder: say the colour of every flash as well as its place. Buttons holder: turn each place a quarter turn before you press.',
    5: 'Lights holder: say the colour of every flash. Buttons holder: your panel is upside down, and one colour means the opposite button.',
  }[puzzle.level];
  return [first, `The first button to press is the ${placeName(puzzle.answer[0], puzzle.size)} on the buttons panel.`];
}

// ---------- Drawing it ----------

// The LIGHTS half.
function lightsView(puzzle, actions) {
  const n = puzzle.size;
  let plays = 0;
  let playing = false;
  let timers = [];

  const lamps = puzzle.colors.map((color, i) => h('span', {
    class: `lamp-cell lamp-cell--${color}`,
    'data-index': i,
    'data-color': color,
    'aria-label': `${SAY[color]} lamp, ${placeName(i, n)}`,
  }));
  const panel = h('div', { class: 'lamps', style: `--n:${n}`, 'data-sequence': puzzle.sequence.join(',') }, lamps);
  const progress = h('p', { class: 'mirror__label' });
  const play = h('button', {
    class: 'btn btn--primary',
    type: 'button',
    onclick: () => {
      if (playing || (puzzle.plays && plays >= puzzle.plays)) return;
      actions.setState('plays', plays + 1);
      run();
    },
  });

  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    lamps.forEach((lamp) => lamp.classList.remove('is-lit'));
    playing = false;
  }

  // Flashes the sequence once: each lamp lights up in turn, with a short gap between.
  function run() {
    stop();
    playing = true;
    describe();
    const gap = Math.round(puzzle.speed * 0.4);
    let at = 500;
    puzzle.sequence.forEach((lamp) => {
      timers.push(setTimeout(() => lamps[lamp].classList.add('is-lit'), at));
      timers.push(setTimeout(() => lamps[lamp].classList.remove('is-lit'), at + puzzle.speed));
      at += puzzle.speed + gap;
    });
    timers.push(setTimeout(() => { playing = false; describe(); }, at));
  }

  function describe() {
    const left = puzzle.plays ? puzzle.plays - plays : Infinity;
    play.disabled = playing || left <= 0;
    if (playing) play.textContent = 'Watch…';
    else if (left <= 0) play.textContent = 'No plays left';
    else play.textContent = puzzle.plays ? `Play the lights (${left} ${left === 1 ? 'play' : 'plays'} left)` : 'Play the lights';
  }

  const el = h('div', { class: 'lightside' },
    h('div', { class: 'card lamp-card' }, panel),
    progress,
    play,
  );
  return {
    el,
    update(state) {
      plays = state.plays || 0;
      progress.textContent = `Pressed so far: ${pressedList(state).length} of ${puzzle.answer.length}`;
      describe();
    },
    onMiss() {},
    destroy: stop,
  };
}

// The BUTTONS half.
function buttonsView(puzzle, actions) {
  const n = puzzle.size;
  let pressed = [];
  let plays = 0;
  let busy = false;

  const press = (index, button) => {
    if (busy) return;
    if (puzzle.answer[pressed.length] !== index) {
      busy = true;
      return actions.miss({ state: { pressed: '', plays }, note: 'Wrong button. Start the sequence again' }).finally(() => { busy = false; });
    }
    button.classList.remove('is-pressed');
    void button.getBoundingClientRect();
    button.classList.add('is-pressed');
    const next = [...pressed, index];
    if (next.length === puzzle.answer.length) {
      busy = true;
      return actions.setState('pressed', next.join(',')).then(() => actions.solve()).finally(() => { busy = false; });
    }
    actions.setState('pressed', next.join(','));
  };

  const buttons = Array.from({ length: n * n }, (_, i) => {
    const r = Math.floor(i / n);
    const c = i % n;
    const button = h('button', {
      class: `press${puzzle.colored ? ` press--${puzzle.colors[i]}` : ''}`,
      type: 'button',
      'data-index': i,
      'aria-label': `Button ${r + 1},${c + 1}`,
      onclick: () => press(i, button),
    });
    return button;
  });

  const card = [];
  if (puzzle.panel === 'same') card.push(h('p', null, 'Your buttons sit in the same places as the lights. Press them in the order they flash.'));
  if (puzzle.panel === 'mirror') card.push(h('p', null, h('strong', null, 'Your panel is a mirror image: '), 'left and right are swapped. A light on the left means a button on the right.'));
  if (puzzle.panel === 'quarter') card.push(h('p', null, h('strong', null, 'Your panel is turned a quarter turn clockwise: '), 'the lights\' top row is your right-hand column, read from the top.'));
  if (puzzle.panel === 'half') card.push(h('p', null, h('strong', null, 'Your panel is upside down: '), 'top is bottom, and left is right.'));
  if (puzzle.rule && puzzle.rule.kind === 'skip') {
    card.push(h('p', null, h('span', { class: `chip chip--${puzzle.rule.color}` }, SAY[puzzle.rule.color]), h('strong', null, ' flashes: '), 'press nothing.'));
  }
  if (puzzle.rule && puzzle.rule.kind === 'opposite') {
    card.push(h('p', null, h('span', { class: `chip chip--${puzzle.rule.color}` }, SAY[puzzle.rule.color]), h('strong', null, ' flashes: '), 'press the button directly opposite, through the middle of the panel.'));
  }
  const progress = h('p', { class: 'mirror__label' });

  const el = h('div', { class: 'lightside' },
    h('div', {
      class: 'card wiring',
      'data-panel': puzzle.panel,
      'data-rule': puzzle.rule ? puzzle.rule.kind : null,
      'data-rule-color': puzzle.rule ? puzzle.rule.color : null,
    }, card),
    h('div', { class: 'presses', style: `--n:${n}` }, buttons),
    progress,
  );
  return {
    el,
    update(state) {
      pressed = pressedList(state);
      plays = state.plays || 0;
      progress.textContent = `Pressed so far: ${pressed.length} of ${puzzle.answer.length}`;
    },
    onMiss() {
      el.classList.remove('is-rattling');
      void el.getBoundingClientRect();
      el.classList.add('is-rattling');
    },
  };
}

// ---------- What the game engine needs to know ----------

export const lights = {
  type: 'lights',
  name: 'Light Pattern',
  roles: ['lights', 'buttons'],
  roleNames: { lights: 'LIGHTS', buttons: 'BUTTONS' },
  roleJobs: {
    lights: 'Play the lights and call out every flash.',
    buttons: 'Press the buttons in the right order.',
  },
  solvedTitle: 'Powered up',
  deal,
  initialState,
  hints,
  // Draws one half only. A phone never draws the half it does not hold.
  mount(role, puzzle, actions) {
    return role === 'lights' ? lightsView(puzzle, actions) : buttonsView(puzzle, actions);
  },
};
