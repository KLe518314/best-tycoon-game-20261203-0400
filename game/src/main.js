// STEAM & NOODLES — entry point. Wires the canvas, input, sound and the
// world together and runs the frame loop. Also owns click routing:
// top-bar buttons, menus, plots — topmost UI first.

import { World } from './world.js';
import { Rng } from './random.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';
import {
  VIEW_W, VIEW_H, SPEEDS, TOPBAR_BUTTONS, PLOT_COLS, PLOT_W, PLOT_ROWS, PLOT_H,
  BUILD_MENU, STALL_MENU, STALL_MENU_BUTTONS, STAFF_PANEL, PROFIT_PANEL,
  NEXT_DAY_BUTTON, STALL_TYPES, STAFF_TYPES, buildButtonRect, staffRowRect,
  staffHireRect, staffFireRect,
} from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot') || '';
const seedParam = parseInt(params.get('seed') || '0', 10);
const seed = seedParam > 0 ? seedParam : (Date.now() % 2147483647) || 1;

const world = new World(new Rng(seed));
const input = new Input(canvas);
const sfx = new SoundBank();

// Debug / automation handle: the playtest reads live state off window.
window.__game = world;
window.game = world;
window.world = world;
window.STEAM = { world, get state() { return world.state; } };

if (shotName) {
  stageShot(world, shotName, seedParam > 0 ? seedParam : 1);
  // take-shots.mjs waits for this before capturing.
  window.__shotReady = true;
} else {
  // Live play remembers the best day across visits on this machine.
  try {
    const saved = JSON.parse(localStorage.getItem('steam-and-noodles-best') || 'null');
    if (saved) {
      world.bestDay = saved.day || 0;
      world.bestWorth = saved.worth || 0;
    }
  } catch {
    // Private mode etc. — best line simply stays hidden.
  }
}

function saveBest() {
  try {
    localStorage.setItem(
      'steam-and-noodles-best',
      JSON.stringify({ day: world.bestDay, worth: world.bestWorth }),
    );
  } catch {
    // Ignore.
  }
}

function plotAt(x, y) {
  for (let i = 0; i < 8; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const px = PLOT_COLS[col];
    const py = PLOT_ROWS[row];
    if (x >= px && x <= px + PLOT_W && y >= py && y <= py + PLOT_H) return i;
  }
  return -1;
}

