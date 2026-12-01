// Deals thousands of Light Pattern puzzles and checks every one is fair: the
// buttons to press follow from the flashes and the wiring card alone.
// Needs no browser and no database.

(async () => {
  const { deal, hints, LAMP_COLORS } = await import('../js/puzzles/lights.js');

  const failures = [];
  const expect = (ok, message) => { if (!ok && failures.length < 10) failures.push(message); };
  // size, flashes, panel, rule, plays
  const shape = { 1: [3, 4, 'same', null, 0], 2: [3, 5, 'same', null, 0], 3: [3, 6, 'mirror', null, 3], 4: [4, 7, 'quarter', 'skip', 3], 5: [4, 8, 'half', 'opposite', 2] };
  const rowNames = { 3: ['top', 'middle', 'bottom'], 4: ['top', 'second', 'third', 'bottom'] };
  const colNames = { 3: ['left', 'middle', 'right'], 4: ['left', 'second from left', 'second from right', 'right'] };

  for (let level = 1; level <= 5; level++) {
    const [n, flashes, panel, rule, plays] = shape[level];
    for (let seed = 1; seed <= 2000; seed++) {
      const puzzle = deal(level, seed);
      const where = `level ${level} seed ${seed}`;
      expect(JSON.stringify(deal(level, seed)) === JSON.stringify(puzzle), `${where}: dealt differently the second time`);
      expect(puzzle.size === n && puzzle.colors.length === n * n && puzzle.panel === panel && puzzle.plays === plays, `${where}: wrong panel`);
      expect(LAMP_COLORS.every((color) => puzzle.colors.includes(color)), `${where}: a colour is missing from the lamps`);
      expect(puzzle.sequence.length === flashes && puzzle.sequence.every((lamp, i) => lamp >= 0 && lamp < n * n && lamp !== puzzle.sequence[i - 1]), `${where}: bad sequence ${puzzle.sequence}`);
      expect((puzzle.rule ? puzzle.rule.kind : null) === rule, `${where}: rule ${JSON.stringify(puzzle.rule)}`);
      expect(puzzle.colored === (level === 1), `${where}: coloured buttons on level ${level}`);

      // By hand: each flash, through the card's rules, to a button.
      const want = [];
      for (const lamp of puzzle.sequence) {
        let r = Math.floor(lamp / n);
        let c = lamp % n;
        const color = puzzle.colors[lamp];
        if (rule === 'skip' && color === puzzle.rule.color) continue;
        if (rule === 'opposite' && color === puzzle.rule.color) { r = n - 1 - r; c = n - 1 - c; }
        if (panel === 'mirror') c = n - 1 - c;
        if (panel === 'quarter') [r, c] = [c, n - 1 - r];
        if (panel === 'half') { r = n - 1 - r; c = n - 1 - c; }
        want.push(r * n + c);
      }
      expect(JSON.stringify(want) === JSON.stringify(puzzle.answer), `${where}: by hand ${want}, the game wants ${puzzle.answer}`);
      expect(want.length >= 4, `${where}: only ${want.length} presses`);
      if (rule) {
        const special = puzzle.sequence.filter((lamp) => puzzle.colors[lamp] === puzzle.rule.color).length;
        expect(special >= 1 && special <= 2, `${where}: the special colour flashes ${special} times`);
      }

      const first = puzzle.answer[0];
      const nudge = hints(puzzle)[1];
      expect(nudge.includes(`${rowNames[n][Math.floor(first / n)]} row, ${colNames[n][first % n]}`), `${where}: second hint "${nudge}" names the wrong button`);
    }
  }

  if (failures.length) {
    console.log(`  FAIL  lights deals\n        ${failures.join('\n        ')}`);
    process.exit(1);
  }
  console.log('  ok    10000 lights deals follow from the flashes and the card');
})().catch((error) => { console.error(error); process.exit(1); });
