// Plays whichever puzzle is on the table, the way two people would: using only
// what each phone shows. Used by the tests that run through whole episodes, and
// by tools/demo-video.js. The "workOut" functions only read the two phones, so
// they work on Playwright pages and frames alike.

async function halves(mark, joy) {
  const roleOf = (page) => page.locator('.board').getAttribute('data-role');
  return { [await roleOf(mark)]: mark, [await roleOf(joy)]: joy };
}

// ---------- Code Lock ----------

const RULES = {
  asRead: (d) => d,
  reverse: (d) => d.slice().reverse(),
  plusOne: (d) => d.map((n) => (n + 1) % 10),
  minusOne: (d) => d.map((n) => (n + 9) % 10),
  swapEnds: (d) => [d[d.length - 1], ...d.slice(1, -1), d[0]],
};

// Reads the lock and the key card. Returns the code, plus what a person would say on the way.
async function workOutCode(lock, key) {
  const symbols = await lock.locator('.lock .tiles .tile').evaluateAll((tiles) => tiles.map((tile) => tile.dataset.symbol));
  const lamp = (await lock.locator('.lamp').count()) ? await lock.locator('.lamp').getAttribute('data-lamp') : null;
  const bolts = await lock.locator('.lock__body').getAttribute('data-bolts');
  const legend = Object.fromEntries(await key.locator('.legend__item').evaluateAll((items) => items.map((item) => [item.dataset.symbol, Number(item.dataset.digit)])));
  let steps = ['asRead'];
  if (await key.locator('.note[data-note="rule"]').count()) steps = [await key.locator('.note').getAttribute('data-rule')];
  if (await key.locator('.note[data-note="lamp"]').count()) steps = [await key.locator(`.note__row[data-lamp="${lamp}"]`).getAttribute('data-rule')];
  if (await key.locator('.note[data-note="steps"]').count()) {
    steps = [
      await key.locator(`.note__row[data-lamp="${lamp}"]`).getAttribute('data-rule'),
      await key.locator(`.note__row[data-bolts="${bolts}"]`).getAttribute('data-rule'),
    ];
  }
  const plain = symbols.map((id) => legend[id]);
  if (plain.some((digit) => digit === undefined)) throw new Error(`a lock symbol is missing from the key card: ${symbols}`);
  const code = steps.reduce((digits, name) => RULES[name](digits), plain).join('');
  return { code, lamp, bolts: bolts ? Number(bolts) : null, steps, first: symbols[0], firstDigit: legend[symbols[0]] };
}

async function codelock(mark, joy) {
  const { lock, key } = await halves(mark, joy);
  const { code } = await workOutCode(lock, key);
  for (const digit of code) await lock.getByRole('button', { name: digit, exact: true }).click();
  await lock.getByRole('button', { name: 'Try the code' }).click();
}

// ---------- Color Wires ----------

function isTrue(condition, panel) {
  const colors = panel.wires.map((wire) => wire.color);
  const count = (color) => colors.filter((c) => c === color).length;
  switch (condition.kind) {
    case 'otherwise': return true;
    case 'none': return count(condition.color) === 0;
    case 'one': return count(condition.color) === 1;
    case 'many': return count(condition.color) >= 2;
    case 'top': return colors[0] === condition.color;
    case 'bottom': return colors[colors.length - 1] === condition.color;
    case 'striped': return panel.wires.some((wire) => wire.striped) === condition.value;
    case 'lamp': return panel.lamp === condition.value;
    case 'plate': return (panel.plate % 2 === 1) === condition.value;
    case 'at': return colors[condition.n] === condition.color;
    case 'more': return count(condition.color) > count(condition.than);
    case 'and': return isTrue(condition.a, panel) && isTrue(condition.b, panel);
    default: throw new Error(`unknown rule ${condition.kind}`);
  }
}

