// Deterministic staging for the four screenshots (?shot=title|play|
// customers|profit&seed=N). Each shot is a real game state — the profit
// shot is a full 90-second day played by the real rules — frozen right
// after staging so the capture is identical on every run.

import { Rng } from './random.js';
import { queueSpot } from './config.js';

function placeStall(world, index, typeId, upgraded = false) {
  const plot = world.plots[index];
  plot.type = typeId;
  plot.upgraded = upgraded;
  plot.cooking = null;
  plot.cookT = 0;
  plot.queue = [];
  plot.seats = [null, null];
  plot.served = 0;
  return plot;
}

function stageTitle(world) {
  world.screen = 'title';
  world.money = 400;
  world.day = 1;
  world.dayTime = 0;
  world.bestDay = 6;
  world.bestWorth = 1240;
  placeStall(world, 0, 'ramen');
  placeStall(world, 1, 'gyoza');
  placeStall(world, 2, 'tea');
  placeStall(world, 3, 'dessert');
}

function stagePlay(world) {
  world.screen = 'play';
  placeStall(world, 0, 'ramen');
  placeStall(world, 3, 'dessert');
  world.money = 1197;
  world.day = 1;
  world.dayTime = 45;
  world.staff.chef = 1;
  // A couple of early customers, already standing in line: the shot is
  // frozen, so they must start at their queue spots, not at the edge.
  const c1 = world.spawnCustomer(0);
  const s1 = queueSpot(0, 0);
  c1.x = s1.x; c1.y = s1.y; c1.wps = []; c1.state = 'queue';
  const c2 = world.spawnCustomer(0);
  const s2 = queueSpot(0, 1);
  c2.x = s2.x; c2.y = s2.y; c2.wps = []; c2.state = 'queue';
  const stroller = world.spawnCustomer(3);
  const s3 = queueSpot(3, 0);
  stroller.x = s3.x; stroller.y = s3.y; stroller.wps = []; stroller.state = 'queue';
  world.buildMenu = 4; // "Plot 5 of 8" — the build menu is the shot
}

function stageCustomers(world) {
  world.screen = 'play';
  placeStall(world, 0, 'ramen');
  placeStall(world, 1, 'gyoza');
  placeStall(world, 2, 'tea');
  placeStall(world, 3, 'dessert');
  placeStall(world, 4, 'gyoza');
  placeStall(world, 5, 'dessert');
  world.staff.chef = 1;
  world.staff.server = 1;
  world.staff.cleaner = 1;
  world.day = 1;
  world.dayTime = 0;
  world.runFor(55); // a real busy stretch of the market day
  world.seatEatersIfEmpty(); // every stall shows two happy eaters
  world.dayTime = 54; // 36s left on the clock
}

function stageProfit(world) {
  world.screen = 'play';
  placeStall(world, 0, 'ramen');
  placeStall(world, 1, 'gyoza');
  placeStall(world, 2, 'tea');
  world.staff.chef = 1;
  world.day = 1;
  world.dayTime = 0;
  world.runFor(95); // plays the whole day; endDay() opens the report
}

const STAGERS = {
  title: stageTitle,
  play: stagePlay,
  customers: stageCustomers,
  profit: stageProfit,
};

export function stageShot(world, name, seed) {
  world.rng = new Rng(seed);
  const fn = STAGERS[name];
  if (!fn) return false;
  fn(world);
  world.frozen = true;
  world.animTime = 8; // fixed steam / bob phase, identical every capture
  return true;
}
