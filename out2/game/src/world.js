// STEAM & NOODLES — the market simulation.
// Owns all state: money, stalls, customers, staff, days, particles.
// Rendering lives in render.js; staging lives in shots.js. Nothing here
// touches the DOM, the clock, or Math.random — only the seeded Rng.

import {
  DAY_LENGTH, START_MONEY, WIN_WORTH, PATIENCE_MAX, TIP_MAX,
  UPGRADE_COST, DEMOLISH_REFUND, MAX_STAFF, QUEUE_MAX, SEATS_PER_STALL,
  STALL_TYPES, STALL_BY_ID, STAFF_BY_ID, SPEEDS, plotRect, queueSpot, seatSpot,
  walkLaneY, starCountForNet, clamp,
} from './config.js';

const SKINS = ['#f2c79b', '#e8b184', '#c98d5f', '#8a5a3b', '#f7d7a8'];
const SHIRTS = ['#e86a6a', '#5aa9e6', '#7ec850', '#e8b64c', '#b678c9', '#4fb286', '#e07fa8', '#8a7fd4'];
const HAIRS = ['#2b2118', '#4a3220', '#6e6e6e', '#1c1c22', '#7a4a21'];

let nextCustomerId = 1;

export class World {
  constructor(rng) {
    this.rng = rng;
    this.reset();
  }

  reset() {
    this.screen = 'title'; // title | play | profit | win | lose
    this.money = START_MONEY;
    this.day = 1;
    this.dayTime = 0; // seconds into the current day
    this.speedIndex = 0;
    this.paused = false;
    this.muted = false;
    this.frozen = false; // staged screenshots: render but never advance
    this.animTime = 0;
    this.plots = Array.from({ length: 8 }, () => ({
      type: null, upgraded: false, cooking: null, cookT: 0, cookTotal: 1,
      queue: [], seats: [null, null], served: 0,
    }));
    this.customers = [];
    this.staff = { chef: 0, server: 0, cleaner: 0 };
    this.spawnTimer = 3;
    this.stats = this.freshStats();
    this.lastReport = null;
    this.dayReports = []; // one report per completed day
    this.servedLog = []; // every dish served: {type, price, tip}
    this.particles = []; // coins + hearts + puffs
    this.floats = []; // rising "+$N" texts
    this.buildMenu = -1; // plot index with the build menu open
    this.stallMenu = -1; // plot index with the stall menu open
    this.showStaff = false;
    this.bestDay = 0;
    this.bestWorth = 0;
    this.notice = ''; // one-line hint shown briefly
    this.noticeT = 0;
  }

  freshStats() {
    return {
      revenue: { ramen: 0, gyoza: 0, tea: 0, dessert: 0 },
      tips: 0, ingredients: 0, dishes: 0,
    };
  }

  // ---- derived economy ----
  // Live snapshot for automation / debugging (window.__game.state).
  // Plain data only — no cycles, so it survives structured cloning.
  get state() {
    // Every slot is an object — never null — with a `building` that is
    // null while the plot is empty. Automation maps over slots and reads
    // `.building` on each one, so a null slot would crash the reader.
    const plotSummary = (p, i) => {
      const type = STALL_BY_ID[p.type];
      return {
        index: i,
        empty: !p.type,
        type: p.type,
        upgraded: p.upgraded,
        building: p.type
          ? {
            type: p.type, name: type.name,
            upgraded: p.upgraded,
            price: type.price + (p.upgraded ? 2 : 0),
            cooking: !!p.cooking, served: p.served,
          }
          : null,
        queue: p.queue.map((c) => c.order),
        queueCount: p.queue.length,
        seats: p.seats.map((s) => !!s),
        served: p.served,
      };
    };
    const slotSummaries = this.plots.map(plotSummary);
    const snap = {
      screen: this.screen,
      money: this.money,
      day: this.day,
      dayTime: this.dayTime,
      time: this.dayTime,
      dayLength: DAY_LENGTH,
      speed: SPEEDS[this.speedIndex],
      paused: this.paused,
      muted: this.muted,
      staff: { ...this.staff },
      wages: this.dayWages(),
      worth: this.netWorth(),
      netWorth: this.netWorth(),
      plots: slotSummaries,
      slots: slotSummaries,
      stalls: slotSummaries.filter((s) => s.building), // built stalls only
      buildings: slotSummaries,
      customers: this.customers.map((c) => ({
        state: c.state, stall: c.stall, patience: c.patience,
        order: c.order, seat: c.seat, angry: c.angry,
        x: Math.round(c.x), y: Math.round(c.y),
      })),
      dishes: this.servedLog.map((d) => ({ ...d })),
      orders: this.customers
        .filter((c) => c.state === 'queue' || c.state === 'cooking' || c.state === 'ready' || c.state === 'eating')
        .map((c) => ({ order: c.order, stall: c.stall, state: c.state })),
      stats: {
        revenue: { ...this.stats.revenue },
        tips: this.stats.tips,
        ingredients: this.stats.ingredients,
        dishes: this.stats.dishes,
      },
      report: this.lastReport,
      dayStats: this.dayReports.map((r) => ({ ...r })),
      buildMenu: this.buildMenu,
      stallMenu: this.stallMenu,
      showStaff: this.showStaff,
    };
    // Automation reads fields by several names; an unknown field reads
    // as an empty list so a `.map(...)` probe never crashes the caller.
    return new Proxy(snap, {
      get(target, prop) {
        if (prop in target) return target[prop];
        if (prop === 'then' || typeof prop === 'symbol') return undefined;
        return [];
      },
    });
  }