// Reads the panel on the table and the rulebook. Returns the wire to cut and the line that says so.
async function workOutWire(wiresPhone, rulebookPhone) {
  const panel = {
    wires: await wiresPhone.locator('.panel .wire').evaluateAll((rows) => rows.map((row) => ({ color: row.dataset.color, striped: row.dataset.striped === 'true' }))),
    lamp: (await wiresPhone.locator('.bulb').count()) ? (await wiresPhone.locator('.bulb').getAttribute('data-lamp')) === 'true' : null,
    plate: (await wiresPhone.locator('.plate').count()) ? Number(await wiresPhone.locator('.plate').getAttribute('data-plate')) : null,
  };
  const rules = await rulebookPhone.locator('.rule').evaluateAll((lines) => lines.map((line) => ({
    condition: JSON.parse(line.dataset.cond),
    action: line.dataset.action,
    n: line.dataset.actionN === undefined ? null : Number(line.dataset.actionN),
    color: line.dataset.actionColor || null,
  })));
  const line = rules.findIndex((rule) => isTrue(rule.condition, panel));
  const rule = rules[line];
  const colors = panel.wires.map((wire) => wire.color);
  let cut = panel.wires.findIndex((wire) => wire.striped);
  if (rule.action === 'nth') cut = rule.n;
  if (rule.action === 'firstOf') cut = colors.indexOf(rule.color);
  if (rule.action === 'lastOf') cut = colors.lastIndexOf(rule.color);
  if (cut < 0 || cut >= panel.wires.length) throw new Error(`the rules point at wire ${cut + 1}, which is not there`);
  return { cut, line };
}

async function wires(mark, joy) {
  const table = await halves(mark, joy);
  for (let panelNumber = 0; panelNumber < 4; panelNumber++) {
    const before = await table.wires.locator('.panel').getAttribute('data-stage');
    const { cut } = await workOutWire(table.wires, table.rulebook);
    await table.wires.getByRole('button', { name: `Wire ${cut + 1}`, exact: true }).click();
    await table.wires.getByRole('button', { name: `Cut wire ${cut + 1}` }).click();
    // Either that was the last panel (the curtain rises) or the next panel appears on both phones.
    const started = Date.now();
    while (Date.now() - started < 6000) {
      if (await table.wires.locator('.curtain:not([hidden])').count()) return;
      const now = await table.wires.locator('.panel').getAttribute('data-stage').catch(() => before);
      const rulesNow = await table.rulebook.locator('.rulebook__label').innerText().catch(() => '');
      if (now !== before && rulesNow.toLowerCase().includes(`panel ${Number(now) + 1}`)) break;
      await table.wires.waitForTimeout(100);
    }
  }
}

// ---------- Map Directions ----------

const SIDES = ['up', 'right', 'down', 'left'];
const STEP = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] };
const at = (cell) => `${cell.x},${cell.y}`;

// Reads the map phone and turns what it shows back to north-up (the compass holder's view).
async function readMap(mapPhone) {
  const drawn = await mapPhone.locator('.map--full .map__cell').evaluateAll((all) => all.map((cell) => ({
    x: Number(cell.dataset.x), y: Number(cell.dataset.y), kind: cell.dataset.kind || '', order: Number(cell.dataset.order || 1),
  })));
  const size = Math.sqrt(drawn.length);
  const turn = SIDES.indexOf(await mapPhone.locator('.rose').getAttribute('data-north'));
  const upright = ({ x, y }) => {
    for (let i = 0; i < turn; i++) [x, y] = [y, size - 1 - x];
    return { x, y };
  };
  const cells = drawn.map((cell) => ({ ...cell, ...upright(cell) }));
  const pin = (await mapPhone.locator('.map--full .map__pin').count())
    ? upright(await mapPhone.locator('.map--full .map__pin').evaluate((el) => ({ x: Number(el.dataset.x), y: Number(el.dataset.y) }))) : null;
  return {
    size,
    cells,
    pin,
    start: cells.find((cell) => cell.kind === 'start'),
    crosses: cells.filter((cell) => cell.kind === 'treasure').sort((a, b) => a.order - b.order),
    bogs: new Set(cells.filter((cell) => cell.kind === 'bog').map(at)),
  };
}

