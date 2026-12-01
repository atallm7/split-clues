// Plays all five Light Pattern levels on two pretend iPhones: one watches the
// lights, the other presses the buttons. Run with tests/run.sh.

const { begin, sees, shot, fits, readRoom, startPractice, byHalf, livesLeft } = require('./helpers');
const { solveCurrent, workOutPresses, pressAll } = require('./solvers');

(async () => {
  const { check, pairUp, finish } = await begin();
  const { mark, joy, invite } = await pairUp();

  console.log('\nLight Pattern: level 1');
  await check('starting puts both phones at the first panel', async () => {
    await startPractice(joy, 'Light Pattern');
    await sees(mark, '.hud__where', /Light Pattern · 1 of 5/i);
    await sees(joy, '.hud__where', /Light Pattern · 1 of 5/i);
  });
  let table = await byHalf(mark, joy);
  await check('one phone has the lights and the other has the buttons', async () => {
    await sees(table.lights, '.role__plate', /You have the LIGHTS/);
    await sees(table.buttons, '.role__plate', /You have the BUTTONS/);
  });
  await check('each phone draws only its own half', async () => {
    if (await table.buttons.locator('.lamps, .lamp-cell').count()) throw new Error('the buttons phone shows the lights');
    if (await table.lights.locator('.presses, .wiring').count()) throw new Error('the lights phone shows the buttons');
  });
  await shot(table.lights, 'lights-lights-level1');
  await shot(table.buttons, 'lights-buttons-level1');
  await check('level 1 is a 3 by 3 panel, and both halves fit', async () => {
    if ((await table.lights.locator('.lamp-cell').count()) !== 9 || (await table.buttons.locator('.press').count()) !== 9) throw new Error('not 3 by 3');
    await fits(table.lights);
    await fits(table.buttons);
  });
  await check('playing the lights flashes the lamps on the lights phone only', async () => {
    await table.lights.getByRole('button', { name: /Play the lights/ }).click();
    await table.lights.waitForSelector('.lamp-cell.is-lit', { timeout: 3000 });
    await shot(table.lights, 'lights-flash');
    await sees(table.lights, '.lightside > .btn', /Play the lights/, 12000);
  });
  await check('a wrong button costs a life on both phones and starts again', async () => {
    const presses = await workOutPresses(table.lights, table.buttons);
    await pressAll(table.buttons, presses.slice(0, 1));
    await sees(table.lights, '.mirror__label', /Pressed so far: 1 of/i);
    const [r, c] = presses[1];
    const wrong = [r, (c % 3) + 1];
    await pressAll(table.buttons, [wrong]);
    await sees(table.lights, '.toast', /Wrong button\. Start the sequence again\. 2 lives left\./);
    await sees(table.buttons, '.toast', /Wrong button\. Start the sequence again\. 2 lives left\./);
    await sees(table.buttons, '.mirror__label', /Pressed so far: 0 of/i);
    if ((await livesLeft(table.buttons)) !== 2) throw new Error('lives did not drop');
  });
  await check('the right buttons in order power up both phones', async () => {
    await solveCurrent(mark, joy);
    await sees(table.lights, '.curtain__title', /Powered up/);
    await sees(table.buttons, '.curtain__title', /Powered up/);
  });

  const expectLevel = {
    2: async () => {
      if (await table.buttons.locator('.press--amber, .press--rose, .press--teal, .press--blue').count()) throw new Error('the buttons still show colours');
    },
    3: async () => {
      await sees(table.buttons, '.wiring', /mirror image/);
      await sees(table.lights, '.lightside > .btn', /Play the lights \(3 plays left\)/);
      await table.lights.getByRole('button', { name: /Play the lights/ }).click();
      await sees(table.lights, '.lightside > .btn', /Play the lights \(2 plays left\)/, 15000);
    },
    4: async () => {
      if ((await table.lights.locator('.lamp-cell').count()) !== 16) throw new Error('not 4 by 4');
      await sees(table.buttons, '.wiring', /quarter turn clockwise[\s\S]+flashes: press nothing/);
    },
    5: async () => {
      await sees(table.buttons, '.wiring', /upside down[\s\S]+press the button directly opposite/);
      await sees(table.lights, '.lightside > .btn', /2 plays left/);
    },
  };
  for (let level = 2; level <= 5; level++) {
    console.log(`\nLight Pattern: level ${level}`);
    await check(`level ${level} swaps the halves, fits, and can be powered up`, async () => {
      await (level % 2 ? mark : joy).getByRole('button', { name: 'Next clue' }).click();
      await sees(mark, '.hud__where', new RegExp(`${level} of 5`, 'i'));
      await sees(joy, '.hud__where', new RegExp(`${level} of 5`, 'i'));
      const before = table.holder.lights;
      table = await byHalf(mark, joy);
      if (table.holder.lights === before) throw new Error('the halves did not swap');
      await expectLevel[level]();
      await shot(table.lights, `lights-lights-level${level}`);
      await shot(table.buttons, `lights-buttons-level${level}`);
      await fits(table.lights);
      await fits(table.buttons);
      await solveCurrent(mark, joy);
      await sees(table.buttons, '.curtain__title', /Powered up/);
    });
  }
  await check('Finish ends the run on both phones', async () => {
    await mark.getByRole('button', { name: 'Finish' }).click();
    await sees(mark, '.curtain__title', /All 5 solved/);
    await sees(joy, '.curtain__title', /All 5 solved/);
    await joy.getByRole('button', { name: 'Back to the room' }).click();
    await sees(mark, '.headline', /You are both here/);
    if ((await readRoom(invite)).game) throw new Error('the finished run is still saved');
  });

  await finish();
})().catch((error) => { console.error(error); process.exit(1); });
