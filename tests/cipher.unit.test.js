// Deals thousands of Cipher Note puzzles and checks every one is fair: the
// hidden word can be worked out from the two halves alone, and is a real word.
// Needs no browser and no database.

(async () => {
  const { deal, hints, WORDS } = await import('../js/puzzles/cipher.js');
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const back = (letter, n) => ABC[(((ABC.indexOf(letter) - n) % 26) + 26) % 26];

  const failures = [];
  const expect = (ok, message) => { if (!ok && failures.length < 10) failures.push(message); };
  const lengths = { 1: 4, 2: 5, 3: 6, 4: 5, 5: 6 };
  const methods = { 1: 'shift', 2: 'shift', 3: 'table', 4: 'grid', 5: 'grid' };
  const wordsSeen = new Set();

  for (let level = 1; level <= 5; level++) {
    for (let seed = 1; seed <= 2000; seed++) {
      const puzzle = deal(level, seed);
      const where = `level ${level} seed ${seed}`;
      expect(JSON.stringify(deal(level, seed)) === JSON.stringify(puzzle), `${where}: dealt differently the second time`);
      expect(puzzle.method === methods[level], `${where}: method ${puzzle.method}`);
      expect(puzzle.word.length === lengths[level] && WORDS[lengths[level]].includes(puzzle.word), `${where}: the word ${puzzle.word} is not on the list`);
      wordsSeen.add(puzzle.word);

      // Decode by hand, from what each phone shows.
      let decoded = '';
      if (puzzle.method === 'shift') {
        expect(level === 1 ? puzzle.shift === 3 : puzzle.shift >= 4 && puzzle.shift <= 11, `${where}: shift ${puzzle.shift}`);
        decoded = [...puzzle.coded].map((letter) => back(letter, puzzle.shift)).join('');
      } else if (puzzle.method === 'table') {
        const coded = puzzle.table.map(([c]) => c);
        const plain = puzzle.table.map(([, p]) => p);
        expect(new Set(coded).size === 26 && new Set(plain).size === 26, `${where}: the table is not a full alphabet`);
        expect(puzzle.table.every(([c, p]) => c !== p), `${where}: a letter stands for itself`);
        const lookup = Object.fromEntries(puzzle.table);
        decoded = [...puzzle.coded].map((letter) => lookup[letter]).join('');
      } else {
        expect(puzzle.grid.length === puzzle.rows * puzzle.cols, `${where}: grid has ${puzzle.grid.length} squares`);
        const target = puzzle.grid.filter((cell) => cell.ink === puzzle.ink);
        expect(target.length === puzzle.word.length, `${where}: ${target.length} squares in the colour to read`);
        expect(puzzle.grid.every((cell) => /^[A-Z]$/.test(cell.letter)), `${where}: a square holds no letter`);
        if (level === 5) {
          expect(puzzle.stamp === true && puzzle.steps.length === 3 && new Set(puzzle.steps).size === 3 && puzzle.steps.every((n) => n >= 1 && n <= 6), `${where}: stamp ${puzzle.stamp}, steps ${puzzle.steps}`);
          decoded = target.map((cell, i) => back(cell.letter, puzzle.steps[i % 3])).join('');
        } else {
          expect(!puzzle.stamp && puzzle.shift >= 2 && puzzle.shift <= 6, `${where}: stamp ${puzzle.stamp}, shift ${puzzle.shift}`);
          decoded = target.map((cell) => back(cell.letter, puzzle.shift)).join('');
        }
      }
      expect(decoded === puzzle.word, `${where}: the halves spell ${decoded}, not ${puzzle.word}`);
      if (puzzle.coded) expect(puzzle.coded !== puzzle.word, `${where}: the code changes nothing`);

      const nudges = hints(puzzle);
      expect(nudges.length === 2 && nudges[1].endsWith(`starts with ${puzzle.word[0]}.`), `${where}: second hint does not give the first letter`);
    }
  }
  expect(wordsSeen.size > 150, `only ${wordsSeen.size} different words in 10000 deals`);

  if (failures.length) {
    console.log(`  FAIL  cipher deals\n        ${failures.join('\n        ')}`);
    process.exit(1);
  }
  console.log('  ok    10000 cipher deals all decode to a real word');
})().catch((error) => { console.error(error); process.exit(1); });