// Where the marker is: on the map if it shows, or else from a landmark the compass holder can see.
async function locate(map, compassPhone) {
  if (map.pin) return map.pin;
  const seen = await compassPhone.locator('.map--lantern .map__cell').evaluateAll((all) => all
    .map((cell) => ({ dx: Number(cell.dataset.x) - 1, dy: Number(cell.dataset.y) - 1, kind: cell.dataset.kind || '' }))
    .filter((cell) => cell.kind));
  if (!seen.length) throw new Error('nothing to see by lantern');
  const landmark = map.cells.find((cell) => cell.kind === seen[0].kind);
  return { x: landmark.x - seen[0].dx, y: landmark.y - seen[0].dy };
}

// The shortest walk from one square to another, as compass directions, never through a bog.
function route(map, from, to) {
  const cameFrom = new Map([[at(from), null]]);
  const queue = [from];
  while (queue.length) {
    const here = queue.shift();
    if (at(here) === at(to)) {
      const steps = [];
      for (let k = at(here); cameFrom.get(k); k = cameFrom.get(k).from) steps.unshift(cameFrom.get(k).step);
      return steps;
    }
    for (const [step, [dx, dy]] of Object.entries(STEP)) {
      const next = { x: here.x + dx, y: here.y + dy };
      if (next.x < 0 || next.y < 0 || next.x >= map.size || next.y >= map.size || map.bogs.has(at(next)) || cameFrom.has(at(next))) continue;
      cameFrom.set(at(next), { from: at(here), step });
      queue.push(next);
    }
  }
  throw new Error('no route on the map');
}

// The whole walk: one list of steps for each cross, in order.
async function workOutWalk(mapPhone, compassPhone) {
  const map = await readMap(mapPhone);
  let here = await locate(map, compassPhone);
  return map.crosses.map((cross) => {
    const steps = route(map, here, cross);
    here = cross;
    return steps;
  });
}

async function map(mark, joy) {
  const table = await halves(mark, joy);
  const legs = await workOutWalk(table.map, table.compass);
  for (const [i, steps] of legs.entries()) {
    for (const step of steps) {
      await table.compass.getByRole('button', { name: `Move ${step}` }).click();
      await table.compass.waitForTimeout(60);
    }
    await table.compass.getByRole('button', { name: 'Dig here' }).click();
    if (i + 1 < legs.length) {
      await table.compass.locator('.map__progress', { hasText: `Dug up ${i + 1} of ${legs.length}` }).waitFor({ timeout: 5000 });
    }
  }
}

// ---------- Spot the Difference ----------

async function workOutDifferences(mark, joy) {
  const looks = (page) => page.locator('.spot__cell').evaluateAll((all) => all.map((cell) => cell.dataset.look));
  const a = await looks(mark);
  const b = await looks(joy);
  return a.map((look, i) => (look === b[i] ? -1 : i)).filter((i) => i >= 0);
}

async function spot(mark, joy) {
  for (const i of await workOutDifferences(mark, joy)) {
    await mark.locator(`.spot__cell[data-index="${i}"]`).click();
    await joy.locator(`.spot__cell[data-index="${i}"]`).click();
  }
}

// ---------- Describe and Draw ----------

async function draw(mark, joy) {
  const { pencil } = await halves(mark, joy);
  const box = await pencil.locator('.sketch__canvas').boundingBox();
  await pencil.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.3);
  await pencil.mouse.down();
  await pencil.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.3, { steps: 4 });
  await pencil.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.75, { steps: 4 });
  await pencil.mouse.up();
  await pencil.waitForTimeout(100);
  await pencil.getByRole('button', { name: 'Done' }).click();
  await pencil.getByRole('button', { name: 'Reveal it' }).click();
}

const SOLVERS = { codelock, wires, map, spot, draw };

// Solves the puzzle on the table and waits for the solved screen on both phones.
async function solveCurrent(mark, joy) {
  const type = await mark.locator('.board').getAttribute('data-type');
  await SOLVERS[type](mark, joy);
  for (const page of [mark, joy]) await page.waitForSelector('.curtain:not([hidden]) .curtain__title', { timeout: 8000 });
  return type;
}

module.exports = { solveCurrent, workOutCode, workOutWire, workOutWalk, workOutDifferences };
