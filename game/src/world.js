// The simulation: money, stalls, customers, staff, days. No drawing here — render.js paints
// whatever this state holds. Every rule the screenshots stage runs through these functions.

import {
  BUILDINGS, BUILDING_ORDER, CUSTOMER, DAY_SECONDS, FIELD, LANE_Y, MAX_STAFF_EACH,
  SLOTS, SLOT_H, SLOT_W, STAFF, START_MONEY, UPGRADE, WIN_NET_WORTH,
} from './config.js';
import { pick, range } from './random.js';

export const EVENT_PAY = 1 << 0;
export const EVENT_SIZZLE = 1 << 1;
export const EVENT_SLURP = 1 << 2;
export const EVENT_ANGRY = 1 << 3;
export const EVENT_DAY_END = 1 << 4;
export const EVENT_WIN = 1 << 5;
export const EVENT_LOSE = 1 << 6;
export const EVENT_BUILD = 1 << 7;

const SHIRT_COLORS = ['#ff8a5c', '#5cc8ff', '#ffd25c', '#b388ff', '#7ddc8a', '#ff7ab8', '#8ae0d4', '#ffb347'];
const SKIN_TONES = ['#f2c89b', '#e0a878', '#c98a5e', '#f7d7b0'];
const HAIR_COLORS = ['#2b2118', '#4a2f1d', '#6b6b6b', '#8a4b2a', '#1d1d2e'];

function emptyDayStats() {
  const revenue = {};
  for (const key of BUILDING_ORDER) revenue[key] = 0;
  return { revenue, tips: 0, ingredients: 0, wages: 0, dishes: 0 };
}

