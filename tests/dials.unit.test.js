// Deals thousands of Safe Dials puzzles and checks every one is fair: the
// notes, read together with what the safe shows, give exactly one setting.
// Needs no browser and no database.

(async () => {
  const { deal, hints } = await import('../js/puzzles/dials.js');

  const failures = [];
  const expect = (ok, message) => { if (!ok && failures.length < 10) failures.push(message); };
  const shape = { 1: [3, 6, 0], 2: [3, 6, 0], 3: [3, 8, 1], 4: [4, 8, 4], 5: [4, 8, 4] };
  const kindsSeen = new Set();

  // Worked out by hand: which symbol a plain note means.
  function meaning(note, puzzle, chosen) {
    if (note.kind === 'is') return note.symbol;
    if (note.kind === 'from') {
      const ring = puzzle.rings[note.ring];
      const step = note.way === 'clockwise' ? note.steps : ring.length - note.steps;
      return ring[(ring.indexOf(note.symbol) + step) % ring.length];
    }
    if (note.kind === 'same') return chosen[note.dial];
    if (note.kind === 'across') {
      const ring = puzzle.rings[note.dial];
      return ring[(ring.indexOf(chosen[note.dial]) + ring.length / 2) % ring.length];
    }
    throw new Error(`unknown note ${note.kind}`);
  }
  const matches = (when, plate) => (when.kind === 'metal' ? plate.metal === when.metal : plate.symbol === when.symbol);

  for (let level = 1; level <= 5; level++) {
    const [dials, symbols, ifs] = shape[level];
    for (let seed = 1; seed <= 2000; seed++) {
      const puzzle = deal(level, seed);
      const where = `level ${level} seed ${seed}`;
      expect(JSON.stringify(deal(level, seed)) === JSON.stringify(puzzle), `${where}: dealt differently the second time`);
      expect(puzzle.rings.length === dials && puzzle.rings.every((ring) => ring.length === symbols), `${where}: wrong number of dials or symbols`);
      const set = [...puzzle.rings[0]].sort().join();
      expect(puzzle.rings.every((ring) => [...ring].sort().join() === set && new Set(ring).size === symbols), `${where}: the dials do not share one set of symbols`);
      expect((ifs > 0) === !!puzzle.plate, `${where}: plate ${JSON.stringify(puzzle.plate)}`);
      expect(puzzle.notes.filter((note) => note.kind === 'if').length === ifs, `${where}: ${puzzle.notes.filter((note) => note.kind === 'if').length} notes depend on the plate`);

      const chosen = [];
      puzzle.notes.forEach((entry, d) => {
        const notes = entry.kind === 'if' ? [entry.then, entry.otherwise] : [entry];
        for (const note of notes) {
          kindsSeen.add(`${level}:${note.kind}`);
          if (note.kind === 'same' || note.kind === 'across') expect(note.dial < d, `${where}: dial ${d + 1} depends on a later dial`);
          if (note.kind === 'from') expect(note.ring === d && note.steps >= 1 && note.steps <= 3, `${where}: a "from" note on the wrong ring`);
        }
        if (entry.kind === 'if') {
          expect(meaning(entry.then, puzzle, chosen) !== meaning(entry.otherwise, puzzle, chosen), `${where}: both halves of dial ${d + 1}'s note agree`);
          chosen[d] = meaning(matches(entry.when, puzzle.plate) ? entry.then : entry.otherwise, puzzle, chosen);
        } else {
          chosen[d] = meaning(entry, puzzle, chosen);
        }
      });
      const answer = chosen.map((symbol, d) => puzzle.rings[d].indexOf(symbol));
      expect(JSON.stringify(answer) === JSON.stringify(puzzle.answer), `${where}: notes give ${answer}, the safe wants ${puzzle.answer}`);
      expect(puzzle.start.every((at, d) => at !== puzzle.answer[d] && at >= 0 && at < symbols), `${where}: a dial starts on its answer`);

      const nudge = hints(puzzle)[1];
      expect(nudge === `Dial 1 should point at the ${chosen[0]}.`, `${where}: second hint is "${nudge}"`);
    }
  }
  for (const key of ['1:is', '2:from', '3:from', '3:same', '4:same', '5:across']) expect(kindsSeen.has(key), `never saw ${key}`);

  if (failures.length) {
    console.log(`  FAIL  dials deals\n        ${failures.join('\n        ')}`);
    process.exit(1);
  }
  console.log('  ok    10000 dials deals each have one right setting');
})().catch((error) => { console.error(error); process.exit(1); });