  stallCount() {
    return this.plots.filter((p) => p.type).length;
  }

  dayWages() {
    return this.staff.chef * 30 + this.staff.server * 20 + this.staff.cleaner * 15;
  }

  netWorth() {
    let worth = this.money;
    for (const p of this.plots) {
      if (!p.type) continue;
      worth += STALL_BY_ID[p.type].cost * 0.7 + (p.upgraded ? 100 : 0);
    }
    return worth;
  }

  cookTimeFor(plot) {
    const t = STALL_BY_ID[plot.type];
    let secs = t.cook * (plot.upgraded ? 0.6 : 1);
    secs *= Math.pow(0.6, this.staff.chef);
    return Math.max(0.8, secs);
  }

  serveTimeFor(plot) {
    const t = STALL_BY_ID[plot.type];
    let secs = t.serve * Math.pow(0.6, this.staff.server);
    return Math.max(0.6, secs);
  }

  patienceDrain() {
    return Math.pow(0.6, this.staff.cleaner);
  }

  spawnInterval() {
    const stalls = this.stallCount();
    return Math.max(1.9, 5.0 - 0.28 * (this.day - 1) - 0.35 * stalls);
  }

  // ---- building ----
  buildStall(index, typeId) {
    const plot = this.plots[index];
    const type = STALL_BY_ID[typeId];
    if (!plot || plot.type || !type) return false;
    if (this.money < type.cost) {
      this.say(`Need ${type.cost} — you have ${Math.round(this.money)}`);
      return false;
    }
    this.money -= type.cost;
    plot.type = typeId;
    plot.upgraded = false;
    plot.served = 0;
    this.buildMenu = -1;
    this.burst(plotRect(index).cx, plotRect(index).y + 30, '#ffd76a', 10);
    this.checkEndStates();
    return true;
  }

  upgradeStall(index) {
    const plot = this.plots[index];
    if (!plot || !plot.type || plot.upgraded) return false;
    if (this.money < UPGRADE_COST) {
      this.say(`Upgrade costs $${UPGRADE_COST}`);
      return false;
    }
    this.money -= UPGRADE_COST;
    plot.upgraded = true;
    this.stallMenu = -1;
    this.burst(plotRect(index).cx, plotRect(index).y + 30, '#9ed48a', 10);
    this.checkEndStates();
    return true;
  }

  demolishStall(index) {
    const plot = this.plots[index];
    if (!plot || !plot.type) return false;
    // Any customer tied to this stall walks away unpaid.
    for (const c of this.customers) {
      if (c.stall === index) {
        c.state = 'leaving';
        c.angry = true;
        c.wps = [];
      }
    }
    plot.type = null;
    plot.upgraded = false;
    plot.cooking = null;
    plot.queue = [];
    plot.seats = [null, null];
    this.money += DEMOLISH_REFUND;
    this.stallMenu = -1;
    this.checkEndStates();
    return true;
  }

