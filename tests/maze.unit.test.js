// Deals thousands of Hidden Maze puzzles and checks every one is fair: a
// proper maze, a way out that can always be walked (gates and key included),
// and hints that point the right way. Needs no browser and no database.

(async () => {
  const { deal, hints, initialState, tryMove, isOut, bestRoute } = await import('../js/puzzles/maze.js');

  const failures = [];
  const expect = (ok, message) => { if (!ok && failures.length < 10) failures.push(message); };
  const shape = { 1: [5, false, 0, false], 2: [6, false, 0, false], 3: [7, true, 0, false], 4: [7, false, 3, true], 5: [8, false, 4, true] };
  const STEP = { north: [0, -1, 1], east: [1, 0, 2], south: [0, 1, 4], west: [-1, 0, 8] };
  const BACK = { 1: 4, 2: 8, 4: 1, 8: 2 };
  let longest = { 4: 0, 5: 0 };

  for (let level = 1; level <= 5; level++) {
    const [size, dark, gates, hasKeyOrGates] = shape[level];
    for (let seed = 1; seed <= 1200; seed++) {
      const puzzle = deal(level, seed);
      const where = `level ${level} seed ${seed}`;
      expect(JSON.stringify(deal(level, seed)) === JSON.stringify(puzzle), `${where}: dealt differently the second time`);
      expect(puzzle.size === size && puzzle.dark === dark && puzzle.gates.length === gates, `${where}: size ${puzzle.size}, dark ${puzzle.dark}, ${puzzle.gates.length} gates`);
      expect((level === 5) === !!puzzle.key, `${where}: key ${JSON.stringify(puzzle.key)}`);

      // A proper maze: walls agree from both sides, and every square connects with no loops.
      let passages = 0;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          for (const [dx, dy, bit] of Object.values(STEP)) {
            if (!(puzzle.open[y][x] & bit)) continue;
            const nx = x + dx;
            const ny = y + dy;
            expect(nx >= 0 && ny >= 0 && nx < size && ny < size, `${where}: an opening leads off the edge`);
            if (nx >= 0 && ny >= 0 && nx < size && ny < size) expect(puzzle.open[ny][nx] & BACK[bit], `${where}: a wall is only on one side`);
            passages += 1;
          }
        }
      }
      expect(passages / 2 === size * size - 1, `${where}: ${passages / 2} openings, so it has loops or cut-off parts`);
      const corners = [[0, 0], [size - 1, 0], [0, size - 1], [size - 1, size - 1]];
      expect(corners.some(([x, y]) => puzzle.start.x === x && puzzle.start.y === y), `${where}: the start is not in a corner`);

      // Gates sit on real openings, with a phase of 0 or 1.
      for (const gate of puzzle.gates) {
        const dx = gate.b.x - gate.a.x;
        const dy = gate.b.y - gate.a.y;
        const step = Object.values(STEP).find(([sx, sy]) => sx === dx && sy === dy);
        expect(!!step && (puzzle.open[gate.a.y][gate.a.x] & step[2]) && (gate.phase === 0 || gate.phase === 1), `${where}: a gate is not on an opening`);
      }

      // Walk out by hand: search squares, gate timing and the key together.
      const start = initialState(puzzle);
      const id = (s) => `${s.x},${s.y},${s.moves % 2},${s.key}`;
      const seen = new Set([id(start)]);
      let frontier = [start];
      let steps = 0;
      let out = false;
      while (frontier.length && !out) {
        const next = [];
        for (const here of frontier) {
          if (here.x === puzzle.exit.x && here.y === puzzle.exit.y && (!puzzle.key || here.key)) { out = true; break; }
          for (const [name, [dx, dy, bit]] of [...Object.entries(STEP), ...(puzzle.gates.length ? [['wait', [0, 0, 0]]] : [])]) {
            let moved = { ...here, moves: here.moves + 1 };
            if (name !== 'wait') {
              const nx = here.x + dx;
              const ny = here.y + dy;
              if (!(puzzle.open[here.y][here.x] & bit)) continue;
              const gate = puzzle.gates.find((g) => (g.a.x === here.x && g.a.y === here.y && g.b.x === nx && g.b.y === ny) || (g.b.x === here.x && g.b.y === here.y && g.a.x === nx && g.a.y === ny));
              if (gate && (here.moves + gate.phase) % 2 !== 0) continue;
              moved = { x: nx, y: ny, moves: here.moves + 1, key: here.key || (!!puzzle.key && puzzle.key.x === nx && puzzle.key.y === ny) };
            }
            if (seen.has(id(moved))) continue;
            seen.add(id(moved));
            next.push(moved);
          }
        }
        if (!out) { frontier = next; steps += 1; }
      }
      expect(out, `${where}: there is no way out`);

      // The game's own best route agrees, and walking it gets out.
      const route = bestRoute(puzzle, start);
      expect(route && route.length === steps, `${where}: best route is ${route && route.length} moves, by hand ${steps}`);
      let state = start;
      for (const move of route || []) {
        const result = tryMove(puzzle, state, move);
        expect(result.ok, `${where}: the best route walks into a ${result.why}`);
        if (!result.ok) break;
        state = result.state;
      }
      expect(isOut(puzzle, state), `${where}: walking the best route does not get out`);
      if (level >= 4) longest[level] = Math.max(longest[level], route.length);
      if (hasKeyOrGates && route) expect(route.length >= size * 2, `${where}: only ${route.length} moves`);

      const nudge = hints(puzzle, start)[1];
      expect(route && nudge.includes(route[0] === 'wait' ? 'wait one move' : `next step is ${route[0]}`), `${where}: second hint "${nudge}" disagrees with ${route && route[0]}`);
    }
  }
  expect(longest[4] <= 40 && longest[5] <= 60, `walks run too long: ${JSON.stringify(longest)}`);

  if (failures.length) {
    console.log(`  FAIL  maze deals\n        ${failures.join('\n        ')}`);
    process.exit(1);
  }
  console.log('  ok    6000 maze deals are proper mazes with a way out');
})().catch((error) => { console.error(error); process.exit(1); });
