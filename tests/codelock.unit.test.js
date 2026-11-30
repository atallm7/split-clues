// Deals thousands of Code Lock puzzles and checks every one is fair:
// solvable from the two halves, the same on both phones, and never ambiguous.
// Needs no browser and no database.

(async () => {
  const { deal, hints, RULES, codeLength } = await import('../js/puzzles/codelock.js');
  const { symbolId } = await import('../js/puzzles/glyphs.js');

  // Worked out separately from the game's own code, the way a player would.
  const byHand = {
    asRead: (d) => d,
    reverse: (d) => d.map((_, i) => d[d.length - 1 - i]),
    plusOne: (d) => d.map((n) => (n === 9 ? 0 : n + 1)),
    minusOne: (d) => d.map((n) => (n === 0 ? 9 : n - 1)),
    swapEnds: (d) => d.map((n, i) => (i === 0 ? d[d.length - 1] : i === d.length - 1 ? d[0] : n)),
  };

  const failures = [];
  const expect = (ok, message) => { if (!ok && failures.length < 10) failures.push(message); };
  const expectedLegend = { 1: 6, 2: 9, 3: 8, 4: 8, 5: 9, 6: 16, 7: 12 };
  const seenRules = new Set();
  const seenAnswers = new Set();
  const seenBolts = new Set();

  for (let level = 1; level <= 7; level++) {
    for (let seed = 1; seed <= 2500; seed++) {
      const puzzle = deal(level, seed);
      const where = `level ${level} seed ${seed}`;
      const length = codeLength(level);

      expect(JSON.stringify(deal(level, seed)) === JSON.stringify(puzzle), `${where}: dealt differently the second time`);
      expect(new RegExp(`^\\d{${length}}$`).test(puzzle.answer), `${where}: answer is "${puzzle.answer}"`);
      expect(puzzle.legend.length === expectedLegend[level], `${where}: legend has ${puzzle.legend.length} symbols`);

      const ids = puzzle.legend.map((entry) => symbolId(entry.symbol));
      expect(new Set(ids).size === ids.length, `${where}: two legend symbols look the same`);
      const digits = puzzle.legend.map((entry) => entry.digit);
      expect(digits.every((d) => Number.isInteger(d) && d >= 0 && d <= 9), `${where}: a legend number is not a digit`);
      if (puzzle.legend.length <= 10) {
        expect(new Set(digits).size === digits.length, `${where}: two legend symbols share a number`);
      } else {
        // With more symbols than digits, numbers repeat, but never between lookalikes.
        puzzle.legend.forEach((a, i) => puzzle.legend.forEach((b, j) => {
          if (i < j && a.digit === b.digit && a.symbol.shape === b.symbol.shape) {
            expect(a.symbol.color !== b.symbol.color && a.symbol.flipped !== b.symbol.flipped, `${where}: lookalikes share the number ${a.digit}`);
          }
        }));
      }
      if (level >= 6) {
        // Every symbol has a mirror image and a colour twin on the card.
        for (const entry of puzzle.legend) {
          const { shape, color, flipped } = entry.symbol;
          expect(puzzle.legend.some((other) => other.symbol.shape === shape && other.symbol.color === color && other.symbol.flipped !== flipped), `${where}: ${ids[0]} has no mirror image`);
          expect(puzzle.legend.some((other) => other.symbol.shape === shape && other.symbol.color !== color && other.symbol.flipped === flipped), `${where}: ${ids[0]} has no colour twin`);
        }
      }

      const lockIds = puzzle.symbols.map(symbolId);
      expect(lockIds.length === length && new Set(lockIds).size === length, `${where}: the lock does not show ${length} different symbols`);
      expect(lockIds.every((id) => ids.includes(id)), `${where}: the lock shows a symbol that is not on the key card`);

      // Solve it from the two halves alone.
      const plain = lockIds.map((id) => puzzle.legend[ids.indexOf(id)].digit);
      let steps = ['asRead'];
      if (level === 4 || level === 6) {
        steps = puzzle.steps;
        expect(steps.length === 1 && steps[0] !== 'asRead' && !puzzle.lamp && !puzzle.bolts, `${where}: should carry one twist and nothing else`);
        expect(level === 6 || steps[0] !== 'minusOne', `${where}: level 4 uses an expert twist`);
      } else if (level === 5) {
        const colors = puzzle.lampRules.map((entry) => entry.color).sort().join(',');
        expect(colors === 'amber,rose,teal', `${where}: lamp rules cover ${colors}`);
        expect(new Set(puzzle.lampRules.map((entry) => entry.rule)).size === 3, `${where}: two lamp colours share a rule`);
        steps = [puzzle.lampRules.find((entry) => entry.color === puzzle.lamp).rule];
      } else if (level === 7) {
        expect(puzzle.lampRules.length === 3 && puzzle.boltRules.length === 3, `${where}: not three lamp rules and three bolt rules`);
        expect(new Set(puzzle.lampRules.map((entry) => entry.rule)).size === 3 && new Set(puzzle.boltRules.map((entry) => entry.rule)).size === 3, `${where}: a rule repeats`);
        expect(puzzle.lampRules.every((entry) => entry.rule !== 'asRead'), `${where}: a lamp colour means "as they are"`);
        expect([1, 2, 3].includes(puzzle.bolts), `${where}: ${puzzle.bolts} bolts`);
        steps = [puzzle.lampRules.find((entry) => entry.color === puzzle.lamp).rule, puzzle.boltRules.find((entry) => entry.count === puzzle.bolts).rule];
        seenBolts.add(puzzle.bolts);
      } else {
        expect(puzzle.steps.join() === 'asRead' && !puzzle.lamp && !puzzle.lampRules && !puzzle.bolts, `${where}: unexpected twist`);
      }
      expect(steps.every((name) => !!RULES[name]), `${where}: unknown rule in ${steps}`);
      const answer = steps.reduce((d, name) => byHand[name](d), plain).join('');
      expect(answer === puzzle.answer, `${where}: answer ${puzzle.answer} but the halves give ${answer}`);
      if (level === 4 || level >= 6) expect(answer !== plain.join(''), `${where}: the rules change nothing`);

      const nudges = hints(puzzle);
      expect(nudges.length === 2 && nudges[1].includes(` ${puzzle.answer[0]}.`), `${where}: second hint does not give the first number`);

      seenRules.add(`${level}:${steps.join('+')}`);
      seenAnswers.add(puzzle.answer);
    }
  }

  expect(['4:reverse', '4:plusOne', '4:swapEnds'].every((key) => seenRules.has(key)), 'level 4 never used one of its twists');
  expect(['5:asRead', '5:reverse', '5:plusOne', '5:swapEnds'].every((key) => seenRules.has(key)), 'level 5 never used one of its rules');
  expect(['6:reverse', '6:plusOne', '6:minusOne', '6:swapEnds'].every((key) => seenRules.has(key)), 'level 6 never used one of its twists');
  expect([...seenRules].filter((key) => key.startsWith('7:')).length >= 12, 'level 7 uses too few pairs of steps');
  expect(seenBolts.size === 3, 'level 7 never shows one of 1, 2 or 3 bolts');
  expect(seenAnswers.size > 8000, `only ${seenAnswers.size} different answers in 17500 deals`);

  if (failures.length) {
    console.log(`  FAIL  code lock deals\n        ${failures.join('\n        ')}`);
    process.exit(1);
  }
  console.log('  ok    17500 code lock deals are all fair and solvable');
})().catch((error) => { console.error(error); process.exit(1); });
