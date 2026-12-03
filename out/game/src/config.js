// STEAM & NOODLES — shared constants for the night-market tycoon.
// Everything the sim and the renderer agree on lives here: the economy,
// the stall and staff tables, and the fixed 1280x720 layout geometry.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const DAY_LENGTH = 90; // seconds per market day
export const START_MONEY = 400;
export const WIN_WORTH = 5000;
export const PATIENCE_MAX = 26; // seconds a customer will wait in line
export const TIP_MAX = 3; // dollars, scaled by patience left
export const UPGRADE_COST = 150;
export const DEMOLISH_REFUND = 50;
export const MAX_STAFF = 3;
export const QUEUE_MAX = 3; // waiting customers per stall
export const SEATS_PER_STALL = 2;
export const SPEEDS = [1, 2, 3];

// A stall type: what it costs, what it sells, how fast it cooks/serves.
export const STALL_TYPES = [
  {
    id: 'ramen', name: 'Ramen Cart', short: 'RAMEN CART',
    cost: 100, price: 8, ingredient: 1.50, cook: 7, serve: 3,
    color: '#e05a4e', dark: '#a03a32', sign: '#f2e3c8',
    blurb: 'Steaming bowls, big margins',
  },
  {
    id: 'gyoza', name: 'Gyoza Stand', short: 'GYOZA STAND',
    cost: 180, price: 6, ingredient: 1.00, cook: 5, serve: 2.5,
    color: '#e8b64c', dark: '#a37c22', sign: '#f2e3c8',
    blurb: 'Crispy dumplings, quick to fry',
  },
  {
    id: 'tea', name: 'Tea House', short: 'TEA HOUSE',
    cost: 250, price: 4, ingredient: 0.50, cook: 3, serve: 2,
    color: '#4fb286', dark: '#2f7d5a', sign: '#dcefe6',
    blurb: 'Slow-sipped, served in seconds',
  },
  {
    id: 'dessert', name: 'Dessert Cart', short: 'DESSERT CART',
    cost: 320, price: 7, ingredient: 1.20, cook: 6, serve: 3,
    color: '#b678c9', dark: '#7d4a90', sign: '#ecd9f2',
    blurb: 'Sweet finish, sweet tips',
  },
];

export const STALL_BY_ID = Object.fromEntries(STALL_TYPES.map((t) => [t.id, t]));

// Staff: each hire stacks, each one makes its effect 40% stronger.
export const STAFF_TYPES = [
  { id: 'chef', name: 'Chef', wage: 30, blurb: 'Cooks 40% faster', color: '#f5f0e6' },
  { id: 'server', name: 'Server', wage: 20, blurb: 'Serves 40% faster', color: '#7fd4c0' },
  { id: 'cleaner', name: 'Cleaner', wage: 15, blurb: 'Patience drains 40% slower', color: '#9ed48a' },
];

export const STAFF_BY_ID = Object.fromEntries(STAFF_TYPES.map((s) => [s.id, s]));

// ---- fixed layout geometry (canvas space, 1280x720) ----
export const TOPBAR = { x: 0, y: 0, w: 1280, h: 60 };
export const TOPBAR_BUTTONS = {
  staff: { x: 963, y: 8, w: 104, h: 44 },
  speed: { x: 1072, y: 8, w: 52, h: 44 },
  pause: { x: 1130, y: 8, w: 52, h: 44 },
  mute: { x: 1188, y: 8, w: 54, h: 44 },
};
export const MONEY_TARGET = { x: 340, y: 30 }; // coins fly here

// Eight plots: two rows of four. Columns share these x bands.
export const PLOT_COLS = [40, 350, 665, 975];
export const PLOT_W = 280;
export const PLOT_ROWS = [100, 448]; // top edge of each row
export const PLOT_H = 128;

export function plotRect(index) {
  const col = index % 4;
  const row = Math.floor(index / 4);
  return {
    x: PLOT_COLS[col],
    y: PLOT_ROWS[row],
    w: PLOT_W,
    h: PLOT_H,
    cx: PLOT_COLS[col] + PLOT_W / 2,
    cy: PLOT_ROWS[row] + PLOT_H / 2,
    row,
  };
}

// Where a customer stands while queuing / eating at a stall.
// Top-row stalls serve customers below them; bottom-row stalls above them.
export function queueSpot(index, place) {
  const r = plotRect(index);
  const y = r.row === 0 ? r.y + r.h + 57 : r.y - 13;
  return { x: r.cx - 55 + place * 55, y };
}
export function seatSpot(index, seat) {
  const r = plotRect(index);
  const y = r.row === 0 ? r.y + r.h + 22 : r.y - 38;
  return { x: r.cx - 40 + seat * 80, y };
}
export function walkLaneY() {
  return 350; // the road customers cross on
}

// Build menu: centred modal with one row per stall type.
export const BUILD_MENU = { x: 330, y: 105, w: 620, h: 495 };
export function buildRowRect(i) {
  return { x: 350, y: 185 + i * 97, w: 580, h: 88 };
}
export function buildButtonRect(i) {
  const row = buildRowRect(i);
  return { x: 780, y: row.y + row.h / 2 - 22, w: 130, h: 44 };
}

// Stall menu: small centred modal for an owned stall.
export const STALL_MENU = { x: 440, y: 210, w: 400, h: 300 };
export const STALL_MENU_BUTTONS = {
  upgrade: { x: 470, y: 360, w: 340, h: 48 },
  demolish: { x: 470, y: 420, w: 340, h: 48 },
};

// Staff panel: centred modal, one row per staff type.
export const STAFF_PANEL = { x: 380, y: 140, w: 520, h: 440 };
export function staffRowRect(i) {
  return { x: 400, y: 230 + i * 100, w: 480, h: 80 };
}
export function staffHireRect(i) {
  const row = staffRowRect(i);
  return { x: 775, y: row.y + row.h / 2 - 28, w: 110, h: 56 };
}
export function staffFireRect(i) {
  const row = staffRowRect(i);
  return { x: 712, y: row.y + row.h / 2 - 20, w: 40, h: 40 };
}

// Profit report modal.
export const PROFIT_PANEL = { x: 345, y: 70, w: 590, h: 590 };
export const NEXT_DAY_BUTTON = { x: 480, y: 575, w: 320, h: 50 };

// ---- small helpers ----
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? v : v;
}

export function fmtMoney(n) {
  const whole = Math.round(n);
  const neg = whole < 0;
  const digits = String(Math.abs(whole)).split('');
  const out = [];
  while (digits.length > 3) out.unshift(digits.splice(-3).join(''));
  if (digits.length) out.unshift(digits.join(''));
  return (neg ? '-$' : '$') + out.join(',');
}

export function fmtSigned(n) {
  const v = Math.round(n);
  return (v >= 0 ? '+' : '-') + fmtMoney(Math.abs(v)).slice(0, 0) + fmtMoney(Math.abs(v)).replace('$', '$');
}

export function starCountForNet(net) {
  if (net >= 150) return 3;
  if (net >= 60) return 2;
  if (net > 0) return 1;
  return 0;
}
