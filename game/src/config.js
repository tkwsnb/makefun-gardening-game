// Every tuning value, crop/season/weather rule, palette, and 1280x720 layout rect in one place.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const GRID = { cols: 6, rows: 4, count: 24 };

export const GARDEN = {
  x: 264,
  y: 88,
  w: 752,
  h: 536,
  plotW: 96,
  plotH: 96,
  gapX: 20,
  gapY: 22,
  gridX: 302,
  gridY: 131,
};

export const GARDENER = {
  speed: 225,
  minX: GARDEN.x + 26,
  maxX: GARDEN.x + GARDEN.w - 26,
  minY: GARDEN.y + 34,
  maxY: GARDEN.y + GARDEN.h - 22,
};

export const DAYS_PER_SEASON = 7;
export const TOTAL_DAYS = 28;
export const MAX_ENERGY = 24;

export const MOISTURE = {
  max: 100,
  waterAdd: 60,
  dailyDrain: 40,
  rainAdd: 40,
  witherDays: 2,
};

export const WEATHER = {
  SUNNY: 'sunny',
  CLOUDY: 'cloudy',
  RAIN: 'rain',
  rainChance: 0.25,
  cloudyChance: 0.25,
};

export const TOOL_HOE = 0;
export const TOOL_SEEDS = 1;
export const TOOL_WATER = 2;
export const TOOL_HARVEST = 3;

export const TOOLS = [
  { id: TOOL_HOE, key: '1', name: 'Hoe', hint: 'Till / Clear' },
  { id: TOOL_SEEDS, key: '2', name: 'Seeds', hint: 'Sow Crop' },
  { id: TOOL_WATER, key: '3', name: 'Water Can', hint: '+60 Water' },
  { id: TOOL_HARVEST, key: '4', name: 'Harvest', hint: 'Pick Ripe' },
];

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

export const SEASON_INFO = {
  spring: {
    name: 'Spring',
    short: 'Spr',
    accent: '#e87ca0',
    badgeBg: '#4c2b38',
    grass: '#74ad5c',
    grassAlt: '#6ba354',
    path: '#d7caa8',
    pathEdge: '#bcae8a',
    fence: '#7f593b',
    fenceLight: '#9e7350',
    backdrop: '#202b1e',
    ambient: 'rgba(255, 210, 226, 0.08)',
    particle: ['#ffb7d0', '#ffd8e6', '#f795b8'],
    tip: 'Favoured: Lettuce, Strawberry (+1 grow, +50% sell)',
  },
  summer: {
    name: 'Summer',
    short: 'Sum',
    accent: '#f0b83b',
    badgeBg: '#4c3c18',
    grass: '#5fa448',
    grassAlt: '#569840',
    path: '#dfd0a5',
    pathEdge: '#c5b485',
    fence: '#8a5d37',
    fenceLight: '#ac794b',
    backdrop: '#1f2918',
    ambient: 'rgba(255, 224, 120, 0.12)',
    particle: ['#fff0a6', '#ffd966', '#fff8d4'],
    tip: 'Favoured: Tomato, Strawberry (+1 grow, +50% sell)',
  },
  autumn: {
    name: 'Autumn',
    short: 'Aut',
    accent: '#e07834',
    badgeBg: '#4d2d1b',
    grass: '#958b43',
    grassAlt: '#897f3b',
    path: '#cbb591',
    pathEdge: '#b09a75',
    fence: '#6d472c',
    fenceLight: '#8c5e3c',
    backdrop: '#271e17',
    ambient: 'rgba(240, 145, 65, 0.11)',
    particle: ['#e6652b', '#f2a233', '#c83e2b', '#dfa838'],
    tip: 'Favoured: Pumpkin (+1 grow, +50% sell)',
  },
  winter: {
    name: 'Winter',
    short: 'Win',
    accent: '#78bde8',
    badgeBg: '#1e384b',
    grass: '#b9ced9',
    grassAlt: '#aec5d2',
    path: '#cfd8df',
    pathEdge: '#aebbc6',
    fence: '#606c75',
    fenceLight: '#82909b',
    backdrop: '#172028',
    ambient: 'rgba(195, 228, 255, 0.13)',
    particle: ['#ffffff', '#e4f2ff', '#cfe6fa'],
    tip: 'Half growth speed (Radish grows at normal speed)',
  },
};

export const CROP_IDS = ['radish', 'lettuce', 'tomato', 'pumpkin', 'strawberry'];

