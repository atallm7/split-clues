// Plays all five Safe Dials levels on two pretend iPhones: one turns the
// dials, the other reads the notes. Run with tests/run.sh.

const { begin, sees, shot, fits, readRoom, startPractice, byHalf, livesLeft } = require('./helpers');
const { solveCurrent, workOutDials } = require('./solvers');

(async () => {
  const { check, pairUp, finish } = await begin();
  const { mark, joy, invite } = await pairUp();

  console.log('\nSafe Dials: level 1');
  await check('starting puts both phones at the first safe', async () => {
    await startPractice(mark, 'Safe Dials');
    await sees(mark, '.hud__where', /Safe Dials · 1 of 5/i);
    await sees(joy, '.hud__where', /Safe Dials · 1 of 5/i);
  });
  let table = await byHalf(mark, joy);
  await check('one phone has the safe and the other has the notes', async () => {
    await sees(table.safe, '.role__plate', /You have the SAFE/);
    await sees(table.notes, '.role__plate', /You have the NOTES/);
  });
  await check('each phone draws only its own half', async () => {
    if (await table.notes.locator('.dial, .safe, .plate-door').count()) throw new Error('the notes phone shows the safe');
    if (await table.safe.locator('.dialnote, .dialcard').count()) throw new Error('the safe phone shows the notes');
  });
  await shot(table.safe, 'dials-safe-level1');
  await shot(table.notes, 'dials-notes-level1');
  await check('level 1 has three dials of six symbols, and both halves fit', async () => {
    const rings = await table.safe.locator('.dial').evaluateAll((all) => all.map((dial) => dial.dataset.ring.split(',').length));
    if (rings.join() !== '6,6,6') throw new Error(`dials ${rings}`);
    await fits(table.safe);
    await fits(table.notes);
  });
  await check('turning a dial moves it one symbol each way', async () => {
    const ring = (await table.safe.locator('.dial').first().getAttribute('data-ring')).split(',');
    const before = await table.safe.locator('.dial').first().getAttribute('data-points');
    await table.safe.getByRole('button', { name: 'Turn dial 1 anticlockwise' }).click();
    await table.safe.waitForFunction(([was]) => document.querySelector('.dial').dataset.points !== was, [before]);
    const after = await table.safe.locator('.dial').first().getAttribute('data-points');
    if (ring.indexOf(after) !== (ring.indexOf(before) + 1) % ring.length) throw new Error(`went from ${before} to ${after}`);
    await table.safe.getByRole('button', { name: 'Turn dial 1 clockwise' }).click();
    await table.safe.waitForFunction(([was]) => document.querySelector('.dial').dataset.points === was, [before]);
  });
  await check('the dials stay put after reloading the safe phone', async () => {
    const before = await table.safe.locator('.dial').evaluateAll((all) => all.map((dial) => dial.dataset.points).join());
    await table.safe.getByRole('button', { name: 'Turn dial 2 clockwise' }).click();
    await table.safe.waitForTimeout(300);
    const turned = await table.safe.locator('.dial').evaluateAll((all) => all.map((dial) => dial.dataset.points).join());
    if (turned === before) throw new Error('dial 2 did not turn');
    await table.safe.reload();
    await sees(table.safe, '.hud__where', /1 of 5/i);
    const after = await table.safe.locator('.dial').evaluateAll((all) => all.map((dial) => dial.dataset.points).join());
    if (after !== turned) throw new Error(`after reloading ${after}, was ${turned}`);
  });
  await check('opening with the wrong setting costs a life on both phones', async () => {
    const plan = await workOutDials(table.safe, table.notes);
    if (plan.every((dial) => dial.target === dial.now)) throw new Error('already right');
    await table.safe.getByRole('button', { name: 'Open the safe' }).click();
    await sees(table.safe, '.toast', /The safe stays shut\. 2 lives left\./);
    await sees(table.notes, '.toast', /The safe stays shut\. 2 lives left\./);
    if ((await livesLeft(table.notes)) !== 2) throw new Error('lives did not drop');
  });
  await check('setting the dials from the notes opens the safe on both phones', async () => {
    await solveCurrent(mark, joy);
    await sees(table.safe, '.curtain__title', /Safe open/);
    await sees(table.notes, '.curtain__title', /Safe open/);
  });

  const expectLevel = {
    2: async () => sees(table.notes, '.dialnotes', /steps? (clockwise|anticlockwise) from/),
    3: async () => {
      if (!(await table.safe.locator('.plate-door').count())) throw new Error('no plate on the safe');
      await sees(table.notes, '.dialnotes', /Plate shows/);
      const rings = await table.safe.locator('.dial').evaluateAll((all) => all.map((dial) => dial.dataset.ring.split(',').length));
      if (rings.join() !== '8,8,8') throw new Error(`dials ${rings}`);
    },
    4: async () => {
      if ((await table.safe.locator('.dial').count()) !== 4) throw new Error('not four dials');
      if ((await table.notes.locator('.dialnote').filter({ hasText: /Plate (is|shows)/ }).count()) !== 4) throw new Error('not every note depends on the plate');
    },
    5: async () => {
      if ((await table.safe.locator('.dial').count()) !== 4) throw new Error('not four dials');
    },
  };
  for (let level = 2; level <= 5; level++) {
    console.log(`\nSafe Dials: level ${level}`);
    await check(`level ${level} swaps the halves, fits, and the safe opens`, async () => {
      await (level % 2 ? joy : mark).getByRole('button', { name: 'Next clue' }).click();
      await sees(mark, '.hud__where', new RegExp(`${level} of 5`, 'i'));
      await sees(joy, '.hud__where', new RegExp(`${level} of 5`, 'i'));
      const before = table.holder.safe;
      table = await byHalf(mark, joy);
      if (table.holder.safe === before) throw new Error('the halves did not swap');
      await expectLevel[level]();
      await shot(table.safe, `dials-safe-level${level}`);
      await shot(table.notes, `dials-notes-level${level}`);
      await fits(table.safe);
      await fits(table.notes);
      await solveCurrent(mark, joy);
      await sees(table.notes, '.curtain__title', /Safe open/);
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