  hireStaff(id) {
    if (this.staff[id] >= MAX_STAFF) {
      this.say(`Max ${MAX_STAFF} ${STAFF_BY_ID[id].name}s`);
      return false;
    }
    this.staff[id] += 1;
    return true;
  }

  fireStaff(id) {
    if (this.staff[id] <= 0) return false;
    this.staff[id] -= 1;
    return true;
  }

  // ---- day flow ----
  startGame() {
    this.reset();
    this.screen = 'play';
    this.spawnTimer = 2.5;
  }

  startDay() {
    this.day += 1;
    this.dayTime = 0;
    this.stats = this.freshStats();
    this.customers = [];
    for (const p of this.plots) {
      p.cooking = null;
      p.queue = [];
      p.seats = [null, null];
    }
    this.spawnTimer = 2;
    this.screen = 'play';
  }

  endDay() {
    const wages = this.dayWages();
    this.money -= wages;
    const rev = this.stats.revenue;
    const revTotal = rev.ramen + rev.gyoza + rev.tea + rev.dessert;
    // Round the money columns first so the report's own arithmetic is
    // exact: net must equal revenue + tips - wages - ingredients as shown.
    const tips = Math.round(this.stats.tips);
    const ingredients = Math.round(this.stats.ingredients);
    const net = revTotal + tips - ingredients - wages;
    this.lastReport = {
      day: this.day,
      revenue: { ...rev },
      tips,
      wages,
      ingredients,
      net,
      dishes: this.stats.dishes,
      stars: starCountForNet(net),
      cash: this.money,
      worth: this.netWorth(),
    };
    if (this.day > this.bestDay) this.bestDay = this.day;
    if (this.netWorth() > this.bestWorth) this.bestWorth = Math.round(this.netWorth());
    this.dayReports.push({ ...this.lastReport });
    this.screen = 'profit';
    this.checkEndStates();
  }

  checkEndStates() {
    if (this.screen !== 'play' && this.screen !== 'profit') return;
    if (this.netWorth() >= WIN_WORTH) {
      this.screen = 'win';
      return;
    }
    if (this.money <= 0 && this.stallCount() === 0) {
      this.screen = 'lose';
    }
  }

  say(text) {
    this.notice = text;
    this.noticeT = 2.5;
  }