export const CROPS = {
  radish: {
    id: 'radish',
    name: 'Radish',
    growthDays: 1,
    seedCost: 5,
    sellPrice: 12,
    favouredSeasons: [],
    favLabel: 'Any',
    maxHarvests: 1,
    winterExempt: true,
    color: '#d93860',
    accent: '#f7c5d2',
    leaf: '#3e8e41',
  },
  lettuce: {
    id: 'lettuce',
    name: 'Lettuce',
    growthDays: 2,
    seedCost: 8,
    sellPrice: 22,
    favouredSeasons: ['spring'],
    favLabel: 'Spring',
    maxHarvests: 1,
    winterExempt: false,
    color: '#7dd457',
    accent: '#c9f59d',
    leaf: '#4d9e3d',
  },
  tomato: {
    id: 'tomato',
    name: 'Tomato',
    growthDays: 2,
    seedCost: 12,
    sellPrice: 32,
    favouredSeasons: ['summer'],
    favLabel: 'Summer',
    maxHarvests: 1,
    winterExempt: false,
    color: '#e53e30',
    accent: '#ff8a75',
    leaf: '#377d33',
  },
  pumpkin: {
    id: 'pumpkin',
    name: 'Pumpkin',
    growthDays: 3,
    seedCost: 18,
    sellPrice: 55,
    favouredSeasons: ['autumn'],
    favLabel: 'Autumn',
    maxHarvests: 1,
    winterExempt: false,
    color: '#ec7c23',
    accent: '#ffb559',
    leaf: '#477c32',
  },
  strawberry: {
    id: 'strawberry',
    name: 'Strawberry',
    growthDays: 2,
    seedCost: 20,
    sellPrice: 18,
    favouredSeasons: ['spring', 'summer'],
    favLabel: 'Spr/Sum',
    maxHarvests: 3,
    winterExempt: false,
    color: '#e02f4b',
    accent: '#ff8ea0',
    leaf: '#38853f',
  },
};

export const START = {
  coins: 40,
  seeds: {
    radish: 2,
    lettuce: 2,
    tomato: 0,
    pumpkin: 0,
    strawberry: 0,
  },
};

export const UI = {
  topBar: { x: 0, y: 0, w: 1280, h: 78 },
  leftPanel: { x: 12, y: 88, w: 240, h: 536 },
  rightPanel: { x: 1028, y: 88, w: 240, h: 536 },
  toolbar: { x: 264, y: 634, w: 752, h: 74 },
  muteBtn: { x: 1184, y: 20, w: 38, h: 38 },
  pauseBtn: { x: 1228, y: 20, w: 38, h: 38 },
  sellAllBtn: { x: 1042, y: 440, w: 212, h: 44 },
  endDayBtn: { x: 1042, y: 562, w: 212, h: 48 },
};

export function plotRect(index) {
  const col = index % GRID.cols;
  const row = Math.floor(index / GRID.cols);
  return {
    x: GARDEN.gridX + col * (GARDEN.plotW + GARDEN.gapX),
    y: GARDEN.gridY + row * (GARDEN.plotH + GARDEN.gapY),
    w: GARDEN.plotW,
    h: GARDEN.plotH,
  };
}

export function seedCardRect(index) {
  return {
    x: UI.leftPanel.x + 10,
    y: UI.leftPanel.y + 38 + index * 93,
    w: UI.leftPanel.w - 20,
    h: 86,
  };
}

export function seedBuyRect(index) {
  const card = seedCardRect(index);
  return {
    x: card.x + card.w - 86,
    y: card.y + card.h - 30,
    w: 78,
    h: 24,
  };
}

export function toolBtnRect(index) {
  const w = 174;
  const h = 60;
  const gap = 12;
  const startX = UI.toolbar.x + (UI.toolbar.w - (4 * w + 3 * gap)) / 2;
  return {
    x: startX + index * (w + gap),
    y: UI.toolbar.y + 7,
    w,
    h,
  };
}

export function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export const PALETTE = {
  panel: '#232a22',
  panelInner: '#2c352a',
  panelBorder: '#435140',
  panelLight: '#364234',
  text: '#f5f2e8',
  muted: '#b4baa8',
  gold: '#f5c84c',
  goldDark: '#b38218',
  greenBtn: '#4d9244',
  greenBtnHover: '#5ca851',
  amberBtn: '#c9762e',
  amberBtnHover: '#df883b',
  water: '#4cb5f5',
  danger: '#e0584d',
  soilDry: [198, 159, 115],
  soilWet: [82, 50, 26],
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'bloomhollow.best';
