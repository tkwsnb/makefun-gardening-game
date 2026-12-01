// Pure game rules and simulation state for BLOOMHOLLOW. No drawing, no browser APIs.
import {
  CROPS,
  CROP_IDS,
  DAYS_PER_SEASON,
  GARDEN,
  GARDENER,
  GRID,
  MAX_ENERGY,
  MOISTURE,
  SEASONS,
  SEASON_INFO,
  START,
  TOOL_HARVEST,
  TOOL_HOE,
  TOOL_SEEDS,
  TOOL_WATER,
  TOTAL_DAYS,
  WEATHER,
  plotRect,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_TILL = 1;
export const EVENT_SOW = 2;
export const EVENT_WATER = 4;
export const EVENT_HARVEST = 8;
export const EVENT_COIN = 16;
export const EVENT_DAY = 32;
export const EVENT_OVER = 64;
export const EVENT_FAIL = 128;

const AMBIENT_COUNT = 28;
const RAIN_COUNT = 55;

export function getSeason(day) {
  const index = Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
  return SEASONS[index];
}

export function getSeasonDay(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function isFavoured(cropId, season) {
  const crop = CROPS[cropId];
  return Boolean(crop && crop.favouredSeasons.includes(season));
}

export function getCropUnitSellPrice(cropId, season) {
  const crop = CROPS[cropId];
  if (!crop) return 0;
  return isFavoured(cropId, season) ? Math.floor(crop.sellPrice * 1.5) : crop.sellPrice;
}

export function getCropLineSellValue(cropId, count, season) {
  const crop = CROPS[cropId];
  if (!crop || count <= 0) return 0;
  return Math.floor(count * crop.sellPrice * (isFavoured(cropId, season) ? 1.5 : 1));
}

export function getHarvestTotalValue(harvest, season) {
  let total = 0;
  for (const id of CROP_IDS) {
    total += getCropLineSellValue(id, harvest[id] || 0, season);
  }
  return total;
}

export function getHarvestTotalCount(harvest) {
  let total = 0;
  for (const id of CROP_IDS) total += harvest[id] || 0;
  return total;
}

export function isPlotRipe(plot) {
  if (!plot || !plot.cropId || plot.withered) return false;
  return plot.progress >= CROPS[plot.cropId].growthDays;
}

export function getPlotStage(plot) {
  if (!plot || !plot.cropId) return -1;
  const crop = CROPS[plot.cropId];
  if (plot.progress >= crop.growthDays) return 3;
  if (plot.cropId === 'strawberry' && plot.harvestsLeft < crop.maxHarvests) return 2;
  return Math.min(2, Math.floor(plot.progress));
}

function emptyCropMap() {
  return { radish: 0, lettuce: 0, tomato: 0, pumpkin: 0, strawberry: 0 };
}

export function createWorld(random) {
  const plots = [];
  for (let index = 0; index < GRID.count; index += 1) {
    plots.push({
      index,
      tilled: false,
      cropId: null,
      progress: 0,
      moisture: 0,
      withered: false,
      dryDays: 0,
      harvestsLeft: 0,
      waterAnim: 0,
      sparkPhase: (index * 1.37) % (Math.PI * 2),
    });
  }

  const ambient = [];
  const rain = [];
  const fx = [];
  const popups = [];

  const gardener = {
    x: GARDEN.x + GARDEN.w / 2,
    y: GARDEN.y + GARDEN.h - 32,
    facing: 1,
    targetX: null,
    targetY: null,
    walkTime: 0,
    moving: false,
    actionTimer: 0,
    actionTool: TOOL_HOE,
    breathTimer: 0,
  };

  const state = {
    day: 1,
    season: 'spring',
    seasonDay: 1,
    weather: WEATHER.SUNNY,
    coins: START.coins,
    energy: MAX_ENERGY,
    seeds: { ...START.seeds },
    harvest: emptyCropMap(),
    selectedTool: TOOL_HOE,
    selectedSeed: 'radish',
    plots,
    gardener,
    ambient,
    rain,
    fx,
    popups,
    dayStats: { harvested: emptyCropMap(), soldCoins: 0, soldCount: 0 },
    lastSummary: null,
    finalBreakdown: { coins: 0, harvestValue: 0, total: 0 },
    gameOver: false,
    elapsed: 0,
  };

  function seedAmbient() {
    ambient.length = 0;
    const colors = SEASON_INFO[state.season].particle;
    for (let i = 0; i < AMBIENT_COUNT; i += 1) {
      ambient.push({
        x: GARDEN.x + random() * GARDEN.w,
        y: GARDEN.y + random() * GARDEN.h,
        vx: -10 + random() * 24,
        vy: 14 + random() * 22,
        size: 3 + random() * 4.5,
        phase: random() * Math.PI * 2,
        rot: random() * Math.PI * 2,
        vrot: (random() - 0.5) * 2.4,
        color: colors[i % colors.length],
      });
    }
  }

  function seedRain() {
    rain.length = 0;
    for (let i = 0; i < RAIN_COUNT; i += 1) {
      rain.push({
        x: GARDEN.x + random() * GARDEN.w,
        y: GARDEN.y + random() * GARDEN.h,
        len: 12 + random() * 12,
        speed: 340 + random() * 120,
      });
    }
  }

  function rollWeather(applyRain) {
    const r = random();
    if (r < WEATHER.rainChance) state.weather = WEATHER.RAIN;
    else if (r < WEATHER.rainChance + WEATHER.cloudyChance) state.weather = WEATHER.CLOUDY;
    else state.weather = WEATHER.SUNNY;

    if (applyRain && state.weather === WEATHER.RAIN) {
      for (const plot of plots) {
        plot.moisture = Math.min(MOISTURE.max, plot.moisture + MOISTURE.rainAdd);
      }
    }
  }

  function addPopup(x, y, text, color) {
    popups.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
    if (popups.length > 16) popups.shift();
  }

  function addBurst(x, y, color, count, kind = 'dot') {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + random() * 0.5;
      const speed = 28 + random() * 64;
      fx.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 22,
        gravity: kind === 'sparkle' ? -12 : 120,
        size: kind === 'sparkle' ? 3.5 + random() * 2.5 : 2.5 + random() * 2.5,
        color,
        kind,
        life: 0.45 + random() * 0.35,
        maxLife: 0.8,
      });
    }
  }

  function reset() {
    state.day = 1;
    state.season = 'spring';
    state.seasonDay = 1;
    state.coins = START.coins;
    state.energy = MAX_ENERGY;
    state.seeds = { ...START.seeds };
    state.harvest = emptyCropMap();
    state.selectedTool = TOOL_HOE;
    state.selectedSeed = 'radish';
    state.dayStats = { harvested: emptyCropMap(), soldCoins: 0, soldCount: 0 };
    state.lastSummary = null;
    state.finalBreakdown = { coins: 0, harvestValue: 0, total: 0 };
    state.gameOver = false;
    state.elapsed = 0;

    for (let i = 0; i < plots.length; i += 1) {
      const p = plots[i];
      p.tilled = false;
      p.cropId = null;
      p.progress = 0;
      p.moisture = 0;
      p.withered = false;
      p.dryDays = 0;
      p.harvestsLeft = 0;
      p.waterAnim = 0;
    }

    gardener.x = GARDEN.x + GARDEN.w / 2;
    gardener.y = GARDEN.y + GARDEN.h - 30;
    gardener.facing = 1;
    gardener.targetX = null;
    gardener.targetY = null;
    gardener.walkTime = 0;
    gardener.moving = false;
    gardener.actionTimer = 0;
    gardener.actionTool = TOOL_HOE;
    gardener.breathTimer = 0.4;

    fx.length = 0;
    popups.length = 0;
    rollWeather(true);
    seedAmbient();
    seedRain();
  }

  function selectTool(toolId) {
    if (toolId >= TOOL_HOE && toolId <= TOOL_HARVEST) {
      state.selectedTool = toolId;
    }
  }

  function selectSeed(cropId) {
    if (CROPS[cropId]) {
      state.selectedSeed = cropId;
    }
  }

  function cycleSeed(dir) {
    const idx = CROP_IDS.indexOf(state.selectedSeed);
    const next = (idx + dir + CROP_IDS.length) % CROP_IDS.length;
    state.selectedSeed = CROP_IDS[next];
    return state.selectedSeed;
  }

  function buySeed(cropId) {
    const crop = CROPS[cropId];
    if (!crop || state.coins < crop.seedCost) {
      return { ok: false, event: EVENT_FAIL, reason: 'Not enough coins' };
    }
    state.coins -= crop.seedCost;
    state.seeds[cropId] += 1;
    state.selectedSeed = cropId;
    return { ok: true, event: EVENT_COIN, cropId, cost: crop.seedCost };
  }

  function sellAll() {
    const totalCount = getHarvestTotalCount(state.harvest);
    if (totalCount <= 0) {
      return { ok: false, event: EVENT_FAIL, coins: 0, count: 0 };
    }
    const totalCoins = getHarvestTotalValue(state.harvest, state.season);
    state.coins += totalCoins;
    state.dayStats.soldCoins += totalCoins;
    state.dayStats.soldCount += totalCount;
    for (const id of CROP_IDS) state.harvest[id] = 0;
    addPopup(GARDEN.x + GARDEN.w - 70, GARDEN.y + 46, `+${totalCoins}c sold!`, '#f5c84c');
    return { ok: true, event: EVENT_COIN, coins: totalCoins, count: totalCount };
  }

  function setWalkTargetForPlot(plotIndex) {
    const rect = plotRect(plotIndex);
    const cx = rect.x + rect.w / 2;
    const standY = Math.min(GARDENER.maxY, rect.y + rect.h + 11);
    gardener.targetX = Math.max(GARDENER.minX, Math.min(GARDENER.maxX, cx));
    gardener.targetY = Math.max(GARDENER.minY, standY);
    if (Math.abs(cx - gardener.x) > 4) {
      gardener.facing = cx >= gardener.x ? 1 : -1;
    }
  }

  function useToolOnPlot(plotIndex) {
    const plot = plots[plotIndex];
    if (!plot) return { ok: false, event: EVENT_FAIL, reason: '' };

    setWalkTargetForPlot(plotIndex);
    const rect = plotRect(plotIndex);
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;

    if (state.energy <= 0) {
      addPopup(cx, rect.y + 14, 'No energy! End day (N)', '#e0584d');
      return { ok: false, event: EVENT_FAIL, reason: 'No energy left. End the day to rest.' };
    }

    if (state.selectedTool === TOOL_HOE) {
      if (!plot.tilled) {
        plot.tilled = true;
        state.energy -= 1;
        gardener.actionTimer = 0.25;
        gardener.actionTool = TOOL_HOE;
        addBurst(cx, cy, '#9e7248', 7, 'dot');
        addPopup(cx, rect.y + 14, 'Tilled', '#e7d2b5');
        return { ok: true, event: EVENT_TILL, reason: 'Tilled soil.' };
      }
      if (plot.withered) {
        plot.cropId = null;
        plot.progress = 0;
        plot.withered = false;
        plot.dryDays = 0;
        plot.harvestsLeft = 0;
        state.energy -= 1;
        gardener.actionTimer = 0.25;
        gardener.actionTool = TOOL_HOE;
        addBurst(cx, cy, '#8a7b67', 8, 'dot');
        addPopup(cx, rect.y + 14, 'Cleared', '#d8cab8');
        return { ok: true, event: EVENT_TILL, reason: 'Removed withered crop.' };
      }
      addPopup(cx, rect.y + 14, plot.cropId ? 'Crop growing' : 'Already tilled', '#d6c7a9');
      return { ok: false, event: EVENT_FAIL, reason: 'Plot already tilled.' };
    }

    if (state.selectedTool === TOOL_SEEDS) {
      if (!plot.tilled) {
        addPopup(cx, rect.y + 14, 'Till soil first', '#e09a52');
        return { ok: false, event: EVENT_FAIL, reason: 'Till soil first with Hoe.' };
      }
      if (plot.cropId) {
        addPopup(cx, rect.y + 14, plot.withered ? 'Clear with Hoe' : 'Already planted', '#e09a52');
        return { ok: false, event: EVENT_FAIL, reason: 'Plot is occupied.' };
      }
      const cropId = state.selectedSeed;
      const crop = CROPS[cropId];
      if (!crop || (state.seeds[cropId] || 0) <= 0) {
        addPopup(cx, rect.y + 14, `No ${crop ? crop.name : ''} seeds`, '#e0584d');
        return { ok: false, event: EVENT_FAIL, reason: 'No seeds of this crop left.' };
      }
      state.seeds[cropId] -= 1;
      plot.cropId = cropId;
      plot.progress = 0;
      plot.withered = false;
      plot.dryDays = 0;
      plot.harvestsLeft = crop.maxHarvests;
      state.energy -= 1;
      gardener.actionTimer = 0.25;
      gardener.actionTool = TOOL_SEEDS;
      addBurst(cx, cy, crop.accent, 6, 'dot');
      addPopup(cx, rect.y + 14, `Sowed ${crop.name}`, '#d6f5b0');
      return { ok: true, event: EVENT_SOW, cropId, reason: `Sowed ${crop.name}.` };
    }

    if (state.selectedTool === TOOL_WATER) {
      if (!plot.tilled) {
        addPopup(cx, rect.y + 14, 'Till soil first', '#e09a52');
        return { ok: false, event: EVENT_FAIL, reason: 'Till soil before watering.' };
      }
      if (plot.moisture >= MOISTURE.max) {
        addPopup(cx, rect.y + 14, 'Fully watered', '#8cd4ff');
        return { ok: false, event: EVENT_FAIL, reason: 'Plot is already at full moisture.' };
      }
      plot.moisture = Math.min(MOISTURE.max, plot.moisture + MOISTURE.waterAdd);
      plot.waterAnim = 0.7;
      state.energy -= 1;
      gardener.actionTimer = 0.35;
      gardener.actionTool = TOOL_WATER;
      addBurst(cx, cy - 6, '#5cc2ff', 9, 'water');
      addPopup(cx, rect.y + 14, '+60 Water', '#7fd1ff');
      return { ok: true, event: EVENT_WATER, reason: 'Watered plot.' };
    }

    if (state.selectedTool === TOOL_HARVEST) {
      if (!plot.cropId) {
        addPopup(cx, rect.y + 14, 'Empty plot', '#d6c7a9');
        return { ok: false, event: EVENT_FAIL, reason: 'Nothing to harvest here.' };
      }
      if (plot.withered) {
        addPopup(cx, rect.y + 14, 'Withered — use Hoe', '#e0584d');
        return { ok: false, event: EVENT_FAIL, reason: 'Crop withered; remove with Hoe.' };
      }
      if (!isPlotRipe(plot)) {
        addPopup(cx, rect.y + 14, 'Not ripe yet', '#e0b352');
        return { ok: false, event: EVENT_FAIL, reason: 'Crop is not ripe yet.' };
      }
      const cropId = plot.cropId;
      const crop = CROPS[cropId];
      state.harvest[cropId] += 1;
      state.dayStats.harvested[cropId] += 1;
      if (plot.harvestsLeft > 1) {
        plot.harvestsLeft -= 1;
        plot.progress = crop.growthDays - 1;
      } else {
        plot.cropId = null;
        plot.progress = 0;
        plot.dryDays = 0;
        plot.harvestsLeft = 0;
      }
      state.energy -= 1;
      gardener.actionTimer = 0.3;
      gardener.actionTool = TOOL_HARVEST;
      addBurst(cx, cy - 4, '#ffe97d', 10, 'sparkle');
      addPopup(cx, rect.y + 12, `+1 ${crop.name}!`, '#ffe680');
      return { ok: true, event: EVENT_HARVEST, cropId, reason: `Harvested ${crop.name}.` };
    }

    return { ok: false, event: EVENT_FAIL, reason: '' };
  }

  function endDay() {
    const endedDay = state.day;
    const endedSeason = state.season;
    const endedSeasonDay = state.seasonDay;

    if (endedDay >= TOTAL_DAYS) {
      const harvestValue = getHarvestTotalValue(state.harvest, state.season);
      state.finalBreakdown = {
        coins: state.coins,
        harvestValue,
        total: state.coins + harvestValue,
      };
      state.gameOver = true;
      return { event: EVENT_OVER, summary: null };
    }

    const ripened = emptyCropMap();
    const withered = emptyCropMap();
    const prevSeason = state.season;

    for (const plot of plots) {
      if (plot.cropId && !plot.withered) {
        const crop = CROPS[plot.cropId];
        const wasRipe = plot.progress >= crop.growthDays;
        if (plot.moisture > 0) {
          plot.dryDays = 0;
          if (!wasRipe) {
            let delta = 1;
            if (isFavoured(plot.cropId, prevSeason)) delta += 1;
            if (prevSeason === 'winter' && !crop.winterExempt) delta *= 0.5;
            plot.progress = Math.min(crop.growthDays, plot.progress + delta);
            if (plot.progress >= crop.growthDays) {
              ripened[plot.cropId] += 1;
            }
          }
        } else {
          plot.dryDays += 1;
          if (plot.dryDays >= MOISTURE.witherDays) {
            plot.withered = true;
            withered[plot.cropId] += 1;
          }
        }
      }
      plot.moisture = Math.max(0, plot.moisture - MOISTURE.dailyDrain);
      plot.waterAnim = 0;
    }

    state.day += 1;
    state.season = getSeason(state.day);
    state.seasonDay = getSeasonDay(state.day);
    state.energy = MAX_ENERGY;

    rollWeather(true);

    const summary = {
      endedDay,
      endedSeason,
      endedSeasonDay,
      newDay: state.day,
      newSeason: state.season,
      newSeasonDay: state.seasonDay,
      weather: state.weather,
      ripened,
      withered,
      harvested: { ...state.dayStats.harvested },
      soldCoins: state.dayStats.soldCoins,
      soldCount: state.dayStats.soldCount,
    };
    state.lastSummary = summary;
    state.dayStats = { harvested: emptyCropMap(), soldCoins: 0, soldCount: 0 };

    if (state.season !== prevSeason) {
      seedAmbient();
    }

    return { event: EVENT_DAY, summary };
  }

  function step(dt, moveX, moveY) {
    state.elapsed += dt;

    // Gardener movement: keyboard overrides click-to-walk target.
    let vx = moveX;
    let vy = moveY;
    if (vx !== 0 || vy !== 0) {
      gardener.targetX = null;
      gardener.targetY = null;
      const len = Math.hypot(vx, vy);
      vx /= len;
      vy /= len;
      gardener.x += vx * GARDENER.speed * dt;
      gardener.y += vy * GARDENER.speed * dt;
      gardener.moving = true;
      gardener.walkTime += dt * 9;
      if (Math.abs(vx) > 0.05) gardener.facing = vx >= 0 ? 1 : -1;
    } else if (gardener.targetX !== null && gardener.targetY !== null) {
      const dx = gardener.targetX - gardener.x;
      const dy = gardener.targetY - gardener.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 4) {
        gardener.x = gardener.targetX;
        gardener.y = gardener.targetY;
        gardener.targetX = null;
        gardener.targetY = null;
        gardener.moving = false;
      } else {
        const move = Math.min(dist, GARDENER.speed * 1.15 * dt);
        gardener.x += (dx / dist) * move;
        gardener.y += (dy / dist) * move;
        gardener.moving = true;
        gardener.walkTime += dt * 10;
        if (Math.abs(dx) > 2) gardener.facing = dx >= 0 ? 1 : -1;
      }
    } else {
      gardener.moving = false;
    }

    gardener.x = Math.max(GARDENER.minX, Math.min(GARDENER.maxX, gardener.x));
    gardener.y = Math.max(GARDENER.minY, Math.min(GARDENER.maxY, gardener.y));

    if (gardener.actionTimer > 0) {
      gardener.actionTimer = Math.max(0, gardener.actionTimer - dt);
    }

    // Winter white breath puffs near gardener's face
    if (state.season === 'winter') {
      gardener.breathTimer -= dt;
      if (gardener.breathTimer <= 0) {
        gardener.breathTimer = 1.45 + random() * 0.6;
        fx.push({
          x: gardener.x + gardener.facing * 9,
          y: gardener.y - 24,
          vx: gardener.facing * (10 + random() * 8),
          vy: -16 - random() * 8,
          gravity: -4,
          size: 4.5,
          color: '#ffffff',
          kind: 'breath',
          life: 1.05,
          maxLife: 1.05,
        });
      }
    }

    // Plot animations
    for (const plot of plots) {
      if (plot.waterAnim > 0) plot.waterAnim = Math.max(0, plot.waterAnim - dt);
    }

    // Seasonal ambient particles
    for (let i = 0; i < ambient.length; i += 1) {
      const p = ambient[i];
      p.phase += dt * 1.6;
      if (state.season === 'summer') {
        p.x += Math.sin(p.phase) * 9 * dt;
        p.y -= 10 * dt;
        if (p.y < GARDEN.y) p.y = GARDEN.y + GARDEN.h;
      } else if (state.season === 'winter') {
        p.x += (Math.sin(p.phase) * 14 - 4) * dt;
        p.y += (p.vy * 0.9) * dt;
      } else if (state.season === 'autumn') {
        p.x += (Math.sin(p.phase * 1.3) * 28 + 18) * dt;
        p.y += (p.vy * 1.15) * dt;
        p.rot += p.vrot * dt;
      } else {
        // Spring cherry petals
        p.x += (Math.sin(p.phase) * 18 + 14) * dt;
        p.y += (p.vy * 0.85) * dt;
        p.rot += p.vrot * dt;
      }
      if (p.y > GARDEN.y + GARDEN.h + 8) {
        p.y = GARDEN.y - 6;
        p.x = GARDEN.x + random() * GARDEN.w;
      }
      if (p.x > GARDEN.x + GARDEN.w + 8) p.x = GARDEN.x - 6;
      if (p.x < GARDEN.x - 8) p.x = GARDEN.x + GARDEN.w + 6;
    }

    // Rain streaks
    if (state.weather === WEATHER.RAIN) {
      for (let i = 0; i < rain.length; i += 1) {
        const drop = rain[i];
        drop.x -= drop.speed * 0.22 * dt;
        drop.y += drop.speed * dt;
        if (drop.y > GARDEN.y + GARDEN.h) {
          drop.y = GARDEN.y - drop.len;
          drop.x = GARDEN.x + random() * (GARDEN.w + 80);
        }
      }
    }

    // Transient fx particles
    for (let i = fx.length - 1; i >= 0; i -= 1) {
      const p = fx[i];
      p.life -= dt;
      if (p.life <= 0) {
        fx.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'breath') p.size += dt * 4.5;
    }

    // Floating popups
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const pop = popups[i];
      pop.life -= dt;
      pop.y -= 26 * dt;
      if (pop.life <= 0) popups.splice(i, 1);
    }

    return EVENT_NONE;
  }

  reset();
  return {
    state,
    reset,
    step,
    selectTool,
    selectSeed,
    cycleSeed,
    buySeed,
    sellAll,
    useToolOnPlot,
    endDay,
  };
}
