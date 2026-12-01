// Plays all five Cipher Note levels on two pretend iPhones: the note holder
// reads, the decoder cracks and types. Run with tests/run.sh.

const { begin, sees, shot, fits, readRoom, startPractice, byHalf, livesLeft } = require('./helpers');
const { solveCurrent, workOutWord } = require('./solvers');

const type = async (page, letters) => {
  for (const letter of letters) await page.getByRole('button', { name: letter, exact: true }).click();
};

(async () => {
  const { check, pairUp, finish } = await begin();
  const { mark, joy, invite } = await pairUp();

  console.log('\nCipher Note: level 1');
  await check('starting puts both phones on the first note', async () => {
    await startPractice(mark, 'Cipher Note');
    await sees(mark, '.hud__where', /Cipher Note · 1 of 5/i);
    await sees(joy, '.hud__where', /Cipher Note · 1 of 5/i);
  });
  let table = await byHalf(mark, joy);
  await check('one phone has the note and the other has the decoder', async () => {
    await sees(table.note, '.role__plate', /You have the NOTE/);
    await sees(table.decoder, '.role__plate', /You have the DECODER/);
  });
  await check('each phone draws only its own half', async () => {
    if (await table.note.locator('.decoder, .letterboard, .abc').count()) throw new Error('the note phone shows the decoder');
    if (await table.decoder.locator('.codeword, .lettergrid').count()) throw new Error('the decoder phone shows the note');
  });
  let word = await workOutWord(table.note, table.decoder);
  await shot(table.note, 'cipher-note-level1');
  await shot(table.decoder, 'cipher-decoder-level1');
  await check('level 1 is a four-letter word shifted by 3, and both halves fit', async () => {
    if (word.length !== 4) throw new Error(`the word is ${word}`);
    await sees(table.decoder, '.decoder__rule', /Shift every letter back by 3\./);
    await fits(table.note);
    await fits(table.decoder);
  });
  await check('letters typed on the decoder show on the note phone', async () => {
    await type(table.decoder, 'AB');
    await sees(table.note, '.mirror .slots', /^A\s*B$/);
    await table.decoder.getByRole('button', { name: 'Delete' }).click();
    await sees(table.note, '.mirror .slots', /^A$/);
    await table.decoder.getByRole('button', { name: 'Delete' }).click();
  });
  await check('a wrong word costs a life on both phones', async () => {
    const wrong = word.split('').map((letter) => (letter === 'Z' ? 'A' : String.fromCharCode(letter.charCodeAt(0) + 1))).join('');
    await type(table.decoder, wrong);
    await table.decoder.getByRole('button', { name: 'Try the word' }).click();
    await sees(table.note, '.toast', /That is not the word\. 2 lives left\./);
    await sees(table.decoder, '.toast', /That is not the word\. 2 lives left\./);
    if ((await livesLeft(table.note)) !== 2) throw new Error('lives did not drop');
  });
  await check('the second hint gives the first letter', async () => {
    await table.note.getByRole('button', { name: 'Hint' }).click();
    await table.note.getByRole('button', { name: 'Show a hint' }).click();
    await table.decoder.getByRole('button', { name: 'Show another hint' }).click();
    await sees(table.note, '.hints li:nth-child(2)', new RegExp(`starts with ${word[0]}\\.`));
    for (const page of [table.note, table.decoder]) {
      await page.waitForFunction(() => !document.querySelector('.overlay.is-leaving'));
      await page.getByRole('button', { name: 'Got it' }).click();
      await page.waitForSelector('.overlay', { state: 'detached' });
    }
  });
  await check('the right word is decoded on both phones', async () => {
    await type(table.decoder, word);
    await table.decoder.getByRole('button', { name: 'Try the word' }).click();
    await sees(table.note, '.curtain__title', /Decoded/);
    await sees(table.decoder, '.curtain__title', /Decoded/);
  });

  const expectLevel = {
    2: async () => {
      await sees(table.decoder, '.decoder__rule', /Shift every letter back by (\d+)\./);
      if ((await table.note.locator('.codeword__letter').count()) !== 5) throw new Error('not five letters');
    },
    3: async () => {
      if ((await table.decoder.locator('.cipher-table__pair').count()) !== 26) throw new Error('the table is not 26 letters');
      if ((await table.note.locator('.codeword__letter').count()) !== 6) throw new Error('not six letters');
    },
    4: async () => {
      if ((await table.note.locator('.lettergrid__cell').count()) !== 16) throw new Error('the grid is not 4 by 4');
      await sees(table.decoder, '.decoder__rule', /Read only the (yellow|pink|green) squares/);
      if (await table.note.locator('.stamp').count()) throw new Error('a stamp on level 4');
    },
    5: async () => {
      if ((await table.note.locator('.lettergrid__cell').count()) !== 20) throw new Error('the grid is not 4 by 5');
      if (!(await table.note.locator('.stamp').count())) throw new Error('no stamp on the note');
      if (await table.decoder.locator('.stamp').count()) throw new Error('the decoder phone shows the stamp');
      await sees(table.decoder, '.decoder__rule', /Ask what colour the stamp is[\s\S]+then start again/);
    },
  };
  for (let level = 2; level <= 5; level++) {
    console.log(`\nCipher Note: level ${level}`);
    await check(`level ${level} swaps the halves, fits, and can be decoded`, async () => {
      await (level % 2 ? mark : joy).getByRole('button', { name: 'Next clue' }).click();
      await sees(mark, '.hud__where', new RegExp(`${level} of 5`, 'i'));
      await sees(joy, '.hud__where', new RegExp(`${level} of 5`, 'i'));
      const before = table.holder.note;
      table = await byHalf(mark, joy);
      if (table.holder.note === before) throw new Error('the halves did not swap');
      await expectLevel[level]();
      await shot(table.note, `cipher-note-level${level}`);
      await shot(table.decoder, `cipher-decoder-level${level}`);
      await fits(table.note);
      await fits(table.decoder);
      await solveCurrent(mark, joy);
      await sees(table.note, '.curtain__title', /Decoded/);
    });
  }
  await check('Finish ends the run on both phones', async () => {
    await joy.getByRole('button', { name: 'Finish' }).click();
    await sees(mark, '.curtain__title', /All 5 solved/);
    await sees(joy, '.curtain__title', /All 5 solved/);
    await mark.getByRole('button', { name: 'Back to the room' }).click();
    await sees(joy, '.headline', /You are both here/);
    if ((await readRoom(invite)).game) throw new Error('the finished run is still saved');
  });

  await finish();
})().catch((error) => { console.error(error); process.exit(1); });
