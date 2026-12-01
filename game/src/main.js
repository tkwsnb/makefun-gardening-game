// Boot, fixed 1/60s game loop, UI click routing, screen transitions, and ?shot= staging.
import {
  BEST_KEY,
  CROP_IDS,
  CROPS,
  GRID,
  SEASON_INFO,
  STEP,
  TOOLS,
  TOOL_HARVEST,
  TOOL_HOE,
  TOOL_SEEDS,
  TOOL_WATER,
  UI,
  plotRect,
  pointInRect,
  seedBuyRect,
  seedCardRect,
  toolBtnRect,
} from './config.js';
import { createRandom } from './random.js';
import {
  createWorld,
  EVENT_COIN,
  EVENT_DAY,
  EVENT_FAIL,
  EVENT_HARVEST,
  EVENT_OVER,
  EVENT_SOW,
  EVENT_TILL,
  EVENT_WATER,
} from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_END_DAY,
  ACTION_MUTE,
  ACTION_PAUSE,
  ACTION_SEED_NEXT,
  ACTION_SEED_PREV,
  ACTION_TOOL_1,
  ACTION_TOOL_2,
  ACTION_TOOL_3,
  ACTION_TOOL_4,
  createInput,
} from './input.js';
import {
  createRenderer,
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_SUMMARY,
  SCREEN_TITLE,
} from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage may be unavailable in private browsing.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, null, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    if (status) status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.playDay();
    announce('BLOOMHOLLOW started. Spring Day 1. 40 coins, 24 energy.');
  }

  function triggerEndDay() {
    const res = world.endDay();
    if (res.event === EVENT_OVER) {
      screen = SCREEN_OVER;
      const total = world.state.finalBreakdown.total;
      if (total > best) {
        best = total;
        saveBest(best);
      }
      audio.playHarvest();
      announce(`Year complete! Final score ${total} coins. Best ${best}.`);
    } else if (res.event === EVENT_DAY) {
      screen = SCREEN_SUMMARY;
      audio.playDay();
      const s = world.state;
      announce(`Morning of Day ${s.day}, ${SEASON_INFO[s.season].name} Day ${s.seasonDay}. Weather: ${s.weather}.`);
    }
  }

  function playEventSound(event) {
    if (event === EVENT_TILL) audio.playTill();
    else if (event === EVENT_SOW) audio.playSow();
    else if (event === EVENT_WATER) audio.playWater();
    else if (event === EVENT_HARVEST) audio.playHarvest();
    else if (event === EVENT_COIN) audio.playCoin();
    else if (event === EVENT_FAIL) audio.playBump();
  }

  function handlePlayClick(pos) {
    // Mute & Pause buttons in top bar
    if (pointInRect(pos.x, pos.y, UI.muteBtn)) {
      const nowMuted = audio.toggleMute();
      announce(nowMuted ? 'Sound muted.' : 'Sound unmuted.');
      return;
    }
    if (pointInRect(pos.x, pos.y, UI.pauseBtn)) {
      screen = SCREEN_PAUSED;
      audio.playClick();
      announce('Paused.');
      return;
    }

    // Left panel: Buy seed buttons & seed cards
    for (let i = 0; i < CROP_IDS.length; i += 1) {
      const cropId = CROP_IDS[i];
      if (pointInRect(pos.x, pos.y, seedBuyRect(i))) {
        const res = world.buySeed(cropId);
        playEventSound(res.event);
        if (res.ok) announce(`Bought 1 ${CROPS[cropId].name} seed for ${res.cost} coins.`);
        return;
      }
      if (pointInRect(pos.x, pos.y, seedCardRect(i))) {
        world.selectSeed(cropId);
        world.selectTool(TOOL_SEEDS);
        audio.playClick();
        announce(`Selected ${CROPS[cropId].name} seeds.`);
        return;
      }
    }

    // Right panel: Sell All & End Day
    if (pointInRect(pos.x, pos.y, UI.sellAllBtn)) {
      const res = world.sellAll();
      playEventSound(res.event);
      if (res.ok) announce(`Sold ${res.count} crops for ${res.coins} coins.`);
      return;
    }
    if (pointInRect(pos.x, pos.y, UI.endDayBtn)) {
      triggerEndDay();
      return;
    }

    // Bottom toolbar
    for (let i = 0; i < TOOLS.length; i += 1) {
      if (pointInRect(pos.x, pos.y, toolBtnRect(i))) {
        world.selectTool(TOOLS[i].id);
        audio.playClick();
        announce(`Tool: ${TOOLS[i].name}.`);
        return;
      }
    }

    // Garden plots
    for (let i = 0; i < GRID.count; i += 1) {
      if (pointInRect(pos.x, pos.y, plotRect(i))) {
        const res = world.useToolOnPlot(i);
        playEventSound(res.event);
        if (res.reason) announce(res.reason);
        return;
      }
    }
  }

  function handleInputs() {
    const actions = input.takeActions();
    const clicks = input.takeClicks();

    if (actions & ACTION_MUTE) {
      const nowMuted = audio.toggleMute();
      announce(nowMuted ? 'Sound muted.' : 'Sound unmuted.');
    }

    if (screen === SCREEN_TITLE) {
      if ((actions & ACTION_CONFIRM) || clicks.length > 0) {
        startGame();
      }
      return;
    }

    if (screen === SCREEN_OVER) {
      if ((actions & ACTION_CONFIRM) || clicks.length > 0) {
        startGame();
      }
      return;
    }

    if (screen === SCREEN_SUMMARY) {
      if ((actions & ACTION_CONFIRM) || clicks.length > 0) {
        audio.unlock();
        audio.playClick();
        screen = SCREEN_PLAY;
        announce(`Playing Day ${world.state.day}.`);
      }
      return;
    }

    if (screen === SCREEN_PAUSED) {
      if ((actions & (ACTION_PAUSE | ACTION_CONFIRM)) || clicks.length > 0) {
        audio.playClick();
        screen = SCREEN_PLAY;
        announce('Resumed.');
      }
      return;
    }

    // SCREEN_PLAY controls
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      audio.playClick();
      announce('Paused.');
      return;
    }
    if (actions & ACTION_END_DAY) {
      audio.unlock();
      triggerEndDay();
      return;
    }
    if (actions & ACTION_TOOL_1) {
      world.selectTool(TOOL_HOE);
      audio.playClick();
    } else if (actions & ACTION_TOOL_2) {
      world.selectTool(TOOL_SEEDS);
      audio.playClick();
    } else if (actions & ACTION_TOOL_3) {
      world.selectTool(TOOL_WATER);
      audio.playClick();
    } else if (actions & ACTION_TOOL_4) {
      world.selectTool(TOOL_HARVEST);
      audio.playClick();
    }
    if (actions & ACTION_SEED_PREV) {
      const id = world.cycleSeed(-1);
      audio.playClick();
      announce(`Selected ${CROPS[id].name} seeds.`);
    } else if (actions & ACTION_SEED_NEXT) {
      const id = world.cycleSeed(1);
      audio.playClick();
      announce(`Selected ${CROPS[id].name} seeds.`);
    }

    for (let i = 0; i < clicks.length; i += 1) {
      audio.unlock();
      const pos = renderer.toLogical(clicks[i].clientX, clicks[i].clientY);
      handlePlayClick(pos);
      if (screen !== SCREEN_PLAY) break;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleInputs();

    if (screen === SCREEN_PLAY || screen === SCREEN_TITLE) {
      while (accumulator >= STEP && (screen === SCREEN_PLAY || screen === SCREEN_TITLE)) {
        const mx = screen === SCREEN_PLAY ? input.moveX() : 0;
        const my = screen === SCREEN_PLAY ? input.moveY() : 0;
        world.step(STEP, mx, my);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }

    const ptr = input.pointer();
    const hoverPos = ptr.inside ? renderer.toLogical(ptr.clientX, ptr.clientY) : null;
    renderer.draw(world.state, screen, best, hoverPos, audio.isMuted());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('BLOOMHOLLOW. Press Space or click to start gardening.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
