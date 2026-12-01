// Canvas 2D renderer for BLOOMHOLLOW: garden, seasonal mood, crops, gardener, full HUD, and modals.
import {
  CROPS,
  CROP_IDS,
  DAYS_PER_SEASON,
  FIELD,
  FONT,
  GARDEN,
  GRID,
  MAX_ENERGY,
  PALETTE,
  SEASONS,
  SEASON_INFO,
  TOOLS,
  TOOL_HARVEST,
  TOOL_HOE,
  TOOL_SEEDS,
  TOOL_WATER,
  TOTAL_DAYS,
  UI,
  WEATHER,
  plotRect,
  pointInRect,
  seedBuyRect,
  seedCardRect,
  toolBtnRect,
} from './config.js';
import {
  getCropLineSellValue,
  getCropUnitSellPrice,
  getHarvestTotalCount,
  getHarvestTotalValue,
  getPlotStage,
  isFavoured,
  isPlotRipe,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_SUMMARY = 'summary';
export const SCREEN_OVER = 'over';

export const MODAL_BTN = { x: 490, y: 510, w: 300, h: 48 };

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function soilColor(moisture) {
  const t = Math.max(0, Math.min(1, moisture / 100));
  const r = Math.round(lerp(PALETTE.soilDry[0], PALETTE.soilWet[0], t));
  const g = Math.round(lerp(PALETTE.soilDry[1], PALETTE.soilWet[1], t));
  const b = Math.round(lerp(PALETTE.soilDry[2], PALETTE.soilWet[2], t));
  return `rgb(${r},${g},${b})`;
}

function furrowColor(moisture) {
  const t = Math.max(0, Math.min(1, moisture / 100));
  const r = Math.round(lerp(168, 56, t));
  const g = Math.round(lerp(130, 32, t));
  const b = Math.round(lerp(88, 16, t));
  return `rgb(${r},${g},${b})`;
}

function formatCropCounts(map) {
  const parts = [];
  for (const id of CROP_IDS) {
    const count = map[id] || 0;
    if (count > 0) parts.push(`${CROPS[id].name} x${count}`);
  }
  return parts.length > 0 ? parts.join(', ') : 'None';
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };
  const fontCache = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.ratio = ratio;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * view.ratio;
    const py = (clientY - rect.top) * view.ratio;
    return {
      x: (px - view.x) / view.scale,
      y: (py - view.y) / view.scale,
    };
  }

  function setFont(size, weight = 'normal') {
    const key = `${weight}:${size}`;
    if (!fontCache.has(key)) fontCache.set(key, `${weight} ${size}px ${FONT}`);
    ctx.font = fontCache.get(key);
  }

  function text(str, x, y, size, color, align = 'left', weight = 'normal', baseline = 'middle') {
    setFont(size, weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillText(str, x, y);
  }

  function roundRect(x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function fillRound(x, y, w, h, r, fill, stroke = null, lineWidth = 1.5) {
    roundRect(x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function drawSparkle(x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(size * 0.22, -size * 0.22, size, 0);
    ctx.quadraticCurveTo(size * 0.22, size * 0.22, 0, size);
    ctx.quadraticCurveTo(-size * 0.22, size * 0.22, -size, 0);
    ctx.quadraticCurveTo(-size * 0.22, -size * 0.22, 0, -size);
    ctx.fill();
    ctx.restore();
  }

  /** Draw a compact icon of any of the 5 crops centered at (cx, cy) with radius r. */
  function drawCropIcon(cropId, cx, cy, r) {
    ctx.save();
    ctx.translate(cx, cy);
    if (cropId === 'radish') {
      // Green leafy top
      ctx.fillStyle = '#3f9642';
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 0.65, r * 0.28, r * 0.45, -0.4, 0, Math.PI * 2);
      ctx.ellipse(r * 0.25, -r * 0.65, r * 0.28, r * 0.45, 0.4, 0, Math.PI * 2);
      ctx.ellipse(0, -r * 0.72, r * 0.25, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      // Bulb
      ctx.fillStyle = '#d93860';
      ctx.beginPath();
      ctx.arc(0, r * 0.02, r * 0.65, Math.PI, 0);
      ctx.quadraticCurveTo(r * 0.6, r * 0.65, 0, r * 0.95);
      ctx.quadraticCurveTo(-r * 0.6, r * 0.65, -r * 0.65, r * 0.02);
      ctx.fill();
      // White tip
      ctx.fillStyle = '#f8eef1';
      ctx.beginPath();
      ctx.moveTo(-r * 0.36, r * 0.48);
      ctx.quadraticCurveTo(0, r * 0.95, r * 0.36, r * 0.48);
      ctx.quadraticCurveTo(0, r * 0.58, -r * 0.36, r * 0.48);
      ctx.fill();
    } else if (cropId === 'lettuce') {
      ctx.fillStyle = '#47943a';
      for (let i = 0; i < 6; i += 1) {
        const a = (Math.PI * 2 * i) / 6;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.34, r * 0.46, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#85db5c';
      for (let i = 0; i < 5; i += 1) {
        const a = (Math.PI * 2 * i) / 5 + 0.3;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2, r * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#cef7a3';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else if (cropId === 'tomato') {
      ctx.fillStyle = '#e53e30';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.14, r * 0.78, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff8a75';
      ctx.beginPath();
      ctx.ellipse(-r * 0.26, -r * 0.08, r * 0.2, r * 0.12, -0.5, 0, Math.PI * 2);
      ctx.fill();
      // Calyx
      ctx.fillStyle = '#388536';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.8);
      ctx.lineTo(r * 0.15, -r * 0.45);
      ctx.lineTo(r * 0.48, -r * 0.48);
      ctx.lineTo(r * 0.14, -r * 0.32);
      ctx.lineTo(0, -r * 0.16);
      ctx.lineTo(-r * 0.14, -r * 0.32);
      ctx.lineTo(-r * 0.48, -r * 0.48);
      ctx.lineTo(-r * 0.15, -r * 0.45);
      ctx.closePath();
      ctx.fill();
    } else if (cropId === 'pumpkin') {
      // Ribs
      ctx.fillStyle = '#d46318';
      ctx.beginPath();
      ctx.ellipse(-r * 0.36, r * 0.15, r * 0.44, r * 0.64, -0.1, 0, Math.PI * 2);
      ctx.ellipse(r * 0.36, r * 0.15, r * 0.44, r * 0.64, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f08224';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.16, r * 0.44, r * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb454';
      ctx.beginPath();
      ctx.ellipse(-r * 0.1, r * 0.05, r * 0.14, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      // Stem
      ctx.strokeStyle = '#4e7d34';
      ctx.lineWidth = Math.max(2, r * 0.22);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.45);
      ctx.quadraticCurveTo(r * 0.08, -r * 0.85, r * 0.34, -r * 0.78);
      ctx.stroke();
    } else if (cropId === 'strawberry') {
      ctx.fillStyle = '#e02f4b';
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, -r * 0.22);
      ctx.quadraticCurveTo(0, -r * 0.56, r * 0.65, -r * 0.22);
      ctx.quadraticCurveTo(r * 0.6, r * 0.55, 0, r * 0.9);
      ctx.quadraticCurveTo(-r * 0.6, r * 0.55, -r * 0.65, -r * 0.22);
      ctx.fill();
      // Seeds
      ctx.fillStyle = '#ffe599';
      const dots = [[-0.25, 0], [0.22, 0.04], [0, 0.28], [-0.2, 0.42], [0.18, 0.44], [0, -0.08]];
      for (const [dx, dy] of dots) {
        ctx.beginPath();
        ctx.arc(dx * r, dy * r, Math.max(1, r * 0.08), 0, Math.PI * 2);
        ctx.fill();
      }
      // Crown leaves
      ctx.fillStyle = '#3f9642';
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, -r * 0.34);
      ctx.lineTo(-r * 0.16, -r * 0.46);
      ctx.lineTo(0, -r * 0.78);
      ctx.lineTo(r * 0.16, -r * 0.46);
      ctx.lineTo(r * 0.56, -r * 0.34);
      ctx.lineTo(r * 0.22, -r * 0.18);
      ctx.lineTo(0, -r * 0.32);
      ctx.lineTo(-r * 0.22, -r * 0.18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawToolIcon(toolId, cx, cy, r, selectedSeed) {
    ctx.save();
    ctx.translate(cx, cy);
    if (toolId === TOOL_HOE) {
      ctx.strokeStyle = '#b98450';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, r * 0.65);
      ctx.lineTo(r * 0.42, -r * 0.42);
      ctx.stroke();
      ctx.fillStyle = '#c5ced6';
      ctx.strokeStyle = '#6f7c87';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(r * 0.15, -r * 0.62);
      ctx.lineTo(r * 0.68, -r * 0.22);
      ctx.lineTo(r * 0.52, r * 0.12);
      ctx.lineTo(r * 0.1, -r * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (toolId === TOOL_SEEDS) {
      drawCropIcon(selectedSeed || 'radish', 0, 0, r * 0.92);
    } else if (toolId === TOOL_WATER) {
      // Watering can
      ctx.strokeStyle = '#3b8ec4';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-r * 0.1, -r * 0.35, r * 0.42, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#5bb9f0';
      ctx.strokeStyle = '#2d709e';
      ctx.lineWidth = 1.6;
      roundRect(-r * 0.62, -r * 0.26, r * 0.96, r * 0.86, 4);
      ctx.fill();
      ctx.stroke();
      // Spout
      ctx.beginPath();
      ctx.moveTo(r * 0.3, r * 0.28);
      ctx.lineTo(r * 0.86, -r * 0.3);
      ctx.lineTo(r * 0.72, -r * 0.44);
      ctx.lineTo(r * 0.26, r * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Rose nozzle
      ctx.fillStyle = '#a3dcff';
      ctx.beginPath();
      ctx.ellipse(r * 0.84, -r * 0.4, r * 0.16, r * 0.26, -0.7, 0, Math.PI * 2);
      ctx.fill();
    } else if (toolId === TOOL_HARVEST) {
      // Wicker harvest basket with golden shine
      ctx.strokeStyle = '#d19b58';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -r * 0.12, r * 0.52, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#c98e49';
      ctx.strokeStyle = '#875724';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.08);
      ctx.lineTo(r * 0.72, -r * 0.08);
      ctx.lineTo(r * 0.54, r * 0.66);
      ctx.lineTo(-r * 0.54, r * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Weave lines
      ctx.strokeStyle = '#9c672e';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, r * 0.2);
      ctx.lineTo(r * 0.62, r * 0.2);
      ctx.moveTo(-r * 0.56, r * 0.44);
      ctx.lineTo(r * 0.56, r * 0.44);
      ctx.stroke();
      drawSparkle(r * 0.56, -r * 0.56, r * 0.34, '#ffe97d');
    }
    ctx.restore();
  }

  function drawWeatherIcon(weather, cx, cy, r) {
    ctx.save();
    ctx.translate(cx, cy);
    if (weather === WEATHER.SUNNY) {
      ctx.strokeStyle = '#f5c84c';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const a = (Math.PI * 2 * i) / 8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65);
        ctx.lineTo(Math.cos(a) * r * 1.0, Math.sin(a) * r * 1.0);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd95c';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cloud base
      if (weather === WEATHER.CLOUDY) {
        ctx.fillStyle = '#f5c84c';
        ctx.beginPath();
        ctx.arc(-r * 0.38, -r * 0.25, r * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = weather === WEATHER.RAIN ? '#8fb2cb' : '#dce4ec';
      ctx.beginPath();
      ctx.arc(-r * 0.26, r * 0.05, r * 0.38, 0, Math.PI * 2);
      ctx.arc(r * 0.14, -r * 0.1, r * 0.44, 0, Math.PI * 2);
      ctx.arc(r * 0.48, r * 0.12, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      if (weather === WEATHER.RAIN) {
        ctx.strokeStyle = '#62c4ff';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        for (const dx of [-0.32, 0.05, 0.4]) {
          ctx.beginPath();
          ctx.moveTo(dx * r, r * 0.48);
          ctx.lineTo((dx - 0.14) * r, r * 0.92);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function drawPlotCrop(plot, rect, elapsed) {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;

    if (plot.withered) {
      // Drooping brown wilted stalks
      ctx.save();
      ctx.strokeStyle = '#6c5a46';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (const ox of [-14, 0, 14]) {
        ctx.beginPath();
        ctx.moveTo(cx + ox, cy + 20);
        ctx.quadraticCurveTo(cx + ox * 0.8, cy - 2, cx + ox + 12, cy + 8);
        ctx.stroke();
      }
      ctx.fillStyle = '#8b755d';
      ctx.beginPath();
      ctx.ellipse(cx - 2, cy + 6, 7, 3.5, 0.6, 0, Math.PI * 2);
      ctx.ellipse(cx + 12, cy + 10, 6, 3, -0.5, 0, Math.PI * 2);
      ctx.fill();
      // Small warning badge
      fillRound(rect.x + rect.w - 24, rect.y + 6, 18, 18, 9, '#7a2c26');
      text('×', rect.x + rect.w - 15, rect.y + 15, 13, '#ffd5cf', 'center', 'bold');
      ctx.restore();
      return;
    }

    const stage = getPlotStage(plot);
    const crop = CROPS[plot.cropId];
    const sway = Math.sin(elapsed * 2.4 + plot.sparkPhase) * 2.2;

    if (stage === 0) {
      // Planted seed mounds
      const pts = [[-18, -10], [16, -6], [-6, 14], [18, 16]];
      for (const [dx, dy] of pts) {
        ctx.fillStyle = '#5c3c20';
        ctx.beginPath();
        ctx.ellipse(cx + dx, cy + dy + 2, 7, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = crop.accent;
        ctx.beginPath();
        ctx.ellipse(cx + dx, cy + dy, 3.4, 2.2, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (stage === 1) {
      // Fresh twin sprouts
      const offsets = [[-16, -6], [14, 10]];
      for (const [dx, dy] of offsets) {
        const sx = cx + dx;
        const sy = cy + dy + 8;
        ctx.strokeStyle = '#58a846';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + sway * 0.5, sy - 10, sx + sway * 0.7, sy - 16);
        ctx.stroke();
        ctx.fillStyle = '#7ad45d';
        ctx.beginPath();
        ctx.ellipse(sx - 6 + sway * 0.7, sy - 16, 7, 4, -0.45, 0, Math.PI * 2);
        ctx.ellipse(sx + 6 + sway * 0.7, sy - 16, 7, 4, 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (stage === 2) {
      // Mid-growth leafy plant, distinct per crop
      ctx.save();
      ctx.translate(cx + sway * 0.4, cy + 4);
      if (plot.cropId === 'pumpkin') {
        // Broad creeping pumpkin vine + leaves
        ctx.strokeStyle = '#437a32';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-26, 8);
        ctx.quadraticCurveTo(0, -10, 26, 10);
        ctx.stroke();
        ctx.fillStyle = '#559c3f';
        for (const [lx, ly, lr] of [[-16, -4, 13], [4, -12, 15], [18, 2, 12], [-4, 10, 12]]) {
          ctx.beginPath();
          ctx.arc(lx, ly, lr, 0, Math.PI * 2);
          ctx.fill();
        }
        // Small yellow pumpkin blossom
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.arc(8, -8, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (plot.cropId === 'strawberry') {
        // Bushy strawberry foliage with white blossoms
        ctx.fillStyle = '#367d3c';
        for (const [lx, ly] of [[-16, 4], [16, 4], [0, -10], [-10, -6], [10, -6]]) {
          ctx.beginPath();
          ctx.arc(lx, ly, 12, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#57ab52';
        ctx.beginPath();
        ctx.arc(0, -2, 13, 0, Math.PI * 2);
        ctx.fill();
        for (const [fx, fy] of [[-12, -2], [11, -5], [2, 8]]) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(fx, fy, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffd54f';
          ctx.beginPath();
          ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Lush leafy stems for lettuce/tomato/radish
        ctx.fillStyle = crop.leaf;
        for (let i = 0; i < 5; i += 1) {
          const a = -Math.PI + (Math.PI * i) / 4;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * 14, Math.sin(a) * 12, 13, 8, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#7ad45d';
        ctx.beginPath();
        ctx.arc(0, -2, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // Stage 3: RIPE! Draw lush harvestable crop + golden sparkles
    ctx.save();
    ctx.translate(cx, cy + 4);
    if (plot.cropId === 'radish') {
      drawCropIcon('radish', -16, 2, 16);
      drawCropIcon('radish', 16, 4, 16);
      drawCropIcon('radish', 0, -8, 19);
    } else if (plot.cropId === 'lettuce') {
      drawCropIcon('lettuce', 0, -2, 30);
    } else if (plot.cropId === 'tomato') {
      // Bushy vine with 4 ripe tomatoes
      ctx.fillStyle = '#337532';
      for (const [lx, ly] of [[-16, -2], [16, -2], [0, -14], [-10, 10], [10, 10]]) {
        ctx.beginPath();
        ctx.arc(lx, ly, 15, 0, Math.PI * 2);
        ctx.fill();
      }
      drawCropIcon('tomato', -15, -4, 12);
      drawCropIcon('tomato', 14, -6, 12);
      drawCropIcon('tomato', -4, 12, 13);
      drawCropIcon('tomato', 12, 12, 11);
    } else if (plot.cropId === 'pumpkin') {
      // Sprawling vine leaves + big glowing ripe pumpkin
      ctx.fillStyle = '#477c32';
      ctx.beginPath();
      ctx.arc(-22, 10, 12, 0, Math.PI * 2);
      ctx.arc(24, 10, 11, 0, Math.PI * 2);
      ctx.arc(0, -16, 12, 0, Math.PI * 2);
      ctx.fill();
      drawCropIcon('pumpkin', -2, 2, 27);
    } else if (plot.cropId === 'strawberry') {
      // Lush berry bush with bright crimson berries
      ctx.fillStyle = '#2f7836';
      for (const [lx, ly] of [[-18, 2], [18, 2], [0, -12], [-12, -8], [12, -8], [0, 8]]) {
        ctx.beginPath();
        ctx.arc(lx, ly, 14, 0, Math.PI * 2);
        ctx.fill();
      }
      drawCropIcon('strawberry', -16, 2, 10);
      drawCropIcon('strawberry', 16, 0, 10);
      drawCropIcon('strawberry', -2, -10, 11);
      drawCropIcon('strawberry', 4, 12, 10);
      drawCropIcon('strawberry', -12, 14, 9);
    }
    ctx.restore();

    // Animated golden sparkles on ripe plots
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.5 + plot.sparkPhase);
    const pulse2 = 0.5 + 0.5 * Math.sin(elapsed * 4.5 + plot.sparkPhase + 2.1);
    drawSparkle(rect.x + 18, rect.y + 18 - pulse * 3, 4 + pulse * 4.5, '#fff6b0');
    drawSparkle(rect.x + rect.w - 16, rect.y + 24 - pulse2 * 3, 3.5 + pulse2 * 4, '#ffe169');
    drawSparkle(rect.x + rect.w - 22, rect.y + rect.h - 20, 3 + pulse * 3, '#ffffff');
  }

  function drawGardener(state) {
    const g = state.gardener;
    const bob = g.moving ? Math.abs(Math.sin(g.walkTime)) * 4 : Math.sin(state.elapsed * 2.5) * 1.1;
    const stepL = g.moving ? Math.sin(g.walkTime) * 4 : 0;
    const stepR = g.moving ? -Math.sin(g.walkTime) * 4 : 0;
    const f = g.facing;

    ctx.save();
    ctx.translate(g.x, g.y);

    // Shadow on path
    ctx.fillStyle = 'rgba(20, 26, 18, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 17, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -bob);

    // Boots
    ctx.fillStyle = '#4e3524';
    fillRound(-10, -2 + stepL * 0.4, 8, 7, 3, '#4e3524');
    fillRound(2, -2 + stepR * 0.4, 8, 7, 3, '#4e3524');

    // Overalls body
    fillRound(-11, -22, 22, 22, 6, '#3e6b8c', '#2a4b63', 1.5);
    // Shirt sleeves / upper chest
    fillRound(-10, -24, 20, 9, 4, '#f3ead8');
    // Overall straps
    ctx.fillStyle = '#3e6b8c';
    ctx.fillRect(-7, -23, 3.5, 9);
    ctx.fillRect(3.5, -23, 3.5, 9);
    // Overall buttons
    ctx.fillStyle = '#f5c84c';
    ctx.beginPath();
    ctx.arc(-5.2, -15, 1.5, 0, Math.PI * 2);
    ctx.arc(5.2, -15, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Winter scarf
    if (state.season === 'winter') {
      fillRound(-11, -24, 22, 6, 3, '#d94444');
      fillRound(f > 0 ? -9 : 3, -20, 6, 11, 2, '#c23636');
    }

    // Head
    ctx.fillStyle = '#f5cfa8';
    ctx.beginPath();
    ctx.arc(0, -32, 10.5, 0, Math.PI * 2);
    ctx.fill();
    // Rosy cheeks & eyes
    ctx.fillStyle = 'rgba(235, 120, 120, 0.45)';
    ctx.beginPath();
    ctx.arc(f * 3 - 4, -30, 2.2, 0, Math.PI * 2);
    ctx.arc(f * 3 + 4, -30, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2d241d';
    ctx.beginPath();
    ctx.arc(f * 2.5 - 3, -33, 1.5, 0, Math.PI * 2);
    ctx.arc(f * 2.5 + 3, -33, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Straw garden hat with seasonal ribbon
    const ribbon = SEASON_INFO[state.season].accent;
    ctx.fillStyle = '#e8c46a';
    ctx.strokeStyle = '#a88332';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, -39, 17, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -40, 10, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ribbon;
    ctx.fillRect(-10, -42, 20, 3.2);

    // Held tool in front hand!
    const swing = g.actionTimer > 0 ? Math.sin((g.actionTimer / 0.35) * Math.PI) * 0.45 : 0;
    ctx.save();
    ctx.translate(f * 13, -15);
    ctx.scale(f, 1);
    ctx.rotate(swing);
    if (state.selectedTool === TOOL_WATER) {
      // Prominent watering can held by gardener
      ctx.strokeStyle = '#2d709e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(1, -7, 6.5, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#5bb9f0';
      ctx.strokeStyle = '#255f87';
      ctx.lineWidth = 1.5;
      roundRect(-7, -6, 15, 13, 3);
      ctx.fill();
      ctx.stroke();
      // Spout pointing forward
      ctx.beginPath();
      ctx.moveTo(7, 2);
      ctx.lineTo(18, -7);
      ctx.lineTo(15, -10);
      ctx.lineTo(6, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sprinkler head
      ctx.fillStyle = '#a6e0ff';
      ctx.beginPath();
      ctx.ellipse(17.5, -8.5, 2.5, 4.2, -0.65, 0, Math.PI * 2);
      ctx.fill();
      // Tiny animated droplets when actively watering
      if (g.actionTimer > 0) {
        ctx.fillStyle = '#7ad4ff';
        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath();
          ctx.arc(21 + i * 3, -4 + i * 4, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (state.selectedTool === TOOL_HOE) {
      ctx.strokeStyle = '#9c6c3b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-2, 7);
      ctx.lineTo(11, -12);
      ctx.stroke();
      ctx.fillStyle = '#cbd4dc';
      ctx.beginPath();
      ctx.moveTo(8, -14);
      ctx.lineTo(17, -7);
      ctx.lineTo(13, -3);
      ctx.lineTo(7, -9);
      ctx.closePath();
      ctx.fill();
    } else if (state.selectedTool === TOOL_SEEDS) {
      fillRound(-5, -5, 12, 13, 4, '#d9c298', '#8c7248', 1.4);
      ctx.fillStyle = CROPS[state.selectedSeed].color;
      ctx.beginPath();
      ctx.arc(1, 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.selectedTool === TOOL_HARVEST) {
      ctx.strokeStyle = '#875724';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(2, -4, 6, Math.PI, 0);
      ctx.stroke();
      fillRound(-6, -4, 16, 11, 3, '#c98e49', '#875724', 1.4);
    }
    ctx.restore();
    ctx.restore();
  }

  function drawGarden(state, hoverPlot) {
    const theme = SEASON_INFO[state.season];
    // Outer fence / garden frame
    fillRound(GARDEN.x, GARDEN.y, GARDEN.w, GARDEN.h, 16, theme.grass, theme.fence, 5);

    // Subtle checkered lawn bands for visual depth
    ctx.save();
    roundRect(GARDEN.x + 3, GARDEN.y + 3, GARDEN.w - 6, GARDEN.h - 6, 13);
    ctx.clip();

    ctx.fillStyle = theme.grassAlt;
    for (let x = GARDEN.x; x < GARDEN.x + GARDEN.w; x += 64) {
      ctx.fillRect(x, GARDEN.y, 32, GARDEN.h);
    }

    // Gravel / stepping-stone pathways around and between the 6x4 plots
    const pathPad = 14;
    fillRound(
      GARDEN.gridX - pathPad,
      GARDEN.gridY - pathPad,
      GRID.cols * GARDEN.plotW + (GRID.cols - 1) * GARDEN.gapX + pathPad * 2,
      GRID.rows * GARDEN.plotH + (GRID.rows - 1) * GARDEN.gapY + pathPad * 2,
      12,
      theme.path,
      theme.pathEdge,
      2,
    );

    // Subtle stepping-stone dots along outer lawn corners
    const corners = [
      [GARDEN.x + 22, GARDEN.y + 22],
      [GARDEN.x + GARDEN.w - 22, GARDEN.y + 22],
      [GARDEN.x + 22, GARDEN.y + GARDEN.h - 22],
      [GARDEN.x + GARDEN.w - 22, GARDEN.y + GARDEN.h - 22],
    ];
    for (const [bx, by] of corners) {
      ctx.fillStyle = state.season === 'winter' ? '#6d8d9e' : state.season === 'autumn' ? '#9c5a2c' : '#3d7c36';
      ctx.beginPath();
      ctx.arc(bx, by, 14, 0, Math.PI * 2);
      ctx.arc(bx + (bx < 640 ? 12 : -12), by + (by < 360 ? 5 : -5), 10, 0, Math.PI * 2);
      ctx.fill();
      if (state.season === 'spring') {
        ctx.fillStyle = '#ffb7d0';
        ctx.beginPath();
        ctx.arc(bx - 3, by - 3, 3.2, 0, Math.PI * 2);
        ctx.arc(bx + 6, by + 2, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (state.season === 'winter') {
        ctx.fillStyle = '#eef7fc';
        ctx.beginPath();
        ctx.arc(bx, by - 4, 8, Math.PI, 0);
        ctx.fill();
      }
    }

    // Draw the 24 plots
    for (let i = 0; i < state.plots.length; i += 1) {
      const plot = state.plots[i];
      const r = plotRect(i);
      const hovered = hoverPlot === i;

      if (!plot.tilled) {
        fillRound(r.x, r.y, r.w, r.h, 10, theme.grass, 'rgba(60, 72, 48, 0.28)', 1.5);
        // Tiny grass blades
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(r.x + 22, r.y + 34);
        ctx.lineTo(r.x + 19, r.y + 26);
        ctx.moveTo(r.x + 22, r.y + 34);
        ctx.lineTo(r.x + 26, r.y + 27);
        ctx.moveTo(r.x + 68, r.y + 66);
        ctx.lineTo(r.x + 65, r.y + 58);
        ctx.moveTo(r.x + 68, r.y + 66);
        ctx.lineTo(r.x + 72, r.y + 59);
        ctx.stroke();
      } else {
        const ripe = isPlotRipe(plot);
        fillRound(
          r.x,
          r.y,
          r.w,
          r.h,
          10,
          soilColor(plot.moisture),
          ripe ? '#ffe26a' : 'rgba(52, 32, 16, 0.55)',
          ripe ? 2.6 : 2,
        );
        // Horizontal soil furrows
        ctx.strokeStyle = furrowColor(plot.moisture);
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        for (let row = 0; row < 4; row += 1) {
          const fy = r.y + 18 + row * 19;
          ctx.beginPath();
          ctx.moveTo(r.x + 12, fy);
          ctx.lineTo(r.x + r.w - 12, fy);
          ctx.stroke();
        }

        // Moisture indicator strip along bottom edge of tilled plot
        const barW = r.w - 18;
        fillRound(r.x + 9, r.y + r.h - 9, barW, 4.5, 2, 'rgba(24, 18, 12, 0.35)');
        if (plot.moisture > 0) {
          fillRound(r.x + 9, r.y + r.h - 9, (barW * plot.moisture) / 100, 4.5, 2, '#5cc6ff');
        } else if (plot.cropId && !plot.withered) {
          // Subtle dry warning pip
          fillRound(r.x + 9, r.y + r.h - 9, 18, 4.5, 2, '#e89b48');
        }

        // Watering ripple
        if (plot.waterAnim > 0) {
          const p = 1 - plot.waterAnim / 0.7;
          ctx.strokeStyle = `rgba(128, 215, 255, ${(1 - p) * 0.75})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(r.x + r.w / 2, r.y + r.h / 2, 10 + p * 34, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (plot.cropId) {
          drawPlotCrop(plot, r, state.elapsed);
        }
      }

      if (hovered) {
        fillRound(r.x - 1, r.y - 1, r.w + 2, r.h + 2, 11, 'rgba(255, 252, 220, 0.14)', '#fff7c2', 2.5);
      }
    }

    // Gardener (drawn above plots so they're always crisp and visible!)
    drawGardener(state);

    // Seasonal mood lighting & sunbeams
    ctx.fillStyle = theme.ambient;
    ctx.fillRect(GARDEN.x, GARDEN.y, GARDEN.w, GARDEN.h);

    if (state.season === 'summer' && state.weather !== WEATHER.RAIN) {
      // Strong warm summer sun rays from top-left
      const grad = ctx.createLinearGradient(GARDEN.x, GARDEN.y, GARDEN.x + 340, GARDEN.y + 320);
      grad.addColorStop(0, 'rgba(255, 236, 140, 0.28)');
      grad.addColorStop(1, 'rgba(255, 236, 140, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(GARDEN.x, GARDEN.y);
      ctx.lineTo(GARDEN.x + 340, GARDEN.y);
      ctx.lineTo(GARDEN.x + 560, GARDEN.y + GARDEN.h);
      ctx.lineTo(GARDEN.x + 120, GARDEN.y + GARDEN.h);
      ctx.closePath();
      ctx.fill();
    }

    // Seasonal ambient particles (spring petals, summer motes, autumn leaves, winter snow)
    for (let i = 0; i < state.ambient.length; i += 1) {
      const p = state.ambient[i];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (state.season === 'spring') {
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.1, p.size * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (state.season === 'autumn') {
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 1.3);
        ctx.quadraticCurveTo(p.size * 1.2, -p.size * 0.2, 0, p.size * 1.3);
        ctx.quadraticCurveTo(-p.size * 1.2, -p.size * 0.2, 0, -p.size * 1.3);
        ctx.fill();
      } else if (state.season === 'winter') {
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Rain overlay
    if (state.weather === WEATHER.RAIN) {
      ctx.fillStyle = 'rgba(42, 74, 110, 0.16)';
      ctx.fillRect(GARDEN.x, GARDEN.y, GARDEN.w, GARDEN.h);
      ctx.strokeStyle = 'rgba(182, 226, 255, 0.58)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < state.rain.length; i += 1) {
        const drop = state.rain[i];
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - drop.len * 0.22, drop.y + drop.len);
      }
      ctx.stroke();
    }

    // Transient action particles & winter breath
    for (let i = 0; i < state.fx.length; i += 1) {
      const p = state.fx[i];
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      if (p.kind === 'breath') {
        ctx.globalAlpha = alpha * 0.65;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'sparkle') {
        ctx.globalAlpha = alpha;
        drawSparkle(p.x, p.y, p.size * 1.5, p.color);
      } else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating popups
    for (let i = 0; i < state.popups.length; i += 1) {
      const pop = state.popups[i];
      const alpha = Math.max(0, Math.min(1, pop.life / (pop.maxLife * 0.55)));
      ctx.save();
      ctx.globalAlpha = alpha;
      text(pop.text, pop.x + 1, pop.y + 1, 15, 'rgba(15, 20, 14, 0.85)', 'center', 'bold');
      text(pop.text, pop.x, pop.y, 15, pop.color, 'center', 'bold');
      ctx.restore();
    }

    ctx.restore();

    // Decorative wooden fence posts along top & bottom border
    ctx.fillStyle = theme.fenceLight;
    for (let px = GARDEN.x + 36; px <= GARDEN.x + GARDEN.w - 36; px += 92) {
      fillRound(px - 5, GARDEN.y - 3, 10, 10, 3, theme.fenceLight, theme.fence, 1);
      fillRound(px - 5, GARDEN.y + GARDEN.h - 7, 10, 10, 3, theme.fenceLight, theme.fence, 1);
    }
  }

  function drawTopBar(state, hoverPos, muted) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, UI.topBar.h);
    ctx.fillStyle = PALETTE.panelBorder;
    ctx.fillRect(0, UI.topBar.h - 2, FIELD.width, 2);

    // Logo
    const theme = SEASON_INFO[state.season];
    fillRound(14, 16, 42, 42, 10, theme.badgeBg, theme.accent, 1.5);
    drawCropIcon('strawberry', 35, 37, 13);
    text('BLOOMHOLLOW', 66, 30, 18, PALETTE.text, 'left', 'bold');
    text(`${theme.name} · Day ${state.seasonDay}/${DAYS_PER_SEASON}`, 66, 51, 13, theme.accent, 'left', '600');

    // Four-Season Calendar Strip (Spring, Summer, Autumn, Winter — 7 days each)
    const calX = 224;
    const calY = 10;
    const blockW = 132;
    const blockGap = 6;
    const curSeasonIdx = SEASONS.indexOf(state.season);
    const nextSeasonIdx = curSeasonIdx + 1;

    for (let s = 0; s < SEASONS.length; s += 1) {
      const sKey = SEASONS[s];
      const sInfo = SEASON_INFO[sKey];
      const bx = calX + s * (blockW + blockGap);
      const isCur = s === curSeasonIdx;
      const isNext = s === nextSeasonIdx;

      fillRound(
        bx,
        calY,
        blockW,
        58,
        8,
        isCur ? sInfo.badgeBg : PALETTE.panelInner,
        isCur ? sInfo.accent : PALETTE.panelBorder,
        isCur ? 2 : 1.2,
      );

      text(sInfo.name.toUpperCase(), bx + 8, calY + 14, 11, isCur ? sInfo.accent : PALETTE.muted, 'left', 'bold');
      if (isNext) {
        fillRound(bx + blockW - 42, calY + 6, 36, 15, 4, 'rgba(245,200,76,0.18)', PALETTE.gold, 1);
        text('NEXT', bx + blockW - 24, calY + 14, 9, PALETTE.gold, 'center', 'bold');
      } else if (isCur) {
        text('NOW', bx + blockW - 8, calY + 14, 9, PALETTE.text, 'right', 'bold');
      }

      // 7 day pips
      for (let d = 1; d <= DAYS_PER_SEASON; d += 1) {
        const globalDay = s * DAYS_PER_SEASON + d;
        const dx = bx + 6 + (d - 1) * 17.5;
        const dy = calY + 29;
        const isToday = globalDay === state.day;
        const isPast = globalDay < state.day;

        fillRound(
          dx,
          dy,
          15,
          21,
          4,
          isToday ? PALETTE.gold : isPast ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.14)',
          isToday ? '#ffffff' : null,
          1.4,
        );
        text(
          String(d),
          dx + 7.5,
          dy + 11,
          10,
          isToday ? '#1d241b' : isPast ? '#6f7769' : PALETTE.text,
          'center',
          isToday ? 'bold' : '600',
        );
      }
    }

    // Day n/28 + Weather pill
    fillRound(782, 12, 146, 54, 9, PALETTE.panelInner, PALETTE.panelBorder, 1.2);
    text(`Day ${state.day}/${TOTAL_DAYS}`, 794, 27, 14, PALETTE.text, 'left', 'bold');
    drawWeatherIcon(state.weather, 804, 49, 10);
    const wLabel = state.weather === WEATHER.RAIN ? 'Rain (+40)' : state.weather === WEATHER.CLOUDY ? 'Cloudy' : 'Sunny';
    const wColor = state.weather === WEATHER.RAIN ? '#7fd1ff' : PALETTE.muted;
    text(wLabel, 822, 49, 12, wColor, 'left', '600');

    // Coins pill
    fillRound(936, 12, 104, 54, 9, PALETTE.panelInner, PALETTE.panelBorder, 1.2);
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(955, 39, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldDark;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    text('c', 955, 40, 12, '#3d2a05', 'center', 'bold');
    text('Coins', 974, 26, 11, PALETTE.muted, 'left', '600');
    text(String(state.coins), 974, 46, 18, PALETTE.gold, 'left', 'bold');

    // Energy pill
    fillRound(1048, 12, 126, 54, 9, PALETTE.panelInner, state.energy === 0 ? PALETTE.danger : PALETTE.panelBorder, 1.4);
    const eRatio = state.energy / MAX_ENERGY;
    const eColor = state.energy === 0 ? PALETTE.danger : state.energy <= 5 ? '#f0a63b' : '#7be06b';
    text('Energy', 1060, 26, 11, PALETTE.muted, 'left', '600');
    text(`${state.energy}/${MAX_ENERGY}`, 1164, 26, 14, eColor, 'right', 'bold');
    fillRound(1060, 42, 102, 11, 5, '#192018');
    if (state.energy > 0) {
      fillRound(1060, 42, Math.max(8, 102 * eRatio), 11, 5, eColor);
    }

    // Mute button (M)
    const muteHover = hoverPos && pointInRect(hoverPos.x, hoverPos.y, UI.muteBtn);
    fillRound(
      UI.muteBtn.x,
      UI.muteBtn.y,
      UI.muteBtn.w,
      UI.muteBtn.h,
      8,
      muteHover ? PALETTE.panelLight : PALETTE.panelInner,
      muted ? PALETTE.danger : PALETTE.panelBorder,
      1.4,
    );
    text(muted ? 'M×' : 'M', UI.muteBtn.x + 19, UI.muteBtn.y + 19, 13, muted ? PALETTE.danger : PALETTE.text, 'center', 'bold');

    // Pause button (P)
    const pauseHover = hoverPos && pointInRect(hoverPos.x, hoverPos.y, UI.pauseBtn);
    fillRound(
      UI.pauseBtn.x,
      UI.pauseBtn.y,
      UI.pauseBtn.w,
      UI.pauseBtn.h,
      8,
      pauseHover ? PALETTE.panelLight : PALETTE.panelInner,
      PALETTE.panelBorder,
      1.4,
    );
    text('II', UI.pauseBtn.x + 19, UI.pauseBtn.y + 19, 13, PALETTE.text, 'center', 'bold');
  }

  function drawLeftPanel(state, hoverPos) {
    const p = UI.leftPanel;
    fillRound(p.x, p.y, p.w, p.h, 12, PALETTE.panel, PALETTE.panelBorder, 1.5);
    text('SEEDS & SHOP', p.x + 14, p.y + 20, 14, PALETTE.text, 'left', 'bold');
    text('Q / E', p.x + p.w - 14, p.y + 20, 11, PALETTE.muted, 'right', '600');

    for (let i = 0; i < CROP_IDS.length; i += 1) {
      const id = CROP_IDS[i];
      const crop = CROPS[id];
      const card = seedCardRect(i);
      const buy = seedBuyRect(i);
      const selected = state.selectedSeed === id;
      const fav = isFavoured(id, state.season);
      const owned = state.seeds[id] || 0;
      const canBuy = state.coins >= crop.seedCost;
      const cardHover = hoverPos && pointInRect(hoverPos.x, hoverPos.y, card);
      const buyHover = hoverPos && pointInRect(hoverPos.x, hoverPos.y, buy);

      fillRound(
        card.x,
        card.y,
        card.w,
        card.h,
        9,
        selected ? '#354532' : cardHover ? PALETTE.panelLight : PALETTE.panelInner,
        selected ? PALETTE.gold : PALETTE.panelBorder,
        selected ? 2 : 1.2,
      );

      // Crop icon
      drawCropIcon(id, card.x + 22, card.y + 27, 14);
      // Crop name & owned count pill
      text(crop.name, card.x + 44, card.y + 20, 14, PALETTE.text, 'left', 'bold');
      const countBg = owned > 0 ? '#43693b' : '#3a3431';
      fillRound(card.x + card.w - 44, card.y + 9, 36, 20, 10, countBg);
      text(`x${owned}`, card.x + card.w - 26, card.y + 19, 12, owned > 0 ? '#e3ffd6' : '#9c928c', 'center', 'bold');

      // Growth days + favoured season
      const growthTxt = crop.maxHarvests > 1 ? `${crop.growthDays}d (+1d ×3)` : `${crop.growthDays}d grow`;
      text(growthTxt, card.x + 44, card.y + 39, 11, PALETTE.muted, 'left', '500');
      const favText = fav ? `★ ${crop.favLabel}` : crop.favLabel;
      text(favText, card.x + 12, card.y + 66, 11, fav ? PALETTE.gold : PALETTE.muted, 'left', fav ? 'bold' : '500');

      // Buy button
      fillRound(
        buy.x,
        buy.y,
        buy.w,
        buy.h,
        6,
        canBuy ? (buyHover ? PALETTE.greenBtnHover : PALETTE.greenBtn) : '#333832',
        canBuy ? '#74bf68' : '#4a5248',
        1.2,
      );
      text(`Buy ${crop.seedCost}c`, buy.x + buy.w / 2, buy.y + buy.h / 2 + 0.5, 11, canBuy ? '#ffffff' : '#7b8279', 'center', 'bold');
    }

    text('Click crop to select · Buy = 0 energy', p.x + p.w / 2, p.y + p.h - 14, 10.5, PALETTE.muted, 'center', '500');
  }

  function drawRightPanel(state, hoverPos) {
    const p = UI.rightPanel;
    fillRound(p.x, p.y, p.w, p.h, 12, PALETTE.panel, PALETTE.panelBorder, 1.5);
    text('HARVEST', p.x + 14, p.y + 20, 14, PALETTE.text, 'left', 'bold');

    const totalCount = getHarvestTotalCount(state.harvest);
    const totalValue = getHarvestTotalValue(state.harvest, state.season);
    text(`${totalCount} items`, p.x + p.w - 14, p.y + 20, 11, PALETTE.muted, 'right', '600');

    // 5 harvest rows
    for (let i = 0; i < CROP_IDS.length; i += 1) {
      const id = CROP_IDS[i];
      const crop = CROPS[id];
      const ry = p.y + 36 + i * 62;
      const count = state.harvest[id] || 0;
      const fav = isFavoured(id, state.season);
      const unitPrice = getCropUnitSellPrice(id, state.season);
      const lineValue = getCropLineSellValue(id, count, state.season);

      fillRound(
        p.x + 10,
        ry,
        p.w - 20,
        56,
        8,
        count > 0 ? '#313d2e' : PALETTE.panelInner,
        count > 0 ? '#658559' : PALETTE.panelBorder,
        1.2,
      );

      drawCropIcon(id, p.x + 31, ry + 28, 13);
      text(crop.name, p.x + 52, ry + 18, 13.5, count > 0 ? PALETTE.text : PALETTE.muted, 'left', 'bold');

      // Sell price with +50% favoured season bonus clearly shown
      if (fav) {
        text(`${unitPrice}c`, p.x + 52, ry + 39, 12, PALETTE.gold, 'left', 'bold');
        fillRound(p.x + 84, ry + 30, 42, 17, 4, 'rgba(245, 200, 76, 0.2)', PALETTE.gold, 1);
        text('+50%', p.x + 105, ry + 39, 10, PALETTE.gold, 'center', 'bold');
      } else {
        text(`${unitPrice}c each`, p.x + 52, ry + 39, 11.5, PALETTE.muted, 'left', '500');
      }

      // Count & line total
      text(`x${count}`, p.x + p.w - 18, ry + 18, 13.5, count > 0 ? '#ffffff' : '#6c7469', 'right', 'bold');
      if (count > 0) {
        text(`+${lineValue}c`, p.x + p.w - 18, ry + 39, 12, PALETTE.gold, 'right', 'bold');
      }
    }

    // Sell All button
    const sellHover = hoverPos && pointInRect(hoverPos.x, hoverPos.y, UI.sellAllBtn);
    const canSell = totalCount > 0;
    fillRound(
      UI.sellAllBtn.x,
      UI.sellAllBtn.y,
      UI.sellAllBtn.w,
      UI.sellAllBtn.h,
      9,
      canSell ? (sellHover ? '#dba42e' : '#c99322') : '#323831',
      canSell ? '#ffe082' : '#4a5248',
      1.6,
    );
    text(
      canSell ? `Sell All (+${totalValue}c)` : 'Sell All (Empty)',
      UI.sellAllBtn.x + UI.sellAllBtn.w / 2,
      UI.sellAllBtn.y + UI.sellAllBtn.h / 2 + 1,
      14,
      canSell ? '#1f1805' : '#7b8279',
      'center',
      'bold',
    );

    // Season bonus tip strip
    const theme = SEASON_INFO[state.season];
    fillRound(p.x + 10, p.y + 406, p.w - 20, 56, 8, theme.badgeBg, theme.accent, 1.2);
    text(`${theme.name} Bonus`, p.x + 20, p.y + 423, 11.5, theme.accent, 'left', 'bold');
    const tipText =
      state.season === 'spring'
        ? 'Lettuce & Strawberry: +1d, +50%'
        : state.season === 'summer'
          ? 'Tomato & Strawberry: +1d, +50%'
          : state.season === 'autumn'
            ? 'Pumpkin: +1d grow, +50% sell'
            : 'Half growth (Radish normal)';
    text(tipText, p.x + 20, p.y + 444, 11, PALETTE.text, 'left', '500');

    // End Day (N) button
    const endHover = hoverPos && pointInRect(hoverPos.x, hoverPos.y, UI.endDayBtn);
    const pulse = state.energy === 0 ? 0.5 + 0.5 * Math.sin(state.elapsed * 5) : 0;
    fillRound(
      UI.endDayBtn.x,
      UI.endDayBtn.y,
      UI.endDayBtn.w,
      UI.endDayBtn.h,
      9,
      endHover ? PALETTE.amberBtnHover : PALETTE.amberBtn,
      state.energy === 0 ? `rgba(255, 232, 130, ${0.55 + pulse * 0.45})` : '#f0a65c',
      state.energy === 0 ? 2.5 : 1.6,
    );
    const endLabel = state.day >= TOTAL_DAYS ? 'Finish Year (N)' : 'End Day (N)';
    text(endLabel, UI.endDayBtn.x + UI.endDayBtn.w / 2, UI.endDayBtn.y + UI.endDayBtn.h / 2 + 1, 15, '#ffffff', 'center', 'bold');
  }

  function drawToolbar(state, hoverPos) {
    const bar = UI.toolbar;
    fillRound(bar.x, bar.y, bar.w, bar.h, 12, PALETTE.panel, PALETTE.panelBorder, 1.5);

    for (let i = 0; i < TOOLS.length; i += 1) {
      const tool = TOOLS[i];
      const r = toolBtnRect(i);
      const selected = state.selectedTool === tool.id;
      const hover = hoverPos && pointInRect(hoverPos.x, hoverPos.y, r);

      fillRound(
        r.x,
        r.y,
        r.w,
        r.h,
        10,
        selected ? '#3d5139' : hover ? PALETTE.panelLight : PALETTE.panelInner,
        selected ? PALETTE.gold : PALETTE.panelBorder,
        selected ? 2.4 : 1.2,
      );

      // Hotkey pill
      fillRound(r.x + 8, r.y + 8, 20, 20, 5, selected ? PALETTE.gold : '#1c231b');
      text(tool.key, r.x + 18, r.y + 18.5, 11, selected ? '#1d241b' : PALETTE.muted, 'center', 'bold');

      // Icon
      drawToolIcon(tool.id, r.x + 48, r.y + r.h / 2, 16, state.selectedSeed);

      // Name & subtitle
      text(tool.name, r.x + 74, r.y + 22, 14, selected ? '#ffffff' : PALETTE.text, 'left', 'bold');
      let sub = tool.hint;
      if (tool.id === TOOL_SEEDS) {
        const crop = CROPS[state.selectedSeed];
        sub = `${crop.name} (x${state.seeds[state.selectedSeed] || 0})`;
      }
      text(sub, r.x + 74, r.y + 42, 11, selected ? PALETTE.gold : PALETTE.muted, 'left', '600');
    }
  }

  function drawModalFrame(title, subtitle, height, accentColor) {
    ctx.fillStyle = 'rgba(14, 19, 13, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 620;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - height) / 2;
    fillRound(x, y, w, height, 16, '#232b22', accentColor || PALETTE.gold, 2.4);
    text(title, FIELD.width / 2, y + 48, 34, PALETTE.text, 'center', 'bold');
    if (subtitle) {
      text(subtitle, FIELD.width / 2, y + 80, 15, accentColor || PALETTE.gold, 'center', '600');
    }
    return { x, y, w, h: height };
  }

  function drawModalButton(label, hoverPos, bg = PALETTE.greenBtn, hoverBg = PALETTE.greenBtnHover) {
    const hover = hoverPos && pointInRect(hoverPos.x, hoverPos.y, MODAL_BTN);
    fillRound(MODAL_BTN.x, MODAL_BTN.y, MODAL_BTN.w, MODAL_BTN.h, 10, hover ? hoverBg : bg, '#a2e096', 1.8);
    text(label, MODAL_BTN.x + MODAL_BTN.w / 2, MODAL_BTN.y + MODAL_BTN.h / 2 + 1, 17, '#ffffff', 'center', 'bold');
  }

  function drawTitleOverlay(best, hoverPos) {
    const box = drawModalFrame('BLOOMHOLLOW', 'Four-Season Garden · 28 Days to Harvest', 430, '#e87ca0');
    const lines = [
      'Till soil (1) -> Sow seeds (2) -> Water (3) -> Harvest ripe crops (4).',
      'Crops grow overnight when watered. Rain gives +40 moisture to all plots!',
      'Favoured seasonal crops grow +1/day faster and sell for +50% coins.',
      'Winter slows growth to half speed (Radish grows at normal speed).',
      'Move with WASD/Arrows · Click plots · Q/E cycle seed · N end day · P pause · M mute.',
    ];
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, box.y + 132 + i * 32, 14.5, PALETTE.text, 'center', '500');
    }
    if (best > 0) {
      text(`Best Year Score: ${best} coins`, FIELD.width / 2, box.y + 308, 16, PALETTE.gold, 'center', 'bold');
    } else {
      text('Start with 40 coins, 2 Radish & 2 Lettuce seeds, and 24 energy/day.', FIELD.width / 2, box.y + 308, 14, PALETTE.gold, 'center', '600');
    }
    MODAL_BTN.y = box.y + box.h - 72;
    drawModalButton('Start Gardening (Space)', hoverPos);
  }

  function drawSummaryOverlay(state, hoverPos) {
    const sum = state.lastSummary;
    if (!sum) return;
    const theme = SEASON_INFO[sum.newSeason];
    const box = drawModalFrame(
      `Morning of Day ${sum.newDay}`,
      `${theme.name} Day ${sum.newSeasonDay} · ${sum.weather === WEATHER.RAIN ? 'Rainy (+40 moisture to all plots!)' : sum.weather === WEATHER.CLOUDY ? 'Partly Cloudy' : 'Sunny Morning'}`,
      420,
      theme.accent,
    );

    const rows = [
      { label: 'Ripened overnight', value: formatCropCounts(sum.ripened), color: '#9ee884' },
      { label: 'Harvested yesterday', value: formatCropCounts(sum.harvested), color: '#ffe27a' },
      {
        label: 'Sales yesterday',
        value: sum.soldCount > 0 ? `${sum.soldCount} crops sold for +${sum.soldCoins} coins` : 'No sales yesterday',
        color: PALETTE.gold,
      },
      { label: 'Withered overnight', value: formatCropCounts(sum.withered), color: '#f08278' },
    ];

    for (let i = 0; i < rows.length; i += 1) {
      const ry = box.y + 124 + i * 50;
      fillRound(box.x + 34, ry, box.w - 68, 40, 8, PALETTE.panelInner, PALETTE.panelBorder, 1.2);
      text(rows[i].label, box.x + 50, ry + 20, 14, PALETTE.muted, 'left', '600');
      text(rows[i].value, box.x + box.w - 50, ry + 20, 14, rows[i].color, 'right', 'bold');
    }

    MODAL_BTN.y = box.y + box.h - 72;
    drawModalButton('Begin Day (Space)', hoverPos);
  }

  function drawPausedOverlay(hoverPos) {
    const box = drawModalFrame('PAUSED', 'The garden waits quietly for you', 310, PALETTE.gold);
    text('WASD / Arrows: Move · Click plots: Use tool · 1–4: Tools · Q/E: Seed', FIELD.width / 2, box.y + 132, 14, PALETTE.text, 'center', '500');
    text('N: End Day · M: Mute Sound · P / Esc: Resume', FIELD.width / 2, box.y + 166, 14, PALETTE.muted, 'center', '500');
    MODAL_BTN.y = box.y + box.h - 76;
    drawModalButton('Resume (P / Space)', hoverPos);
  }

  function drawOverOverlay(state, best, hoverPos) {
    const b = state.finalBreakdown;
    const isNewBest = b.total >= best && b.total > 0;
    const box = drawModalFrame(
      'YEAR COMPLETE!',
      'Winter Day 7 has ended — Final Harvest Ledger',
      410,
      PALETTE.gold,
    );

    const rows = [
      { label: 'Coins in Purse', value: `${b.coins} coins`, color: PALETTE.gold },
      { label: 'Harvest Inventory Value', value: `${b.harvestValue} coins`, color: '#9ee884' },
      { label: 'Final Score', value: `${b.total} coins`, color: '#ffffff' },
      { label: isNewBest ? 'Best Score (NEW BEST!)' : 'Best Score', value: `${best} coins`, color: PALETTE.gold },
    ];

    for (let i = 0; i < rows.length; i += 1) {
      const ry = box.y + 116 + i * 48;
      fillRound(box.x + 60, ry, box.w - 120, 38, 8, i === 2 ? '#344731' : PALETTE.panelInner, i === 2 ? PALETTE.gold : PALETTE.panelBorder, i === 2 ? 1.8 : 1.2);
      text(rows[i].label, box.x + 80, ry + 19, 15, i === 2 ? '#ffffff' : PALETTE.muted, 'left', i === 2 ? 'bold' : '600');
      text(rows[i].value, box.x + box.w - 80, ry + 19, 16, rows[i].color, 'right', 'bold');
    }

    MODAL_BTN.y = box.y + box.h - 72;
    drawModalButton('Play Again (Space)', hoverPos);
  }

  function draw(state, screen, best, hoverPos = null, muted = false) {
    const theme = SEASON_INFO[state.season];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = theme.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.fillStyle = theme.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    let hoverPlot = -1;
    if (screen === SCREEN_PLAY && hoverPos) {
      for (let i = 0; i < GRID.count; i += 1) {
        if (pointInRect(hoverPos.x, hoverPos.y, plotRect(i))) {
          hoverPlot = i;
          break;
        }
      }
    }

    drawGarden(state, hoverPlot);
    drawTopBar(state, screen === SCREEN_PLAY ? hoverPos : null, muted);
    drawLeftPanel(state, screen === SCREEN_PLAY ? hoverPos : null);
    drawRightPanel(state, screen === SCREEN_PLAY ? hoverPos : null);
    drawToolbar(state, screen === SCREEN_PLAY ? hoverPos : null);

    if (screen === SCREEN_TITLE) drawTitleOverlay(best, hoverPos);
    else if (screen === SCREEN_SUMMARY) drawSummaryOverlay(state, hoverPos);
    else if (screen === SCREEN_PAUSED) drawPausedOverlay(hoverPos);
    else if (screen === SCREEN_OVER) drawOverOverlay(state, best, hoverPos);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
