// Every pixel of STEAM & NOODLES is drawn here, in canvas vectors: night sky, lanterns,
// wooden stalls with striped awnings, customers, steam, coins, hearts — no image files.

import {
  BUILDINGS, BUILDING_ORDER, CUSTOMER, DAY_SECONDS, FIELD, FONT, LANE_Y,
  PALETTE, SLOTS, SLOT_H, SLOT_W, STAFF, UPGRADE,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PROFIT = 'profit';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSE = 'lose';

// Top-bar buttons, shared with main.js click handling.
export const TOPBAR = {
  staff: { x: 962, y: 12, w: 92, h: 40 },
  speed: { x: 1062, y: 12, w: 58, h: 40 },
  pause: { x: 1128, y: 12, w: 44, h: 40 },
  mute: { x: 1180, y: 12, w: 44, h: 40 },
};

// Fixed stars for the night sky (deterministic, independent of the game RNG).
const STARS = [];
{
  let s = 1234567;
  const next = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < 90; i += 1) {
    STARS.push({ x: next() * FIELD.width, y: next() * 300, r: 0.6 + next() * 1.4, tw: next() * Math.PI * 2 });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', bold = false, font = FONT) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? '700' : '400'} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function money(n) {
  return `$${Math.floor(n).toLocaleString('en-US')}`;
}

/** A red paper lantern with a gold band, swaying gently with `time`. */
function drawLantern(ctx, x, y, scale, time, phase = 0) {
  const sway = Math.sin(time * 0.9 + phase) * 2.5;
  ctx.save();
  ctx.translate(x + sway, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(0, -16);
  ctx.stroke();
  ctx.fillStyle = '#e0523d';
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c73e2c';
  ctx.beginPath();
  ctx.ellipse(-5, 0, 4, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(5, 0, 4, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c94c';
  ctx.fillRect(-15, -4, 30, 5);
  ctx.fillRect(-15, 8, 30, 3);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.ellipse(0, -2, 6, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c94c';
  ctx.fillRect(-4, 17, 8, 4);
  ctx.restore();
}

function drawHeart(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 10, size / 10);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 3);
  ctx.bezierCurveTo(-7, -4, -3, -9, 0, -4);
  ctx.bezierCurveTo(3, -9, 7, -4, 0, 3);
  ctx.fill();
  ctx.restore();
}

/** A steaming ramen bowl, the game's mascot. */
function drawBowl(ctx, x, y, scale, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Steam curls.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i += 1) {
    const wob = Math.sin(time * 2 + i * 1.7) * 4;
    ctx.beginPath();
    ctx.moveTo(i * 14 + wob * 0.4, -34);
    ctx.bezierCurveTo(i * 14 - 8 + wob, -46, i * 14 + 8 + wob, -54, i * 14 + wob, -64);
    ctx.stroke();
  }
  // Chopsticks.
  ctx.strokeStyle = '#8a5a2a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(28, -52);
  ctx.lineTo(52, -30);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(22, -54);
  ctx.lineTo(48, -36);
  ctx.stroke();
  // Noodles.
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-26 + i * 14, -22);
    ctx.quadraticCurveTo(-20 + i * 14, -30, -14 + i * 14, -22);
    ctx.stroke();
  }
  // Bowl.
  ctx.fillStyle = '#e0523d';
  ctx.beginPath();
  ctx.moveTo(-44, -20);
  ctx.quadraticCurveTo(-40, 18, 0, 20);
  ctx.quadraticCurveTo(40, 18, 44, -20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3e0';
  ctx.fillRect(-44, -24, 88, 7);
  ctx.fillStyle = '#f2c94c';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A small food icon for a building type, drawn at (x, y) with radius ~`r`. */
export function drawFoodIcon(ctx, key, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  if (key === 'ramen') {
    ctx.fillStyle = '#e0523d';
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.2);
    ctx.quadraticCurveTo(-r * 0.8, r * 0.9, 0, r * 0.9);
    ctx.quadraticCurveTo(r * 0.8, r * 0.9, r, -r * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3e0';
    ctx.fillRect(-r, -r * 0.45, r * 2, r * 0.3);
    ctx.strokeStyle = '#8a5a2a';
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.moveTo(r * 0.2, -r * 1.1);
    ctx.lineTo(r * 0.8, -r * 0.4);
    ctx.stroke();
  } else if (key === 'gyoza') {
    ctx.fillStyle = '#f2d8a0';
    ctx.beginPath();
    ctx.arc(0, r * 0.25, r * 0.95, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c9971f';
    ctx.lineWidth = r * 0.12;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * r * 0.32, -r * 0.55);
      ctx.lineTo(i * r * 0.32, -r * 0.2);
      ctx.stroke();
    }
  } else if (key === 'tea') {
    ctx.fillStyle = '#43a884';
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, -r * 0.6);
    ctx.lineTo(r * 0.7, -r * 0.6);
    ctx.lineTo(r * 0.5, r * 0.8);
    ctx.lineTo(-r * 0.5, r * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#43a884';
    ctx.lineWidth = r * 0.22;
    ctx.beginPath();
    ctx.arc(r * 0.85, 0, r * 0.4, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = r * 0.12;
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, -r * 0.8);
    ctx.quadraticCurveTo(r * 0.2, -r * 1.1, 0, -r * 1.3);
    ctx.stroke();
  } else {
    // dessert: ice-cream cone
    ctx.fillStyle = '#d06aa9';
    ctx.beginPath();
    ctx.arc(0, -r * 0.25, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath();
    ctx.arc(-r * 0.25, -r * 0.45, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8a13a';
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, r * 0.35);
    ctx.lineTo(r * 0.6, r * 0.35);
    ctx.lineTo(0, r * 1.05);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSky(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.45, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Stars.
  for (const star of STARS) {
    const alpha = 0.35 + 0.45 * Math.abs(Math.sin(time * 0.7 + star.tw));
    ctx.fillStyle = `rgba(255,244,214,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Moon.
  ctx.fillStyle = '#ffeec2';
  ctx.beginPath();
  ctx.arc(1140, 92, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2d8a0';
  ctx.beginPath();
  ctx.arc(1128, 84, 7, 0, Math.PI * 2);
  ctx.arc(1150, 100, 5, 0, Math.PI * 2);
  ctx.fill();
  // Lantern strings across the sky.
  ctx.strokeStyle = '#1d1430';
  ctx.lineWidth = 2;
  for (const [x0, x1, y0] of [[60, 620, 66], [660, 1240, 60]]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, y0 + 34, x1, y0);
    ctx.stroke();
    const n = 5;
    for (let i = 1; i <= n; i += 1) {
      const t = i / (n + 1);
      const x = x0 + (x1 - x0) * t;
      const y = y0 + 34 * 2 * t * (1 - t) * 2 + 8;
      drawLantern(ctx, x, y + 14, 0.55, time, i * 1.3);
    }
  }
}

function drawGround(ctx) {
  // Street band.
  ctx.fillStyle = PALETTE.street;
  ctx.fillRect(0, 300, FIELD.width, 96);
  ctx.fillStyle = PALETTE.streetLine;
  for (let x = 0; x < FIELD.width; x += 64) {
    ctx.fillRect(x + 8, 344, 44, 4);
  }
  // Sidewalk strips top and bottom.
  ctx.fillStyle = '#3a2440';
  ctx.fillRect(0, 64, FIELD.width, 44);
  ctx.fillRect(0, 600, FIELD.width, 120);
  ctx.fillStyle = '#4a2f4e';
  ctx.fillRect(0, 600, FIELD.width, 6);
  // Scattered crates and a potted plant for dressing.
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(28, 640, 34, 26);
  ctx.fillRect(1230, 636, 30, 30);
  ctx.strokeStyle = PALETTE.woodLight;
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 640, 34, 26);
  ctx.strokeRect(1230, 636, 30, 30);
}

function drawEmptySlot(ctx, slot, time, hovered) {
  const { x, y } = slot.def;
  ctx.save();
  ctx.strokeStyle = hovered ? '#ffd98a' : '#8a6a9a';
  ctx.lineWidth = hovered ? 3 : 2;
  ctx.setLineDash([10, 8]);
  roundRect(ctx, x, y, SLOT_W, SLOT_H, 12);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, x, y, SLOT_W, SLOT_H, 12);
  ctx.fill();
  // Wooden sign post.
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(x + SLOT_W / 2 - 4, y + 78, 8, 52);
  ctx.fillStyle = PALETTE.wood;
  roundRect(ctx, x + SLOT_W / 2 - 62, y + 56, 124, 34, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 2;
  roundRect(ctx, x + SLOT_W / 2 - 62, y + 56, 124, 34, 6);
  ctx.stroke();
  text(ctx, 'EMPTY PLOT', x + SLOT_W / 2, y + 79, 15, PALETTE.cream, 'center', true);
  text(ctx, 'Click to build', x + SLOT_W / 2, y + 130, 14, hovered ? '#ffd98a' : PALETTE.muted, 'center');
  // Hammer + nails doodle.
  ctx.strokeStyle = '#c9b8d6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 34, y + 30);
  ctx.lineTo(x + 52, y + 14);
  ctx.stroke();
  ctx.fillStyle = '#c9b8d6';
  ctx.fillRect(x + 46, y + 8, 16, 8);
  ctx.restore();
}

function drawStall(ctx, slot, state) {
  const building = slot.building;
  const def = BUILDINGS[building.type];
  const { x, y } = slot.def;
  const time = state.time;
  ctx.save();
  // Awning: striped, always on the street-facing top edge of the stall.
  const awnY = y - 6;
  const awnH = 30;
  const stripes = 7;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = def.awning[i % 2];
    const sx = x + (i * SLOT_W) / stripes;
    ctx.beginPath();
    ctx.moveTo(sx, awnY);
    ctx.lineTo(sx + SLOT_W / stripes, awnY);
    ctx.lineTo(sx + SLOT_W / stripes + 6, awnY + awnH);
    ctx.lineTo(sx + 6, awnY + awnH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, awnY, SLOT_W, awnH);
  // Counter and body.
  const bodyY = y + 26;
  const bodyH = SLOT_H - 58;
  ctx.fillStyle = PALETTE.wood;
  roundRect(ctx, x + 6, bodyY, SLOT_W - 12, bodyH, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 2;
  for (let i = 1; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + 6 + (i * (SLOT_W - 12)) / 5, bodyY + 4);
    ctx.lineTo(x + 6 + (i * (SLOT_W - 12)) / 5, bodyY + bodyH - 4);
    ctx.stroke();
  }
  // Counter top.
  ctx.fillStyle = PALETTE.woodLight;
  roundRect(ctx, x, bodyY + bodyH - 14, SLOT_W, 16, 6);
  ctx.fill();
  // Hanging sign with the stall name.
  const signY = y + 24;
  ctx.fillStyle = def.sign;
  roundRect(ctx, x + SLOT_W / 2 - 72, signY, 144, 24, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 2;
  roundRect(ctx, x + SLOT_W / 2 - 72, signY, 144, 24, 8);
  ctx.stroke();
  text(ctx, def.name.toUpperCase(), x + SLOT_W / 2, signY + 17, 13, '#3a2415', 'center', true);
  // Food icon on the counter + price tag.
  drawFoodIcon(ctx, building.type, x + 44, bodyY + bodyH - 34, 20);
  text(ctx, `${money(priceOf(state, building))} / dish`, x + 74, bodyY + bodyH - 26, 14, PALETTE.cream, 'left', true);
  // Level star.
  if (building.level > 1) {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(x + SLOT_W - 24, bodyY + bodyH - 34, 11, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '★', x + SLOT_W - 24, bodyY + bodyH - 29, 15, '#7a4a00', 'center', true);
    text(ctx, 'UPGRADED', x + SLOT_W - 24, bodyY + bodyH - 52, 10, PALETTE.gold, 'center', true);
  }
  // Cooking progress bar + label, clear of the sign and the price.
  if (building.cooking) {
    const frac = 1 - building.cooking.left / building.cooking.total;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(ctx, x + 96, y + 54, 104, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    roundRect(ctx, x + 98, y + 56, 100 * Math.max(0, Math.min(1, frac)), 6, 3);
    ctx.fill();
    text(ctx, 'COOKING', x + 148, y + 76, 10, '#ffd98a', 'center', true);
  } else if (building.serving) {
    text(ctx, 'SERVING…', x + 148, y + 76, 11, '#7ddc8a', 'center', true);
  }
  // Queue length pips, top-right beside the sign.
  for (let i = 0; i < CUSTOMER.maxQueue; i += 1) {
    ctx.fillStyle = i < building.queue.length ? '#ff7ab8' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(x + SLOT_W - 20 - i * 18, bodyY + 14, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // A lantern on the stall's corner.
  drawLantern(ctx, x + SLOT_W - 14, y + 44, 0.5, time, x);
  ctx.restore();
}

function priceOf(state, building) {
  return BUILDINGS[building.type].price + (building.level > 1 ? UPGRADE.priceBonus : 0);
}

function drawCustomer(ctx, customer, state) {
  const bob = Math.sin(customer.bob) * 2;
  const x = customer.x;
  const y = customer.y + bob * 0.4;
  ctx.save();
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, customer.y + 16, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = customer.shirt;
  roundRect(ctx, x - 11, y - 2, 22, 20, 7);
  ctx.fill();
  // Head.
  ctx.fillStyle = customer.skin;
  ctx.beginPath();
  ctx.arc(x, y - 12, 10, 0, Math.PI * 2);
  ctx.fill();
  // Hair.
  ctx.fillStyle = customer.hair;
  ctx.beginPath();
  ctx.arc(x, y - 14, 10, Math.PI, 0);
  ctx.fill();
  // Eyes.
  ctx.fillStyle = '#241a33';
  ctx.beginPath();
  ctx.arc(x - 3.5, y - 11, 1.4, 0, Math.PI * 2);
  ctx.arc(x + 3.5, y - 11, 1.4, 0, Math.PI * 2);
  ctx.fill();
  if (customer.angry) {
    ctx.strokeStyle = '#241a33';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 3);
    ctx.lineTo(x + 5, y - 3);
    ctx.stroke();
  }
  // Patience bar while waiting.
  if (customer.state === 'queue' || customer.state === 'toQueue') {
    const frac = Math.max(0, customer.patience / customer.maxPatience);
    const color = frac > 0.5 ? '#7ddc8a' : frac > 0.25 ? '#f2c94c' : '#e0523d';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x - 18, y - 34, 36, 6, 3);
    ctx.fill();
    ctx.fillStyle = color;
    roundRect(ctx, x - 17, y - 33, 34 * frac, 4, 2);
    ctx.fill();
    // Thought bubble with the order.
    if (customer.order) {
      ctx.fillStyle = 'rgba(255,247,234,0.95)';
      ctx.beginPath();
      ctx.arc(x + 20, y - 40, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + 12, y - 30, 4, 0, Math.PI * 2);
      ctx.fill();
      drawFoodIcon(ctx, customer.order, x + 20, y - 40, 9);
    }
  }
  // Hearts while eating.
  if (customer.state === 'eat' || customer.state === 'toSeat') {
    const t = state.time * 2;
    drawHeart(ctx, x - 8, y - 34 + Math.sin(t) * 2, 9, '#ff7ab8');
    drawHeart(ctx, x + 9, y - 38 + Math.cos(t * 1.3) * 2, 7, '#ff9ec7');
    // A bowl on the counter in front of them.
    drawFoodIcon(ctx, customer.order || 'ramen', x, y + 8, 8);
  }
  ctx.restore();
}

/** The chef / server / cleaner figures that make the market feel staffed. */
function drawStaffFigures(ctx, state) {
  const built = state.slots.filter((s) => s.building);
  if (built.length === 0) return;
  const first = built[0];
  if (state.staff.chef > 0) {
    // Chef beside the first stall, stirring a pot on the street side.
    const topRow = first.def.y < 300;
    const fx = first.def.x + SLOT_W + 16;
    const fy = topRow ? first.def.y + SLOT_H + 26 : first.def.y - 26;
    ctx.save();
    // Pot with steam.
    ctx.fillStyle = '#3a3a4a';
    ctx.beginPath();
    ctx.arc(fx - 26, fy + 12, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx - 26, fy - 2);
    ctx.quadraticCurveTo(fx - 30, fy - 10, fx - 26, fy - 16);
    ctx.stroke();
    // Body and head.
    ctx.fillStyle = '#fff3e0';
    roundRect(ctx, fx - 12, fy - 14, 24, 30, 7);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(fx, fy - 20, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath();
    ctx.arc(fx, fy - 26, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(fx - 10, fy - 32, 20, 8);
    // Arm stirring toward the pot.
    ctx.strokeStyle = '#8a5a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fx - 12, fy - 2);
    ctx.lineTo(fx - 24, fy + 8 + Math.sin(state.time * 6) * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (state.staff.server > 0) {
    // Server strolling the lane with a bowl.
    const sx = 200 + ((state.time * 55) % 900);
    const sy = LANE_Y + 46;
    ctx.save();
    ctx.fillStyle = '#5cc8ff';
    roundRect(ctx, sx - 11, sy - 2, 22, 20, 7);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(sx, sy - 12, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.arc(sx, sy - 14, 10, Math.PI, 0);
    ctx.fill();
    drawFoodIcon(ctx, 'ramen', sx + 16, sy - 8, 9);
    ctx.restore();
  }
  if (state.staff.cleaner > 0) {
    const cx = 1120;
    const cy = 640;
    ctx.save();
    ctx.fillStyle = '#7ddc8a';
    roundRect(ctx, cx - 11, cy - 2, 22, 20, 7);
    ctx.fill();
    ctx.fillStyle = '#e0a878';
    ctx.beginPath();
    ctx.arc(cx, cy - 12, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b6b6b';
    ctx.beginPath();
    ctx.arc(cx, cy - 14, 10, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#8a5a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 12, cy - 16);
    ctx.lineTo(cx + 22, cy + 10);
    ctx.stroke();
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath();
    ctx.moveTo(cx + 22, cy + 10);
    ctx.lineTo(cx + 16, cy + 18);
    ctx.lineTo(cx + 28, cy + 18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawTopBar(ctx, state, muted) {
  ctx.fillStyle = '#1d1430';
  ctx.fillRect(0, 0, FIELD.width, 64);
  ctx.fillStyle = '#3a2060';
  ctx.fillRect(0, 60, FIELD.width, 4);
  // Neon logo.
  ctx.save();
  ctx.shadowColor = '#ff5e78';
  ctx.shadowBlur = 14;
  text(ctx, 'STEAM & NOODLES', 18, 40, 24, '#ff8fb0', 'left', true);
  ctx.restore();
  // Money.
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(318, 32, 13, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, '$', 318, 37, 15, '#7a4a00', 'center', true);
  text(ctx, money(state.money), 338, 40, 26, PALETTE.gold, 'left', true);
  // Day + progress. On the profit screen the day has already rolled over (day + 1,
  // clock reset), so show the day the report covers, with a full bar and "complete"
  // instead of a fresh "90s left" countdown.
  const onProfit = state.screen === SCREEN_PROFIT && state.lastReport;
  const dayShown = onProfit ? state.lastReport.day : state.day;
  text(ctx, `DAY ${dayShown}`, 500, 28, 18, PALETTE.text, 'left', true);
  const frac = state.screen === 'play' ? state.dayTime / DAY_SECONDS : onProfit ? 1 : 0;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, 500, 36, 130, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  roundRect(ctx, 502, 38, 126 * Math.max(0, Math.min(1, frac)), 6, 3);
  ctx.fill();
  text(ctx, onProfit ? 'complete' : `${Math.max(0, Math.ceil(DAY_SECONDS - state.dayTime))}s left`, 640, 46, 13, PALETTE.muted, 'left');
  // Net worth.
  text(ctx, `WORTH ${money(state.netWorth)}`, 730, 40, 18, '#7ddc8a', 'left', true);
  // Buttons.
  drawTopButton(ctx, TOPBAR.staff, 'STAFF (H)');
  drawTopButton(ctx, TOPBAR.speed, `${state.ui.speed}x`);
  drawTopButton(ctx, TOPBAR.pause, state.ui.paused ? '▶' : '❚❚');
  drawTopButton(ctx, TOPBAR.mute, muted ? 'MUT' : 'SND');
}

function drawTopButton(ctx, rect, label) {
  ctx.fillStyle = '#3a2060';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
  ctx.fill();
  ctx.strokeStyle = '#6b4a8a';
  ctx.lineWidth = 1.5;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 5, 13, PALETTE.text, 'center', true);
}

function drawBuildMenu(ctx, state) {
  const slotIndex = state.ui.buildMenu;
  if (slotIndex < 0) return;
  ctx.fillStyle = 'rgba(10,6,24,0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const panel = { x: 330, y: 110, w: 620, h: 500 };
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.stroke();
  text(ctx, 'BUILD ON THIS PLOT', panel.x + panel.w / 2, panel.y + 40, 24, PALETTE.text, 'center', true);
  text(ctx, `Plot ${slotIndex + 1} of 8 — pick a stall`, panel.x + panel.w / 2, panel.y + 64, 14, PALETTE.muted, 'center');
  BUILDING_ORDER.forEach((key, i) => {
    const def = BUILDINGS[key];
    const rowY = panel.y + 84 + i * 100;
    const row = { x: panel.x + 20, y: rowY, w: panel.w - 40, h: 88 };
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)';
    roundRect(ctx, row.x, row.y, row.w, row.h, 10);
    ctx.fill();
    drawFoodIcon(ctx, key, row.x + 44, row.y + 44, 26);
    text(ctx, def.name, row.x + 84, row.y + 30, 19, PALETTE.text, 'left', true);
    text(ctx, def.blurb, row.x + 84, row.y + 52, 13, PALETTE.muted, 'left');
    text(ctx, `${money(def.price)} / dish · cooks in ${def.cookTime}s`, row.x + 84, row.y + 72, 13, '#ffd98a', 'left');
    const afford = state.money >= def.cost;
    ctx.fillStyle = afford ? def.color : '#5a4a6a';
    roundRect(ctx, row.x + row.w - 150, row.y + 20, 130, 48, 10);
    ctx.fill();
    text(ctx, `BUILD ${money(def.cost)}`, row.x + row.w - 85, row.y + 50, 15, '#fff', 'center', true);
  });
  text(ctx, 'Click a stall to build it · Esc to close', panel.x + panel.w / 2, panel.y + panel.h - 14, 13, PALETTE.muted, 'center');
}

function drawStallPanel(ctx, state) {
  const slotIndex = state.ui.stallPanel;
  if (slotIndex < 0) return;
  const slot = state.slots[slotIndex];
  if (!slot || !slot.building) return;
  const building = slot.building;
  const def = BUILDINGS[building.type];
  ctx.fillStyle = 'rgba(10,6,24,0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const panel = { x: 440, y: 170, w: 400, h: 380 };
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.stroke();
  drawFoodIcon(ctx, building.type, panel.x + panel.w / 2, panel.y + 64, 34);
  text(ctx, def.name, panel.x + panel.w / 2, panel.y + 132, 24, PALETTE.text, 'center', true);
  text(ctx, building.level > 1 ? '★ UPGRADED — faster cooking, +$2 per dish' : 'Level 1 stall', panel.x + panel.w / 2, panel.y + 158, 14, PALETTE.muted, 'center');
  text(ctx, `Served today: ${building.served} dishes`, panel.x + panel.w / 2, panel.y + 192, 15, PALETTE.text, 'center');
  text(ctx, `Revenue today: ${money(building.revenue)}`, panel.x + panel.w / 2, panel.y + 216, 15, PALETTE.gold, 'center');
  text(ctx, `Queue: ${building.queue.length} waiting`, panel.x + panel.w / 2, panel.y + 240, 15, PALETTE.text, 'center');
  if (building.level <= 1) {
    const afford = state.money >= UPGRADE.cost;
    ctx.fillStyle = afford ? '#3f9e7a' : '#5a4a6a';
    roundRect(ctx, panel.x + 40, panel.y + 264, 320, 44, 10);
    ctx.fill();
    text(ctx, `UPGRADE ${money(UPGRADE.cost)} — faster + pricier`, panel.x + panel.w / 2, panel.y + 292, 15, '#fff', 'center', true);
  } else {
    text(ctx, 'Fully upgraded!', panel.x + panel.w / 2, panel.y + 292, 15, PALETTE.gold, 'center', true);
  }
  ctx.fillStyle = '#8a3a2a';
  roundRect(ctx, panel.x + 40, panel.y + 318, 320, 36, 10);
  ctx.fill();
  text(ctx, `DEMOLISH (refund ${money(UPGRADE.refund)})`, panel.x + panel.w / 2, panel.y + 342, 14, '#fff', 'center', true);
  text(ctx, 'Esc to close', panel.x + panel.w / 2, panel.y + panel.h - 12, 13, PALETTE.muted, 'center');
}

function drawStaffPanel(ctx, state) {
  if (!state.ui.staffPanel) return;
  ctx.fillStyle = 'rgba(10,6,24,0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const panel = { x: 380, y: 140, w: 520, h: 420 };
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.stroke();
  text(ctx, 'HIRE STAFF', panel.x + panel.w / 2, panel.y + 40, 24, PALETTE.text, 'center', true);
  text(ctx, 'Wages are paid at the end of every day', panel.x + panel.w / 2, panel.y + 64, 14, PALETTE.muted, 'center');
  const order = ['chef', 'server', 'cleaner'];
  order.forEach((key, i) => {
    const def = STAFF[key];
    const rowY = panel.y + 84 + i * 96;
    const row = { x: panel.x + 20, y: rowY, w: panel.w - 40, h: 84 };
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)';
    roundRect(ctx, row.x, row.y, row.w, row.h, 10);
    ctx.fill();
    text(ctx, `${def.name}  ×${state.staff[key]}`, row.x + 20, row.y + 30, 19, PALETTE.text, 'left', true);
    text(ctx, def.desc, row.x + 20, row.y + 54, 13, PALETTE.muted, 'left');
    text(ctx, `${money(def.wage)} / day`, row.x + 20, row.y + 74, 13, '#ffd98a', 'left');
    ctx.fillStyle = '#3f9e7a';
    roundRect(ctx, row.x + row.w - 150, row.y + 16, 66, 40, 8);
    ctx.fill();
    text(ctx, 'HIRE', row.x + row.w - 117, row.y + 42, 14, '#fff', 'center', true);
    ctx.fillStyle = state.staff[key] > 0 ? '#8a3a2a' : '#5a4a6a';
    roundRect(ctx, row.x + row.w - 76, row.y + 16, 66, 40, 8);
    ctx.fill();
    text(ctx, 'FIRE', row.x + row.w - 43, row.y + 42, 14, '#fff', 'center', true);
  });
  const wages = STAFF.chef.wage * state.staff.chef + STAFF.server.wage * state.staff.server + STAFF.cleaner.wage * state.staff.cleaner;
  text(ctx, `Total wages: ${money(wages)} / day`, panel.x + panel.w / 2, panel.y + panel.h - 40, 16, PALETTE.gold, 'center', true);
  text(ctx, 'H or Esc to close', panel.x + panel.w / 2, panel.y + panel.h - 14, 13, PALETTE.muted, 'center');
}

function drawCoins(ctx, state) {
  for (const coin of state.coins) {
    const t = coin.t;
    const x = 90 + (coin.x - 90) * (1 - t) + coin.wobble * Math.sin(t * Math.PI);
    const y = 32 + (coin.y - 32) * (1 - t) - Math.sin(t * Math.PI) * 70;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, '$', x, y + 5, 12, '#7a4a00', 'center', true);
  }
}

function drawFloats(ctx, state) {
  for (const float of state.floats) {
    ctx.globalAlpha = Math.max(0, Math.min(1, float.life));
    text(ctx, float.text, float.x, float.y, 18, float.color, 'center', true);
  }
  ctx.globalAlpha = 1;
}

function drawSteam(ctx, state) {
  for (const puff of state.steam) {
    const alpha = Math.max(0, puff.life / puff.maxLife) * 0.5;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTitle(ctx, state, best) {
  drawSky(ctx, state.time);
  drawGround(ctx);
  // A row of market stalls silhouetted behind the title.
  for (let i = 0; i < 4; i += 1) {
    const slot = { def: SLOTS[i], building: { type: BUILDING_ORDER[i], level: 1, queue: [], cooking: null, serving: null, seats: 0, revenue: 0, served: 0 } };
    drawStall(ctx, slot, state);
  }
  ctx.fillStyle = 'rgba(10,6,24,0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // The mascot bowl, big and steaming.
  drawBowl(ctx, 640, 300, 2.2, state.time);
  // Lanterns flank the title up in the clear sky, never over a stall sign.
  drawLantern(ctx, 64, 62, 1.4, state.time, 0);
  drawLantern(ctx, 1216, 62, 1.4, state.time, 2);
  // Neon logo, up in the clear sky above the stall row so no stall sign is sliced.
  ctx.save();
  ctx.shadowColor = '#ff5e78';
  ctx.shadowBlur = 26;
  text(ctx, 'STEAM & NOODLES', 640, 72, 60, '#ff8fb0', 'center', true);
  ctx.restore();
  ctx.save();
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = 12;
  text(ctx, 'A RAMEN-STALL NIGHT-MARKET TYCOON', 640, 98, 18, '#ffd98a', 'center', true);
  ctx.restore();
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  text(ctx, '— Press Enter to start —', 640, 470, 26, PALETTE.text, 'center', true);
  ctx.globalAlpha = 1;
  // Controls card.
  ctx.fillStyle = 'rgba(20,14,40,0.85)';
  roundRect(ctx, 390, 500, 500, 150, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, 390, 500, 500, 150, 14);
  ctx.stroke();
  text(ctx, 'HOW TO PLAY', 640, 528, 16, PALETTE.gold, 'center', true);
  text(ctx, 'Click a plot to build a stall · Click a stall to upgrade it', 640, 556, 15, PALETTE.text, 'center');
  text(ctx, 'Customers queue, eat, pay + tip · Hire staff with H', 640, 580, 15, PALETTE.text, 'center');
  text(ctx, 'Reach $5,000 net worth to become a Famous Market', 640, 604, 15, PALETTE.text, 'center');
  text(ctx, 'Tab = speed · P = pause · M = mute', 640, 628, 15, PALETTE.muted, 'center');
  if (best.day > 0 || best.netWorth > 0) {
    text(ctx, `BEST DAY: Day ${best.day} · BEST WORTH: ${money(best.netWorth)}`, 640, 684, 16, '#7ddc8a', 'center', true);
  } else {
    text(ctx, 'No market yet — your first stall awaits!', 640, 684, 16, '#7ddc8a', 'center', true);
  }
}

function drawStars(ctx, cx, y, count) {
  for (let i = 0; i < 3; i += 1) {
    const x = cx + (i - 1) * 56;
    ctx.fillStyle = i < count ? PALETTE.gold : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '★', x, y + 8, 26, i < count ? '#7a4a00' : '#6b5a7a', 'center', true);
  }
}

function drawProfit(ctx, state) {
  const report = state.lastReport;
  ctx.fillStyle = 'rgba(10,6,24,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const panel = { x: 340, y: 70, w: 600, h: 580 };
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 18);
  ctx.stroke();
  text(ctx, `DAY ${report.day} COMPLETE`, panel.x + panel.w / 2, panel.y + 44, 28, PALETTE.text, 'center', true);
  drawStars(ctx, panel.x + panel.w / 2, panel.y + 92, report.stars);
  let y = panel.y + 140;
  text(ctx, 'REVENUE', panel.x + 40, y, 15, PALETTE.muted, 'left', true);
  y += 30;
  for (const key of BUILDING_ORDER) {
    const amount = report.revenue[key];
    if (amount <= 0 && state.slots.every((s) => !s.building || s.building.type !== key)) continue;
    text(ctx, BUILDINGS[key].name, panel.x + 40, y, 17, PALETTE.text, 'left');
    text(ctx, money(amount), panel.x + panel.w - 40, y, 17, PALETTE.text, 'right');
    y += 28;
  }
  text(ctx, 'Tips', panel.x + 40, y, 17, PALETTE.text, 'left');
  text(ctx, money(report.tips), panel.x + panel.w - 40, y, 17, PALETTE.text, 'right');
  y += 34;
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.moveTo(panel.x + 40, y);
  ctx.lineTo(panel.x + panel.w - 40, y);
  ctx.stroke();
  y += 28;
  text(ctx, 'EXPENSES', panel.x + 40, y, 15, PALETTE.muted, 'left', true);
  y += 30;
  text(ctx, 'Staff wages', panel.x + 40, y, 17, PALETTE.text, 'left');
  text(ctx, `−${money(report.wages)}`, panel.x + panel.w - 40, y, 17, '#ff9a8a', 'right');
  y += 28;
  text(ctx, 'Ingredients', panel.x + 40, y, 17, PALETTE.text, 'left');
  text(ctx, `−${money(report.ingredients)}`, panel.x + panel.w - 40, y, 17, '#ff9a8a', 'right');
  y += 40;
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.moveTo(panel.x + 40, y);
  ctx.lineTo(panel.x + panel.w - 40, y);
  ctx.stroke();
  y += 34;
  text(ctx, 'NET PROFIT', panel.x + 40, y, 19, PALETTE.text, 'left', true);
  text(ctx, (report.net >= 0 ? '+' : '−') + money(Math.abs(report.net)), panel.x + panel.w - 40, y, 22, report.net >= 0 ? '#7ddc8a' : '#ff9a8a', 'right', true);
  y += 34;
  text(ctx, `${report.dishes} dishes served · Cash ${money(report.money)} · Worth ${money(report.netWorth)}`, panel.x + panel.w / 2, y, 14, PALETTE.muted, 'center');
  // Next Day button.
  const btn = { x: panel.x + 140, y: panel.y + panel.h - 66, w: 320, h: 46 };
  ctx.fillStyle = '#3f9e7a';
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 12);
  ctx.fill();
  text(ctx, 'NEXT DAY  →', btn.x + btn.w / 2, btn.y + 30, 19, '#fff', 'center', true);
  text(ctx, 'or press Enter', panel.x + panel.w / 2, panel.y + panel.h - 8, 12, PALETTE.muted, 'center');
}

function drawWin(ctx, state) {
  ctx.fillStyle = 'rgba(10,6,24,0.7)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (let i = 0; i < 8; i += 1) {
    drawLantern(ctx, 120 + i * 150, 120 + (i % 2) * 40, 1.1, state.time, i);
  }
  ctx.save();
  ctx.shadowColor = '#f2c94c';
  ctx.shadowBlur = 30;
  text(ctx, '★ FAMOUS MARKET! ★', 640, 280, 56, PALETTE.gold, 'center', true);
  ctx.restore();
  text(ctx, 'Your night market is the talk of the town.', 640, 330, 22, PALETTE.text, 'center');
  text(ctx, `Net worth ${money(state.netWorth)} · reached on Day ${state.day}`, 640, 370, 20, '#7ddc8a', 'center', true);
  drawBowl(ctx, 640, 480, 1.6, state.time);
  text(ctx, '— Press Enter to keep playing —', 640, 600, 20, PALETTE.text, 'center', true);
}

function drawLose(ctx, state) {
  ctx.fillStyle = 'rgba(10,6,24,0.78)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'BANKRUPT', 640, 300, 64, '#ff9a8a', 'center', true);
  text(ctx, 'The lanterns go dark… the market is empty.', 640, 350, 20, PALETTE.text, 'center');
  text(ctx, `You lasted ${state.day - 1} day${state.day - 1 === 1 ? '' : 's'} · Best worth ${money(state.best.netWorth)}`, 640, 390, 18, PALETTE.muted, 'center');
  text(ctx, '— Press Enter to try again —', 640, 470, 20, PALETTE.text, 'center', true);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,6,24,0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'PAUSED', 640, 340, 56, PALETTE.text, 'center', true);
  text(ctx, '— press P to resume —', 640, 384, 20, PALETTE.muted, 'center');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function drawPlay(state, mouse, muted) {
    drawSky(ctx, state.time);
    drawGround(ctx);
    const hoveredSlot = mouse.inside ? state.slots.findIndex((slot) => {
      const { x, y } = slot.def;
      return mouse.x >= x && mouse.x <= x + SLOT_W && mouse.y >= y && mouse.y <= y + SLOT_H;
    }) : -1;
    for (let i = 0; i < state.slots.length; i += 1) {
      const slot = state.slots[i];
      if (slot.building) drawStall(ctx, slot, state);
      else drawEmptySlot(ctx, slot, state.time, hoveredSlot === i);
    }
    drawStaffFigures(ctx, state);
    for (const customer of state.customers) drawCustomer(ctx, customer, state);
    drawSteam(ctx, state);
    drawCoins(ctx, state);
    drawFloats(ctx, state);
    drawTopBar(ctx, state, muted);
    // Hint line.
    text(ctx, 'Click a plot to build · Click a stall to upgrade · H staff · Tab speed · P pause · M mute', 640, 706, 13, PALETTE.muted, 'center');
    drawBuildMenu(ctx, state);
    drawStallPanel(ctx, state);
    drawStaffPanel(ctx, state);
    if (state.ui.paused) drawPaused(ctx);
  }

  function draw(state, screen, best, mouse, muted) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
    else if (screen === SCREEN_PROFIT) {
      drawPlay(state, mouse, muted);
      drawProfit(ctx, state);
    } else if (screen === SCREEN_WIN) {
      drawPlay(state, mouse, muted);
      drawWin(ctx, state);
    } else if (screen === SCREEN_LOSE) {
      drawPlay(state, mouse, muted);
      drawLose(ctx, state);
    } else {
      drawPlay(state, mouse, muted);
    }
  }

  return { draw };
}
