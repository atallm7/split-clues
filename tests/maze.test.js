// Plays all five Hidden Maze levels on two pretend iPhones: one sees the
// walls, the other walks blind. Run with tests/run.sh.

const { begin, sees, shot, fits, readRoom, startPractice, byHalf, livesLeft } = require('./helpers');
const { solveCurrent, workOutMaze, walkMaze } = require('./solvers');

const pinAt = (page, selector) => page.locator(`${selector} .maze__pin`).evaluate((el) => `${el.dataset.x},${el.dataset.y}`);

async function waitForPin(page, selector, want) {
  const started = Date.now();
  while (Date.now() - started < 5000) {
    if ((await pinAt(page, selector)) === want) return;
    await page.waitForTimeout(100);
  }
  throw new Error(`the marker is at ${await pinAt(page, selector)}, wanted ${want}`);
}

(async () => {
  const { check, pairUp, finish } = await begin();
  const { mark, joy, invite } = await pairUp();

  console.log('\nHidden Maze: level 1');
  await check('starting puts both phones in the first maze', async () => {
    await startPractice(joy, 'Hidden Maze');
    await sees(mark, '.hud__where', /Hidden Maze · 1 of 5/i);
    await sees(joy, '.hud__where', /Hidden Maze · 1 of 5/i);
  });
  let table = await byHalf(mark, joy);
  await check('one phone has the walls and the other is the walker', async () => {
    await sees(table.walls, '.role__plate', /You have the WALLS/);
    await sees(table.walker, '.role__plate', /You have the WALKER/);
  });
  await check('the walker cannot see any walls or the way out', async () => {
    if (await table.walker.locator('.maze--walls, [class*="wall-"], [data-kind="exit"]').count()) throw new Error('the walker phone shows the maze');
    if (await table.walls.locator('.dpad').count()) throw new Error('the walls phone has the controls');
  });
  await shot(table.walls, 'maze-walls-level1');
  await shot(table.walker, 'maze-walker-level1');
  await check('level 1 is a 5 by 5 maze, and both halves fit', async () => {
    if ((await table.walls.locator('.maze__cell').count()) !== 25) throw new Error('not 5 by 5');
    await fits(table.walls);
    await fits(table.walker);
  });
  await check('walking into a wall costs a life on both phones and stays put', async () => {
    const start = await table.walls.locator('.maze__cell[data-kind="start"]').evaluate((cell) => ({ x: Number(cell.dataset.x), y: Number(cell.dataset.y), open: Number(cell.dataset.open) }));
    const blocked = [['north', 1], ['east', 2], ['south', 4], ['west', 8]].find(([, bit]) => !(start.open & bit))[0];
    await table.walker.getByRole('button', { name: `Move ${blocked}` }).click();
    await sees(table.walls, '.toast', /Bumped into a wall\. 2 lives left\./);
    await sees(table.walker, '.toast', /Bumped into a wall\. 2 lives left\./);
    if ((await livesLeft(table.walls)) !== 2) throw new Error('lives did not drop');
    await waitForPin(table.walls, '.maze--walls', `${start.x},${start.y}`);
  });
  await check('steps on the walker phone move the marker on the walls phone', async () => {
    const route = await workOutMaze(table.walls, table.walker);
    await walkMaze(table.walker, route.slice(0, 2));
    const there = await pinAt(table.walker, '.maze--blank');
    await waitForPin(table.walls, '.maze--walls', there);
  });
  await check('reloading the walker phone keeps the marker where it was', async () => {
    const before = await pinAt(table.walls, '.maze--walls');
    await table.walker.reload();
    await sees(table.walker, '.hud__where', /1 of 5/i);
    await waitForPin(table.walker, '.maze--blank', before);
  });
  await check('finding the way out solves it on both phones', async () => {
    await walkMaze(table.walker, await workOutMaze(table.walls, table.walker));
    await sees(table.walls, '.curtain__title', /Out of the maze/);
    await sees(table.walker, '.curtain__title', /Out of the maze/);
  });

  async function nextLevel(level) {
    await table.walls.getByRole('button', { name: 'Next clue' }).click();
    await sees(mark, '.hud__where', new RegExp(`${level} of 5`, 'i'));
    await sees(joy, '.hud__where', new RegExp(`${level} of 5`, 'i'));
    const before = table.holder.walls;
    table = await byHalf(mark, joy);
    if (table.holder.walls === before) throw new Error('the halves did not swap');
    await shot(table.walls, `maze-walls-level${level}`);
    await shot(table.walker, `maze-walker-level${level}`);
    await fits(table.walls);
    await fits(table.walker);
  }

  console.log('\nHidden Maze: levels 2 to 5');
  await check('level 2 is a 6 by 6 maze and can be solved', async () => {
    await nextLevel(2);
    if ((await table.walls.locator('.maze__cell').count()) !== 36) throw new Error('not 6 by 6');
    await solveCurrent(mark, joy);
  });
  await check('level 3 is in the dark: the walls phone cannot see the walker', async () => {
    await nextLevel(3);
    if (await table.walls.locator('.maze__pin').count()) throw new Error('the walls phone shows the marker');
    await sees(table.walls, '.mazeside .map__key:not(.maze__status)', /somewhere in the dark/);
    await solveCurrent(mark, joy);
  });
  await check('level 4 has gates that open and shut with every move, and a way to wait', async () => {
    await nextLevel(4);
    const gates = table.walls.locator('.maze__gate');
    if ((await gates.count()) !== 3) throw new Error('not three gates');
    const before = await gates.evaluateAll((all) => all.map((bar) => bar.dataset.open).join());
    await table.walker.getByRole('button', { name: 'Wait a move' }).click();
    await sees(table.walls, '.maze__status', /Move 1/);
    await sees(table.walker, '.maze__status', /Move 1/);
    const after = await gates.evaluateAll((all) => all.map((bar) => bar.dataset.open).join());
    if (before === after) throw new Error('the gates did not change');
    await solveCurrent(mark, joy);
  });
  await check('level 5 needs the key before the way out opens', async () => {
    await nextLevel(5);
    if (!(await table.walls.locator('.maze__cell[data-kind="key"]').count())) throw new Error('no key on the walls phone');
    if (await table.walker.locator('[data-kind="key"]').count()) throw new Error('the walker phone shows the key');
    await sees(table.walker, '.maze__status', /Find the key first/);
    await solveCurrent(mark, joy);
  });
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
