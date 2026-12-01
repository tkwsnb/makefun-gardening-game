// Deterministic screenshot scenes (?shot=cover|planting|harvest|autumn).
// Every scene plays the real rules forward from a fresh world using the seeded RNG.
import { CROPS, GRID, STEP, TOOL_HARVEST, TOOL_HOE, TOOL_SEEDS, TOOL_WATER } from './config.js';
import { SCREEN_PLAY } from './render.js';
import { getHarvestTotalCount, isPlotRipe } from './world.js';

function advance(world, seconds) {
  const frames = Math.round(seconds / STEP);
  for (let i = 0; i < frames; i += 1) world.step(STEP, 0, 0);
}

function tryTill(world, index) {
  if (world.state.energy <= 0 || world.state.plots[index].tilled) return false;
  world.selectTool(TOOL_HOE);
  return world.useToolOnPlot(index).ok;
}

function trySow(world, index, cropId) {
  const p = world.state.plots[index];
  if (world.state.energy <= 0 || !p.tilled || p.cropId) return false;
  if ((world.state.seeds[cropId] || 0) <= 0) {
    if (!world.buySeed(cropId).ok) return false;
  }
  world.selectTool(TOOL_SEEDS);
  world.selectSeed(cropId);
  return world.useToolOnPlot(index).ok;
}

function tryWater(world, index) {
  const p = world.state.plots[index];
  if (world.state.energy <= 0 || !p.tilled || p.moisture >= 100) return false;
  world.selectTool(TOOL_WATER);
  return world.useToolOnPlot(index).ok;
}

function tryHarvest(world, index) {
  const p = world.state.plots[index];
  if (world.state.energy <= 0 || !isPlotRipe(p)) return false;
  world.selectTool(TOOL_HARVEST);
  return world.useToolOnPlot(index).ok;
}

/** Generic smart autopilot day used to build realistic multi-day gardens before a target season. */
function playFarmDay(world, preferredCrop, targetTilled = 20, sellHarvest = true) {
  const state = world.state;
  // 1. Harvest ripe crops
  for (let i = 0; i < GRID.count && state.energy > 0; i += 1) {
    if (isPlotRipe(state.plots[i])) tryHarvest(world, i);
  }
  // 2. Sell harvest to fund more seeds
  if (sellHarvest && getHarvestTotalCount(state.harvest) > 0) {
    world.sellAll();
  }
  // 3. Clear withered crops if any
  for (let i = 0; i < GRID.count && state.energy > 0; i += 1) {
    if (state.plots[i].withered) {
      world.selectTool(TOOL_HOE);
      world.useToolOnPlot(i);
    }
  }
  // 4. Water dry planted plots first
  for (let i = 0; i < GRID.count && state.energy > 0; i += 1) {
    const p = state.plots[i];
    if (p.cropId && !p.withered && p.moisture === 0) tryWater(world, i);
  }
  // 5. Till up to targetTilled plots
  for (let i = 0; i < targetTilled && state.energy > 6; i += 1) {
    if (!state.plots[i].tilled) tryTill(world, i);
  }
  // 6. Sow empty tilled plots with preferred crop (falling back to radish)
  for (let i = 0; i < targetTilled && state.energy > 2; i += 1) {
    const p = state.plots[i];
    if (!p.tilled || p.cropId) continue;
    const cropId = typeof preferredCrop === 'function' ? preferredCrop(i) : preferredCrop;
    const chosen = state.seeds[cropId] > 0 || state.coins >= CROPS[cropId].seedCost ? cropId : 'radish';
    if (trySow(world, i, chosen) && p.moisture === 0 && state.energy > 0) {
      tryWater(world, i);
    }
  }
  // 7. Water any remaining dry planted plots
  for (let i = 0; i < GRID.count && state.energy > 0; i += 1) {
    const p = state.plots[i];
    if (p.cropId && !p.withered && p.moisture === 0) tryWater(world, i);
  }
}