function handleClick(x, y) {
  sfx.ensure();

  if (world.screen === 'title') {
    world.startGame();
    sfx.jingle();
    return;
  }
  if (world.screen === 'win' || world.screen === 'lose') {
    world.startGame();
    sfx.click();
    return;
  }
  if (world.screen === 'profit') {
    if (Input.inside(x, y, NEXT_DAY_BUTTON)) {
      world.startDay();
      sfx.click();
    }
    return;
  }
  if (world.screen !== 'play') return;

  // Staff panel is topmost.
  if (world.showStaff) {
    for (let i = 0; i < STAFF_TYPES.length; i++) {
      if (Input.inside(x, y, staffHireRect(i))) {
        if (world.hireStaff(STAFF_TYPES[i].id)) sfx.build();
        else sfx.click();
        return;
      }
      if (Input.inside(x, y, staffFireRect(i))) {
        if (world.fireStaff(STAFF_TYPES[i].id)) sfx.click();
        return;
      }
      // A click anywhere else on the row hires too — the row is the hire
      // target, the small "−" is the only fire target.
      if (Input.inside(x, y, staffRowRect(i))) {
        if (world.hireStaff(STAFF_TYPES[i].id)) sfx.build();
        else sfx.click();
        return;
      }
    }
    if (!Input.inside(x, y, STAFF_PANEL)) world.showStaff = false;
    return;
  }

  // Build menu.
  if (world.buildMenu >= 0) {
    for (let i = 0; i < STALL_TYPES.length; i++) {
      if (Input.inside(x, y, buildButtonRect(i))) {
        if (world.buildStall(world.buildMenu, STALL_TYPES[i].id)) sfx.build();
        else sfx.grumble();
        return;
      }
    }
    if (!Input.inside(x, y, BUILD_MENU)) world.buildMenu = -1;
    return;
  }

  // Stall menu.
  if (world.stallMenu >= 0) {
    if (Input.inside(x, y, STALL_MENU_BUTTONS.upgrade)) {
      if (world.upgradeStall(world.stallMenu)) sfx.build();
      else sfx.click();
      return;
    }
    if (Input.inside(x, y, STALL_MENU_BUTTONS.demolish)) {
      world.demolishStall(world.stallMenu);
      sfx.click();
      return;
    }
    if (!Input.inside(x, y, STALL_MENU)) world.stallMenu = -1;
    return;
  }

  // Top-bar buttons.
  if (Input.inside(x, y, TOPBAR_BUTTONS.staff)) {
    world.showStaff = true;
    sfx.click();
    return;
  }
  if (Input.inside(x, y, TOPBAR_BUTTONS.speed)) {
    world.speedIndex = (world.speedIndex + 1) % SPEEDS.length;
    sfx.click();
    return;
  }
  if (Input.inside(x, y, TOPBAR_BUTTONS.pause)) {
    world.paused = !world.paused;
    sfx.click();
    return;
  }
  if (Input.inside(x, y, TOPBAR_BUTTONS.mute)) {
    world.muted = !world.muted;
    sfx.setMuted(world.muted);
    sfx.click();
    return;
  }

  // Plots.
  const index = plotAt(x, y);
  if (index >= 0) {
    if (world.plots[index].type) {
      world.stallMenu = index;
    } else {
      world.buildMenu = index;
    }
    sfx.click();
  }
}

function handleKeys(keys) {
  for (const code of keys) {
    if (code === 'Enter') {
      sfx.ensure();
      if (world.screen === 'title') {
        world.startGame();
        sfx.jingle();
      } else if (world.screen === 'profit') {
        world.startDay();
        sfx.click();
      } else if (world.screen === 'win' || world.screen === 'lose') {
        world.startGame();
        sfx.click();
      }
    } else if (code === 'Tab') {
      if (world.screen === 'play') {
        world.speedIndex = (world.speedIndex + 1) % SPEEDS.length;
        sfx.click();
      }
    } else if (code === 'KeyP') {
      if (world.screen === 'play') {
        world.paused = !world.paused;
        sfx.click();
      }
    } else if (code === 'KeyM') {
      world.muted = !world.muted;
      sfx.setMuted(world.muted);
      sfx.click();
    } else if (code === 'KeyH') {
      if (world.screen === 'play') {
        world.showStaff = !world.showStaff;
        sfx.click();
      }
    } else if (code === 'Escape') {
      world.buildMenu = -1;
      world.stallMenu = -1;
      world.showStaff = false;
    } else if (code.startsWith('Digit')) {
      const n = parseInt(code.slice(5), 10);
      if (world.buildMenu >= 0 && n >= 1 && n <= STALL_TYPES.length) {
        if (world.buildStall(world.buildMenu, STALL_TYPES[n - 1].id)) sfx.build();
        else sfx.grumble();
      } else if (world.showStaff && n >= 1 && n <= STAFF_TYPES.length) {
        if (world.hireStaff(STAFF_TYPES[n - 1].id)) sfx.build();
        else sfx.click();
      }
    }
  }
}

let last = performance.now();
let savedBestDay = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;

  for (const c of input.takeClicks()) handleClick(c.x, c.y);
  handleKeys(input.takeKeys());

  if (!world.frozen) {
    if (!world.paused && world.screen === 'play') {
      world.update(dt * SPEEDS[world.speedIndex]);
    } else if (world.screen !== 'play') {
      world.animTime += dt;
    }
  }

  if (world.bestDay !== savedBestDay) {
    savedBestDay = world.bestDay;
    saveBest();
  }

  draw(ctx, world);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
