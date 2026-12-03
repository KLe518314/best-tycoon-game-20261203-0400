// Every tuning number, colour and layout constant in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One in-game day, in real seconds. */
export const DAY_SECONDS = 90;

/** Starting cash and the win line. */
export const START_MONEY = 400;
export const WIN_NET_WORTH = 5000;

/** The eight buildable plots: two rows of four along the night-market street. */
export const SLOTS = [
  { x: 40, y: 108 }, { x: 350, y: 108 }, { x: 660, y: 108 }, { x: 970, y: 108 },
  { x: 40, y: 452 }, { x: 350, y: 452 }, { x: 660, y: 452 }, { x: 970, y: 452 },
];
export const SLOT_W = 270;
export const SLOT_H = 148;

/** The street lane customers walk along between the two rows of stalls. */
export const LANE_Y = 348;

/** What can be built on a plot. price = what a customer pays per dish, ingredient = what
 *  the dish costs us, cookTime/serveTime in seconds. */
export const BUILDINGS = {
  ramen: {
    key: 'ramen', name: 'Ramen Cart', cost: 100, price: 8, ingredient: 1.5,
    cookTime: 7, serveTime: 3, dish: 'Ramen', color: '#d94f30',
    awning: ['#e0523d', '#fff3e0'], sign: '#ffe9c9', blurb: 'Steaming bowls, big margins',
  },
  gyoza: {
    key: 'gyoza', name: 'Gyoza Stand', cost: 180, price: 6, ingredient: 1.0,
    cookTime: 5, serveTime: 2.5, dish: 'Gyoza', color: '#e8a13a',
    awning: ['#f2b544', '#fff3e0'], sign: '#ffefd2', blurb: 'Crispy dumplings, quick to fry',
  },
  tea: {
    key: 'tea', name: 'Tea House', cost: 250, price: 4, ingredient: 0.5,
    cookTime: 3, serveTime: 2, dish: 'Tea', color: '#3f9e7a',
    awning: ['#43a884', '#fff3e0'], sign: '#dff5e9', blurb: 'Slow-sipped, served in seconds',
  },
  dessert: {
    key: 'dessert', name: 'Dessert Cart', cost: 320, price: 7, ingredient: 1.2,
    cookTime: 6, serveTime: 3, dish: 'Dessert', color: '#c65f9e',
    awning: ['#d06aa9', '#fff3e0'], sign: '#ffe4f1', blurb: 'Sweet finish, sweet tips',
  },
};
export const BUILDING_ORDER = ['ramen', 'gyoza', 'tea', 'dessert'];

/** One upgrade per stall: faster cooking and a higher price. */
export const UPGRADE = { cost: 150, cookFactor: 0.6, priceBonus: 2, refund: 50 };

/** Staff for hire. Each hire stacks: chefs speed every stall's cooking, servers speed
 *  serving, cleaners slow the patience drain. Wages are charged at the end of each day. */
export const STAFF = {
  chef: { key: 'chef', name: 'Chef', wage: 30, desc: 'Cooks 40% faster', icon: 'chef' },
  server: { key: 'server', name: 'Server', wage: 20, desc: 'Serves 40% faster', icon: 'server' },
  cleaner: { key: 'cleaner', name: 'Cleaner', wage: 15, desc: 'Patience drains 40% slower', icon: 'cleaner' },
};
export const STAFF_ORDER = ['chef', 'server', 'cleaner'];
export const MAX_STAFF_EACH = 3;

/** Customer tuning. */
export const CUSTOMER = {
  walkSpeed: 95,
  patience: 26,
  eatTime: 4.5,
  maxQueue: 3,
  maxSeats: 2,
  spawnBase: 5.0,
  spawnPerDay: 0.28,
  spawnMin: 1.9,
  spawnPerStall: 0.35,
  maxTip: 3,
};

export const PALETTE = {
  skyTop: '#141233',
  skyMid: '#241a4d',
  skyLow: '#3a2060',
  ground: '#2b1d3a',
  street: '#4a3348',
  streetLine: '#6b4a5e',
  wood: '#7a4a26',
  woodDark: '#5d3418',
  woodLight: '#a06a3a',
  panel: '#241a33',
  panelEdge: '#4a3560',
  cream: '#fff3e0',
  text: '#fff7ea',
  muted: '#c9b8d6',
  gold: '#f2c94c',
  goldDark: '#c9971f',
  red: '#e0523d',
  green: '#7ddc8a',
  pink: '#ff7ab8',
  neon: '#ff5e78',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'steam-and-noodles.best';
