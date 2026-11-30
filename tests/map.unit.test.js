// Deals thousands of Map Directions puzzles and checks every one is fair:
// each cross can be walked to without touching a bog, nothing overlaps, and
// by lantern light there is something to see at the start.
// Needs no browser and no database.

(async () => {
  const { deal, hints, initialState, turned, nextTreasure, LANDMARKS } = await import('../js/puzzles/map.js');

  const failures = [];
  const expect = (ok, message) => { if (!ok && failures.length < 10) failures.push(message); };
  // size, landmarks, bogs, turned, lantern, crosses
  const shape = {
    1: [5, 5, 0, false, false, 1], 2: [6, 6, 5, false, false, 1], 3: [6, 6, 5, true, false, 1], 4: [6, 8, 4, false, true, 1],
    5: [7, 9, 9, true, false, 1], 6: [7, 10, 7, true, true, 1], 7: [8, 12, 11, true, true, 2],
  };
  const turnsSeen = new Set();
  const key = (cell) => `${cell.x},${cell.y}`;

  // Walk it by hand: flood out from `from`, never entering a bog.
  function reachableByHand(puzzle, from, to) {
    const blocked = new Set(puzzle.bogs.map(key));
    const reached = new Set([key(from)]);
    let frontier = [from];
    while (frontier.length) {
      const next = [];
      for (const at of frontier) {
        for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
          const cell = { x: at.x + dx, y: at.y + dy };
          if (cell.x < 0 || cell.y < 0 || cell.x >= puzzle.size || cell.y >= puzzle.size || blocked.has(key(cell)) || reached.has(key(cell))) continue;
          reached.add(key(cell));
          next.push(cell);
        }
      }
      frontier = next;
    }
    return reached.has(key(to));
  }

  for (let level = 1; level <= 7; level++) {
    const [size, landmarks, bogs, isTurned, lantern, crosses] = shape[level];
    for (let seed = 1; seed <= 1500; seed++) {
      const puzzle = deal(level, seed);
      const where = `level ${level} seed ${seed}`;
      expect(JSON.stringify(deal(level, seed)) === JSON.stringify(puzzle), `${where}: dealt differently the second time`);
      expect(puzzle.size === size && puzzle.landmarks.length === landmarks && puzzle.bogs.length === bogs, `${where}: wrong size or counts`);
      expect(puzzle.treasures.length === crosses && key(puzzle.treasure) === key(puzzle.treasures[0]), `${where}: ${puzzle.treasures.length} crosses`);

      const everything = [puzzle.start, ...puzzle.treasures, ...puzzle.bogs, ...puzzle.landmarks];
      expect(everything.every((cell) => cell.x >= 0 && cell.y >= 0 && cell.x < size && cell.y < size), `${where}: something is off the map`);
      expect(new Set(everything.map(key)).size === everything.length, `${where}: two things share a square`);
      expect(new Set(puzzle.landmarks.map((item) => item.kind)).size === landmarks, `${where}: two landmarks look the same`);
      expect(puzzle.landmarks.every((item) => LANDMARKS.includes(item.kind)), `${where}: unknown landmark`);

      // Every leg, start to cross 1 to cross 2, is a good walk and can be made without a bog.
      let from = puzzle.start;
      puzzle.treasures.forEach((cross, i) => {
        expect(Math.abs(from.x - cross.x) + Math.abs(from.y - cross.y) >= size - 1, `${where}: cross ${i + 1} is too close`);
        expect(reachableByHand(puzzle, from, cross), `${where}: cross ${i + 1} cannot be reached without a bog`);
        from = cross;
      });

      expect(isTurned === (puzzle.turn >= 1 && puzzle.turn <= 3) && (isTurned || puzzle.turn === 0), `${where}: turn is ${puzzle.turn}`);
      expect(lantern === puzzle.lantern, `${where}: lantern is ${puzzle.lantern}`);
      if (lantern) {
        const near = puzzle.landmarks.filter((item) => Math.abs(item.x - puzzle.start.x) <= 1 && Math.abs(item.y - puzzle.start.y) <= 1);
        expect(near.length >= 1, `${where}: nothing to see by lantern at the start`);
      }
      if (isTurned) turnsSeen.add(`${level}:${puzzle.turn}`);

      const state = initialState(puzzle);
      expect(state.x === puzzle.start.x && state.y === puzzle.start.y && state.found === 0, `${where}: the marker does not begin at the start`);
      puzzle.treasures.forEach((cross, i) => {
        const now = { ...state, found: i };
        expect(key(nextTreasure(puzzle, now)) === key(cross), `${where}: cross ${i + 1} is not next after ${i} found`);
        const nudge = hints(puzzle, now)[1];
        expect(nudge.includes(`${cross.x + 1} from the west`) && nudge.includes(`${cross.y + 1} from the north`), `${where}: second hint is wrong for cross ${i + 1}`);
      });
    }
  }
  for (const level of [3, 5, 6, 7]) {
    expect([1, 2, 3].every((turn) => turnsSeen.has(`${level}:${turn}`)), `level ${level} never turns the map one of the three ways`);
  }

  // Turning: four quarter turns come back to where they began, and north moves as the compass says.
  const corner = { x: 1, y: 0 };
  expect(JSON.stringify(turned(corner, 6, 1)) === JSON.stringify({ x: 5, y: 1 }), 'a quarter turn does not move the top row to the right-hand side');
  expect(JSON.stringify(turned(turned(turned(turned(corner, 6, 1), 6, 1), 6, 1), 6, 1)) === JSON.stringify(corner), 'four quarter turns do not come back round');
  expect(JSON.stringify(turned(corner, 6, 2)) === JSON.stringify(turned(turned(corner, 6, 1), 6, 1)), 'two quarter turns disagree with a half turn');

  if (failures.length) {
    console.log(`  FAIL  map deals\n        ${failures.join('\n        ')}`);
    process.exit(1);
  }
  console.log('  ok    10500 map deals are all fair and solvable');
})().catch((error) => { console.error(error); process.exit(1); });
