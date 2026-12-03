// The screenshot scenes behind ?shot=title|play|customers|profit. Each one plays the real
// rules forward from a fresh world with a fixed seed — buildings are placed through the
// real build function, staff through the real hire function — then freezes on the composed
// scene, so the frame is what a real game looks like and the same seed always gives it.

import { BUILDING_ORDER, STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_PROFIT, SCREEN_TITLE } from './render.js';

/** Step the world forward `seconds` of game time, in fixed steps. */
function runSeconds(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP);
}

/** Fill a slot through the real build rule, with staged funds behind it. */
function build(world, slotIndex, key) {
  world.state.money = Math.max(world.state.money, 2000);
  world.buildStall(slotIndex, key);
}

/** Put a customer straight into a seat, eating happily, with a full patience bar. */
function seatEatingCustomer(world, slotIndex, seatIndex) {
  const slot = world.state.slots[slotIndex];
  if (!slot.building) return;
  const customer = {
    x: world.seatSpot(slot, seatIndex).x,
    y: world.seatSpot(slot, seatIndex).y,
    state: 'eat',
    slot: slotIndex,
    patience: 26,
    maxPatience: 26,
    order: slot.building.type,
    eatLeft: 3.5,
    seat: seatIndex,
    bob: 0,
    shirt: ['#ff8a5c', '#5cc8ff', '#ffd25c', '#7ddc8a'][seatIndex % 4],
    skin: '#f2c89b',
    hair: '#2b2118',
    speed: 95,
    angry: false,
  };
  slot.building.seats = (slot.building.seats || 0) + 1;
  world.state.customers.push(customer);
}

/** Seat two eating customers at a stall that has no seated customers yet, so staged
 *  eaters never stack on top of a real seated customer at the same seat spot. */
function seatEatersIfEmpty(world, slotIndex) {
  const slot = world.state.slots[slotIndex];
  if (!slot.building || (slot.building.seats || 0) > 0) return;
  seatEatingCustomer(world, slotIndex, 0);
  seatEatingCustomer(world, slotIndex, 1);
}

/**
 * Set `world` to the named scene (title, play, customers or profit; any other name is
 * title) and return the screen to draw over it and the best record to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;

  if (name === 'title') {
    state.screen = SCREEN_TITLE;
    // A little ambient steam over the title stalls, then freeze.
    state.time = 2.5;
    return { screen: SCREEN_TITLE, best: { day: 6, netWorth: 1240 } };
  }

  if (name === 'play') {
    build(world, 0, 'ramen');
    build(world, 1, 'gyoza');
    build(world, 2, 'tea');
    build(world, 3, 'dessert');
    world.hire('chef');
    state.money = 1140;
    state.time = 8;
    runSeconds(world, 46);
    // Freeze with the build menu open on an empty plot, so all four building types and
    // their costs are on screen, and a fresh coin burst mid-flight.
    state.ui.buildMenu = 4;
    const stall = state.slots[0];
    if (stall.building) {
      state.coins.push(
        { x: stall.def.x + 100, y: 300, t: 0.3, dur: 0.8, wobble: 20 },
        { x: stall.def.x + 120, y: 320, t: 0.45, dur: 0.8, wobble: -18 },
        { x: stall.def.x + 90, y: 310, t: 0.2, dur: 0.8, wobble: 10 },
      );
    }
    return { screen: SCREEN_PLAY, best: { day: 3, netWorth: 1140 } };
  }

  if (name === 'customers') {
    // A busy street: the full top row plus two bottom-row stalls, six in all.
    build(world, 0, 'ramen');
    build(world, 1, 'gyoza');
    build(world, 2, 'tea');
    build(world, 3, 'dessert');
    build(world, 5, 'gyoza');
    build(world, 6, 'dessert');
    world.hire('chef');
    world.hire('server');
    world.hire('cleaner');
    state.money = 1860;
    state.time = 12;
    runSeconds(world, 55);
    // Guarantee the money shot: seated eaters with hearts at every stall that the
    // live run left empty, a full queue with thought bubbles and patience meters,
    // and tips in the air.
    for (const slotIndex of [0, 1, 2, 3, 5, 6]) seatEatersIfEmpty(world, slotIndex);
    const stall = state.slots[0];
    if (stall.building) {
      state.floats.push(
        { x: stall.def.x + 60, y: 260, text: '+$11', color: '#f2c94c', life: 1.2 },
        { x: stall.def.x + 180, y: 280, text: '+$9', color: '#f2c94c', life: 1.0 },
      );
      state.coins.push(
        { x: stall.def.x + 80, y: 280, t: 0.35, dur: 0.8, wobble: 16 },
        { x: stall.def.x + 150, y: 300, t: 0.5, dur: 0.8, wobble: -14 },
      );
    }
    return { screen: SCREEN_PLAY, best: { day: 4, netWorth: 1860 } };
  }

  if (name === 'profit') {
    build(world, 0, 'ramen');
    build(world, 1, 'gyoza');
    build(world, 2, 'tea');
    world.hire('chef');
    state.money = 900;
    state.time = 4;
    // Play a whole day through the real rules, then close it out for real.
    runSeconds(world, 90);
    if (state.screen !== SCREEN_PROFIT) world.endDay();
    return { screen: SCREEN_PROFIT, best: { day: state.day - 1, netWorth: world.netWorth() } };
  }

  state.screen = SCREEN_TITLE;
  return { screen: SCREEN_TITLE, best: { day: 0, netWorth: 0 } };
}
