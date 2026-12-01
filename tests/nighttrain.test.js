// Plays the third story episode straight through on two pretend iPhones, to
// check every chapter (all of the newer puzzle kinds) can be solved and it
// ends properly. Run with tests/run.sh.

const { begin, sees, shot, fits, readRoom } = require('./helpers');
const { solveCurrent } = require('./solvers');

const CHAPTERS = ['A Telegram', 'The Signal Lamp', 'The Baggage Car', 'The Conductor\'s Safe', 'The Timetable', 'The Last Carriage'];

(async () => {
  const { check, pairUp, finish } = await begin();
  const { mark, joy, invite } = await pairUp();
  const card = (page) => page.locator('.story', { hasText: 'The Night Train' });

  console.log('\nThe Night Train');
  await check('the room lists all three episodes', async () => {
    await sees(mark, '.shelf', /Episode 1[\s\S]+Episode 2[\s\S]+Episode 3\s+The Night Train/i);
    await sees(card(mark), '.story__meta', /6 clues · about 40 minutes/);
  });
  await check('Play and Begin start the first chapter on both phones', async () => {
    await card(joy).getByRole('button', { name: 'Play' }).click();
    await sees(mark, '.curtain__title', /The Night Train/);
    await sees(mark, '.curtain__story', /splits in two at the border/);
    await fits(mark, { scroll: true });
    await mark.getByRole('button', { name: 'Begin' }).click();
    await sees(joy, '.hud__where', /A Telegram · 1 of 6/i);
  });

  const types = [];
  for (let n = 0; n < CHAPTERS.length; n++) {
    await check(`chapter ${n + 1}, ${CHAPTERS[n]}, fits and can be solved`, async () => {
      await sees(mark, '.hud__where', new RegExp(`${CHAPTERS[n]} · ${n + 1} of 6`, 'i'));
      await sees(joy, '.hud__where', new RegExp(`${CHAPTERS[n]} · ${n + 1} of 6`, 'i'));
      await fits(mark);
      await fits(joy);
      types.push(await solveCurrent(mark, joy));
      await (n % 2 ? mark : joy).getByRole('button', { name: n === CHAPTERS.length - 1 ? 'Finish' : 'Next clue' }).click();
    });
  }
  await check('the chapters are the ones the episode lists', async () => {
    if (types.join(',') !== 'cipher,lights,maze,dials,cipher,maze') throw new Error(types.join(','));
  });
  await check('it ends on both phones and keeps its own best time', async () => {
    await sees(mark, '.curtain__title', /Together at midnight/);
    await sees(joy, '.curtain__title', /Together at midnight/);
    await sees(joy, '.finale__best', /A new best time/);
    await shot(joy, 'nighttrain-ending');
    await joy.getByRole('button', { name: 'Back to the room' }).click();
    await sees(card(mark), '.story__meta', /Best time \d+:\d\d/);
    const room = await readRoom(invite);
    if (!(room.best.nighttrain.ms > 0)) throw new Error(JSON.stringify(room.best));
  });

  await finish();
})().catch((error) => { console.error(error); process.exit(1); });