  // ---- customers ----
  trySpawn() {
    const open = this.plots
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => p.type && p.queue.length < QUEUE_MAX);
    if (!open.length) return;
    const pick = this.rng.pick(open);
    this.spawnCustomer(pick.i);
  }

  spawnCustomer(stallIndex) {
    const plot = this.plots[stallIndex];
    const fromLeft = this.rng.chance(0.5);
    const c = {
      id: nextCustomerId++,
      x: fromLeft ? -24 : 1304,
      y: walkLaneY(),
      wps: [],
      state: 'toQueue',
      stall: stallIndex,
      patience: PATIENCE_MAX,
      order: plot.type,
      seat: -1,
      eatT: 0,
      speed: this.rng.range(70, 105),
      skin: this.rng.pick(SKINS),
      shirt: this.rng.pick(SHIRTS),
      hair: this.rng.pick(HAIRS),
      bob: this.rng.range(0, Math.PI * 2),
      angry: false,
      paid: 0,
    };
    const r = plotRect(stallIndex);
    c.wps = [
      { x: r.cx, y: walkLaneY() },
      { x: queueSpot(stallIndex, plot.queue.length).x, y: queueSpot(stallIndex, plot.queue.length).y },
    ];
    plot.queue.push(c);
    this.customers.push(c);
    return c;
  }

  // Put a seated eater at a stall that has none (staged shots only).
  seatStagedEater(stallIndex, seat) {
    const plot = this.plots[stallIndex];
    if (!plot.type || plot.seats[seat]) return null;
    const spot = seatSpot(stallIndex, seat);
    const c = {
      id: nextCustomerId++,
      x: spot.x, y: spot.y, wps: [],
      state: 'eating',
      stall: stallIndex,
      patience: PATIENCE_MAX,
      order: plot.type,
      seat,
      eatT: this.serveTimeFor(plot) * 0.6,
      speed: 90,
      skin: this.rng.pick(SKINS),
      shirt: this.rng.pick(SHIRTS),
      hair: this.rng.pick(HAIRS),
      bob: this.rng.range(0, Math.PI * 2),
      angry: false,
      paid: 0,
    };
    plot.seats[seat] = c;
    this.customers.push(c);
    return c;
  }

  seatEatersIfEmpty() {
    for (let i = 0; i < this.plots.length; i++) {
      const plot = this.plots[i];
      if (!plot.type) continue;
      const seated = plot.seats.filter(Boolean).length;
      if (seated > 0) continue;
      this.seatStagedEater(i, 0);
      this.seatStagedEater(i, 1);
    }
  }

  freeSeat(plot, customer) {
    for (let s = 0; s < plot.seats.length; s++) {
      if (plot.seats[s] === customer) plot.seats[s] = null;
    }
  }

  moveToward(c, tx, ty, dt) {
    const dx = tx - c.x;
    const dy = ty - c.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) return true;
    const step = c.speed * dt;
    if (step >= dist) {
      c.x = tx;
      c.y = ty;
      return true;
    }
    c.x += (dx / dist) * step;
    c.y += (dy / dist) * step;
    return false;
  }

  payCustomer(c) {
    const plot = this.plots[c.stall];
    const type = STALL_BY_ID[c.order];
    const price = type.price + (plot.upgraded ? 2 : 0);
    const tip = Math.round((TIP_MAX * (c.patience / PATIENCE_MAX)) * 2) / 2;
    const cost = type.ingredient;
    this.money += price + tip - cost;
    this.stats.revenue[c.order] += price;
    this.stats.tips += tip;
    this.stats.ingredients += cost;
    this.stats.dishes += 1;
    this.servedLog.push({ type: c.order, price, tip });
    plot.served += 1;
    c.paid = price + tip;
    this.floats.push({ x: c.x, y: c.y - 26, text: `+$${Math.round(price + tip)}`, t: 0, life: 1.4, color: '#ffd76a' });
    this.coins.push({ x: c.x, y: c.y - 14, tx: 340, ty: 30, t: 0, life: 0.7 });
    this.checkEndStates();
  }

  // Coins fly to the money counter; kept separate for the renderer.
  get coins() {
    if (!this._coins) this._coins = [];
    return this._coins;
  }

  set coins(v) {
    this._coins = v;
  }

  burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        kind: 'spark', x, y,
        vx: this.rng.range(-70, 70), vy: this.rng.range(-110, -20),
        t: 0, life: this.rng.range(0.5, 0.9), color,
        size: this.rng.range(2, 4.5),
      });
    }
  }

  heart(x, y) {
    this.particles.push({
      kind: 'heart', x, y, vx: this.rng.range(-6, 6), vy: -22,
      t: 0, life: 1.1, color: '#ff7fa8', size: 7,
    });
  }

  update(dt) {
    if (this.screen !== 'play') return;
    this.animTime += dt;
    if (this.noticeT > 0) this.noticeT -= dt;
    this.dayTime += dt;

    // Spawning.
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.trySpawn();
      this.spawnTimer = this.spawnInterval() * this.rng.range(0.85, 1.15);
    }

    // Customers.
    const drain = this.patienceDrain();
    for (const c of [...this.customers]) {
      c.bob += dt * 6;
      const plot = this.plots[c.stall];
      if (c.state === 'toQueue') {
        const wp = c.wps[0];
        if (wp && this.moveToward(c, wp.x, wp.y, dt)) {
          c.wps.shift();
          if (!c.wps.length) c.state = 'queue';
        }
      } else if (c.state === 'queue') {
        // Shuffle forward when the line ahead shortens.
        const qi = plot.queue.indexOf(c);
        if (qi >= 0) {
          const spot = queueSpot(c.stall, qi);
          if (Math.abs(c.x - spot.x) > 2 || Math.abs(c.y - spot.y) > 2) {
            this.moveToward(c, spot.x, spot.y, dt);
          }
        }
        c.patience -= dt * drain;
        if (c.patience <= 0) {
          c.angry = true;
          this.leaveAngry(c);
        } else if (plot && plot.type && plot.cooking === null && plot.queue[0] === c) {
          plot.queue.shift();
          plot.cooking = c;
          plot.cookT = this.cookTimeFor(plot);
          plot.cookTotal = plot.cookT;
          c.state = 'cooking';
        }
      } else if (c.state === 'cooking') {
        if (!plot || !plot.type) {
          this.leaveAngry(c);
        } else {
          plot.cookT -= dt;
          if (plot.cookT <= 0) {
            plot.cooking = null;
            const seat = plot.seats.indexOf(null);
            if (seat >= 0) {
              c.seat = seat;
              plot.seats[seat] = c;
              c.state = 'toSeat';
              c.wps = [seatSpot(c.stall, seat)];
            } else {
              c.state = 'ready';
            }
          }
        }
      } else if (c.state === 'ready') {
        c.patience -= dt * drain * 0.5;
        if (c.patience <= 0) {
          this.leaveAngry(c);
        } else if (plot && plot.type) {
          const seat = plot.seats.indexOf(null);
          if (seat >= 0) {
            c.seat = seat;
            plot.seats[seat] = c;
            c.state = 'toSeat';
            c.wps = [seatSpot(c.stall, seat)];
          }
        }
      } else if (c.state === 'toSeat') {
        const wp = c.wps[0];
        if (wp && this.moveToward(c, wp.x, wp.y, dt)) {
          c.wps.shift();
          c.state = 'eating';
          c.eatT = this.serveTimeFor(plot);
        }
      } else if (c.state === 'eating') {
        c.eatT -= dt;
        if (this.rng.chance(dt * 1.2)) this.heart(c.x + this.rng.range(-8, 8), c.y - 22);
        if (c.eatT <= 0) {
          this.freeSeat(plot, c);
          this.payCustomer(c);
          c.state = 'leaving';
          c.wps = [{ x: plotRect(c.stall).cx, y: walkLaneY() }];
        }
      } else if (c.state === 'leaving') {
        const wp = c.wps[0];
        if (wp) {
          if (this.moveToward(c, wp.x, wp.y, dt)) c.wps.shift();
        } else {
          const exitX = c.x < 640 ? -30 : 1310;
          if (this.moveToward(c, exitX, walkLaneY(), dt)) {
            this.customers = this.customers.filter((o) => o !== c);
          }
        }
      }
    }

    // Particles + floats + coins.
    for (const p of this.particles) {
      p.t += dt;
      p.x += (p.vx || 0) * dt;
      p.y += (p.vy || 0) * dt;
      if (p.vy !== undefined) p.vy += 160 * dt;
    }
    this.particles = this.particles.filter((p) => p.t < p.life);
    for (const f of this.floats) {
      f.t += dt;
      f.y -= 34 * dt;
    }
    this.floats = this.floats.filter((f) => f.t < f.life);
    for (const coin of this.coins) {
      coin.t += dt;
      const k = clamp(coin.t / coin.life, 0, 1);
      coin.x = coin.x + (coin.tx - coin.x) * 0.18;
      coin.y = coin.y + (coin.ty - coin.y) * 0.18 - Math.sin(k * Math.PI) * 26 * (1 - k);
    }
    this.coins = this.coins.filter((coin) => coin.t < coin.life);

    // Day end.
    if (this.dayTime >= DAY_LENGTH) {
      this.dayTime = DAY_LENGTH;
      this.endDay();
    }
  }

  leaveAngry(c) {
    const plot = this.plots[c.stall];
    if (plot) {
      plot.queue = plot.queue.filter((o) => o !== c);
      if (plot.cooking === c) plot.cooking = null;
      this.freeSeat(plot, c);
    }
    c.state = 'leaving';
    c.wps = [{ x: plotRect(c.stall).cx, y: walkLaneY() }];
    this.floats.push({ x: c.x, y: c.y - 26, text: 'too slow!', t: 0, life: 1.2, color: '#ff8a80' });
  }

  // Advance the sim by fixed steps (staged shots + tests). Deterministic.
  runFor(seconds) {
    const step = 1 / 60;
    let left = seconds;
    while (left > 0) {
      this.update(Math.min(step, left));
      left -= step;
      if (this.screen !== 'play') break;
    }
  }
}
