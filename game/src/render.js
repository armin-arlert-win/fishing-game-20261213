// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred. The coast is
// painted by hand: a sky that changes with the time of day, animated water,
// the old pier, the angler and a bent rod, fish drawn by species, and a HUD
// that stays out of the water — the catch log and the day's worth on the right,
// the tension meter along the bottom when a fish is on.

import { CAST_BITE, CAST_CAUGHT, CAST_CHARGING, CAST_FIGHT, CAST_IDLE, CAST_WAITING, SCREEN_OVER, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE } from './world.js';
import { FIELD, FONT, PALETTE, TIMES } from './config.js';
import { CATCHES_PER_DAY } from './config.js';
import { SHOP, SPOTS } from './spots.js';
import { SHAPE_CARP, SHAPE_CRAB, SHAPE_EEL, SHAPE_PERCH, SHAPE_SQUID } from './fish.js';
import { FIGHT, ROD_TIP } from './config.js';

export { SCREEN_OVER, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE };

const WATER_Y = FIELD.waterY;
const LOG_PANEL = { x: 968, y: 66, w: 292, h: 268 };
const SPOT_TABS = SPOTS.map((spot, i) => ({ x: 480 + i * 108, y: 10, w: 100, h: 36, index: i }));
const NEXT_DAY_BUTTON = { x: 520, y: 632, w: 240, h: 48 };
const SHOP_BUTTON = { x: 1080, y: 632, w: 180, h: 48 };

export function spotTabAt(x, y) {
  for (const tab of SPOT_TABS) {
    if (x >= tab.x && x <= tab.x + tab.w && y >= tab.y && y <= tab.y + tab.h) return tab.index;
  }
  return -1;
}

export function nextDayAt(x, y) {
  return x >= NEXT_DAY_BUTTON.x && x <= NEXT_DAY_BUTTON.x + NEXT_DAY_BUTTON.w && y >= NEXT_DAY_BUTTON.y && y <= NEXT_DAY_BUTTON.y + NEXT_DAY_BUTTON.h;
}

export function shopButtonAt(x, y) {
  return x >= SHOP_BUTTON.x && x <= SHOP_BUTTON.x + SHOP_BUTTON.w && y >= SHOP_BUTTON.y && y <= SHOP_BUTTON.y + SHOP_BUTTON.h;
}

/** Shop rows are laid out in the summary panel; this is their hit test. */
export function shopItemAt(x, y, open) {
  if (!open) return -1;
  for (let i = 0; i < SHOP.length; i += 1) {
    const row = { x: 660, y: 268 + i * 62, w: 560, h: 52 };
    if (x >= row.x && x <= row.x + row.w && y >= row.y && y <= row.y + row.h) return i;
  }
  return -1;
}

const STARS = [];
{
  let a = 1234567;
  const rnd = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 90; i += 1) STARS.push({ x: rnd() * FIELD.width, y: rnd() * 300, r: 0.6 + rnd() * 1.4, tw: rnd() * Math.PI * 2 });
}