export function createWorld(random) {
  const state = {
    random,
    money: START_MONEY,
    day: 1,
    dayTime: 0,
    time: 0,
    screen: 'title',
    slots: [],
    customers: [],
    staff: { chef: 0, server: 0, cleaner: 0 },
    coins: [],
    floats: [],
    steam: [],
    dayStats: emptyDayStats(),
    lastReport: null,
    spawnTimer: 3,
    best: { day: 0, netWorth: 0 },
    ui: { buildMenu: -1, stallPanel: -1, staffPanel: false, speed: 1, paused: false },
    won: false,
    lost: false,
  };

  function reset() {
    state.money = START_MONEY;
    state.day = 1;
    state.dayTime = 0;
    state.time = 0;
    state.slots = SLOTS.map((def) => ({ def, building: null }));
    state.customers = [];
    state.staff = { chef: 0, server: 0, cleaner: 0 };
    state.coins = [];
    state.floats = [];
    state.steam = [];
    state.dayStats = emptyDayStats();
    state.lastReport = null;
    state.spawnTimer = 3;
    state.ui = { buildMenu: -1, stallPanel: -1, staffPanel: false, speed: 1, paused: false };
    state.won = false;
    state.lost = false;
    state.screen = 'play';
  }

  function builtStalls() {
    return state.slots.filter((slot) => slot.building);
  }

  function netWorth() {
    let worth = state.money;
    for (const slot of state.slots) {
      if (!slot.building) continue;
      worth += BUILDINGS[slot.building.type].cost * 0.7;
      if (slot.building.level > 1) worth += 100;
    }
    return Math.floor(worth);
  }

  function slotFront(slot) {
    // Top-row stalls face down the street; bottom-row stalls face up.
    const topRow = slot.def.y < 300;
    return { y: topRow ? slot.def.y + SLOT_H : slot.def.y, dir: topRow ? 1 : -1 };
  }

  function queueSpot(slot, index) {
    const front = slotFront(slot);
    const cx = slot.def.x + SLOT_W / 2;
    return { x: cx - 70 + index * 70, y: front.y + front.dir * 34 };
  }

  function seatSpot(slot, index) {
    const front = slotFront(slot);
    const cx = slot.def.x + SLOT_W / 2;
    return { x: cx - 46 + index * 92, y: front.y + front.dir * 12 };
  }

  function cookTimeFor(building) {
    const base = BUILDINGS[building.type].cookTime * (building.level > 1 ? UPGRADE.cookFactor : 1);
    return base / (1 + 0.4 * state.staff.chef);
  }

  function serveTimeFor(building) {
    return BUILDINGS[building.type].serveTime / (1 + 0.4 * state.staff.server);
  }

  function priceFor(building) {
    return BUILDINGS[building.type].price + (building.level > 1 ? UPGRADE.priceBonus : 0);
  }

  function spawnCustomer() {
    const candidates = builtStalls().filter((slot) => slot.building.queue.length < CUSTOMER.maxQueue);
    const fromLeft = random() < 0.5;
    const customer = {
      x: fromLeft ? -30 : FIELD.width + 30,
      y: LANE_Y + range(random, -14, 14),
      state: 'walk',
      slot: null,
      patience: CUSTOMER.patience,
      maxPatience: CUSTOMER.patience,
      order: null,
      eatLeft: 0,
      seat: -1,
      bob: range(random, 0, Math.PI * 2),
      shirt: pick(random, SHIRT_COLORS),
      skin: pick(random, SKIN_TONES),
      hair: pick(random, HAIR_COLORS),
      speed: CUSTOMER.walkSpeed * range(random, 0.85, 1.15),
      angry: false,
    };
    if (candidates.length > 0) {
      const slot = pick(random, candidates);
      customer.slot = state.slots.indexOf(slot);
      customer.order = slot.building.type;
    } else if (random() < 0.35) {
      customer.state = 'pass'; // window shopper: strolls through and leaves
    } else {
      return; // nobody to serve: nobody comes
    }
    state.customers.push(customer);
  }

  function leaveAngry(customer) {
    customer.state = 'leave';
    customer.angry = true;
    if (customer.slot !== null) {
      const building = state.slots[customer.slot].building;
      if (building) {
        const at = building.queue.indexOf(customer);
        if (at !== -1) building.queue.splice(at, 1);
        if (building.cooking && building.cooking.customer === customer) building.cooking = null;
        if (building.serving && building.serving.customer === customer) building.serving = null;
      }
    }
  }

  function payCustomer(customer) {
    const slot = state.slots[customer.slot];
    const building = slot.building;
    const price = priceFor(building);
    const patienceFrac = Math.max(0, customer.patience / customer.maxPatience);
    const tip = Math.min(CUSTOMER.maxTip, Math.round(price * 0.25 * patienceFrac) + (patienceFrac > 0.7 ? 1 : 0));
    const total = price + tip;
    state.money += total;
    state.dayStats.revenue[building.type] += price;
    state.dayStats.tips += tip;
    state.dayStats.ingredients += BUILDINGS[building.type].ingredient;
    state.dayStats.dishes += 1;
    building.revenue += price;
    building.served += 1;
    spawnCoins(customer.x, customer.y - 20, 4);
    addFloat(customer.x, customer.y - 34, `+$${total}`, '#f2c94c');
    customer.state = 'leave';
    if (netWorth() >= WIN_NET_WORTH && !state.won) {
      state.won = true;
      return EVENT_PAY | EVENT_WIN;
    }
    return EVENT_PAY;
  }

  function spawnCoins(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      state.coins.push({ x, y, t: 0, dur: range(random, 0.55, 0.85), wobble: range(random, -30, 30) });
    }
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color, life: 1.4 });
  }

  function spawnSteam(x, y) {
    if (state.steam.length > 90) return;
    state.steam.push({ x: x + range(random, -8, 8), y, vy: range(random, 22, 34), r: range(random, 4, 8), life: range(random, 0.9, 1.4), maxLife: 1.4 });
  }

  function stepCustomer(customer, dt, events) {
    const speed = customer.speed * dt;
    if (customer.state === 'walk' || customer.state === 'pass') {
      const slot = customer.slot !== null ? state.slots[customer.slot] : null;
      const targetX = slot ? slot.def.x + SLOT_W / 2 : (customer.x < FIELD.width / 2 ? FIELD.width + 40 : -40);
      const dx = targetX - customer.x;
      if (Math.abs(dx) > 4) {
        customer.x += Math.sign(dx) * Math.min(Math.abs(dx), speed);
        customer.bob += dt * 10;
      } else if (customer.state === 'pass') {
        customer.state = 'leave';
      } else {
        // Reached the stall's column: join the queue if there is room.
        const building = slot.building;
        if (!building || building.queue.length >= CUSTOMER.maxQueue) {
          customer.state = 'leave';
        } else {
          building.queue.push(customer);
          customer.state = 'toQueue';
        }
      }
      return events;
    }
    if (customer.state === 'toQueue' || customer.state === 'toSeat' || customer.state === 'leave') {
      const slot = customer.slot !== null ? state.slots[customer.slot] : null;
      let target;
      if (customer.state === 'toQueue') {
        const building = slot.building;
        const index = building.queue.indexOf(customer);
        target = index === -1 ? { x: customer.x, y: customer.y } : queueSpot(slot, index);
      } else if (customer.state === 'toSeat') {
        target = seatSpot(slot, customer.seat);
      } else {
        target = { x: customer.x < FIELD.width / 2 ? -40 : FIELD.width + 40, y: LANE_Y };
      }
      const dx = target.x - customer.x;
      const dy = target.y - customer.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 3) {
        customer.x += (dx / dist) * Math.min(dist, speed);
        customer.y += (dy / dist) * Math.min(dist, speed);
        customer.bob += dt * 10;
      } else if (customer.state === 'toQueue') {
        customer.state = 'queue';
      } else if (customer.state === 'toSeat') {
        customer.state = 'eat';
        customer.eatLeft = CUSTOMER.eatTime;
      } else {
        return events | 0; // walked off: removed by caller
      }
      return events;
    }
    if (customer.state === 'queue') {
      const drain = (1 / (1 + 0.4 * state.staff.cleaner)) * dt;
      customer.patience -= drain;
      if (customer.patience <= 0) {
        leaveAngry(customer);
        return events | EVENT_ANGRY;
      }
      return events;
    }
    if (customer.state === 'eat') {
      customer.eatLeft -= dt;
      if (customer.eatLeft <= 0) {
        const slot = state.slots[customer.slot];
        if (slot.building) slot.building.seats = (slot.building.seats || 0) - 1;
        return payCustomer(customer) | EVENT_SLURP;
      }
      return events;
    }
    return events;
  }

  function stepStall(slot, dt, events) {
    const building = slot.building;
    if (!building) return events;
    if (building.cooking) {
      building.cooking.left -= dt;
      if (random() < dt * 6) spawnSteam(slot.def.x + SLOT_W / 2, slotFront(slot).y - 6);
      if (building.cooking.left <= 0) {
        building.serving = { customer: building.cooking.customer, left: serveTimeFor(building) };
        building.cooking = null;
      }
      return events;
    }
    if (building.serving) {
      building.serving.left -= dt;
      if (building.serving.left <= 0) {
        const customer = building.serving.customer;
        building.serving = null;
        const at = building.queue.indexOf(customer);
        if (at !== -1) building.queue.splice(at, 1);
        const seatsTaken = building.seats || 0;
        if (seatsTaken < CUSTOMER.maxSeats && customer.state !== 'leave') {
          building.seats = seatsTaken + 1;
          customer.seat = seatsTaken;
          customer.state = 'toSeat';
        } else {
          // No free stool: pay at the counter and go.
          return payCustomer(customer) | EVENT_SLURP;
        }
      }
      return events;
    }
    const front = building.queue[0];
    if (front && front.state === 'queue') {
      building.cooking = { customer: front, left: cookTimeFor(building), total: cookTimeFor(building) };
      return events | EVENT_SIZZLE;
    }
    return events;
  }

  function endDay() {
    const wages = STAFF.chef.wage * state.staff.chef + STAFF.server.wage * state.staff.server + STAFF.cleaner.wage * state.staff.cleaner;
    const stats = state.dayStats;
    stats.wages = wages;
    const revenueTotal = Object.values(stats.revenue).reduce((a, b) => a + b, 0) + stats.tips;
    const net = revenueTotal - wages - stats.ingredients;
    state.money = Math.max(0, state.money - wages - stats.ingredients);
    const stars = net >= 150 ? 3 : net >= 60 ? 2 : net > 0 ? 1 : 0;
    state.lastReport = {
      day: state.day, revenue: { ...stats.revenue }, tips: stats.tips,
      ingredients: stats.ingredients, wages, net, stars,
      dishes: stats.dishes, money: state.money, netWorth: netWorth(),
    };
    state.dayStats = emptyDayStats();
    for (const slot of state.slots) {
      if (slot.building) { slot.building.revenue = 0; slot.building.served = 0; slot.building.seats = 0; }
    }
    state.customers = [];
    state.coins = [];
    state.day += 1;
    state.dayTime = 0;
    state.spawnTimer = 2;
    if (state.best.day < state.day - 1) state.best.day = state.day - 1;
    if (netWorth() > state.best.netWorth) state.best.netWorth = netWorth();
    state.screen = 'profit';
    if (state.money <= 0 && builtStalls().length === 0) {
      state.lost = true;
      state.screen = 'lose';
      return EVENT_DAY_END | EVENT_LOSE;
    }
    return EVENT_DAY_END;
  }

  function step(dt) {
    let events = 0;
    // state.time is advanced by main.js every frame (it also drives title-screen steam),
    // so the simulation clock here is the day clock only.
    if (state.screen !== 'play') return events;
    state.dayTime += dt;
    if (state.dayTime >= DAY_SECONDS) return endDay();

    // Spawn customers.
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const built = builtStalls().length;
      const interval = Math.max(
        CUSTOMER.spawnMin,
        CUSTOMER.spawnBase - CUSTOMER.spawnPerDay * (state.day - 1) - CUSTOMER.spawnPerStall * built,
      );
      state.spawnTimer = interval * range(random, 0.8, 1.25);
      if (state.customers.length < 24) spawnCustomer();
    }

    for (const slot of state.slots) events |= stepStall(slot, dt, events);
    for (let i = state.customers.length - 1; i >= 0; i -= 1) {
      events |= stepCustomer(state.customers[i], dt, events);
      const customer = state.customers[i];
      // A customer who paid walks off the street; anyone leaving is gone past the edge.
      const walkedOff = customer.state === 'leave' && (customer.x < -35 || customer.x > FIELD.width + 35);
      if (walkedOff) state.customers.splice(i, 1);
    }

    // Coins fly to the money counter; steam rises; floats fade.
    for (let i = state.coins.length - 1; i >= 0; i -= 1) {
      const coin = state.coins[i];
      coin.t += dt / coin.dur;
      if (coin.t >= 1) state.coins.splice(i, 1);
    }
    for (let i = state.steam.length - 1; i >= 0; i -= 1) {
      const puff = state.steam[i];
      puff.y -= puff.vy * dt;
      puff.life -= dt;
      puff.r += dt * 6;
      if (puff.life <= 0) state.steam.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const float = state.floats[i];
      float.y -= 26 * dt;
      float.life -= dt;
      if (float.life <= 0) state.floats.splice(i, 1);
    }
    return events;
  }

  function buildStall(slotIndex, key) {
    const slot = state.slots[slotIndex];
    const def = BUILDINGS[key];
    if (!slot || slot.building || !def || state.money < def.cost) return false;
    state.money -= def.cost;
    slot.building = { type: key, level: 1, queue: [], cooking: null, serving: null, seats: 0, revenue: 0, served: 0 };
    return true;
  }

  function upgradeStall(slotIndex) {
    const slot = state.slots[slotIndex];
    if (!slot || !slot.building || slot.building.level > 1 || state.money < UPGRADE.cost) return false;
    state.money -= UPGRADE.cost;
    slot.building.level = 2;
    return true;
  }

  function demolishStall(slotIndex) {
    const slot = state.slots[slotIndex];
    if (!slot || !slot.building) return false;
    for (const customer of [...slot.building.queue]) leaveAngry(customer);
    slot.building = null;
    state.money += UPGRADE.refund;
    return true;
  }

  function hire(key) {
    if (state.staff[key] === undefined || state.staff[key] >= MAX_STAFF_EACH) return false;
    state.staff[key] += 1;
    return true;
  }

  function fire(key) {
    if (state.staff[key] === undefined || state.staff[key] <= 0) return false;
    state.staff[key] -= 1;
    return true;
  }

  function dailyWages() {
    return STAFF.chef.wage * state.staff.chef + STAFF.server.wage * state.staff.server + STAFF.cleaner.wage * state.staff.cleaner;
  }

  return {
    state, reset, step, buildStall, upgradeStall, demolishStall, hire, fire,
    netWorth, builtStalls, dailyWages, priceFor, cookTimeFor, serveTimeFor, endDay,
    queueSpot, seatSpot, slotFront,
  };
}