function stagePlanting(world) {
  // Spring Day 1 morning: freshly tilled patch, sowing lettuce & radish seeds.
  world.buySeed('radish');
  world.buySeed('radish');
  world.buySeed('lettuce');
  world.buySeed('lettuce');

  const patch = [6, 7, 8, 9, 10, 12, 13, 14, 15, 16];
  for (const idx of patch) tryTill(world, idx);

  trySow(world, 6, 'lettuce');
  trySow(world, 7, 'lettuce');
  trySow(world, 8, 'lettuce');
  trySow(world, 12, 'radish');
  trySow(world, 13, 'radish');

  world.selectTool(TOOL_SEEDS);
  world.selectSeed('lettuce');
  advance(world, 1.8);
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageCover(world) {
  // Spring Day 3: crops at all growth stages (seed, sprout, leaf, ripe), gardener holding watering can.
  // Day 1
  world.buySeed('pumpkin');
  world.buySeed('tomato');
  world.buySeed('lettuce');
  for (let i = 0; i < 8; i += 1) tryTill(world, i);
  trySow(world, 0, 'radish');
  trySow(world, 1, 'radish');
  trySow(world, 2, 'lettuce');
  trySow(world, 3, 'lettuce');
  trySow(world, 4, 'lettuce');
  trySow(world, 5, 'tomato');
  trySow(world, 6, 'pumpkin');
  for (let i = 0; i < 7; i += 1) tryWater(world, i);
  world.endDay();

  // Day 2
  for (let i = 0; i < 5; i += 1) tryHarvest(world, i);
  world.sellAll();
  for (let i = 8; i < 12; i += 1) tryTill(world, i);
  trySow(world, 0, 'strawberry');
  trySow(world, 1, 'strawberry');
  trySow(world, 2, 'lettuce');
  trySow(world, 3, 'lettuce');
  trySow(world, 4, 'radish');
  trySow(world, 7, 'tomato');
  trySow(world, 8, 'pumpkin');
  trySow(world, 9, 'radish');
  for (const idx of [0, 1, 2, 3, 4, 7, 8]) tryWater(world, idx);
  world.endDay();

  // Day 3 (Spring Day 3)
  tryHarvest(world, 2); // Lettuce into harvest inventory
  tryHarvest(world, 4); // Radish into harvest inventory
  tryHarvest(world, 0); // Strawberry into harvest inventory (bush stays leafy!)
  world.buySeed('radish');
  world.buySeed('radish');
  world.buySeed('lettuce');
  trySow(world, 4, 'radish');   // Stage 0 seed
  trySow(world, 10, 'lettuce'); // Stage 0 seed
  // Keep watering can selected and water plot 8 so gardener walks right in holding watering can
  tryWater(world, 4);
  tryWater(world, 6);
  tryWater(world, 7);
  tryWater(world, 10);
  tryWater(world, 8);
  world.selectTool(TOOL_WATER);
  advance(world, 1.8);
  return { screen: SCREEN_PLAY, best: 320 };
}

function stageHarvest(world) {
  // Play through Spring (Days 1-7) building a thriving farm and coin reserve.
  for (let day = 1; day <= 7; day += 1) {
    playFarmDay(world, (i) => (i % 3 === 0 ? 'strawberry' : 'lettuce'), 18, true);
    world.endDay();
  }
  // Summer Day 1 (Day 8) & Day 2 (Day 9): fill garden with Summer-favoured Tomatoes & Strawberries.
  for (let day = 8; day <= 9; day += 1) {
    playFarmDay(world, (i) => (i % 2 === 0 ? 'tomato' : 'strawberry'), 20, true);
    world.endDay();
  }
  // Summer Day 3 (Day 10): harvest several into inventory (do NOT sell) and keep garden watered.
  const state = world.state;
  let picked = 0;
  for (let i = 0; i < GRID.count && picked < 7 && state.energy > 12; i += 1) {
    if (tryHarvest(world, i)) picked += 1;
  }
  for (let i = 0; i < 20 && state.energy > 4; i += 1) {
    const p = state.plots[i];
    if (p.tilled && !p.cropId) {
      const cropId = i % 2 === 0 ? 'tomato' : 'strawberry';
      if (trySow(world, i, cropId) && p.moisture === 0) tryWater(world, i);
    } else if (p.cropId && p.moisture === 0) {
      tryWater(world, i);
    }
  }
  world.endDay();

  // Summer Day 4 (Day 11): harvest a few more so inventory is brimming while many ripe tomatoes & strawberries sparkle.
  let pickedToday = 0;
  for (let i = 0; i < 8 && pickedToday < 4; i += 1) {
    if (tryHarvest(world, i)) pickedToday += 1;
  }
  world.selectTool(TOOL_HARVEST);
  advance(world, 1.8);
  return { screen: SCREEN_PLAY, best: 680 };
}

function stageAutumn(world) {
  // Spring (Days 1-7)
  for (let day = 1; day <= 7; day += 1) {
    playFarmDay(world, (i) => (i % 3 === 0 ? 'strawberry' : 'lettuce'), 20, true);
    world.endDay();
  }
  // Summer (Days 8-14)
  for (let day = 8; day <= 14; day += 1) {
    playFarmDay(world, (i) => (i % 2 === 0 ? 'tomato' : 'strawberry'), 24, true);
    world.endDay();
  }
  // Autumn Days 1-3 (Days 15-17): switch field to Pumpkins!
  for (let day = 15; day <= 17; day += 1) {
    playFarmDay(world, 'pumpkin', 24, true);
    world.endDay();
  }
  // Autumn Days 4-5 (Days 18-19): plant & water Pumpkins so a huge golden crop ripens on Autumn Day 6!
  playFarmDay(world, 'pumpkin', 24, true);
  world.endDay();
  // Day 19 (Autumn Day 5): water every pumpkin, sow any open plot, leave ripening for Day 20.
  const state = world.state;
  for (let i = 0; i < GRID.count && state.energy > 0; i += 1) {
    const p = state.plots[i];
    if (p.cropId && !p.withered && p.moisture === 0) tryWater(world, i);
  }
  for (let i = 0; i < GRID.count && state.energy > 1; i += 1) {
    const p = state.plots[i];
    if (p.tilled && !p.cropId) {
      if (trySow(world, i, 'pumpkin') && p.moisture === 0) tryWater(world, i);
    }
  }
  world.endDay();

  // Autumn Day 6 (Day 20): harvest 3 ripe pumpkins into harvest inventory while leaving a sea of ripe sparkling pumpkins!
  let harvested = 0;
  for (let i = 0; i < GRID.count && harvested < 3; i += 1) {
    if (state.plots[i].cropId === 'pumpkin' && isPlotRipe(state.plots[i])) {
      if (tryHarvest(world, i)) harvested += 1;
    }
  }
  world.selectTool(TOOL_HARVEST);
  advance(world, 2.1);
  return { screen: SCREEN_PLAY, best: 1240 };
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'planting') return stagePlanting(world);
  if (name === 'harvest') return stageHarvest(world);
  if (name === 'autumn') return stageAutumn(world);
  return stageCover(world);
}