const CLOUDS = [
  { x: 180, y: 90, s: 1.1, v: 4 },
  { x: 620, y: 60, s: 0.8, v: 3 },
  { x: 1020, y: 120, s: 1.3, v: 5 },
];

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawSky(state) {
    const time = TIMES[state.timeIndex];
    const grad = context.createLinearGradient(0, 0, 0, WATER_Y);
    grad.addColorStop(0, time.skyTop);
    grad.addColorStop(0.55, time.skyMid);
    grad.addColorStop(1, time.skyLow);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, WATER_Y + 2);

    // Stars fade in as the day darkens.
    if (time.stars > 0) {
      for (const star of STARS) {
        const tw = 0.5 + 0.5 * Math.sin(state.elapsed * 1.5 + star.tw);
        context.globalAlpha = time.stars * tw * 0.9;
        context.fillStyle = '#e8ecf5';
        context.beginPath();
        context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    }

    // Sun or moon, low in the sky for dawn and dusk.
    const sx = time.sunX * FIELD.width;
    const sy = time.sunY * WATER_Y;
    context.fillStyle = time.sun;
    context.beginPath();
    context.arc(sx, sy, state.timeIndex === 3 ? 26 : 34, 0, Math.PI * 2);
    context.fill();
    if (state.timeIndex === 3) {
      context.fillStyle = time.skyTop;
      context.beginPath();
      context.arc(sx - 10, sy - 6, 22, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 0.25;
    context.fillStyle = time.sun;
    context.beginPath();
    context.arc(sx, sy, 52, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;

    // Slow clouds.
    context.fillStyle = 'rgba(255,255,255,0.35)';
    for (const cloud of CLOUDS) {
      const cx = ((cloud.x + state.elapsed * cloud.v) % (FIELD.width + 240)) - 120;
      context.beginPath();
      context.ellipse(cx, cloud.y, 70 * cloud.s, 16 * cloud.s, 0, 0, Math.PI * 2);
      context.ellipse(cx + 44 * cloud.s, cloud.y + 6, 46 * cloud.s, 12 * cloud.s, 0, 0, Math.PI * 2);
      context.fill();
    }

    // The headland on the far shore, dark against the sky.
    context.fillStyle = 'rgba(20,28,44,0.55)';
    context.beginPath();
    context.moveTo(880, WATER_Y);
    context.quadraticCurveTo(980, WATER_Y - 66, 1080, WATER_Y - 30);
    context.quadraticCurveTo(1180, WATER_Y - 78, 1280, WATER_Y - 34);
    context.lineTo(1280, WATER_Y);
    context.closePath();
    context.fill();
  }

  function drawWater(state) {
    const time = TIMES[state.timeIndex];
    const grad = context.createLinearGradient(0, WATER_Y, 0, FIELD.height);
    grad.addColorStop(0, time.waterTop);
    grad.addColorStop(1, time.waterDeep);
    context.fillStyle = grad;
    context.fillRect(0, WATER_Y, FIELD.width, FIELD.height - WATER_Y);

    // Light on the water: a shimmering band under the sun or moon.
    const sx = time.sunX * FIELD.width;
    context.globalAlpha = 0.16;
    context.fillStyle = time.sun;
    for (let i = 0; i < 8; i += 1) {
      const w = 60 + i * 26;
      const y = WATER_Y + 14 + i * 30;
      context.fillRect(sx - w / 2 + Math.sin(state.elapsed * 2 + i) * 8, y, w, 3);
    }
    context.globalAlpha = 1;

    // Rolling wave lines.
    context.strokeStyle = 'rgba(255,255,255,0.18)';
    context.lineWidth = 2;
    for (let row = 0; row < 5; row += 1) {
      const y = WATER_Y + 26 + row * 58;
      context.beginPath();
      for (let x = 340; x <= FIELD.width; x += 24) {
        const yy = y + Math.sin(x * 0.02 + state.elapsed * 1.6 + row * 1.7) * 4;
        if (x === 340) context.moveTo(x, yy);
        else context.lineTo(x, yy);
      }
      context.stroke();
    }

    // Kelp swaying in the beds, and the drop-off darkening the deep water.
    context.strokeStyle = 'rgba(20,80,50,0.7)';
    context.lineWidth = 5;
    for (let i = 0; i < 9; i += 1) {
      const x = 640 + i * 34;
      const sway = Math.sin(state.elapsed * 1.2 + i * 0.9) * 12;
      context.beginPath();
      context.moveTo(x, FIELD.height);
      context.quadraticCurveTo(x + sway, FIELD.height - 70, x + sway * 1.6, FIELD.height - 130 - (i % 3) * 18);
      context.stroke();
    }
    const deepGrad = context.createLinearGradient(980, 0, 1280, 0);
    deepGrad.addColorStop(0, 'rgba(4,10,20,0)');
    deepGrad.addColorStop(1, 'rgba(4,10,20,0.55)');
    context.fillStyle = deepGrad;
    context.fillRect(980, WATER_Y, 300, FIELD.height - WATER_Y);

    // Ambient fish drifting under the surface.
    for (const a of state.ambient) {
      const y = a.y + Math.sin(a.wobble) * 8;
      context.fillStyle = 'rgba(8,20,32,0.5)';
      context.beginPath();
      context.ellipse(a.x, y, 16 * a.size, 6 * a.size, 0, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.moveTo(a.x - a.dir * 16 * a.size, y);
      context.lineTo(a.x - a.dir * 26 * a.size, y - 6 * a.size);
      context.lineTo(a.x - a.dir * 26 * a.size, y + 6 * a.size);
      context.closePath();
      context.fill();
    }
  }

  function drawPier() {
    // Posts down into the water.
    context.fillStyle = PALETTE.woodDark;
    for (const x of [40, 140, 240, 320]) {
      context.fillRect(x - 8, WATER_Y - 30, 16, 130);
    }
    // The deck, from the shore out over the water.
    context.fillStyle = PALETTE.wood;
    context.fillRect(0, WATER_Y - 44, 330, 16);
    context.fillStyle = PALETTE.woodDark;
    for (let x = 0; x < 330; x += 26) context.fillRect(x, WATER_Y - 44, 3, 16);
    // A coil of rope and a bucket on the deck.
    context.strokeStyle = '#c9b078';
    context.lineWidth = 4;
    context.beginPath();
    context.arc(96, WATER_Y - 50, 12, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#7a8894';
    context.fillRect(150, WATER_Y - 66, 26, 22);
  }

  function drawAngler(state) {
    const fighting = state.cast.phase === CAST_FIGHT;
    const lean = fighting ? 0.12 + state.tension * 0.1 : 0.03;
    const hx = 232;
    const hy = WATER_Y - 44;
    context.save();
    context.translate(hx, hy);
    context.rotate(lean);
    // Legs, body, head — a quiet silhouette in a sun hat.
    context.fillStyle = '#20242e';
    context.fillRect(-14, -52, 10, 52);
    context.fillRect(4, -52, 10, 52);
    context.fillRect(-16, -96, 32, 48);
    context.beginPath();
    context.arc(0, -108, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#c9a44a';
    context.beginPath();
    context.ellipse(0, -116, 22, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(-8, -128, 16, 12);
    // Arms reaching to the rod.
    context.strokeStyle = '#20242e';
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(4, -88);
    context.lineTo(34, -64);
    context.stroke();
    context.restore();
  }

  function rodTip(state) {
    const fighting = state.cast.phase === CAST_FIGHT;
    const bx = state.bobber ? state.bobber.x : 700;
    if (!fighting) return { x: ROD_TIP.x + 62, y: ROD_TIP.y - 26 };
    // The rod bends toward the fish, more as tension rises.
    const pull = 0.25 + state.tension * 0.45;
    return {
      x: ROD_TIP.x + 62 + (bx - (ROD_TIP.x + 62)) * pull * 0.35,
      y: ROD_TIP.y - 26 + 46 * state.tension,
    };
  }

  function drawRodAndLine(state) {
    const tip = rodTip(state);
    const hand = { x: 266, y: WATER_Y - 44 - 64 };
    // The rod itself.
    context.strokeStyle = '#3a2a1a';
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(hand.x, hand.y);
    context.lineTo(tip.x, tip.y);
    context.stroke();
    context.strokeStyle = '#8a6a42';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(hand.x, hand.y);
    context.lineTo(tip.x, tip.y);
    context.stroke();

    if (!state.bobber) return;
    const bobX = state.bobber.x;
    const bobY = WATER_Y + 4 + Math.sin(state.elapsed * 2.4) * 3;
    const fighting = state.cast.phase === CAST_FIGHT;
    const slack = fighting ? 0 : 34;
    // The line: a sagging curve at rest, pulled taut in a fight.
    context.strokeStyle = PALETTE.line;
    context.lineWidth = fighting ? 2.5 : 1.8;
    context.beginPath();
    context.moveTo(tip.x, tip.y);
    const midX = (tip.x + bobX) / 2;
    const midY = Math.max(tip.y, bobY) + slack;
    context.quadraticCurveTo(midX, midY, bobX, bobY);
    context.stroke();

    // The bobber, red and white, riding the water.
    context.fillStyle = '#e5534b';
    context.beginPath();
    context.arc(bobX, bobY - 4, 8, Math.PI, 0);
    context.fill();
    context.fillStyle = '#f2ead8';
    context.beginPath();
    context.arc(bobX, bobY + 4, 8, 0, Math.PI);
    context.fill();
    context.fillStyle = '#20242e';
    context.fillRect(bobX - 1, bobY - 14, 2, 8);

    if (state.cast.phase === CAST_BITE) {
      // The bite reads in the frame: a big "!" over the bobber.
      const pulse = 1 + Math.sin(state.elapsed * 18) * 0.08;
      context.save();
      context.translate(bobX, bobY - 64);
      context.scale(pulse, pulse);
      text('!', 0, 0, 64, '#ffd76a', 'center', 'bold');
      context.restore();
    }
  }

  function drawFishShape(species, x, y, size, flip, jumping) {
    const s = size * 26;
    context.save();
    context.translate(x, y);
    if (flip) context.scale(-1, 1);
    context.fillStyle = species.body;
    if (species.shape === SHAPE_EEL) {
      context.strokeStyle = species.body;
      context.lineWidth = s * 0.42;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(-s * 2.1, 0);
      for (let i = 0; i <= 4; i += 1) {
        const px = -s * 2.1 + (i * s * 4.2) / 4;
        const py = Math.sin(i * 1.4 + (jumping ? 2 : 0)) * s * 0.3;
        context.lineTo(px, py);
      }
      context.stroke();
      context.fillStyle = species.body;
      context.beginPath();
      context.arc(s * 2.1, 0, s * 0.28, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#f2ead8';
      context.beginPath();
      context.arc(s * 2.2, -s * 0.06, 3, 0, Math.PI * 2);
      context.fill();
      context.restore();
      return;
    }
    if (species.shape === SHAPE_SQUID) {
      context.beginPath();
      context.moveTo(0, -s * 1.1);
      context.quadraticCurveTo(s * 0.9, -s * 0.3, s * 0.7, s * 0.7);
      context.quadraticCurveTo(0, s * 1.0, -s * 0.7, s * 0.7);
      context.quadraticCurveTo(-s * 0.9, -s * 0.3, 0, -s * 1.1);
      context.fill();
      context.strokeStyle = species.body;
      context.lineWidth = 4;
      for (let i = -3; i <= 3; i += 1) {
        context.beginPath();
        context.moveTo(i * s * 0.16, s * 0.8);
        context.quadraticCurveTo(i * s * 0.22, s * 1.4, i * s * 0.3, s * 1.7 + Math.sin(i * 2) * 3);
        context.stroke();
      }
      context.fillStyle = '#141838';
      context.beginPath();
      context.arc(s * 0.3, -s * 0.4, 3.5, 0, Math.PI * 2);
      context.arc(-s * 0.3, -s * 0.4, 3.5, 0, Math.PI * 2);
      context.fill();
      context.restore();
      return;
    }
    if (species.shape === SHAPE_CRAB) {
      context.beginPath();
      context.ellipse(0, 0, s * 1.1, s * 0.62, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = species.fin;
      context.beginPath();
      context.arc(s * 1.25, -s * 0.3, s * 0.3, 0, Math.PI * 2);
      context.arc(-s * 1.25, -s * 0.3, s * 0.3, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = species.fin;
      context.lineWidth = 3;
      for (let i = -2; i <= 2; i += 1) {
        if (i === 0) continue;
        context.beginPath();
        context.moveTo(i * s * 0.4, s * 0.3);
        context.lineTo(i * s * 0.55, s * 0.9);
        context.stroke();
      }
      context.fillStyle = '#141838';
      context.beginPath();
      context.arc(s * 0.4, -s * 0.2, 3, 0, Math.PI * 2);
      context.arc(-s * 0.4, -s * 0.2, 3, 0, Math.PI * 2);
      context.fill();
      context.restore();
      return;
    }
    // Perch and carp: a classic fish body, tail, dorsal fin and eye.
    context.beginPath();
    context.ellipse(0, 0, s, s * 0.52, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = species.belly;
    context.beginPath();
    context.ellipse(0, s * 0.18, s * 0.8, s * 0.3, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = species.fin;
    context.beginPath();
    context.moveTo(-s, 0);
    context.lineTo(-s * 1.45, -s * 0.5);
    context.lineTo(-s * 1.45, s * 0.5);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(-s * 0.25, -s * 0.45);
    context.quadraticCurveTo(0, -s * 0.95, s * 0.35, -s * 0.4);
    context.closePath();
    context.fill();
    if (species.shape === SHAPE_CARP) {
      context.strokeStyle = species.fin;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(s * 0.95, s * 0.1);
      context.quadraticCurveTo(s * 1.2, s * 0.35, s * 1.25, s * 0.5);
      context.stroke();
    } else {
      context.strokeStyle = 'rgba(20,24,40,0.35)';
      context.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.moveTo(i * s * 0.35, -s * 0.45);
        context.lineTo(i * s * 0.35, s * 0.45);
        context.stroke();
      }
    }
    context.fillStyle = '#141838';
    context.beginPath();
    context.arc(s * 0.62, -s * 0.12, 3.5, 0, Math.PI * 2);
    context.fill();
    if (species.glow) {
      context.fillStyle = 'rgba(255,240,150,0.9)';
      context.beginPath();
      context.arc(s * 0.55, -s * 0.55, 4, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 0.35;
      context.beginPath();
      context.arc(s * 0.55, -s * 0.55, 11, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
    }
    context.restore();
  }

  function drawFightingFish(state) {
    const fish = state.fish;
    if (!fish || !state.bobber) return;
    const jump = fish.jump > 0 ? Math.sin((0.5 - fish.jump) * Math.PI * 2) * -46 : 0;
    const y = WATER_Y + 34 + jump;
    const flip = fish.runDir > 0;
    context.globalAlpha = jump < 0 ? 1 : 0.85;
    drawFishShape(fish.species, fish.x, y, fish.species.size, flip, fish.jump > 0);
    context.globalAlpha = 1;
    // The fight's progress: a thin bar under the fish.
    const w = 90;
    context.fillStyle = 'rgba(10,16,28,0.7)';
    context.fillRect(fish.x - w / 2, y + 34, w, 7);
    context.fillStyle = PALETTE.ok;
    context.fillRect(fish.x - w / 2, y + 34, w * Math.min(1, fish.progress), 7);
  }

  function drawSplashes(state) {
    for (const s of state.splashes) {
      const t = s.t / 0.7;
      const r = (s.big ? 46 : 26) * t;
      context.strokeStyle = `rgba(255,255,255,${0.8 * (1 - t)})`;
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(s.x, WATER_Y + 4, r, r * 0.32, 0, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = `rgba(255,255,255,${0.6 * (1 - t)})`;
      for (let i = 0; i < 5; i += 1) {
        const a = -Math.PI / 2 + (i - 2) * 0.4;
        const d = r * 0.7;
        context.beginPath();
        context.arc(s.x + Math.cos(a) * d, WATER_Y - Math.abs(Math.sin(a)) * d * 0.8, 2.5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawTopBar(state) {
    context.fillStyle = 'rgba(10,16,28,0.82)';
    context.fillRect(0, 0, FIELD.width, 56);
    const time = TIMES[state.timeIndex];
    text(`Day ${state.day}`, 20, 36, 26, PALETTE.text, 'left', 'bold');
    text(`${time.icon} ${time.name}`, 110, 36, 22, PALETTE.gold, 'left');
    text(`Coins ${state.coins}`, 205, 36, 22, PALETTE.coin, 'left', 'bold');
    text(`Catches ${state.catches}/${CATCHES_PER_DAY}`, 325, 36, 20, PALETTE.text, 'left');
    // Spot tabs: the three places that matter.
    for (const tab of SPOT_TABS) {
      const spot = SPOTS[tab.index];
      const active = state.spotIndex === tab.index;
      context.fillStyle = active ? PALETTE.gold : 'rgba(255,255,255,0.12)';
      roundRect(tab.x, tab.y, tab.w, tab.h, 8);
      context.fill();
      text(`${spot.key} ${spot.name}`, tab.x + tab.w / 2, tab.y + 25, 15, active ? '#20242e' : PALETTE.text, 'center', active ? 'bold' : '');
    }
    text(`${state.rods[state.rodIndex].name} · ${state.baits[state.baitIndex].name}`, 1010, 36, 15, PALETTE.muted, 'right');
    text(`Day's Worth: ${state.dayWorth} coins`, 1260, 36, 20, PALETTE.coin, 'right', 'bold');
  }

  function drawLogPanel(state) {
    const panel = LOG_PANEL;
    context.fillStyle = 'rgba(10,16,28,0.78)';
    roundRect(panel.x, panel.y, panel.w, panel.h, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    roundRect(panel.x, panel.y, panel.w, panel.h, 12);
    context.stroke();
    text('CATCH LOG', panel.x + 16, panel.y + 28, 17, PALETTE.gold, 'left', 'bold');
    text(`${state.log.length === 0 ? 'No catch yet — cast a line!' : ''}`, panel.x + 16, panel.y + 54, 15, PALETTE.muted, 'left');
    let y = panel.y + 56;
    for (const entry of state.log.slice(0, 5)) {
      text(entry.name, panel.x + 16, y, 16, PALETTE.text, 'left', 'bold');
      text(`${entry.weight} kg`, panel.x + 168, y, 14, PALETTE.muted, 'left');
      text(`+${entry.value}`, panel.x + panel.w - 16, y, 16, PALETTE.coin, 'right', 'bold');
      text(`${entry.spot} · ${entry.time}`, panel.x + 16, y + 17, 13, PALETTE.muted, 'left');
      y += 36;
    }
    context.strokeStyle = 'rgba(255,255,255,0.18)';
    context.beginPath();
    context.moveTo(panel.x + 16, panel.y + panel.h - 42);
    context.lineTo(panel.x + panel.w - 16, panel.y + panel.h - 42);
    context.stroke();
    text("Day's Worth", panel.x + 16, panel.y + panel.h - 14, 17, PALETTE.text, 'left', 'bold');
    text(`${state.dayWorth} coins`, panel.x + panel.w - 16, panel.y + panel.h - 14, 19, PALETTE.coin, 'right', 'bold');
  }

  function drawMeters(state) {
    const cast = state.cast;
    if (cast.phase === CAST_CHARGING) {
      const x = 440;
      const w = 400;
      const y = 648;
      text('CAST POWER — release to cast', 640, y - 12, 16, PALETTE.text, 'center', 'bold');
      context.fillStyle = 'rgba(10,16,28,0.8)';
      roundRect(x, y, w, 18, 9);
      context.fill();
      const grad = context.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, '#58c98a');
      grad.addColorStop(0.6, '#f2c94c');
      grad.addColorStop(1, '#e5534b');
      context.fillStyle = grad;
      roundRect(x + 2, y + 2, (w - 4) * cast.power, 14, 7);
      context.fill();
      context.fillStyle = '#fff';
      context.fillRect(x + w * cast.power - 2, y - 4, 4, 26);
      return;
    }
    if (cast.phase === CAST_FIGHT && state.fish) {
      const x = 440;
      const w = 400;
      const y = 648;
      const t = state.tension;
      text('TENSION — hold to reel, let go for slack. Keep it green!', 640, y - 12, 16, PALETTE.text, 'center', 'bold');
      context.fillStyle = 'rgba(10,16,28,0.8)';
      roundRect(x, y, w, 18, 9);
      context.fill();
      // The green zone, then the red snap zone.
      context.fillStyle = 'rgba(88,201,138,0.55)';
      context.fillRect(x + w * 0.25, y + 2, w * 0.6, 14);
      context.fillStyle = 'rgba(229,83,75,0.75)';
      context.fillRect(x + w * 0.92, y + 2, w * 0.08 - 2, 14);
      context.fillStyle = t >= FIGHT.snapAt ? '#ff6b61' : '#fff';
      const nx = x + w * Math.min(1, Math.max(0, t));
      context.fillRect(nx - 3, y - 5, 6, 28);
      if (t >= FIGHT.snapAt) text('TOO MUCH — LET GO!', 640, y - 34, 18, '#ff6b61', 'center', 'bold');
      else if (t <= 0.1) text('TOO SLACK — REEL!', 640, y - 34, 18, '#ffd76a', 'center', 'bold');
      const fish = state.fish;
      text(`${fish.species.name} · ${fish.weight} kg · ${fish.tooBig ? 'TOO BIG FOR THIS ROD' : 'fighting'}`, 640, y + 42, 16, PALETTE.gold, 'center', 'bold');
    }
  }

  function drawMessage(state) {
    if (!state.message) return;
    context.fillStyle = 'rgba(10,16,28,0.75)';
    const w = context.measureText(state.message).width + 40;
    roundRect(640 - w / 2, 66, w, 34, 10);
    context.fill();
    text(state.message, 640, 90, 17, PALETTE.text, 'center');
  }

  function drawHint(state) {
    if (state.cast.phase !== CAST_IDLE || state.screen !== SCREEN_PLAY) return;
    text('Hold mouse or Space to charge a cast — release to throw the line.  1/2/3 spots · R rod · B bait · S shop', 640, 700, 16, 'rgba(242,234,216,0.85)', 'center');
  }

  function drawCaught(state) {
    const entry = state.caughtEntry;
    if (!entry) return;
    context.fillStyle = 'rgba(10,16,28,0.88)';
    roundRect(440, 250, 400, 190, 16);
    context.fill();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 2;
    roundRect(440, 250, 400, 190, 16);
    context.stroke();
    text('CAUGHT!', 640, 300, 40, PALETTE.gold, 'center', 'bold');
    text(entry.name, 640, 344, 28, PALETTE.text, 'center', 'bold');
    text(`${entry.weight} kg  ·  +${entry.value} coins`, 640, 380, 22, PALETTE.coin, 'center', 'bold');
    text(`${entry.spot} · ${entry.time}`, 640, 412, 16, PALETTE.muted, 'center');
  }

  function drawPanel(x, y, w, h) {
    context.fillStyle = 'rgba(12,20,34,0.94)';
    roundRect(x, y, w, h, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, w, h, 16);
    context.stroke();
  }

  function drawTitle(state, best) {
    drawPanel(290, 120, 700, 440);
    text('TIDEBOUND', 640, 196, 64, PALETTE.gold, 'center', 'bold');
    text('Dawn to Dusk on the Kelp Coast', 640, 232, 24, PALETTE.text, 'center');
    text('Three spots. Four times of day. Ten fish — and one dawn legend.', 640, 272, 18, PALETTE.muted, 'center');
    text('Cast with a power meter. Fight the fish on the line:', 640, 312, 18, PALETTE.muted, 'center');
    text('keep the tension green — too much snaps it, too little loses it.', 640, 338, 18, PALETTE.muted, 'center');
    text('Sell the catch at the stall. Buy better gear. Beat the day.', 640, 364, 18, PALETTE.muted, 'center');
    text('Mouse or Space to cast and reel  ·  1/2/3 spots  ·  R rod  ·  B bait', 640, 412, 17, PALETTE.text, 'center');
    if (best > 0) text(`Best day's worth: ${best} coins`, 640, 452, 18, PALETTE.coin, 'center', 'bold');
    text('Press Space or click to start Day 1', 640, 516, 22, PALETTE.coin, 'center', 'bold');
  }

  function drawSummary(state) {
    drawPanel(60, 66, 1160, 588);
    text(`Day ${state.day} — Nightfall`, 640, 118, 36, PALETTE.gold, 'center', 'bold');
    text("The stall buys the day's catch. Here is what the day was worth.", 640, 148, 18, PALETTE.muted, 'center');

    // The day's log, on the left.
    text('CATCH LOG', 100, 196, 20, PALETTE.gold, 'left', 'bold');
    let y = 226;
    if (state.log.length === 0) {
      text('No catch today. The fish are laughing. Try the Kelp Beds at noon.', 100, y, 17, PALETTE.muted, 'left');
    }
    for (const entry of state.log) {
      text(entry.name, 100, y, 18, PALETTE.text, 'left', 'bold');
      text(`${entry.weight} kg`, 320, y, 16, PALETTE.muted, 'left');
      text(`${entry.spot} · ${entry.time}`, 420, y, 15, PALETTE.muted, 'left');
      text(`+${entry.value}`, 600, y, 18, PALETTE.coin, 'right', 'bold');
      y += 30;
    }
    text("DAY'S WORTH", 100, 560, 20, PALETTE.text, 'left', 'bold');
    text(`${state.dayWorth} coins`, 100, 596, 34, PALETTE.coin, 'left', 'bold');
    text(`Wallet: ${state.coins} coins`, 100, 626, 17, PALETTE.muted, 'left');
    if (state.bestFish) text(`Best fish: ${state.bestFish.name} — ${state.bestFish.weight} kg`, 420, 626, 17, PALETTE.gold, 'left');

    // The market stall's shop, on the right.
    text('MARKET STALL — buy gear with your coins', 660, 196, 20, PALETTE.gold, 'left', 'bold');
    let sy = 226;
    for (let i = 0; i < SHOP.length; i += 1) {
      const item = SHOP[i];
      const row = { x: 660, y: sy, w: 560, h: 52 };
      const owned = state.owned.has(item.id);
      const afford = state.coins >= item.price;
      context.fillStyle = owned ? 'rgba(88,201,138,0.16)' : afford ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.03)';
      roundRect(row.x, row.y, row.w, row.h, 10);
      context.fill();
      text(item.name, row.x + 14, row.y + 22, 18, owned ? PALETTE.ok : PALETTE.text, 'left', 'bold');
      text(item.blurb, row.x + 14, row.y + 42, 13, PALETTE.muted, 'left');
      text(owned ? 'OWNED' : `${item.price} coins`, row.x + row.w - 14, row.y + 30, 17, owned ? PALETTE.ok : afford ? PALETTE.coin : PALETTE.muted, 'right', 'bold');
      sy += 62;
    }
    text('Click an item to buy it. Rods and bait change what you can catch.', 660, 580, 15, PALETTE.muted, 'left');

    // Buttons: next day, and the shop toggle for the play screen.
    context.fillStyle = PALETTE.gold;
    roundRect(NEXT_DAY_BUTTON.x, NEXT_DAY_BUTTON.y, NEXT_DAY_BUTTON.w, NEXT_DAY_BUTTON.h, 10);
    context.fill();
    text('Next day →  (N)', NEXT_DAY_BUTTON.x + NEXT_DAY_BUTTON.w / 2, NEXT_DAY_BUTTON.y + 31, 19, '#20242e', 'center', 'bold');
    context.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(SHOP_BUTTON.x, SHOP_BUTTON.y, SHOP_BUTTON.w, SHOP_BUTTON.h, 10);
    context.fill();
    text('Keep fishing', SHOP_BUTTON.x + SHOP_BUTTON.w / 2, SHOP_BUTTON.y + 31, 17, PALETTE.text, 'center');
  }

  /** Paint one frame: the coast, then the HUD or a panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawWater(state);
    drawPier();
    drawAngler(state);
    drawRodAndLine(state);
    drawFightingFish(state);
    drawSplashes(state);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawTopBar(state);
    if (screen === SCREEN_SUMMARY) {
      drawSummary(state);
      return;
    }
    drawLogPanel(state);
    drawMeters(state);
    drawMessage(state);
    drawHint(state);
    if (state.cast.phase === CAST_CAUGHT) drawCaught(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
