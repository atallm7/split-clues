// The sets of puzzles you can play. Each entry in `puzzles` names a puzzle
// type and a difficulty level; the actual content is dealt fresh every time.
//
//   kind 'practice'  one puzzle type, every level, easiest first
//   kind 'story'     a themed episode mixing the puzzle types. Each puzzle has a
//                    chapter `name` and an `after` line shown once it is solved.

const levels = (type, count) => Array.from({ length: count }, (_, i) => ({ type, level: i + 1 }));

export const EPISODES = {
  together: {
    id: 'together',
    kind: 'story',
    kicker: 'Episode 1',
    title: 'Find Your Way Back',
    blurb: 'A storm split the path, and the locket you share. Six hard clues lead back to each other.',
    length: 'about 35 minutes',
    intro: 'The storm came down fast. When it cleared you were on opposite sides of the valley, each holding half of the same locket. Every clue on the way back is split the same way: half with you, half with the one you are looking for. Talk it through.',
    finale: 'You found each other',
    puzzles: [
      { type: 'codelock', level: 6, name: 'The Garden Gate', after: 'The gate clicks open. Beyond it, the path dips into the marsh.' },
      { type: 'map', level: 5, name: 'The Marsh', after: 'Solid ground at last, and something glinting in the mud: the key to the old signal box.' },
      { type: 'wires', level: 6, name: 'The Signal Box', after: 'The lamp on the hill blinks on. Now each of you can see where the other is.' },
      { type: 'spot', level: 4, name: 'Two Windows', after: 'Same shelf, same view, nearly. You are closer than you thought.' },
      { type: 'draw', level: 3, name: 'A Postcard', after: 'Not a perfect likeness. Worth keeping anyway.' },
      { type: 'codelock', level: 7, name: 'The Last Door', after: 'The last lock gives. Someone is waiting on the other side.' },
    ],
  },
  lighthouse: {
    id: 'lighthouse',
    kind: 'story',
    kicker: 'Episode 2',
    title: 'The Lighthouse',
    blurb: 'The lamp has gone dark and the tide is turning. The hardest clues in the game: relight it together.',
    length: 'about 45 minutes',
    intro: 'The keeper left in a hurry, and the great lamp went out with the last of the daylight. One of you is up in the tower with the notes; the other is down on the rocks with the tools. The boats are still out. Work fast, and keep talking.',
    finale: 'The light is back',
    puzzles: [
      { type: 'spot', level: 5, name: 'The Keeper\'s Desk', after: 'Five things out of place, and one of them is a key. The keeper wanted it found.' },
      { type: 'codelock', level: 7, name: 'The Sea Chest', after: 'Inside the chest: a chart of the rocks, turned the wrong way round.' },
      { type: 'map', level: 6, name: 'Low Tide', after: 'The spare fuses were buried above the waterline, right where the chart said.' },
      { type: 'draw', level: 4, name: 'Signal Flags', after: 'Near enough for the harbour to read. They signal back: hurry.' },
      { type: 'map', level: 7, name: 'Fog on the Rocks', after: 'Two crates dug up blind in the fog: the new lens, and the last part for the lamp.' },
      { type: 'wires', level: 7, name: 'The Great Lamp', after: 'Three panels, every wire right. A hum, a flicker, and then the beam swings out across the water.' },
    ],
  },
  'practice-codelock': {
    id: 'practice-codelock',
    kind: 'practice',
    title: 'Code Lock',
    blurb: 'A lock with symbols on one phone, the key card on the other.',
    puzzles: levels('codelock', 7),
  },
  'practice-wires': {
    id: 'practice-wires',
    kind: 'practice',
    title: 'Color Wires',
    blurb: 'A panel of wires on one phone, the rulebook on the other. Cut the right one.',
    puzzles: levels('wires', 7),
  },
};

EPISODES['practice-map'] = {
  id: 'practice-map',
  kind: 'practice',
  title: 'Map Directions',
  blurb: 'One phone has the map, the other has a marker to move. Find the treasure.',
  puzzles: levels('map', 7),
};

EPISODES['practice-spot'] = {
  id: 'practice-spot',
  kind: 'practice',
  title: 'Spot the Difference',
  blurb: 'Two shelves that look almost the same. Find the things that differ.',
  puzzles: levels('spot', 5),
};

EPISODES['practice-draw'] = {
  id: 'practice-draw',
  kind: 'practice',
  title: 'Describe and Draw',
  blurb: 'One of you describes a picture, the other draws it. Then you compare.',
  puzzles: levels('draw', 4),
};

EPISODES['practice-cipher'] = {
  id: 'practice-cipher',
  kind: 'practice',
  title: 'Cipher Note',
  blurb: 'A coded note on one phone, the way to crack it on the other. Spell the hidden word.',
  puzzles: levels('cipher', 5),
};

EPISODES['practice-maze'] = {
  id: 'practice-maze',
  kind: 'practice',
  title: 'Hidden Maze',
  blurb: 'One of you sees the walls, the other walks the maze blind.',
  puzzles: levels('maze', 5),
};

EPISODES['practice-dials'] = {
  id: 'practice-dials',
  kind: 'practice',
  title: 'Safe Dials',
  blurb: 'Dials ringed with symbols on one phone, the notes that say where they point on the other.',
  puzzles: levels('dials', 5),
};

EPISODES['practice-lights'] = {
  id: 'practice-lights',
  kind: 'practice',
  title: 'Light Pattern',
  blurb: 'Flashing lights on one phone, the buttons on the other. Press them in order.',
  puzzles: levels('lights', 5),
};

// Episode 3 is built from the newer puzzles. (Stories are listed in the order they are added.)
EPISODES.nighttrain = {
  id: 'nighttrain',
  kind: 'story',
  kicker: 'Episode 3',
  title: 'The Night Train',
  blurb: 'Two ends of a night train that splits in two at midnight. Six hard clues, all of the newer kinds.',
  length: 'about 40 minutes',
  intro: 'The night train splits in two at the border, at midnight. You boarded at opposite ends, and every door between the carriages is locked. Each clue on the way to each other is split down the middle, like everything else tonight. Talk fast.',
  finale: 'Together at midnight',
  puzzles: [
    { type: 'cipher', level: 4, name: 'A Telegram', after: 'The telegram is cracked. Somewhere up ahead, the conductor knows you are coming.' },
    { type: 'lights', level: 4, name: 'The Signal Lamp', after: 'The signal turns green, and the train rolls on into the dark.' },
    { type: 'maze', level: 4, name: 'The Baggage Car', after: 'Out between the trunks and the crates, with the gates still clanging behind you.' },
    { type: 'dials', level: 4, name: 'The Conductor\'s Safe', after: 'Inside the safe: the master key for every door on the train.' },
    { type: 'cipher', level: 5, name: 'The Timetable', after: 'The timetable is plain at last: twelve minutes to the border.' },
    { type: 'maze', level: 5, name: 'The Last Carriage', after: 'The last door slides open. It is midnight, and you are on the same side of the train.' },
  ],
};

export const PRACTICE = Object.values(EPISODES).filter((episode) => episode.kind === 'practice');
export const STORIES = Object.values(EPISODES).filter((episode) => episode.kind === 'story');
