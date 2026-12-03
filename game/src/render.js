// STEAM & NOODLES — all canvas drawing.
// Pure drawing: reads world state, writes pixels. No sim logic here.
// Deterministic: star positions come from a fixed seed, animation only
// from world.animTime, never the wall clock.

import {
  VIEW_W, VIEW_H, TOPBAR, TOPBAR_BUTTONS, PLOT_COLS, PLOT_W, PLOT_ROWS, PLOT_H,
  BUILD_MENU, STALL_MENU, STALL_MENU_BUTTONS, STAFF_PANEL, PROFIT_PANEL,
  NEXT_DAY_BUTTON, STALL_TYPES, STAFF_TYPES, STAFF_BY_ID, STALL_BY_ID,
  plotRect, buildRowRect, buildButtonRect, staffRowRect, staffHireRect,
  staffFireRect, fmtMoney, fmtSigned, clamp,
} from './config.js';
import { mulberry32 } from './random.js';

// Fixed starfield — same sky every run.
const STARS = (() => {
  const next = mulberry32(7);
  const out = [];
  for (let i = 0; i < 110; i++) {
    out.push({ x: next() * VIEW_W, y: next() * 300, r: 0.6 + next() * 1.4, a: 0.25 + next() * 0.6 });
  }
  return out;
})();

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function star(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawLantern(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5c542';
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5c542';
  ctx.fillRect(-7, -24, 14, 6);
  ctx.fillRect(-7, 18, 14, 6);
  ctx.strokeStyle = '#f5c542';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(0, -30);
  ctx.stroke();
  ctx.fillStyle = '#e8b64c';
  ctx.fillRect(-2, 24, 4, 10);
  ctx.restore();
}

function drawDishIcon(ctx, typeId, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (typeId === 'ramen') {
    ctx.fillStyle = '#e05a4e';
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.quadraticCurveTo(0, 26, 16, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f5f0e6';
    ctx.fillRect(-18, -3, 36, 5);
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, -4);
    ctx.quadraticCurveTo(-5, -10, 0, -4);
    ctx.quadraticCurveTo(5, -10, 10, -4);
    ctx.stroke();
    ctx.fillStyle = '#f5c542';
    ctx.beginPath();
    ctx.arc(6, 6, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (typeId === 'gyoza') {
    ctx.fillStyle = '#f2e3c8';
    ctx.beginPath();
    ctx.moveTo(-17, 4);
    ctx.quadraticCurveTo(0, -16, 17, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c98d5f';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 6, -6);
      ctx.lineTo(i * 6, -1);
      ctx.stroke();
    }
  } else if (typeId === 'tea') {
    ctx.fillStyle = '#4fb286';
    ctx.fillRect(-13, -8, 26, 20);
    ctx.beginPath();
    ctx.arc(15, 2, 7, -Math.PI / 2, Math.PI / 2);
    ctx.strokeStyle = '#4fb286';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#dcefe6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.quadraticCurveTo(-9, -18, -5, -22);
    ctx.stroke();
  } else {
    // dessert: ice-cream cone
    ctx.fillStyle = '#e8b64c';
    ctx.beginPath();
    ctx.moveTo(-11, 2);
    ctx.lineTo(11, 2);
    ctx.lineTo(0, 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b678c9';
    ctx.beginPath();
    ctx.arc(0, -2, 12, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f5f0e6';
    ctx.beginPath();
    ctx.arc(4, -8, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPerson(ctx, x, y, skin, shirt, hair, bob, opts = {}) {
  const bounce = Math.sin(bob) * 1.5;
  ctx.save();
  ctx.translate(x, y + bounce);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 2 - bounce, 13, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // stool under a seated eater, so they read as sitting, not floating
  if (opts.eating) {
    ctx.fillStyle = '#8a5f3c';
    rr(ctx, -13, -3, 26, 7, 3);
    ctx.fill();
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(-2, 4, 4, 4);
  }
  // body
  ctx.fillStyle = shirt;
  rr(ctx, -11, -24, 22, 24, 8);
  ctx.fill();
  // head
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -31, 9.5, 0, Math.PI * 2);
  ctx.fill();
  // hair cap
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, -33, 9.5, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-9.5, -34, 19, 3);
  // eating: hold a bowl
  if (opts.eating) {
    ctx.fillStyle = '#e05a4e';
    ctx.beginPath();
    ctx.moveTo(-8, -14);
    ctx.quadraticCurveTo(0, -2, 8, -14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -26);
    ctx.lineTo(6, -14);
    ctx.stroke();
  }
  // angry mark
  if (opts.angry) {
    ctx.fillStyle = '#ff5a4e';
    ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', 16, -42);
  }
  ctx.restore();
}

function drawChef(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5f0e6';
  rr(ctx, -12, -26, 24, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(0, -33, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-4, -44, 6, 0, Math.PI * 2);
  ctx.arc(4, -44, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-10, -46, 20, 8);
  ctx.restore();
}

function drawServer(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7fd4c0';
  rr(ctx, -11, -26, 22, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(0, -33, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(0, -35, 9, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#e05a4e';
  ctx.beginPath();
  ctx.moveTo(8, -16);
  ctx.quadraticCurveTo(14, -6, 8, -8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCleaner(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9ed48a';
  rr(ctx, -11, -26, 22, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#c98d5f';
  ctx.beginPath();
  ctx.arc(0, -33, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6e6e6e';
  ctx.beginPath();
  ctx.arc(0, -35, 9, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#c98d5f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(12, -22);
  ctx.lineTo(22, 4);
  ctx.stroke();
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath();
  ctx.moveTo(22, 4);
  ctx.lineTo(28, 12);
  ctx.lineTo(18, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHeart(ctx, x, y, s, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(s / 8, s / 8);
  ctx.fillStyle = '#ff7fa8';
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-9, -3, -5, -9, 0, -4);
  ctx.bezierCurveTo(5, -9, 9, -3, 0, 6);
  ctx.fill();
  ctx.restore();
}

function drawStall(ctx, world, index) {
  const plot = world.plots[index];
  const type = STALL_BY_ID[plot.type];
  const r = plotRect(index);
  const x = r.x;
  const y = r.y;
  const cx = r.cx;

  // Awning: alternating stripes.
  const ax0 = x - 10;
  const ax1 = x + PLOT_W + 10;
  const stripes = 6;
  const sw = (ax1 - ax0) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? type.color : '#f5f0e6';
    ctx.fillRect(ax0 + i * sw, y, sw + 1, 26);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < stripes; i++) {
    ctx.beginPath();
    ctx.moveTo(ax0 + i * sw, y + 26);
    ctx.lineTo(ax0 + (i + 0.5) * sw, y + 33);
    ctx.lineTo(ax0 + (i + 1) * sw, y + 26);
    ctx.closePath();
    ctx.fill();
  }

  // Sign pill.
  ctx.fillStyle = type.sign;
  rr(ctx, cx - 100, y + 32, 200, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#3a2a1c';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(type.short, cx, y + 44);
  if (plot.upgraded) star(ctx, cx + 112, y + 43, 8, '#f5c542');

  // Queue dots (top right of the body).
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < plot.queue.length ? '#ffd76a' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(x + PLOT_W - 52 + i * 16, y + 43, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wooden body.
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(x + 8, y + 54, PLOT_W - 16, 62);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let i = 1; i < 9; i++) {
    ctx.fillRect(x + 8 + i * 31, y + 54, 2, 62);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(x + 8, y + 54, PLOT_W - 16, 3);

  // Icon + price — icon kept small so its handle never crowds the text.
  drawDishIcon(ctx, plot.type, x + 34, y + 88, 1.0);
  ctx.fillStyle = '#f2e3c8';
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  const price = type.price + (plot.upgraded ? 2 : 0);
  ctx.fillText(`$${price} / dish`, x + 68, y + 92);

  // Status line.
  if (plot.cooking) {
    ctx.fillStyle = '#9ed48a';
    ctx.font = 'italic bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('COOKING', x + 66, y + 72);
    const k = clamp(1 - plot.cookT / Math.max(0.01, plot.cookTotal), 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(cx - 60, y + 58, 120, 5);
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(cx - 60, y + 58, 120 * k, 5);
  } else if (plot.seats.some(Boolean)) {
    ctx.fillStyle = '#9ed48a';
    ctx.font = 'italic bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('SERVING...', x + 66, y + 72);
  }

  // Steam curls while cooking.
  if (plot.cooking) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 2; i++) {
      const sx = cx - 24 + i * 48;
      const ph = world.animTime * 2 + i * 2.1;
      ctx.beginPath();
      ctx.moveTo(sx, y + 52);
      ctx.bezierCurveTo(sx - 8, y + 38, sx + 8, y + 30, sx + Math.sin(ph) * 4, y + 18);
      ctx.stroke();
    }
  }

  // Counter ledge.
  ctx.fillStyle = '#8a5f3c';
  ctx.fillRect(x, y + 112, PLOT_W, 14);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(x, y + 122, PLOT_W, 4);

  // Tiny lantern at the stall's right edge.
  drawLantern(ctx, x + PLOT_W - 6, y + 43, 0.42);
}

function drawEmptyPlot(ctx, index) {
  const r = plotRect(index);
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = 'rgba(180,160,220,0.55)';
  ctx.lineWidth = 2;
  rr(ctx, r.x + 4, r.y + 4, PLOT_W - 8, PLOT_H - 8, 10);
  ctx.stroke();
  ctx.setLineDash([]);
  // little hammer
  ctx.strokeStyle = 'rgba(200,190,230,0.6)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(r.x + 52, r.y + 52);
  ctx.lineTo(r.x + 78, r.y + 26);
  ctx.stroke();
  ctx.fillStyle = 'rgba(200,190,230,0.6)';
  ctx.fillRect(r.x + 72, r.y + 18, 18, 10);
  // sign
  ctx.fillStyle = '#4a3524';
  rr(ctx, r.cx - 62, r.y + 62, 124, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#c9b18a';
  ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EMPTY PLOT', r.cx, r.y + 78);
  ctx.fillStyle = 'rgba(200,190,230,0.6)';
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillText('Click to build', r.cx, r.y + 112);
  ctx.restore();
}

function drawBackground(ctx, world) {
  // Night sky.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#171233');
  sky.addColorStop(0.45, '#221a44');
  sky.addColorStop(1, '#1a1436');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Stars.
  for (const s of STARS) {
    ctx.fillStyle = `rgba(255,255,255,${s.a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant rooftops.
  ctx.fillStyle = '#1d1738';
  const roofs = [60, 300, 540, 800, 1020];
  for (let i = 0; i < roofs.length; i++) {
    ctx.fillRect(roofs[i], 66 - (i % 2) * 8, 150, 40);
    ctx.fillStyle = 'rgba(255,214,106,0.5)';
    for (let w = 0; w < 4; w++) {
      ctx.fillRect(roofs[i] + 18 + w * 34, 74 - (i % 2) * 8, 8, 10);
    }
    ctx.fillStyle = '#1d1738';
  }
  // Ground bands.
  ctx.fillStyle = '#241c40';
  ctx.fillRect(0, 60, VIEW_W, VIEW_H - 60);
  // Road between the stall rows.
  ctx.fillStyle = '#3a2f4d';
  ctx.fillRect(0, 300, VIEW_W, 100);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let x = 20; x < VIEW_W; x += 72) {
    ctx.fillRect(x, 348, 38, 4);
  }
  // Bottom walkway.
  ctx.fillStyle = '#2e2547';
  ctx.fillRect(0, 610, VIEW_W, 90);
  // Corner planters.
  for (const px of [20, 1220]) {
    ctx.fillStyle = '#4a3524';
    ctx.fillRect(px, 646, 40, 26);
    ctx.fillStyle = '#5d9e4a';
    ctx.beginPath();
    ctx.arc(px + 12, 644, 9, 0, Math.PI * 2);
    ctx.arc(px + 28, 644, 9, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTopBar(ctx, world) {
  ctx.fillStyle = '#1c1533';
  ctx.fillRect(TOPBAR.x, TOPBAR.y, TOPBAR.w, TOPBAR.h);
  ctx.fillStyle = '#3a2f5c';
  ctx.fillRect(0, 59, VIEW_W, 1);

  ctx.textBaseline = 'alphabetic';
  // Logo.
  ctx.fillStyle = '#ff9ecf';
  ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('STEAM & NOODLES', 20, 38);

  // Money.
  ctx.fillStyle = '#f5c542';
  ctx.beginPath();
  ctx.arc(318, 30, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a5a10';
  ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('$', 318, 35);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 28px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(fmtMoney(world.money), 340, 39);

  // Day + progress. On the profit screen show the completed day.
  const onProfit = world.screen === 'profit' && world.lastReport;
  const shownDay = onProfit ? world.lastReport.day : world.day;
  const progress = onProfit ? 1 : clamp(world.dayTime / 90, 0, 1);
  const leftLabel = onProfit ? 'complete' : `${Math.max(0, Math.ceil(90 - world.dayTime))}s left`;
  ctx.fillStyle = '#f5f0e6';
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.fillText(`DAY ${shownDay}`, 500, 24);
  ctx.fillStyle = '#3a2f5c';
  rr(ctx, 500, 32, 150, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#e8b64c';
  rr(ctx, 500, 32, 150 * progress, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#9a8fc0';
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillText(leftLabel, 660, 42);

  // Net worth.
  ctx.fillStyle = '#7ddb8a';
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.fillText(`WORTH ${fmtMoney(world.netWorth())}`, 715, 38);

  // Buttons.
  const buttons = [
    { rect: TOPBAR_BUTTONS.staff, label: 'STAFF (H)', active: world.showStaff },
    { rect: TOPBAR_BUTTONS.speed, label: `${[1, 2, 3][world.speedIndex]}x`, active: world.speedIndex > 0 },
    { rect: TOPBAR_BUTTONS.pause, label: world.paused ? '▶' : '❚❚', active: world.paused },
    { rect: TOPBAR_BUTTONS.mute, label: world.muted ? 'MUT' : 'SND', active: world.muted },
  ];
  for (const b of buttons) {
    ctx.fillStyle = b.active ? '#4a3a72' : '#2b2145';
    rr(ctx, b.rect.x, b.rect.y, b.rect.w, b.rect.h, 8);
    ctx.fill();
    ctx.strokeStyle = '#6b5a9e';
    ctx.lineWidth = 1.5;
    rr(ctx, b.rect.x, b.rect.y, b.rect.w, b.rect.h, 8);
    ctx.stroke();
    ctx.fillStyle = '#f5f0e6';
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.rect.x + b.rect.w / 2, b.rect.y + 29);
  }
}

function drawHint(ctx) {
  ctx.fillStyle = 'rgba(160,150,200,0.75)';
  ctx.font = '14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Click a plot to build · Click a stall to upgrade · H staff · Tab speed · P pause · M mute', 640, 700);
}

function drawCustomers(ctx, world) {
  const sorted = [...world.customers].sort((a, b) => a.y - b.y);
  for (const c of sorted) {
    drawPerson(ctx, c.x, c.y, c.skin, c.shirt, c.hair, c.bob, {
      eating: c.state === 'eating',
      angry: c.angry && c.state === 'leaving',
    });
    // Patience bar while waiting.
    if (c.state === 'queue' || c.state === 'ready' || c.state === 'cooking') {
      const frac = clamp(c.patience / 26, 0, 1);
      const bx = c.x - 13;
      const by = c.y - 52;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(bx, by, 26, 5);
      ctx.fillStyle = frac > 0.5 ? '#7ddb8a' : frac > 0.25 ? '#e8b64c' : '#ff5a4e';
      ctx.fillRect(bx, by, 26 * frac, 5);
      if (frac < 0.3) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', c.x, by - 6);
      }
    }
    // Order bubble while the dish cooks.
    if (c.state === 'cooking') {
      ctx.fillStyle = 'rgba(245,240,230,0.92)';
      ctx.beginPath();
      ctx.arc(c.x + 16, c.y - 52, 11, 0, Math.PI * 2);
      ctx.fill();
      drawDishIcon(ctx, c.order, c.x + 16, c.y - 52, 0.55);
    }
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const k = 1 - p.t / p.life;
    if (p.kind === 'heart') {
      drawHeart(ctx, p.x, p.y, p.size, Math.max(0, k));
    } else {
      ctx.globalAlpha = Math.max(0, k);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  for (const coin of world.coins) {
    ctx.fillStyle = '#f5c542';
    ctx.beginPath();
    ctx.arc(coin.x, coin.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a37c22';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#7a5a10';
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', coin.x, coin.y + 0.5);
  }
  ctx.textBaseline = 'alphabetic';
  for (const f of world.floats) {
    const k = 1 - f.t / f.life;
    ctx.globalAlpha = Math.max(0, k);
    ctx.fillStyle = f.color;
    ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }
}

function drawStaffFigures(ctx, world) {
  if (world.staff.chef > 0) drawChef(ctx, 360, 278);
  if (world.staff.server > 0) drawServer(ctx, 700, 278);
  if (world.staff.cleaner > 0) drawCleaner(ctx, 1115, 655);
}

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(10,8,25,${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawBuildMenu(ctx, world) {
  const index = world.buildMenu;
  if (index < 0) return;
  dim(ctx, 0.55);
  const m = BUILD_MENU;
  ctx.fillStyle = '#2b2145';
  rr(ctx, m.x, m.y, m.w, m.h, 16);
  ctx.fill();
  ctx.strokeStyle = '#6b5a9e';
  ctx.lineWidth = 2;
  rr(ctx, m.x, m.y, m.w, m.h, 16);
  ctx.stroke();

  ctx.fillStyle = '#f5f0e6';
  ctx.font = 'bold 28px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BUILD ON THIS PLOT', 640, 142);
  ctx.fillStyle = '#9a8fc0';
  ctx.font = '15px "Trebuchet MS", sans-serif';
  ctx.fillText(`Plot ${index + 1} of 8 — pick a stall`, 640, 168);

  STALL_TYPES.forEach((t, i) => {
    const row = buildRowRect(i);
    ctx.fillStyle = '#3a2f5c';
    rr(ctx, row.x, row.y, row.w, row.h, 12);
    ctx.fill();
    drawDishIcon(ctx, t.id, row.x + 42, row.y + row.h / 2 + 4, 1.5);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f5f0e6';
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.fillText(t.name, row.x + 84, row.y + 30);
    ctx.fillStyle = '#b8abd4';
    ctx.font = '14px "Trebuchet MS", sans-serif';
    ctx.fillText(t.blurb, row.x + 84, row.y + 53);
    ctx.fillStyle = '#ffd76a';
    ctx.font = '14px "Trebuchet MS", sans-serif';
    ctx.fillText(`$${t.price} / dish · cooks in ${t.cook}s`, row.x + 84, row.y + 74);
    const btn = buildButtonRect(i);
    const afford = world.money >= t.cost;
    ctx.fillStyle = afford ? t.color : '#5a5068';
    rr(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`BUILD $${t.cost}`, btn.x + btn.w / 2, btn.y + 29);
  });

  ctx.fillStyle = '#9a8fc0';
  ctx.font = '14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Click a stall to build it · Esc to close', 640, 588);
}

function drawStallMenu(ctx, world) {
  const index = world.stallMenu;
  if (index < 0) return;
  const plot = world.plots[index];
  if (!plot.type) return;
  const type = STALL_BY_ID[plot.type];
  dim(ctx, 0.55);
  const m = STALL_MENU;
  ctx.fillStyle = '#2b2145';
  rr(ctx, m.x, m.y, m.w, m.h, 16);
  ctx.fill();
  ctx.strokeStyle = '#6b5a9e';
  ctx.lineWidth = 2;
  rr(ctx, m.x, m.y, m.w, m.h, 16);
  ctx.stroke();

  ctx.fillStyle = '#f5f0e6';
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(type.name, 640, 258);
  ctx.fillStyle = '#b8abd4';
  ctx.font = '15px "Trebuchet MS", sans-serif';
  ctx.fillText(`${type.blurb} · Plot ${index + 1} of 8`, 640, 286);
  const price = type.price + (plot.upgraded ? 2 : 0);
  ctx.fillText(`$${price} / dish · ${plot.served} dishes served`, 640, 310);
  if (plot.upgraded) {
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('★ Upgraded — cooks faster, +$2 per dish', 640, 334);
  }

  const up = STALL_MENU_BUTTONS.upgrade;
  ctx.fillStyle = !plot.upgraded && world.money >= 150 ? '#4fb286' : '#5a5068';
  rr(ctx, up.x, up.y, up.w, up.h, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(plot.upgraded ? 'UPGRADED ✓' : 'UPGRADE — $150', 640, up.y + 31);

  const dm = STALL_MENU_BUTTONS.demolish;
  ctx.fillStyle = '#8a5a3c';
  rr(ctx, dm.x, dm.y, dm.w, dm.h, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
  ctx.fillText('DEMOLISH — refund $50', 640, dm.y + 31);

  ctx.fillStyle = '#9a8fc0';
  ctx.font = '14px "Trebuchet MS", sans-serif';
  ctx.fillText('Esc to close', 640, 492);
}

function drawStaffPanel(ctx, world) {
  if (!world.showStaff) return;
  dim(ctx, 0.55);
  const p = STAFF_PANEL;
  ctx.fillStyle = '#2b2145';
  rr(ctx, p.x, p.y, p.w, p.h, 16);
  ctx.fill();
  ctx.strokeStyle = '#6b5a9e';
  ctx.lineWidth = 2;
  rr(ctx, p.x, p.y, p.w, p.h, 16);
  ctx.stroke();

  ctx.fillStyle = '#f5f0e6';
  ctx.font = 'bold 28px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HIRE STAFF', 640, 182);
  ctx.fillStyle = '#9a8fc0';
  ctx.font = '15px "Trebuchet MS", sans-serif';
  ctx.fillText('Wages are charged at the end of each day', 640, 208);

  STAFF_TYPES.forEach((s, i) => {
    const row = staffRowRect(i);
    ctx.fillStyle = '#3a2f5c';
    rr(ctx, row.x, row.y, row.w, row.h, 12);
    ctx.fill();
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(row.x + 40, row.y + row.h / 2, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2145';
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.name[0], row.x + 40, row.y + row.h / 2 + 7);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f5f0e6';
    ctx.font = 'bold 21px "Trebuchet MS", sans-serif';
    ctx.fillText(s.name, row.x + 74, row.y + 32);
    ctx.fillStyle = '#b8abd4';
    ctx.font = '14px "Trebuchet MS", sans-serif';
    ctx.fillText(`${s.blurb} · $${s.wage}/day`, row.x + 74, row.y + 55);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
    ctx.fillText(`×${world.staff[s.id]}`, row.x + 278, row.y + 48);
    const fire = staffFireRect(i);
    ctx.fillStyle = world.staff[s.id] > 0 ? '#8a5a3c' : '#5a5068';
    rr(ctx, fire.x, fire.y, fire.w, fire.h, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('−', fire.x + fire.w / 2, fire.y + 28);
    const hire = staffHireRect(i);
    ctx.fillStyle = world.staff[s.id] < 3 ? '#4fb286' : '#5a5068';
    rr(ctx, hire.x, hire.y, hire.w, hire.h, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.fillText('HIRE', hire.x + hire.w / 2, hire.y + 29);
  });

  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Total wages / day: $${world.dayWages()}`, 640, 545);
  ctx.fillStyle = '#9a8fc0';
  ctx.font = '14px "Trebuchet MS", sans-serif';
  ctx.fillText('H or Esc to close', 640, 568);
}

function drawProfit(ctx, world) {
  const rep = world.lastReport;
  if (!rep) return;
  dim(ctx, 0.6);
  const p = PROFIT_PANEL;
  ctx.fillStyle = '#2b2145';
  rr(ctx, p.x, p.y, p.w, p.h, 16);
  ctx.fill();
  ctx.strokeStyle = '#6b5a9e';
  ctx.lineWidth = 2;
  rr(ctx, p.x, p.y, p.w, p.h, 16);
  ctx.stroke();

  ctx.fillStyle = '#f5f0e6';
  ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${rep.day} COMPLETE`, 640, 112);

  for (let i = 0; i < 3; i++) {
    star(ctx, 565 + i * 75, 152, 22, i < rep.stars ? '#f5c542' : '#5a5068');
  }

  let y = 206;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#b8abd4';
  ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
  ctx.fillText('REVENUE', 380, y);
  y += 28;
  ctx.fillStyle = '#f5f0e6';
  ctx.font = '16px "Trebuchet MS", sans-serif';
  for (const t of STALL_TYPES) {
    const v = rep.revenue[t.id];
    if (v <= 0) continue;
    ctx.fillText(t.name, 380, y);
    ctx.textAlign = 'right';
    ctx.fillText(fmtMoney(v), 900, y);
    ctx.textAlign = 'left';
    y += 28;
  }
  ctx.fillText('Tips', 380, y);
  ctx.textAlign = 'right';
  ctx.fillText(fmtMoney(rep.tips), 900, y);
  ctx.textAlign = 'left';
  y += 20;

  ctx.strokeStyle = '#4a3a72';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(380, y);
  ctx.lineTo(900, y);
  ctx.stroke();
  y += 30;

  ctx.fillStyle = '#b8abd4';
  ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
  ctx.fillText('EXPENSES', 380, y);
  y += 28;
  ctx.fillStyle = '#f5f0e6';
  ctx.font = '16px "Trebuchet MS", sans-serif';
  ctx.fillText('Staff wages', 380, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff8a80';
  ctx.fillText(`−${fmtMoney(rep.wages)}`, 900, y);
  ctx.textAlign = 'left';
  y += 28;
  ctx.fillStyle = '#f5f0e6';
  ctx.fillText('Ingredients', 380, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff8a80';
  ctx.fillText(`−${fmtMoney(rep.ingredients)}`, 900, y);
  ctx.textAlign = 'left';
  y += 20;

  ctx.strokeStyle = '#4a3a72';
  ctx.beginPath();
  ctx.moveTo(380, y);
  ctx.lineTo(900, y);
  ctx.stroke();
  y += 32;

  ctx.fillStyle = '#f5f0e6';
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.fillText('NET PROFIT', 380, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = rep.net >= 0 ? '#7ddb8a' : '#ff8a80';
  ctx.fillText(fmtSigned(rep.net), 900, y);
  ctx.textAlign = 'left';
  y += 34;

  ctx.fillStyle = '#b8abd4';
  ctx.font = '15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${rep.dishes} dishes served · Cash ${fmtMoney(rep.cash)} · Worth ${fmtMoney(rep.worth)}`, 640, y);
  y += 40;

  const b = NEXT_DAY_BUTTON;
  ctx.fillStyle = '#4fb286';
  rr(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NEXT DAY  →', 640, b.y + 33);
  ctx.fillStyle = '#9a8fc0';
  ctx.font = '14px "Trebuchet MS", sans-serif';
  ctx.fillText('or press Enter', 640, b.y + b.h + 22);
}

function drawTitle(ctx, world) {
  // Demo market: the four stall types across the top row.
  for (let i = 0; i < 4; i++) {
    const fake = { type: STALL_TYPES[i].id, upgraded: false, cooking: null, cookT: 0, cookTotal: 1, queue: [], seats: [null, null], served: 0 };
    const saved = world.plots[i];
    world.plots[i] = fake;
    drawStall(ctx, world, i);
    world.plots[i] = saved;
  }

  // Big bowl of ramen, centre stage.
  const bx = 640;
  const by = 252;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    const sx = bx - 40 + i * 40;
    const ph = world.animTime * 1.6 + i * 2.2;
    ctx.beginPath();
    ctx.moveTo(sx, by - 42);
    ctx.bezierCurveTo(sx - 10, by - 62, sx + 10, by - 72, sx + Math.sin(ph) * 5, by - 88);
    ctx.stroke();
  }
  ctx.fillStyle = '#f5f0e6';
  ctx.beginPath();
  ctx.ellipse(bx, by - 40, 118, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 5;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(bx + i * 34, by - 40, 12, Math.PI, 0);
    ctx.stroke();
  }
  ctx.fillStyle = '#e05a4e';
  ctx.beginPath();
  ctx.moveTo(bx - 118, by - 40);
  ctx.quadraticCurveTo(bx, by + 78, bx + 118, by - 40);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f5c542';
  ctx.beginPath();
  ctx.arc(bx, by + 8, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c98d5f';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(bx + 30, by - 90);
  ctx.lineTo(bx + 96, by - 22);
  ctx.stroke();
  ctx.restore();

  // Lanterns in the clear sky at the top corners.
  drawLantern(ctx, 64, 62, 1.5);
  drawLantern(ctx, 1216, 62, 1.5);

  // Title sits in clear sky above the stall row (awnings start y=102).
  ctx.save();
  ctx.shadowColor = '#ff5a9e';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#ff9ecf';
  ctx.font = 'bold 60px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('STEAM & NOODLES', 640, 72);
  ctx.restore();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A RAMEN-STALL NIGHT-MARKET TYCOON', 640, 98);

  ctx.fillStyle = '#f5f0e6';
  ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
  ctx.fillText('— Press Enter to start —', 640, 465);

  // How to play.
  ctx.fillStyle = 'rgba(20,14,40,0.85)';
  rr(ctx, 420, 505, 440, 140, 14);
  ctx.fill();
  ctx.strokeStyle = '#6b5a9e';
  ctx.lineWidth = 1.5;
  rr(ctx, 420, 505, 440, 140, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
  ctx.fillText('HOW TO PLAY', 640, 535);
  ctx.fillStyle = '#d8d0ea';
  ctx.font = '15px "Trebuchet MS", sans-serif';
  ctx.fillText('Click a plot to build a stall · Click a stall to upgrade it', 640, 563);
  ctx.fillText('Customers queue, eat, pay + tip · Hire staff with H', 640, 587);
  ctx.fillText('Reach $5,000 net worth to become a Famous Market', 640, 611);
  ctx.fillStyle = '#9a8fc0';
  ctx.fillText('Tab = speed · P = pause · M = mute', 640, 633);

  if (world.bestDay > 0) {
    ctx.fillStyle = '#7ddb8a';
    ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
    ctx.fillText(`BEST DAY: Day ${world.bestDay} · BEST WORTH: ${fmtMoney(world.bestWorth)}`, 640, 680);
  }
}

function drawEndCard(ctx, world) {
  dim(ctx, 0.6);
  const win = world.screen === 'win';
  ctx.fillStyle = '#2b2145';
  rr(ctx, 390, 230, 500, 240, 16);
  ctx.fill();
  ctx.strokeStyle = '#6b5a9e';
  ctx.lineWidth = 2;
  rr(ctx, 390, 230, 500, 240, 16);
  ctx.stroke();
  ctx.fillStyle = win ? '#ffd76a' : '#ff8a80';
  ctx.font = 'bold 38px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(win ? 'FAMOUS MARKET!' : 'BANKRUPT', 640, 300);
  ctx.fillStyle = '#d8d0ea';
  ctx.font = '17px "Trebuchet MS", sans-serif';
  ctx.fillText(
    win ? `Your net worth passed ${fmtMoney(5000)} — the whole city queues at your stalls!`
      : 'Out of cash with no stalls left. The market moves on...',
    640, 340,
  );
  ctx.fillStyle = '#f5f0e6';
  ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
  ctx.fillText(`Final worth: ${fmtMoney(world.netWorth())} · Day ${world.day}`, 640, 380);
  ctx.fillStyle = '#9a8fc0';
  ctx.font = '15px "Trebuchet MS", sans-serif';
  ctx.fillText('Press Enter to play again', 640, 430);
}

export function draw(ctx, world) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.textBaseline = 'alphabetic';
  drawBackground(ctx, world);

  if (world.screen === 'title') {
    drawTitle(ctx, world);
    return;
  }

  // Market scene (shared by play / profit / win / lose).
  for (let i = 0; i < 8; i++) {
    if (world.plots[i].type) drawStall(ctx, world, i);
    else drawEmptyPlot(ctx, i);
  }
  drawStaffFigures(ctx, world);
  drawCustomers(ctx, world);
  drawParticles(ctx, world);
  drawTopBar(ctx, world);
  drawHint(ctx);

  if (world.noticeT > 0 && world.notice) {
    ctx.globalAlpha = clamp(world.noticeT, 0, 1);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.notice, 640, 676);
    ctx.globalAlpha = 1;
  }

  if (world.paused && world.screen === 'play') {
    dim(ctx, 0.35);
    ctx.fillStyle = '#f5f0e6';
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', 640, 360);
  }

  drawBuildMenu(ctx, world);
  drawStallMenu(ctx, world);
  drawStaffPanel(ctx, world);
  if (world.screen === 'profit') drawProfit(ctx, world);
  if (world.screen === 'win' || world.screen === 'lose') drawEndCard(ctx, world);
}
