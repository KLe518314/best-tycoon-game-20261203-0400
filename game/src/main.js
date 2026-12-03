// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, profit, win and lose.
//
// ?seed=N fixes the customer pattern. ?shot=title|play|customers|profit (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, BUILDING_ORDER, BUILDINGS, DAY_SECONDS, FIELD, SLOT_H, SLOT_W, STAFF, STEP, UPGRADE } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_ANGRY, EVENT_BUILD, EVENT_DAY_END, EVENT_LOSE, EVENT_PAY, EVENT_SIZZLE, EVENT_SLURP, EVENT_WIN } from './world.js';
import { ACTION_CLOSE, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SPEED, ACTION_STAFF, createInput } from './input.js';
import { createRenderer, SCREEN_LOSE, SCREEN_PLAY, SCREEN_PROFIT, SCREEN_TITLE, SCREEN_WIN, TOPBAR } from './render.js';
import { stageShot } from './shots.js';
import { isMuted, sfxBuild, sfxClick, sfxCoin, sfxGrumble, sfxJingle, sfxSizzle, sfxSlurp, toggleMute } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

/** The live game, exposed for the playtest harness (read-only from outside). */
window.__game = { state: world.state, world };

function readBest() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(BEST_KEY) ?? 'null');
    if (parsed && typeof parsed.day === 'number') return parsed;
  } catch {
    // Storage can be off (private windows): the best record then lasts this visit only.
  }
  return { day: 0, netWorth: 0 };
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(value));
  } catch {
    // See readBest.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    world.state.netWorth = world.netWorth();
    renderer.draw(world.state, scene.screen, scene.best, { x: 0, y: 0, inside: false }, isMuted());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, FIELD.width, FIELD.height);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function recordBest() {
    const worth = world.netWorth();
    if (world.state.day - 1 > best.day || worth > best.netWorth) {
      best = { day: Math.max(best.day, world.state.day - 1), netWorth: Math.max(best.netWorth, worth) };
      saveBest(best);
    }
  }

  function startGame() {
    world.reset();
    world.state.screen = SCREEN_PLAY;
    screen = SCREEN_PLAY;
    announce('Playing. Click a plot to build your first stall.');
  }

  function nextDay() {
    world.state.screen = SCREEN_PLAY;
    screen = SCREEN_PLAY;
    announce(`Day ${world.state.day}. Build, hire, serve.`);
  }

  function playEvents(events) {
    if (events & EVENT_PAY) sfxCoin();
    if (events & EVENT_SIZZLE) sfxSizzle();
    if (events & EVENT_SLURP) sfxSlurp();
    if (events & EVENT_ANGRY) sfxGrumble();
    if (events & EVENT_DAY_END) {
      recordBest();
      sfxJingle();
      screen = world.state.screen; // profit, or lose
      announce(`Day ${world.state.day - 1} complete. Net profit ${world.state.lastReport ? world.state.lastReport.net : 0}.`);
    }
    if (events & EVENT_WIN) {
      recordBest();
      sfxJingle();
      world.state.screen = SCREEN_WIN;
      screen = SCREEN_WIN;
      announce('Famous Market! You reached $5,000 net worth.');
    }
    if (events & EVENT_LOSE) {
      recordBest();
      sfxGrumble();
      screen = SCREEN_LOSE;
      announce('Bankrupt. The market is empty.');
    }
    if (events & EVENT_BUILD) sfxBuild();
  }

  function inside(rect, click) {
    return click.x >= rect.x && click.x <= rect.x + rect.w && click.y >= rect.y && click.y <= rect.y + rect.h;
  }

  function slotAt(click) {
    for (let i = 0; i < world.state.slots.length; i += 1) {
      const { x, y } = world.state.slots[i].def;
      if (click.x >= x && click.x <= x + SLOT_W && click.y >= y && click.y <= y + SLOT_H) return i;
    }
    return -1;
  }

  function handleBuildMenuClick(click) {
    const state = world.state;
    const panel = { x: 330, y: 110, w: 620, h: 500 };
    if (!inside(panel, click)) {
      state.ui.buildMenu = -1;
      return;
    }
    BUILDING_ORDER.forEach((key, i) => {
      const rowY = panel.y + 84 + i * 100;
      const button = { x: panel.x + 20 + panel.w - 40 - 150, y: rowY + 20, w: 130, h: 48 };
      if (inside(button, click) || (click.y >= rowY && click.y <= rowY + 88 && click.x >= panel.x + 20 && click.x <= panel.x + panel.w - 20)) {
        if (world.buildStall(state.ui.buildMenu, key)) {
          playEvents(EVENT_BUILD);
          announce(`${BUILDINGS[key].name} built.`);
        } else {
          announce(`Not enough money for a ${BUILDINGS[key].name}.`);
        }
        state.ui.buildMenu = -1;
      }
    });
  }

  function handleStallPanelClick(click) {
    const state = world.state;
    const panel = { x: 440, y: 170, w: 400, h: 380 };
    if (!inside(panel, click)) {
      state.ui.stallPanel = -1;
      return;
    }
    const upgrade = { x: panel.x + 40, y: panel.y + 264, w: 320, h: 44 };
    const demolish = { x: panel.x + 40, y: panel.y + 318, w: 320, h: 36 };
    if (inside(upgrade, click)) {
      if (world.upgradeStall(state.ui.stallPanel)) {
        playEvents(EVENT_BUILD);
        announce('Stall upgraded: faster cooking, higher prices.');
      }
      state.ui.stallPanel = -1;
    } else if (inside(demolish, click)) {
      world.demolishStall(state.ui.stallPanel);
      announce('Stall demolished.');
      state.ui.stallPanel = -1;
    }
  }

  function handleStaffPanelClick(click) {
    const state = world.state;
    const panel = { x: 380, y: 140, w: 520, h: 420 };
    if (!inside(panel, click)) {
      state.ui.staffPanel = false;
      return;
    }
    const order = ['chef', 'server', 'cleaner'];
    order.forEach((key, i) => {
      const rowY = panel.y + 84 + i * 96;
      const row = { x: panel.x + 20, y: rowY, w: panel.w - 40, h: 84 };
      const hire = { x: row.x + row.w - 150, y: row.y + 16, w: 66, h: 40 };
      const fire = { x: row.x + row.w - 76, y: row.y + 16, w: 66, h: 40 };
      if (inside(hire, click) && world.hire(key)) {
        sfxClick();
        announce(`${STAFF[key].name} hired.`);
      } else if (inside(fire, click) && world.fire(key)) {
        sfxClick();
        announce(`${STAFF[key].name} let go.`);
      }
    });
  }

  function handlePlayClick(click) {
    const state = world.state;
    if (state.ui.buildMenu >= 0) return handleBuildMenuClick(click);
    if (state.ui.stallPanel >= 0) return handleStallPanelClick(click);
    if (state.ui.staffPanel) return handleStaffPanelClick(click);
    if (inside(TOPBAR.staff, click)) {
      state.ui.staffPanel = true;
      sfxClick();
      return;
    }
    if (inside(TOPBAR.speed, click)) {
      state.ui.speed = state.ui.speed >= 3 ? 1 : state.ui.speed + 1;
      sfxClick();
      return;
    }
    if (inside(TOPBAR.pause, click)) {
      state.ui.paused = !state.ui.paused;
      sfxClick();
      return;
    }
    if (inside(TOPBAR.mute, click)) {
      toggleMute();
      sfxClick();
      return;
    }
    const slotIndex = slotAt(click);
    if (slotIndex >= 0) {
      const slot = state.slots[slotIndex];
      if (slot.building) state.ui.stallPanel = slotIndex;
      else state.ui.buildMenu = slotIndex;
      sfxClick();
    }
  }

  function handleClick(click) {
    if (screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen === SCREEN_PROFIT) {
      const button = { x: 480, y: 584, w: 320, h: 46 };
      if (inside(button, click)) nextDay();
      return;
    }
    if (screen === SCREEN_WIN) {
      world.state.won = false;
      world.state.screen = SCREEN_PLAY;
      screen = SCREEN_PLAY;
      return;
    }
    if (screen === SCREEN_LOSE) {
      startGame();
      return;
    }
    handlePlayClick(click);
  }

  function handleActions() {
    const actions = input.takeActions();
    const state = world.state;
    if (actions & ACTION_MUTE) toggleMute();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_LOSE) startGame();
      else if (screen === SCREEN_PROFIT) nextDay();
      else if (screen === SCREEN_WIN) {
        state.won = false;
        state.screen = SCREEN_PLAY;
        screen = SCREEN_PLAY;
      } else if (state.ui.buildMenu >= 0 || state.ui.stallPanel >= 0 || state.ui.staffPanel) {
        state.ui.buildMenu = -1;
        state.ui.stallPanel = -1;
        state.ui.staffPanel = false;
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        if (state.ui.buildMenu >= 0 || state.ui.stallPanel >= 0 || state.ui.staffPanel) {
          state.ui.buildMenu = -1;
          state.ui.stallPanel = -1;
          state.ui.staffPanel = false;
        } else {
          state.ui.paused = !state.ui.paused;
          announce(state.ui.paused ? 'Paused.' : 'Playing.');
        }
      }
    }
    if (actions & ACTION_STAFF && screen === SCREEN_PLAY) {
      state.ui.staffPanel = !state.ui.staffPanel;
      state.ui.buildMenu = -1;
      state.ui.stallPanel = -1;
    }
    if (actions & ACTION_SPEED && screen === SCREEN_PLAY) {
      state.ui.speed = state.ui.speed >= 3 ? 1 : state.ui.speed + 1;
    }
    const click = input.takeClick();
    if (click) handleClick(click);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    world.state.time += dt;
    handleActions();
    if (screen === SCREEN_PLAY && !world.state.ui.paused) {
      accumulator += dt * world.state.ui.speed;
      let guard = 0;
      while (accumulator >= STEP && guard < 600) {
        const events = world.step(STEP);
        playEvents(events);
        accumulator -= STEP;
        guard += 1;
        if (screen !== SCREEN_PLAY) {
          accumulator = 0;
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    world.state.netWorth = world.netWorth();
    renderer.draw(world.state, screen, best, input.mouse(), isMuted());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      world.state.ui.paused = true;
      announce('Paused.');
    }
  });

  announce('Steam and Noodles. Press Enter to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
