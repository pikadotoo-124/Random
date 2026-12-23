/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type * as Phaser from 'phaser';
import type { LivestockKind, RanchAnimalActivity } from '../types';

/**
 * Step 92: Premium Stylized Semi-Realistic 2:1 Isometric Ranch & Central Market Art Renderer
 *
 * Matches Random City's exact world projection & lighting language:
 * - True 2:1 isometric tile axes: +u -> (+32, +16), +v -> (-32, +16), +z -> (0, -z)
 * - Warm morning sunlight from top-left -> sunlit NW/SW faces, shaded SE/NE faces,
 *   directional cast shadows offset bottom-right (no muddy double-oval blobs, no grid borders).
 * - Soft feathered ground transitions blending earth/straw/gravel organically into meadow grass.
 * - Distinct architectural craft across Chicken Coop, Cow Barn, Pig Pen, Central Market Pavilion,
 *   Merchant Stalls, and rustic market props.
 */

export const RANCH_ANIMAL_FRAME_SIZE: Readonly<Record<LivestockKind, { w: number; h: number; frames: number }>> = {
  chicken: { w: 48, h: 48, frames: 7 },
  pig: { w: 68, h: 56, frames: 6 },
  cow: { w: 96, h: 78, frames: 8 },
};

/** Anchors (originX, originY) synced precisely with WorldScene `syncRanchBuildings` */
export const RANCH_BUILDING_SPRITE_METRICS: Readonly<
  Record<'chicken_coop' | 'cow_barn' | 'pig_pen', { w: number; h: number; originX: number; originY: number; scale: number; labelOffsetY: number }>
> = {
  chicken_coop: { w: 280, h: 210, originX: 0.5, originY: 146 / 210, scale: 0.94, labelOffsetY: 96 },
  cow_barn: { w: 380, h: 270, originX: 0.5, originY: 184 / 270, scale: 0.95, labelOffsetY: 138 },
  pig_pen: { w: 310, h: 210, originX: 0.5, originY: 142 / 210, scale: 0.95, labelOffsetY: 84 },
};

export function resolveAnimalFrameIndex(
  kind: LivestockKind,
  activity: RanchAnimalActivity,
  animClockSec: number,
  phaseSeed: number
): number {
  const t = animClockSec + (phaseSeed % 17) * 0.37;
  if (kind === 'chicken') {
    switch (activity) {
      case 'walk':
        return Math.floor(t * 7.5) % 2 === 0 ? 1 : 2;
      case 'peck':
        return Math.sin(t * 8.2) > 0.15 ? 3 : 0;
      case 'look_around':
        return Math.sin(t * 2.8) > 0 ? 4 : 0;
      case 'flap':
        return Math.sin(t * 14) > 0 ? 5 : 0;
      case 'rest':
        return 6;
      default:
        return Math.sin(t * 2.1) > 0.72 ? 4 : 0;
    }
  }
  if (kind === 'pig') {
    switch (activity) {
      case 'walk':
        return Math.floor(t * 4.5) % 2 === 0 ? 1 : 2;
      case 'root':
        return Math.sin(t * 5.2) > 0 ? 3 : 1;
      case 'head_bob':
        return Math.sin(t * 4.1) > 0.1 ? 4 : 0;
      case 'rest':
        return 5;
      default:
        return Math.sin(t * 1.9) > 0.78 ? 4 : 0;
    }
  }
  // cow
  switch (activity) {
    case 'walk':
      return Math.floor(t * 3.8) % 2 === 0 ? 1 : 2;
    case 'graze':
      return Math.sin(t * 2.6) > -0.25 ? 3 : 0;
    case 'head_nod':
      return Math.sin(t * 3.4) > 0.15 ? 4 : 0;
    case 'tail_swish':
      return Math.sin(t * 6.5) > 0 ? 5 : 0;
    case 'rest_stand':
      return Math.sin(t * 3.1) > 0.45 ? 6 : 5;
    case 'rest_lie':
      return 7;
    default:
      return Math.sin(t * 2.2) > 0.68 ? 5 : 0;
  }
}

interface Pt {
  x: number;
  y: number;
}

/** True 2:1 isometric projection matching Random City's MapSystem (`+u -> +32,+16`, `+v -> -32,+16`). */
function makeIso(cx: number, cy: number, tileUnit = 30) {
  const halfW = tileUnit;
  const halfH = tileUnit * 0.5;
  return (u: number, v: number, z = 0): Pt => ({
    x: cx + (u - v) * halfW,
    y: cy + (u + v) * halfH - z,
  });
}

function tracePoly(ctx: CanvasRenderingContext2D, pts: Pt[]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

function drawQuad(
  ctx: CanvasRenderingContext2D,
  p0: Pt,
  p1: Pt,
  p2: Pt,
  p3: Pt,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1
): void {
  tracePoly(ctx, [p0, p1, p2, p3]);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Soft organic radial ground patch that feathers smoothly into meadow grass (NO square edges). */
function drawFeatheredGroundPatch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  innerColor: string,
  midColor: string,
  rotation = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(1, ry / Math.max(1, rx));
  const g = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.62, midColor);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Small meadow grass tufts tucked naturally along stone footings & fence posts. */
function drawGrassTuft(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1, tint = '#4d7c36'): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = tint;
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.6 * scale;
  for (const [dx, h, lean] of [
    [-3, 6, -2.5],
    [0, 8, 0.5],
    [3, 5.5, 2.8],
  ]) {
    ctx.beginPath();
    ctx.moveTo(dx * scale, 0);
    ctx.quadraticCurveTo((dx + lean * 0.5) * scale, -h * 0.6 * scale, (dx + lean) * scale, -h * scale);
    ctx.stroke();
  }
  ctx.restore();
}

/** Rustic timber fence post with sunlit left face, shaded right face, and chamfered top cap. */
function drawTimberPost(
  ctx: CanvasRenderingContext2D,
  iso: (u: number, v: number, z?: number) => Pt,
  u: number,
  v: number,
  height = 24,
  thickness = 0.085,
  darkWood = '#553720',
  lightWood = '#8c603a',
  capWood = '#b38356'
): void {
  const b0 = iso(u - thickness, v + thickness, 0);
  const b1 = iso(u + thickness, v + thickness, 0);
  const b2 = iso(u + thickness, v - thickness, 0);
  const t0 = iso(u - thickness, v + thickness, height);
  const t1 = iso(u + thickness, v + thickness, height);
  const t2 = iso(u + thickness, v - thickness, height);
  const t3 = iso(u - thickness, v - thickness, height);

  // Subtle base AO
  const foot = iso(u, v, 0);
  ctx.fillStyle = 'rgba(18, 14, 9, 0.28)';
  ctx.beginPath();
  ctx.ellipse(foot.x + 2, foot.y + 1, 6.2, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  drawQuad(ctx, b0, b1, t1, t0, lightWood);
  drawQuad(ctx, b1, b2, t2, t1, darkWood);
  drawQuad(ctx, t0, t1, t2, t3, capWood, 'rgba(42,24,12,0.45)', 0.6);
}

/** Isometric split-rail timber beam between (u1,v1) and (u2,v2) at height z. */
function drawTimberRail(
  ctx: CanvasRenderingContext2D,
  iso: (u: number, v: number, z?: number) => Pt,
  u1: number,
  v1: number,
  u2: number,
  v2: number,
  z: number,
  railThick = 4.2,
  mainColor = '#7d5432',
  hiColor = '#ad7f52'
): void {
  const a = iso(u1, v1, z);
  const b = iso(u2, v2, z);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(30, 18, 9, 0.45)';
  ctx.lineWidth = railThick + 1.4;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y + 0.8);
  ctx.lineTo(b.x, b.y + 0.8);
  ctx.stroke();

  ctx.strokeStyle = mainColor;
  ctx.lineWidth = railThick;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  ctx.strokeStyle = hiColor;
  ctx.lineWidth = Math.max(1.2, railThick * 0.34);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y - railThick * 0.24);
  ctx.lineTo(b.x, b.y - railThick * 0.24);
  ctx.stroke();
  ctx.restore();
}

/** Subtle translucent chicken-wire diamond/mesh panel between two iso points. */
function drawWirePanel(
  ctx: CanvasRenderingContext2D,
  iso: (u: number, v: number, z?: number) => Pt,
  u1: number,
  v1: number,
  u2: number,
  v2: number,
  zBottom: number,
  zTop: number
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(229, 231, 235, 0.34)';
  ctx.lineWidth = 0.8;
  const steps = 6;
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    const u = u1 + (u2 - u1) * f;
    const v = v1 + (v2 - v1) * f;
    const bot = iso(u, v, zBottom);
    const top = iso(u, v, zTop);
    ctx.beginPath();
    ctx.moveTo(bot.x, bot.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();
  }
  const midBot = iso(u1, v1, (zBottom + zTop) * 0.5);
  const midTop = iso(u2, v2, (zBottom + zTop) * 0.5);
  ctx.beginPath();
  ctx.moveTo(midBot.x, midBot.y);
  ctx.lineTo(midTop.x, midTop.y);
  ctx.stroke();
  ctx.restore();
}

/** Layered staggered shingle lines across a roof quad [eaveStart, eaveEnd, ridgeEnd, ridgeStart]. */
function drawShingleCourses(
  ctx: CanvasRenderingContext2D,
  eaveStart: Pt,
  eaveEnd: Pt,
  ridgeEnd: Pt,
  ridgeStart: Pt,
  rows: number,
  cols: number,
  lineColor = 'rgba(28, 14, 8, 0.30)',
  hiColor = 'rgba(255, 232, 200, 0.12)'
): void {
  const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  ctx.save();
  ctx.lineWidth = 1;
  for (let r = 1; r < rows; r++) {
    const fr = r / rows;
    const l = lerp(eaveStart, ridgeStart, fr);
    const ri = lerp(eaveEnd, ridgeEnd, fr);
    ctx.strokeStyle = lineColor;
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(ri.x, ri.y);
    ctx.stroke();

    ctx.strokeStyle = hiColor;
    ctx.beginPath();
    ctx.moveTo(l.x, l.y - 0.9);
    ctx.lineTo(ri.x, ri.y - 0.9);
    ctx.stroke();

    const offset = r % 2 === 0 ? 0.5 / cols : 0;
    const prevL = lerp(eaveStart, ridgeStart, (r - 1) / rows);
    const prevR = lerp(eaveEnd, ridgeEnd, (r - 1) / rows);
    ctx.strokeStyle = lineColor;
    for (let c = 1; c < cols; c++) {
      const fc = Math.min(0.98, Math.max(0.02, c / cols + offset));
      const pTop = lerp(l, ri, fc);
      const pBot = lerp(prevL, prevR, fc);
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pBot.x, pBot.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHayBaleAt(ctx: CanvasRenderingContext2D, x: number, y: number, s = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(18, 14, 9, 0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 5, 16, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Isometric rectangular hay bale
  drawQuad(ctx, { x: -13, y: 1 }, { x: 2, y: 7 }, { x: 2, y: -5 }, { x: -13, y: -11 }, '#d6ad52', '#8f6923', 0.9);
  drawQuad(ctx, { x: 2, y: 7 }, { x: 14, y: 1 }, { x: 14, y: -11 }, { x: 2, y: -5 }, '#b38934', '#7a561c', 0.9);
  drawQuad(ctx, { x: -13, y: -11 }, { x: 2, y: -5 }, { x: 14, y: -11 }, { x: -1, y: -17 }, '#ebd080', '#9e772b', 0.8);
  // Twine straps
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-7, -13.5);
  ctx.lineTo(8, -7.5);
  ctx.lineTo(8, 4.5);
  ctx.moveTo(-3, -15);
  ctx.lineTo(12, -9);
  ctx.lineTo(12, 2.5);
  ctx.stroke();
  // Loose straw texture lines
  ctx.strokeStyle = 'rgba(255, 245, 195, 0.48)';
  ctx.lineWidth = 0.8;
  for (let i = -9; i < 1; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i, -6);
    ctx.lineTo(i + 3, -1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHangingLantern(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x, y - 8);
  ctx.lineTo(x, y - 3);
  ctx.stroke();
  ctx.fillStyle = '#fef3c7';
  drawRoundedRect(ctx, x - 3.6, y - 3, 7.2, 8.6, 2);
  ctx.fill();
  ctx.strokeStyle = '#44403c';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Subtle warm halo
  const g = ctx.createRadialGradient(x, y + 1, 1, x, y + 1, 12);
  g.addColorStop(0, 'rgba(253, 224, 71, 0.45)');
  g.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y + 1, 12, 0, Math.PI * 2);
  ctx.fill();
  // Cap
  ctx.fillStyle = '#292524';
  ctx.beginPath();
  ctx.moveTo(x - 5, y - 3);
  ctx.lineTo(x, y - 6.5);
  ctx.lineTo(x + 5, y - 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function registerCanvasTexture(
  textures: Phaser.Textures.TextureManager,
  key: string,
  canvas: HTMLCanvasElement,
  linearFilter = true
): void {
  if (textures.exists(key)) return;
  const tex = textures.addCanvas(key, canvas);
  if (tex && linearFilter) {
    tex.setFilter(0 as Phaser.Textures.FilterMode);
  }
}

/* ============================================================================
 * 1. CHICKEN COOP (3×3 true 2:1 isometric farmhouse coop + cozy straw run)
 * ========================================================================== */
function createChickenCoopCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 280;
  c.height = 210;
  const ctx = c.getContext('2d')!;
  const iso = makeIso(140, 146, 28);

  // Soft natural meadow transition & directional morning cast shadow (bottom-right)
  drawFeatheredGroundPatch(ctx, 152, 150, 108, 42, 'rgba(22, 18, 12, 0.28)', 'rgba(22, 18, 12, 0.08)', 0.08);
  // Subtle blended soil/straw floor inside the attached chicken run (u: -0.05..1.45, v: -1.1..1.25)
  const runCenter = iso(0.68, 0.08, 0);
  drawFeatheredGroundPatch(ctx, runCenter.x, runCenter.y + 4, 72, 34, 'rgba(154, 126, 82, 0.72)', 'rgba(138, 114, 74, 0.28)', -0.06);
  drawFeatheredGroundPatch(ctx, runCenter.x + 8, runCenter.y + 6, 40, 18, 'rgba(218, 184, 106, 0.56)', 'rgba(218, 184, 106, 0.08)', 0.14);

  // Scattered golden straw wisps inside run
  ctx.strokeStyle = '#d9b86c';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 20; i++) {
    const p = iso(0.15 + ((i * 0.31) % 1.15), -0.85 + ((i * 0.43) % 1.65), 0);
    ctx.beginPath();
    ctx.moveTo(p.x - 3, p.y);
    ctx.lineTo(p.x + 3.5, p.y + (i % 2 === 0 ? 1.5 : -1.2));
    ctx.stroke();
  }

  // Back wire-mesh run fence
  drawWirePanel(ctx, iso, -0.05, -1.15, 1.38, -1.15, 2, 24);
  drawWirePanel(ctx, iso, 1.38, -1.15, 1.38, 1.05, 2, 24);
  drawTimberRail(ctx, iso, -0.05, -1.15, 1.38, -1.15, 24, 3.2);
  drawTimberRail(ctx, iso, -0.05, -1.15, 1.38, -1.15, 4, 2.8);
  drawTimberRail(ctx, iso, 1.38, -1.15, 1.38, 1.05, 24, 3.2);
  drawTimberRail(ctx, iso, 1.38, -1.15, 1.38, 1.05, 4, 2.8);
  drawTimberPost(ctx, iso, 1.38, -1.15, 29, 0.065);
  drawTimberPost(ctx, iso, 0.68, -1.15, 28, 0.06);

  // Small brass poultry feeder dish inside the run
  const dish = iso(0.85, -0.1, 0);
  ctx.fillStyle = 'rgba(20,14,10,0.28)';
  ctx.beginPath();
  ctx.ellipse(dish.x + 1, dish.y + 2, 10, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9ca3af';
  ctx.beginPath();
  ctx.ellipse(dish.x, dish.y, 9, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d99b3d';
  ctx.beginPath();
  ctx.ellipse(dish.x, dish.y - 1.5, 6.2, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.moveTo(dish.x - 4, dish.y - 1.5);
  ctx.lineTo(dish.x - 2.5, dish.y - 9);
  ctx.lineTo(dish.x + 2.5, dish.y - 9);
  ctx.lineTo(dish.x + 4, dish.y - 1.5);
  ctx.closePath();
  ctx.fill();

  // Coop house footprint (u: -1.35..0.05, v: -1.15..0.95)
  const u0 = -1.32, u1 = 0.02, v0 = -1.08, v1 = 0.92;
  const plinthH = 8;
  const wallH = 54;
  const peakZ = 82;

  // River-stone foundation piers underneath raised wooden floor
  for (const [pu, pv] of [[u0 + 0.08, v1 - 0.08], [u1 - 0.08, v1 - 0.08], [u1 - 0.08, v0 + 0.08], [u0 + 0.08, v0 + 0.08]]) {
    const sp = iso(pu, pv, 0);
    ctx.fillStyle = '#5c5852';
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y + 1, 10, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b857c';
    ctx.beginPath();
    ctx.ellipse(sp.x - 1, sp.y - 1.2, 7.5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Under-coop soft crawlspace shadow
  tracePoly(ctx, [iso(u0, v0, 0), iso(u1, v0, 0), iso(u1, v1, 0), iso(u0, v1, 0)]);
  ctx.fillStyle = 'rgba(20, 14, 10, 0.42)';
  ctx.fill();

  // Left sunlit timber wall (v = v1, u: u0..u1)
  const wlGrad = ctx.createLinearGradient(iso(u0, v1, wallH).x, iso(u0, v1, wallH).y, iso(u1, v1, 0).x, iso(u1, v1, 0).y);
  wlGrad.addColorStop(0, '#c08b58');
  wlGrad.addColorStop(0.55, '#a47040');
  wlGrad.addColorStop(1, '#845730');
  drawQuad(ctx, iso(u0, v1, plinthH), iso(u1, v1, plinthH), iso(u1, v1, wallH), iso(u0, v1, wallH), wlGrad, '#4a2e16', 0.9);
  // Horizontal clapboard grooves
  ctx.strokeStyle = 'rgba(58, 34, 15, 0.34)';
  ctx.lineWidth = 1.05;
  for (let i = 1; i <= 5; i++) {
    const z = plinthH + ((wallH - plinthH) * i) / 6;
    const a = iso(u0 + 0.02, v1, z);
    const b = iso(u1 - 0.02, v1, z);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Right shaded gable wall facing the run (u = u1, v: v0..v1)
  const wrGrad = ctx.createLinearGradient(iso(u1, v0, peakZ).x, iso(u1, v0, peakZ).y, iso(u1, v1, 0).x, iso(u1, v1, 0).y);
  wrGrad.addColorStop(0, '#855834');
  wrGrad.addColorStop(1, '#5e3c21');
  const vMid = (v0 + v1) * 0.5;
  tracePoly(ctx, [iso(u1, v0, plinthH), iso(u1, v1, plinthH), iso(u1, v1, wallH), iso(u1, vMid, peakZ), iso(u1, v0, wallH)]);
  ctx.fillStyle = wrGrad;
  ctx.fill();
  ctx.strokeStyle = '#3b2412';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Vertical board seams on right wall
  ctx.strokeStyle = 'rgba(34, 19, 9, 0.32)';
  ctx.lineWidth = 0.95;
  for (let f = 0.16; f < 0.9; f += 0.16) {
    const vv = v0 + (v1 - v0) * f;
    const topZ = wallH + (1 - Math.abs(f - 0.5) * 2) * (peakZ - wallH);
    const pB = iso(u1, vv, plinthH);
    const pT = iso(u1, vv, topZ);
    ctx.beginPath();
    ctx.moveTo(pB.x, pB.y);
    ctx.lineTo(pT.x, pT.y);
    ctx.stroke();
  }

  // Timber corner trim posts (cream-stained farmhouse detail)
  for (const [cu, cv] of [[u0, v1], [u1, v1], [u1, v0]]) {
    const a = iso(cu, cv, plinthH);
    const b = iso(cu, cv, wallH);
    ctx.strokeStyle = '#e7d5b7';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Protruding left nesting box with hinged roof flap & golden straw edge
  const nb = { uA: u0 + 0.18, uB: u0 + 0.88, vOut: v1 + 0.34 };
  drawQuad(ctx, iso(nb.uA, nb.vOut, plinthH + 4), iso(nb.uB, nb.vOut, plinthH + 4), iso(nb.uB, nb.vOut, plinthH + 22), iso(nb.uA, nb.vOut, plinthH + 22), '#9a683a', '#4a2d15', 0.85);
  drawQuad(ctx, iso(nb.uB, v1, plinthH + 4), iso(nb.uB, nb.vOut, plinthH + 4), iso(nb.uB, nb.vOut, plinthH + 22), iso(nb.uB, v1, plinthH + 22), '#6b4526', '#3d2410', 0.85);
  drawQuad(ctx, iso(nb.uA - 0.04, nb.vOut + 0.06, plinthH + 22), iso(nb.uB + 0.05, nb.vOut + 0.06, plinthH + 22), iso(nb.uB + 0.05, v1, plinthH + 31), iso(nb.uA - 0.04, v1, plinthH + 31), '#9e4731', '#451a10', 0.85);
  // Subtle straw peeking out of side nesting box seam
  ctx.strokeStyle = '#f0cf78';
  ctx.lineWidth = 1.4;
  const stL = iso(nb.uA + 0.1, nb.vOut + 0.02, plinthH + 21);
  const stR = iso(nb.uB - 0.1, nb.vOut + 0.02, plinthH + 21);
  ctx.beginPath();
  ctx.moveTo(stL.x, stL.y);
  ctx.lineTo(stR.x, stR.y);
  ctx.stroke();

  // Warm farmhouse window on front sunlit wall (with warm amber glow & cream mullions)
  const wU0 = -0.34, wU1 = -0.08;
  drawQuad(ctx, iso(wU0, v1, 24), iso(wU1, v1, 24), iso(wU1, v1, 42), iso(wU0, v1, 42), '#2e1f14', '#e7d5b7', 2.4);
  drawQuad(ctx, iso(wU0 + 0.03, v1, 26), iso(wU1 - 0.03, v1, 26), iso(wU1 - 0.03, v1, 40), iso(wU0 + 0.03, v1, 40), 'rgba(248, 204, 108, 0.72)');
  const wm1 = iso((wU0 + wU1) * 0.5, v1, 25);
  const wm2 = iso((wU0 + wU1) * 0.5, v1, 41);
  ctx.strokeStyle = '#e7d5b7';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(wm1.x, wm1.y);
  ctx.lineTo(wm2.x, wm2.y);
  ctx.stroke();

  // Cozy dark arched chicken pop-hole doorway + cleated wooden ramp into the run
  const dV0 = -0.26, dV1 = 0.24;
  tracePoly(ctx, [
    iso(u1, dV0, plinthH),
    iso(u1, dV1, plinthH),
    iso(u1, dV1, plinthH + 20),
    iso(u1, (dV0 + dV1) * 0.5, plinthH + 29),
    iso(u1, dV0, plinthH + 20),
  ]);
  ctx.fillStyle = '#20150d';
  ctx.fill();
  ctx.strokeStyle = '#e7d5b7';
  ctx.lineWidth = 2.1;
  ctx.stroke();

  // Wooden ramp leading from pop-hole right onto run straw
  drawQuad(ctx, iso(u1, -0.2, plinthH + 2), iso(u1, 0.2, plinthH + 2), iso(u1 + 0.62, 0.26, 0), iso(u1 + 0.62, -0.14, 0), '#b48250', '#5a3a1e', 0.9);
  ctx.strokeStyle = '#623d1e';
  ctx.lineWidth = 1.4;
  for (let i = 1; i <= 4; i++) {
    const f = i / 5;
    const ra = iso(u1 + f * 0.62, -0.18 + f * 0.04, (1 - f) * (plinthH + 2));
    const rb = iso(u1 + f * 0.62, 0.2 + f * 0.04, (1 - f) * (plinthH + 2));
    ctx.beginPath();
    ctx.moveTo(ra.x, ra.y);
    ctx.lineTo(rb.x, rb.y);
    ctx.stroke();
  }

  // Ventilation slat louver high in the right gable peak
  drawQuad(ctx, iso(u1, -0.2, 60), iso(u1, 0.2, 60), iso(u1, 0.2, 70), iso(u1, -0.2, 70), '#2b1b11', '#e7d5b7', 1.6);

  // Layered weathered cedar-terracotta shingled pitched roof (true 2:1 overhang)
  const overU = 0.22, overV = 0.22;
  // Back slope (shaded)
  const bkE0 = iso(u0 - overU, v0 - overV, wallH - 5);
  const bkE1 = iso(u1 + overU, v0 - overV, wallH - 5);
  const rR1 = iso(u1 + overU, vMid, peakZ + 5);
  const rR0 = iso(u0 - overU, vMid, peakZ + 5);
  drawQuad(ctx, bkE0, bkE1, rR1, rR0, '#743222', '#3b160e', 1);

  // Front sunlit slope
  const frE0 = iso(u0 - overU, v1 + overV, wallH - 5);
  const frE1 = iso(u1 + overU, v1 + overV, wallH - 5);
  const rfGrad = ctx.createLinearGradient(rR0.x, rR0.y, frE1.x, frE1.y);
  rfGrad.addColorStop(0, '#c76243');
  rfGrad.addColorStop(0.55, '#a84d33');
  rfGrad.addColorStop(1, '#843924');
  drawQuad(ctx, frE0, frE1, rR1, rR0, rfGrad, '#3e180f', 1.05);
  drawShingleCourses(ctx, frE0, frE1, rR1, rR0, 6, 7);

  // Crisp bargeboard cream gable trim + timber ridge cap
  ctx.strokeStyle = '#efe2c7';
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(frE1.x, frE1.y);
  ctx.lineTo(rR1.x, rR1.y);
  ctx.lineTo(bkE1.x, bkE1.y);
  ctx.stroke();

  ctx.strokeStyle = '#dfa87a';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(rR0.x, rR0.y);
  ctx.lineTo(rR1.x, rR1.y);
  ctx.stroke();

  // Front run wire fence & gate (layered cleanly in front)
  drawWirePanel(ctx, iso, 0.02, 1.05, 1.38, 1.05, 2, 24);
  drawTimberRail(ctx, iso, 0.02, 1.05, 1.38, 1.05, 24, 3.3);
  drawTimberRail(ctx, iso, 0.02, 1.05, 1.38, 1.05, 4, 2.8);
  drawTimberPost(ctx, iso, 0.04, 1.05, 29, 0.065);
  drawTimberPost(ctx, iso, 0.72, 1.05, 28, 0.06);
  drawTimberPost(ctx, iso, 1.38, 1.05, 30, 0.07);

  // Natural grass tufts around footings & outer fence corners
  const tufts: Array<[number, number, number]> = [
    [u0 - 0.12, v1 + 0.15, 0.9],
    [u1 - 0.05, v1 + 0.25, 0.85],
    [1.46, 1.05, 0.95],
    [1.44, -0.95, 0.8],
  ];
  for (const [tu, tv, sc] of tufts) {
    const tp = iso(tu, tv, 0);
    drawGrassTuft(ctx, tp.x, tp.y + 2, sc);
  }

  return c;
}

/* ============================================================================
 * 2. COW BARN (5×4 true 2:1 isometric gambrel timber barn + stone plinth + loft)
 * ========================================================================== */
function createCowBarnCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 380;
  c.height = 270;
  const ctx = c.getContext('2d')!;
  const iso = makeIso(190, 184, 29);

  // Directional morning sunlight cast shadow extending bottom-right (zero muddy oval blob)
  tracePoly(ctx, [iso(-2.0, 1.65, 0), iso(2.15, 1.65, 0), iso(2.55, -1.35, 0), iso(-1.45, -1.75, 0)]);
  ctx.fillStyle = 'rgba(18, 14, 10, 0.24)';
  ctx.fill();
  drawFeatheredGroundPatch(ctx, 196, 190, 152, 58, 'rgba(18, 14, 10, 0.22)', 'rgba(18, 14, 10, 0.04)', 0.05);

  // Subtle blended worn earth entry apron right in front of wide double barn doors
  const apron = iso(-0.08, 1.92, 0);
  drawFeatheredGroundPatch(ctx, apron.x, apron.y + 2, 62, 24, 'rgba(146, 118, 82, 0.62)', 'rgba(146, 118, 82, 0.14)', -0.35);

  // Footprint (u: -2.0..1.85, v: -1.45..1.45)
  const u0 = -1.98, u1 = 1.88, v0 = -1.42, v1 = 1.42;
  const uMid = (u0 + u1) * 0.5;
  const plinthH = 12;
  const eaveZ = 66;
  const knuckleZ = 104;
  const ridgeZ = 124;

  // Hand-laid fieldstone plinth foundation
  drawQuad(ctx, iso(u0, v1, 0), iso(u1, v1, 0), iso(u1, v1, plinthH), iso(u0, v1, plinthH), '#8a8378', '#44403c', 1);
  drawQuad(ctx, iso(u1, v0, 0), iso(u1, v1, 0), iso(u1, v1, plinthH), iso(u1, v0, plinthH), '#635d55', '#3a3631', 1);
  // Subtle masonry mortar lines on plinth
  ctx.strokeStyle = 'rgba(38, 34, 30, 0.42)';
  ctx.lineWidth = 0.9;
  for (let u = u0 + 0.45; u < u1; u += 0.48) {
    const a = iso(u, v1, 0);
    const b = iso(u, v1, plinthH);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Sunlit front-left barn side wall (v = v1, u: u0..u1) — weathered warm barn cedar-red
  const wlGrad = ctx.createLinearGradient(iso(u0, v1, eaveZ).x, iso(u0, v1, eaveZ).y, iso(u1, v1, 0).x, iso(u1, v1, 0).y);
  wlGrad.addColorStop(0, '#a34836');
  wlGrad.addColorStop(0.5, '#89392a');
  wlGrad.addColorStop(1, '#6b2b20');
  drawQuad(ctx, iso(u0, v1, plinthH), iso(u1, v1, plinthH), iso(u1, v1, eaveZ), iso(u0, v1, eaveZ), wlGrad, '#3c150f', 1);
  // Vertical board-and-batten timber siding seams
  ctx.strokeStyle = 'rgba(42, 14, 10, 0.34)';
  ctx.lineWidth = 1.05;
  for (let u = u0 + 0.25; u < u1; u += 0.26) {
    const a = iso(u, v1, plinthH + 1);
    const b = iso(u, v1, eaveZ - 1);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Shaded right gambrel gable wall (u = u1, v: v0..v1)
  const vMid = (v0 + v1) * 0.5;
  const vKnL = v1 - 0.62;
  const vKnR = v0 + 0.62;
  const wrGrad = ctx.createLinearGradient(iso(u1, v0, ridgeZ).x, iso(u1, v0, ridgeZ).y, iso(u1, v1, 0).x, iso(u1, v1, 0).y);
  wrGrad.addColorStop(0, '#783226');
  wrGrad.addColorStop(1, '#4d1e17');
  tracePoly(ctx, [
    iso(u1, v0, plinthH),
    iso(u1, v1, plinthH),
    iso(u1, v1, eaveZ),
    iso(u1, vKnL, knuckleZ),
    iso(u1, vMid, ridgeZ),
    iso(u1, vKnR, knuckleZ),
    iso(u1, v0, eaveZ),
  ]);
  ctx.fillStyle = wrGrad;
  ctx.fill();
  ctx.strokeStyle = '#33120d';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Vertical battens on right gable wall
  ctx.strokeStyle = 'rgba(28, 10, 7, 0.32)';
  ctx.lineWidth = 0.95;
  for (let i = 1; i <= 9; i++) {
    const f = i / 10;
    const vv = v0 + (v1 - v0) * f;
    let tz = eaveZ;
    if (vv >= vKnR && vv <= vMid) tz = knuckleZ + ((vv - vKnR) / (vMid - vKnR)) * (ridgeZ - knuckleZ);
    else if (vv > vMid && vv <= vKnL) tz = knuckleZ + ((vKnL - vv) / (vKnL - vMid)) * (ridgeZ - knuckleZ);
    else if (vv < vKnR) tz = eaveZ + ((vv - v0) / (vKnR - v0)) * (knuckleZ - eaveZ);
    else tz = eaveZ + ((v1 - vv) / (v1 - vKnL)) * (knuckleZ - eaveZ);
    const a = iso(u1, vv, plinthH);
    const b = iso(u1, vv, tz - 2);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Wide open double barn doorway on the sunlit front wall (centered at u ~ -0.05)
  const dU0 = -0.68, dU1 = 0.58;
  drawQuad(ctx, iso(dU0, v1, 2), iso(dU1, v1, 2), iso(dU1, v1, 50), iso(dU0, v1, 50), '#1f140d');
  // Warm straw & timber interior floor peek
  tracePoly(ctx, [iso(dU0 + 0.08, v1, 3), iso(dU1 - 0.08, v1, 3), iso(dU1 - 0.22, v1 - 0.32, 6), iso(dU0 + 0.22, v1 - 0.32, 6)]);
  ctx.fillStyle = 'rgba(186, 144, 72, 0.55)';
  ctx.fill();
  // Cream timber door frame
  ctx.strokeStyle = '#efe2c7';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(iso(dU0, v1, 2).x, iso(dU0, v1, 2).y);
  ctx.lineTo(iso(dU0, v1, 50).x, iso(dU0, v1, 50).y);
  ctx.lineTo(iso(dU1, v1, 50).x, iso(dU1, v1, 50).y);
  ctx.lineTo(iso(dU1, v1, 2).x, iso(dU1, v1, 2).y);
  ctx.stroke();

  // Swung-open cross-braced double doors on left & right of doorway
  for (const [a0, a1] of [[dU0 - 0.5, dU0], [dU1, dU1 + 0.5]]) {
    drawQuad(ctx, iso(a0, v1 + 0.04, 2), iso(a1, v1 + 0.04, 2), iso(a1, v1 + 0.04, 49), iso(a0, v1 + 0.04, 49), '#8f3c2d', '#efe2c7', 2);
    ctx.strokeStyle = '#efe2c7';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(iso(a0, v1 + 0.04, 2).x, iso(a0, v1 + 0.04, 2).y);
    ctx.lineTo(iso(a1, v1 + 0.04, 49).x, iso(a1, v1 + 0.04, 49).y);
    ctx.moveTo(iso(a1, v1 + 0.04, 2).x, iso(a1, v1 + 0.04, 2).y);
    ctx.lineTo(iso(a0, v1 + 0.04, 49).x, iso(a0, v1 + 0.04, 49).y);
    ctx.stroke();
  }

  // Front side sash windows (flanking the doorway)
  for (const wu of [-1.52, 1.32]) {
    drawQuad(ctx, iso(wu, v1, 26), iso(wu + 0.34, v1, 26), iso(wu + 0.34, v1, 46), iso(wu, v1, 46), '#291c13', '#efe2c7', 2.2);
    drawQuad(ctx, iso(wu + 0.04, v1, 28), iso(wu + 0.3, v1, 28), iso(wu + 0.3, v1, 44), iso(wu + 0.04, v1, 44), 'rgba(245, 206, 122, 0.56)');
    const mx1 = iso(wu + 0.17, v1, 26), mx2 = iso(wu + 0.17, v1, 46);
    const my1 = iso(wu, v1, 36), my2 = iso(wu + 0.34, v1, 36);
    ctx.strokeStyle = '#efe2c7';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(mx1.x, mx1.y); ctx.lineTo(mx2.x, mx2.y);
    ctx.moveTo(my1.x, my1.y); ctx.lineTo(my2.x, my2.y);
    ctx.stroke();
  }

  // Right gable hayloft double shutter door + lower ventilation louvers
  drawQuad(ctx, iso(u1, -0.34, 68), iso(u1, 0.34, 68), iso(u1, 0.34, 96), iso(u1, -0.34, 96), '#21150e', '#efe2c7', 2.4);
  // Warm hay glow inside hayloft
  drawQuad(ctx, iso(u1, -0.24, 69), iso(u1, 0.24, 69), iso(u1, 0.24, 79), iso(u1, -0.24, 79), 'rgba(218, 174, 84, 0.62)');
  // Right lower multi-pane window
  drawQuad(ctx, iso(u1, -0.78, 28), iso(u1, -0.32, 28), iso(u1, -0.32, 48), iso(u1, -0.78, 48), '#231710', '#efe2c7', 2);
  drawQuad(ctx, iso(u1, 0.32, 28), iso(u1, 0.78, 28), iso(u1, 0.78, 48), iso(u1, 0.32, 48), '#231710', '#efe2c7', 2);

  // Cream vertical corner trim posts
  for (const [cu, cv] of [[u0, v1], [u1, v1], [u1, v0]]) {
    const a = iso(cu, cv, plinthH);
    const b = iso(cu, cv, eaveZ);
    ctx.strokeStyle = '#efe2c7';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Gambrel dual-slope slate-brown shingled roof with true 2:1 overhang
  const ovU = 0.24, ovV = 0.22;
  // Back upper & lower slopes (hidden mostly behind ridge, subtle trim)
  const rR0 = iso(u0 - ovU, vMid, ridgeZ + 3);
  const rR1 = iso(u1 + ovU, vMid, ridgeZ + 3);
  const bkK0 = iso(u0 - ovU, vKnR, knuckleZ);
  const bkK1 = iso(u1 + ovU, vKnR, knuckleZ);
  drawQuad(ctx, bkK0, bkK1, rR1, rR0, '#443a33', '#231d18', 1);

  // Front upper slope (sunlit slate-cedar)
  const frK0 = iso(u0 - ovU, vKnL, knuckleZ);
  const frK1 = iso(u1 + ovU, vKnL, knuckleZ);
  const upGrad = ctx.createLinearGradient(rR0.x, rR0.y, frK1.x, frK1.y);
  upGrad.addColorStop(0, '#726255');
  upGrad.addColorStop(1, '#54463b');
  drawQuad(ctx, frK0, frK1, rR1, rR0, upGrad, '#28201a', 1);
  drawShingleCourses(ctx, frK0, frK1, rR1, rR0, 4, 10, 'rgba(25,18,14,0.34)', 'rgba(255,238,210,0.14)');

  // Front lower steep gambrel slope
  const frE0 = iso(u0 - ovU, v1 + ovV, eaveZ - 4);
  const frE1 = iso(u1 + ovU, v1 + ovV, eaveZ - 4);
  const loGrad = ctx.createLinearGradient(frK0.x, frK0.y, frE1.x, frE1.y);
  loGrad.addColorStop(0, '#5a4b40');
  loGrad.addColorStop(1, '#3d322b');
  drawQuad(ctx, frE0, frE1, frK1, frK0, loGrad, '#221a15', 1.1);
  drawShingleCourses(ctx, frE0, frE1, frK1, frK0, 5, 10, 'rgba(18,12,9,0.36)', 'rgba(255,235,205,0.10)');

  // Cream front gable bargeboard fascia along the gambrel curve
  ctx.strokeStyle = '#f3e7cf';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(frE1.x, frE1.y);
  ctx.lineTo(frK1.x, frK1.y);
  ctx.lineTo(rR1.x, rR1.y);
  ctx.lineTo(bkK1.x, bkK1.y);
  ctx.lineTo(iso(u1 + ovU, v0 - ovV, eaveZ - 4).x, iso(u1 + ovU, v0 - ovV, eaveZ - 4).y);
  ctx.stroke();

  // Ridge cap beam highlight
  ctx.strokeStyle = '#a39282';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(rR0.x, rR0.y);
  ctx.lineTo(rR1.x, rR1.y);
  ctx.stroke();

  // Small hay-hoist beam jutting from right gable peak
  const hb0 = iso(u1, vMid, ridgeZ - 6);
  const hb1 = iso(u1 + 0.42, vMid, ridgeZ - 6);
  ctx.strokeStyle = '#efe2c7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hb0.x, hb0.y);
  ctx.lineTo(hb1.x, hb1.y);
  ctx.stroke();

  // Classic rooftop timber cupola ventilator
  const cu0 = uMid - 0.34, cu1 = uMid + 0.34, cv0 = vMid - 0.28, cv1 = vMid + 0.28;
  drawQuad(ctx, iso(cu0, cv1, ridgeZ - 2), iso(cu1, cv1, ridgeZ - 2), iso(cu1, cv1, ridgeZ + 17), iso(cu0, cv1, ridgeZ + 17), '#f3e7cf', '#44403c', 0.9);
  drawQuad(ctx, iso(cu1, cv0, ridgeZ - 2), iso(cu1, cv1, ridgeZ - 2), iso(cu1, cv1, ridgeZ + 17), iso(cu1, cv0, ridgeZ + 17), '#d5c6ac', '#44403c', 0.9);
  // Dark louvers on cupola
  drawQuad(ctx, iso(cu0 + 0.14, cv1, ridgeZ + 3), iso(cu1 - 0.14, cv1, ridgeZ + 3), iso(cu1 - 0.14, cv1, ridgeZ + 13), iso(cu0 + 0.14, cv1, ridgeZ + 13), '#29211b');
  // Cupola pyramidal cap
  const cPeak = iso(uMid, vMid, ridgeZ + 30);
  tracePoly(ctx, [iso(cu0 - 0.1, cv1 + 0.1, ridgeZ + 16), iso(cu1 + 0.1, cv1 + 0.1, ridgeZ + 16), cPeak]);
  ctx.fillStyle = '#5c4d42';
  ctx.fill();
  tracePoly(ctx, [iso(cu1 + 0.1, cv1 + 0.1, ridgeZ + 16), iso(cu1 + 0.1, cv0 - 0.1, ridgeZ + 16), cPeak]);
  ctx.fillStyle = '#3d322a';
  ctx.fill();

  // Warm entrance lantern hanging over barn doorway
  const lPos = iso(dU1 + 0.08, v1 + 0.05, 49);
  drawHangingLantern(ctx, lPos.x, lPos.y);

  // Cozy golden hay bale tucked beside front-left corner of barn
  const balePos = iso(u0 + 0.35, v1 + 0.34, 0);
  drawHayBaleAt(ctx, balePos.x, balePos.y, 0.92);

  // Natural grass tufts grounding plinth corners
  for (const [tu, tv, sc] of [[u0 - 0.06, v1 + 0.16, 1], [u1 + 0.06, v1 + 0.1, 0.95], [u1 + 0.12, v0 + 0.5, 0.85]] as const) {
    const tp = iso(tu, tv, 0);
    drawGrassTuft(ctx, tp.x, tp.y + 1, sc);
  }

  return c;
}

/* ============================================================================
 * 3. PIG PEN (4×3 true 2:1 isometric split-rail enclosure, shelter, trough, mud)
 * ========================================================================== */
function createPigPenCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 310;
  c.height = 210;
  const ctx = c.getContext('2d')!;
  const iso = makeIso(155, 142, 29);

  // Organic blended earth/meadow floor (ZERO hard rectangular box edge!)
  drawFeatheredGroundPatch(ctx, 157, 146, 118, 48, 'rgba(128, 98, 66, 0.72)', 'rgba(122, 96, 66, 0.24)', 0.03);
  // Subtle mud wallow hollow on east half with wet sky reflection glint
  const mud = iso(0.68, -0.05, 0);
  drawFeatheredGroundPatch(ctx, mud.x, mud.y, 38, 17, 'rgba(72, 48, 30, 0.88)', 'rgba(96, 68, 44, 0.38)', -0.08);
  ctx.fillStyle = 'rgba(196, 180, 158, 0.26)';
  ctx.beginPath();
  ctx.ellipse(mud.x - 6, mud.y - 2, 13, 4.4, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Golden straw resting bedding tucked beneath shelter roof on west corner
  const straw = iso(-0.85, -0.35, 0);
  drawFeatheredGroundPatch(ctx, straw.x, straw.y + 2, 46, 21, 'rgba(218, 182, 96, 0.86)', 'rgba(196, 158, 72, 0.28)', 0.08);

  const u0 = -1.52, u1 = 1.52, v0 = -1.08, v1 = 1.08;

  // Back split-rail cedar fence
  drawTimberRail(ctx, iso, u0, v0, u1, v0, 22, 4);
  drawTimberRail(ctx, iso, u0, v0, u1, v0, 12, 3.8);
  drawTimberRail(ctx, iso, u1, v0, u1, v1, 22, 4);
  drawTimberRail(ctx, iso, u1, v0, u1, v1, 12, 3.8);
  drawTimberPost(ctx, iso, u0, v0, 28, 0.075);
  drawTimberPost(ctx, iso, -0.5, v0, 27, 0.07);
  drawTimberPost(ctx, iso, 0.5, v0, 27, 0.07);
  drawTimberPost(ctx, iso, u1, v0, 28, 0.075);
  drawTimberPost(ctx, iso, u1, 0, 27, 0.07);

  // Sloped cedar-shingled lean-to shelter over west back corner
  const su0 = u0 - 0.06, su1 = -0.15, sv0 = v0 - 0.06, sv1 = 0.24;
  // Solid plank back wall & left windbreak wall
  drawQuad(ctx, iso(su0, sv0, 0), iso(su1, sv0, 0), iso(su1, sv0, 46), iso(su0, sv0, 46), '#6b4528', '#3a2210', 0.9);
  drawQuad(ctx, iso(su0, sv0, 0), iso(su0, sv1, 0), iso(su0, sv1, 34), iso(su0, sv0, 46), '#8d5e37', '#3f2511', 0.9);
  // Subtle horizontal plank seams
  ctx.strokeStyle = 'rgba(42, 24, 12, 0.34)';
  ctx.lineWidth = 1;
  for (let z = 9; z < 44; z += 9) {
    const a = iso(su0, sv0, z), b = iso(su1, sv0, z);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Shelter front support corner post
  drawTimberPost(ctx, iso, su1 - 0.04, sv1 - 0.04, 34, 0.075);

  // Lean-to shingled pitched roof sloping smoothly forward toward the pen yard
  const rf0 = iso(su0 - 0.14, sv1 + 0.18, 30);
  const rf1 = iso(su1 + 0.14, sv1 + 0.18, 30);
  const rf2 = iso(su1 + 0.14, sv0 - 0.16, 52);
  const rf3 = iso(su0 - 0.14, sv0 - 0.16, 52);
  const srGrad = ctx.createLinearGradient(rf3.x, rf3.y, rf1.x, rf1.y);
  srGrad.addColorStop(0, '#a66d3e');
  srGrad.addColorStop(0.55, '#86542e');
  srGrad.addColorStop(1, '#633c1e');
  drawQuad(ctx, rf0, rf1, rf2, rf3, srGrad, '#381f0d', 1);
  drawShingleCourses(ctx, rf0, rf1, rf2, rf3, 4, 6, 'rgba(34,18,8,0.34)', 'rgba(255,232,195,0.14)');
  // Ridge edge highlight
  ctx.strokeStyle = '#d3a271';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(rf3.x, rf3.y); ctx.lineTo(rf2.x, rf2.y); ctx.stroke();

  // Slatted wooden feeding trough filled with mash & sheen
  const tr = iso(-0.08, 0.42, 0);
  ctx.fillStyle = 'rgba(20,14,10,0.30)';
  ctx.beginPath();
  ctx.ellipse(tr.x + 1, tr.y + 4, 21, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  drawQuad(ctx, iso(-0.52, 0.56, 0), iso(0.32, 0.56, 0), iso(0.32, 0.56, 11), iso(-0.52, 0.56, 11), '#8c5e35', '#3e2511', 0.9);
  drawQuad(ctx, iso(0.32, 0.28, 0), iso(0.32, 0.56, 0), iso(0.32, 0.56, 11), iso(0.32, 0.28, 11), '#633e20', '#38200d', 0.9);
  drawQuad(ctx, iso(-0.52, 0.28, 11), iso(0.32, 0.28, 11), iso(0.32, 0.56, 11), iso(-0.52, 0.56, 11), '#a97a4b', '#3e2511', 0.9);
  drawQuad(ctx, iso(-0.46, 0.33, 11.2), iso(0.26, 0.33, 11.2), iso(0.26, 0.51, 11.2), iso(-0.46, 0.51, 11.2), '#d6a45b');

  // Front split-rail fence leaving a wide open entrance gap around u = 0.05..0.95
  drawTimberRail(ctx, iso, u0, v0, u0, v1, 22, 4);
  drawTimberRail(ctx, iso, u0, v0, u0, v1, 12, 3.8);
  drawTimberRail(ctx, iso, u0, v1, 0.0, v1, 22, 4.1);
  drawTimberRail(ctx, iso, u0, v1, 0.0, v1, 12, 3.9);
  drawTimberRail(ctx, iso, 0.95, v1, u1, v1, 22, 4.1);
  drawTimberRail(ctx, iso, 0.95, v1, u1, v1, 12, 3.9);
  drawTimberPost(ctx, iso, u0, v1, 28, 0.075);
  drawTimberPost(ctx, iso, -0.72, v1, 27, 0.07);
  drawTimberPost(ctx, iso, 0.0, v1, 30, 0.08);
  drawTimberPost(ctx, iso, 0.95, v1, 30, 0.08);
  drawTimberPost(ctx, iso, u1, v1, 28, 0.075);

  // Subtle grass tufts hugging outer fence line
  for (const [tu, tv, sc] of [[u0 - 0.1, v1 + 0.12, 1], [u1 + 0.12, v1 + 0.05, 0.95], [u1 + 0.15, v0 + 0.35, 0.88], [0.02, v1 + 0.14, 0.82]] as const) {
    const tp = iso(tu, tv, 0);
    drawGrassTuft(ctx, tp.x, tp.y + 1, sc);
  }

  return c;
}

/* ============================================================================
 * 4. CENTRAL LIVESTOCK MARKET PAVILION, STALLS & PROPS (Step 92)
 * ========================================================================== */
function createMarketPavilionCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 250;
  c.height = 190;
  const ctx = c.getContext('2d')!;
  const iso = makeIso(125, 134, 28);

  // Feathered courtyard dirt/flagstone pad & morning shadow
  drawFeatheredGroundPatch(ctx, 129, 138, 92, 38, 'rgba(148, 124, 92, 0.68)', 'rgba(148, 124, 92, 0.16)', 0.02);
  drawFeatheredGroundPatch(ctx, 134, 140, 74, 28, 'rgba(18, 14, 9, 0.24)', 'rgba(18, 14, 9, 0.03)', 0.04);

  const u0 = -1.2, u1 = 1.2, v0 = -0.85, v1 = 0.72;
  // Back timber posts & cross-rails
  drawTimberPost(ctx, iso, u0, v0, 62, 0.09, '#4c3019', '#825733');
  drawTimberPost(ctx, iso, u1, v0, 62, 0.09, '#4c3019', '#825733');
  drawTimberRail(ctx, iso, u0, v0, u1, v0, 26, 4.4);
  drawTimberRail(ctx, iso, u0, v0, u1, v0, 58, 4.8);

  // Market supply shelf inside pavilion back
  drawQuad(ctx, iso(-0.85, v0 + 0.08, 0), iso(0.85, v0 + 0.08, 0), iso(0.85, v0 + 0.08, 22), iso(-0.85, v0 + 0.08, 22), '#7d522e', '#3c2411', 0.9);
  drawQuad(ctx, iso(-0.85, v0 + 0.08, 22), iso(0.85, v0 + 0.08, 22), iso(0.85, v0 + 0.34, 22), iso(-0.85, v0 + 0.34, 22), '#b88a58', '#3c2411', 0.9);

  // Front heavy pavilion posts
  drawTimberPost(ctx, iso, u0, v1, 62, 0.095, '#4c3019', '#8a5d36');
  drawTimberPost(ctx, iso, u1, v1, 62, 0.095, '#4c3019', '#8a5d36');

  // Corner timber diagonal knee braces
  ctx.strokeStyle = '#6f4726';
  ctx.lineWidth = 3.2;
  for (const [pu, dir] of [[u0, 1], [u1, -1]] as const) {
    const pLow = iso(pu, v1, 46);
    const pHigh = iso(pu + dir * 0.34, v1, 61);
    ctx.beginPath(); ctx.moveTo(pLow.x, pLow.y); ctx.lineTo(pHigh.x, pHigh.y); ctx.stroke();
  }

  // Grand pitched shingle & navy-slate accented market pavilion roof
  const rMidV = (v0 + v1) * 0.5;
  const rL = iso(u0 - 0.3, rMidV, 96);
  const rR = iso(u1 + 0.3, rMidV, 96);
  const bL = iso(u0 - 0.3, v0 - 0.25, 58);
  const bR = iso(u1 + 0.3, v0 - 0.25, 58);
  const fL = iso(u0 - 0.3, v1 + 0.28, 58);
  const fR = iso(u1 + 0.3, v1 + 0.28, 58);

  drawQuad(ctx, bL, bR, rR, rL, '#3e4f63', '#1e293b', 1);
  const rGrad = ctx.createLinearGradient(rL.x, rL.y, fR.x, fR.y);
  rGrad.addColorStop(0, '#5a7896');
  rGrad.addColorStop(0.55, '#46617c');
  rGrad.addColorStop(1, '#314559');
  drawQuad(ctx, fL, fR, rR, rL, rGrad, '#1e293b', 1.1);
  drawShingleCourses(ctx, fL, fR, rR, rL, 5, 8, 'rgba(15,23,42,0.34)', 'rgba(226,232,240,0.16)');

  // Warm timber fascia & ridge beam
  ctx.strokeStyle = '#d9ad7e';
  ctx.lineWidth = 3.8;
  ctx.beginPath(); ctx.moveTo(rL.x, rL.y); ctx.lineTo(rR.x, rR.y); ctx.stroke();
  ctx.strokeStyle = '#efe2c7';
  ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.moveTo(fL.x, fL.y); ctx.lineTo(fR.x, fR.y); ctx.stroke();

  // Hanging cream wooden market banner on front eave
  const sgL = iso(-0.78, v1 + 0.22, 50);
  const sgR = iso(0.78, v1 + 0.22, 50);
  const sgT = iso(0, v1 + 0.22, 62);
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = '#5c3a1f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sgL.x, sgL.y - 4);
  ctx.lineTo(sgR.x, sgR.y - 4);
  ctx.lineTo(sgR.x, sgR.y + 11);
  ctx.lineTo(sgL.x, sgL.y + 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#451a03';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LIVESTOCK MARKET', sgT.x, sgT.y + 19);

  // Twin glowing hanging lanterns on front pavilion posts
  const lnL = iso(u0 + 0.08, v1 + 0.14, 52);
  const lnR = iso(u1 - 0.08, v1 + 0.14, 52);
  drawHangingLantern(ctx, lnL.x, lnL.y);
  drawHangingLantern(ctx, lnR.x, lnR.y);

  return c;
}

function createMarketStallCanvas(variant: 'pig' | 'chicken'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 176;
  c.height = 148;
  const ctx = c.getContext('2d')!;
  const iso = makeIso(88, 108, 26);

  const roofHi = variant === 'pig' ? '#c26b5c' : '#e09a3c';
  const roofMid = variant === 'pig' ? '#9e4c3f' : '#bd7622';
  const roofLo = variant === 'pig' ? '#7a352b' : '#8e5514';

  // Soft ground shadow & feathered worn earth pad
  drawFeatheredGroundPatch(ctx, 92, 112, 62, 26, 'rgba(146, 120, 86, 0.62)', 'rgba(146, 120, 86, 0.14)', 0.02);
  drawFeatheredGroundPatch(ctx, 95, 113, 46, 19, 'rgba(18, 14, 10, 0.24)', 'rgba(18, 14, 10, 0.03)', 0.04);

  const u0 = -0.85, u1 = 0.85, v0 = -0.62, v1 = 0.56;
  // Back posts & back half-rail
  drawTimberPost(ctx, iso, u0, v0, 56, 0.085);
  drawTimberPost(ctx, iso, u1, v0, 56, 0.085);
  drawTimberRail(ctx, iso, u0, v0, u1, v0, 20, 3.8);

  // Front posts
  drawTimberPost(ctx, iso, u0, v1, 44, 0.085);
  drawTimberPost(ctx, iso, u1, v1, 44, 0.085);

  // Front oak counter table (low & tidy so merchant stands clearly visible behind/beside)
  drawQuad(ctx, iso(-0.75, v1 - 0.18, 0), iso(0.75, v1 - 0.18, 0), iso(0.75, v1 - 0.18, 14), iso(-0.75, v1 - 0.18, 14), '#805532', '#3c2411', 0.9);
  drawQuad(ctx, iso(-0.82, v1 - 0.28, 14), iso(0.82, v1 - 0.28, 14), iso(0.82, v1 - 0.04, 14), iso(-0.82, v1 - 0.04, 14), '#c49664', '#4a2e16', 0.9);

  // Sloped striped timber market awning roof
  const rf0 = iso(u0 - 0.24, v1 + 0.22, 42);
  const rf1 = iso(u1 + 0.24, v1 + 0.22, 42);
  const rf2 = iso(u1 + 0.24, v0 - 0.22, 62);
  const rf3 = iso(u0 - 0.24, v0 - 0.22, 62);
  const grad = ctx.createLinearGradient(rf3.x, rf3.y, rf1.x, rf1.y);
  grad.addColorStop(0, roofHi);
  grad.addColorStop(0.55, roofMid);
  grad.addColorStop(1, roofLo);
  drawQuad(ctx, rf0, rf1, rf2, rf3, grad, '#381e0e', 1);

  // Alternating cream canvas awning stripes
  const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  for (let i = 1; i < 6; i += 2) {
    const t0 = i / 6, t1 = (i + 1) / 6;
    drawQuad(ctx, lerp(rf0, rf1, t0), lerp(rf0, rf1, t1), lerp(rf3, rf2, t1), lerp(rf3, rf2, t0), 'rgba(255, 248, 228, 0.42)');
  }
  // Scalloped front valance drop
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(rf0.x, rf0.y + 1); ctx.lineTo(rf1.x, rf1.y + 1); ctx.stroke();

  // Warm hanging stall lantern
  const lp = iso(variant === 'pig' ? u1 - 0.1 : u0 + 0.1, v1 + 0.12, 39);
  drawHangingLantern(ctx, lp.x, lp.y);

  return c;
}

function createHayBalePropCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 42;
  const ctx = c.getContext('2d')!;
  drawHayBaleAt(ctx, 24, 30, 1.05);
  return c;
}

function createFeedSacksCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 44;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(18,14,10,0.28)';
  ctx.beginPath();
  ctx.ellipse(24, 35, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const drawSack = (x: number, y: number, col: string) => {
    ctx.fillStyle = col;
    ctx.strokeStyle = '#5c4028';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y, 8.5, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d4b483';
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 9);
    ctx.lineTo(x + 4, y - 9);
    ctx.lineTo(x + 5.5, y - 13);
    ctx.lineTo(x - 5.5, y - 13);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x - 4.2, y - 9); ctx.lineTo(x + 4.2, y - 9); ctx.stroke();
  };
  drawSack(18, 25, '#c7a472');
  drawSack(30, 27, '#b58d58');
  return c;
}

function createMilkCansCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 44;
  c.height = 44;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(18,14,10,0.26)';
  ctx.beginPath();
  ctx.ellipse(22, 36, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [x, y, h] of [[16, 34, 16], [28, 35, 14]] as const) {
    const g = ctx.createLinearGradient(x - 6, y, x + 6, y);
    g.addColorStop(0, '#94a3b8');
    g.addColorStop(0.4, '#f1f5f9');
    g.addColorStop(1, '#64748b');
    ctx.fillStyle = g;
    drawRoundedRect(ctx, x - 5.5, y - h, 11, h, 2.5);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    drawRoundedRect(ctx, x - 4, y - h - 4, 8, 4.5, 1.5);
    ctx.fill();
    ctx.stroke();
  }
  return c;
}

function createEggBasketCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 40;
  c.height = 36;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(18,14,10,0.26)';
  ctx.beginPath();
  ctx.ellipse(20, 29, 12, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Basket body
  ctx.fillStyle = '#b47b3a';
  ctx.strokeStyle = '#623f1a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(10, 18);
  ctx.lineTo(30, 18);
  ctx.lineTo(27, 29);
  ctx.lineTo(13, 29);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // White/cream fresh eggs
  for (const [ex, ey] of [[15, 17], [20, 16], [25, 17], [18, 13.5], [22.5, 14]] as const) {
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 3.2, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(180,140,95,0.5)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
  // Handle arch
  ctx.strokeStyle = '#8b5a25';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(20, 18, 10, Math.PI, 0);
  ctx.stroke();
  return c;
}

function createMarketSignCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 76;
  c.height = 68;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(18,14,10,0.28)';
  ctx.beginPath();
  ctx.ellipse(38, 59, 16, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wooden posts
  ctx.fillStyle = '#5c3c22';
  ctx.fillRect(16, 18, 5, 42);
  ctx.fillRect(55, 18, 5, 42);
  // Roof cap over signboard
  ctx.fillStyle = '#8c4b30';
  ctx.beginPath();
  ctx.moveTo(8, 18);
  ctx.lineTo(38, 8);
  ctx.lineTo(68, 18);
  ctx.lineTo(68, 22);
  ctx.lineTo(8, 22);
  ctx.closePath();
  ctx.fill();
  // Cream plaque
  ctx.fillStyle = '#fef3c7';
  drawRoundedRect(ctx, 11, 21, 54, 24, 3);
  ctx.fill();
  ctx.strokeStyle = '#5c3a1f';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#451a03';
  ctx.font = 'bold 7.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CENTRAL', 38, 31.5);
  ctx.fillText('MARKET', 38, 41);
  return c;
}

/* ============================================================================
 * 5. LIVING ANIMAL MULTI-FRAME SPRITESHEETS (Preserved & Polished)
 * ========================================================================== */
function createChickenSpriteSheet(): HTMLCanvasElement {
  const { w, h, frames } = RANCH_ANIMAL_FRAME_SIZE.chicken;
  const c = document.createElement('canvas');
  c.width = w * frames;
  c.height = h;
  const ctx = c.getContext('2d')!;

  for (let i = 0; i < frames; i++) {
    const ox = i * w;
    ctx.save();
    ctx.translate(ox + w * 0.5, h * 0.72);

    const isWalkA = i === 1;
    const isWalkB = i === 2;
    const isPeck = i === 3;
    const isLook = i === 4;
    const isFlap = i === 5;
    const isRest = i === 6;

    ctx.fillStyle = 'rgba(18, 14, 10, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 7, isRest ? 12 : 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!isRest) {
      ctx.strokeStyle = '#d98a2b';
      ctx.lineWidth = 2;
      const legShift = isWalkA ? 3.5 : isWalkB ? -3.5 : 0;
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.lineTo(-2 + legShift, 7);
      ctx.moveTo(3, 0);
      ctx.lineTo(3 - legShift, 7);
      ctx.stroke();
    }

    const bodyY = isRest ? 3 : isFlap ? -4 : isWalkA || isWalkB ? -1.5 : 0;
    const bodyTilt = isPeck ? 0.42 : isLook ? -0.1 : 0;

    ctx.save();
    ctx.translate(0, bodyY);
    ctx.rotate(bodyTilt);

    ctx.fillStyle = '#e7e0d0';
    ctx.beginPath();
    ctx.moveTo(-8, -3);
    ctx.quadraticCurveTo(-16, -13, -12, -16);
    ctx.quadraticCurveTo(-7, -10, -5, -4);
    ctx.fill();

    const bg = ctx.createRadialGradient(2, -5, 2, 0, -2, 12);
    bg.addColorStop(0, '#fffaf0');
    bg.addColorStop(0.65, '#f2e6cf');
    bg.addColorStop(1, '#d3be9d');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(0, -3, 11, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(-1, -4);
    ctx.rotate(isFlap ? -0.95 : 0.12);
    ctx.fillStyle = '#e2cfa9';
    ctx.beginPath();
    ctx.ellipse(-1, 1, 6.8, isFlap ? 5.5 : 4.2, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const hx = isPeck ? 11 : 7;
    const hy = isPeck ? 3 : isLook ? -13 : -11;
    ctx.fillStyle = '#fbf4e6';
    ctx.beginPath();
    ctx.arc(hx, hy, 5.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#c83e37';
    ctx.beginPath();
    ctx.arc(hx - 1.5, hy - 5.2, 2.2, 0, Math.PI * 2);
    ctx.arc(hx + 1.2, hy - 4.8, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx + 3.4, hy + 2.4, 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e89d2b';
    ctx.beginPath();
    ctx.moveTo(hx + 4.4, hy - 1.2);
    ctx.lineTo(hx + 9.2, hy + 0.5);
    ctx.lineTo(hx + 4.2, hy + 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(hx + 2.2, hy - 1.0, 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }
  return c;
}

function createPigSpriteSheet(): HTMLCanvasElement {
  const { w, h, frames } = RANCH_ANIMAL_FRAME_SIZE.pig;
  const c = document.createElement('canvas');
  c.width = w * frames;
  c.height = h;
  const ctx = c.getContext('2d')!;

  for (let i = 0; i < frames; i++) {
    const ox = i * w;
    ctx.save();
    ctx.translate(ox + w * 0.5, h * 0.72);

    const isWalkA = i === 1;
    const isWalkB = i === 2;
    const isRoot = i === 3;
    const isBob = i === 4;
    const isRest = i === 5;

    ctx.fillStyle = 'rgba(18, 14, 10, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 9, isRest ? 22 : 19, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!isRest) {
      const s = isWalkA ? 3.5 : isWalkB ? -3.5 : 0;
      ctx.fillStyle = '#cc8b82';
      for (const [lx, shift] of [
        [-11, s],
        [-5, -s],
        [6, -s],
        [11, s],
      ]) {
        ctx.fillRect(lx + shift - 2.2, 0, 4.4, 9);
        ctx.fillStyle = '#5a3a35';
        ctx.fillRect(lx + shift - 2.2, 7.5, 4.4, 2.5);
        ctx.fillStyle = '#cc8b82';
      }
    }

    const by = isRest ? 4 : isWalkA || isWalkB ? -1.5 : 0;
    ctx.save();
    ctx.translate(0, by);

    ctx.strokeStyle = '#df9a94';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-19, -8, 3.2, 0, Math.PI * 1.65);
    ctx.stroke();

    const pg = ctx.createRadialGradient(2, -10, 4, 0, -6, 22);
    pg.addColorStop(0, '#f5c2ba');
    pg.addColorStop(0.6, '#e19f98');
    pg.addColorStop(1, '#b9746f');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(0, -6, 19, isRest ? 10 : 12, 0, 0, Math.PI * 2);
    ctx.fill();

    const hx = 17;
    const hy = isRoot ? 2 : isBob ? -13 : -9;
    ctx.fillStyle = '#edb2aa';
    ctx.beginPath();
    ctx.ellipse(hx, hy, 9.5, 8.2, isRoot ? 0.35 : 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#cf837c';
    ctx.beginPath();
    ctx.ellipse(hx - 4, hy - 7, 4.5, 3, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#df8d89';
    ctx.beginPath();
    ctx.ellipse(hx + 8.5, hy + 1.5, 4.4, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6f3a38';
    ctx.beginPath();
    ctx.arc(hx + 7.5, hy + 1.5, 0.9, 0, Math.PI * 2);
    ctx.arc(hx + 9.8, hy + 1.5, 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(hx + 3.2, hy - 2.2, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }
  return c;
}

function createCowSpriteSheet(): HTMLCanvasElement {
  const { w, h, frames } = RANCH_ANIMAL_FRAME_SIZE.cow;
  const c = document.createElement('canvas');
  c.width = w * frames;
  c.height = h;
  const ctx = c.getContext('2d')!;

  for (let i = 0; i < frames; i++) {
    const ox = i * w;
    ctx.save();
    ctx.translate(ox + w * 0.5, h * 0.72);

    const isWalkA = i === 1;
    const isWalkB = i === 2;
    const isGraze = i === 3;
    const isNod = i === 4;
    const isTail = i === 5;
    const isLie = i === 7;

    ctx.fillStyle = 'rgba(18, 14, 10, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 12, isLie ? 31 : 27, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!isLie) {
      const s = isWalkA ? 4 : isWalkB ? -4 : 0;
      for (const [lx, shift, dark] of [
        [-16, s, true],
        [-9, -s, false],
        [9, -s, true],
        [16, s, false],
      ] as Array<[number, number, boolean]>) {
        ctx.fillStyle = dark ? '#d2cbc0' : '#f4eee4';
        ctx.fillRect(lx + shift - 2.8, -2, 5.6, 14);
        ctx.fillStyle = '#3b332d';
        ctx.fillRect(lx + shift - 2.8, 10.5, 5.6, 3);
      }
    }

    const by = isLie ? 5 : isWalkA || isWalkB ? -1.5 : 0;
    ctx.save();
    ctx.translate(0, by);

    ctx.save();
    ctx.translate(-25, -14);
    ctx.rotate(isTail ? 0.55 : -0.15);
    ctx.strokeStyle = '#d7cfc3';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-5, 8, -3, 18);
    ctx.stroke();
    ctx.fillStyle = '#6c4932';
    ctx.beginPath();
    ctx.ellipse(-3, 19, 3, 4.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const cg = ctx.createRadialGradient(4, -18, 6, 0, -12, 32);
    cg.addColorStop(0, '#fffbf4');
    cg.addColorStop(0.65, '#ede4d5');
    cg.addColorStop(1, '#c9beac');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(0, -12, 26, isLie ? 13 : 16, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#734b32';
    ctx.beginPath();
    ctx.ellipse(-9, -15, 9, 7, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(11, -18, 7.5, 6, -0.4, 0, Math.PI * 2);
    ctx.fill();

    if (!isLie) {
      ctx.fillStyle = '#eab7b2';
      ctx.beginPath();
      ctx.ellipse(-8, 1.5, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const hx = isGraze ? 29 : 25;
    const hy = isGraze ? 3 : isNod ? -20 : -24;
    ctx.fillStyle = '#f4eee4';
    ctx.beginPath();
    ctx.moveTo(15, -18);
    ctx.lineTo(hx - 4, hy);
    ctx.lineTo(hx - 2, hy + 11);
    ctx.lineTo(18, -6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fffbf4';
    ctx.beginPath();
    ctx.ellipse(hx, hy, 10.5, 8.2, isGraze ? 0.55 : 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#734b32';
    ctx.beginPath();
    ctx.ellipse(hx - 5, hy - 5.5, 4.5, 2.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d4c39c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(hx - 2, hy - 7);
    ctx.quadraticCurveTo(hx - 1, hy - 14, hx + 4, hy - 13);
    ctx.stroke();

    ctx.fillStyle = '#dca49e';
    ctx.beginPath();
    ctx.ellipse(hx + 8.5, hy + 2.5, 5.2, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c3430';
    ctx.beginPath();
    ctx.arc(hx + 7.5, hy + 2.8, 1.0, 0, Math.PI * 2);
    ctx.arc(hx + 10.0, hy + 2.8, 1.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(hx + 3.2, hy - 2.2, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(hx + 3.6, hy - 2.6, 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }
  return c;
}

export function registerRanchStep88Textures(textures: Phaser.Textures.TextureManager): void {
  // 1. Step 92 Upgraded Ranch Building Textures (true 2:1 isometric projection)
  registerCanvasTexture(textures, 'ranch_building_chicken_coop', createChickenCoopCanvas(), true);
  registerCanvasTexture(textures, 'ranch_building_cow_barn', createCowBarnCanvas(), true);
  registerCanvasTexture(textures, 'ranch_building_pig_pen', createPigPenCanvas(), true);

  // 2. Step 92 Central Livestock Market Pavilion, Stalls & Props
  registerCanvasTexture(textures, 'ranch_market_pavilion', createMarketPavilionCanvas(), true);
  registerCanvasTexture(textures, 'ranch_market_stall_pig', createMarketStallCanvas('pig'), true);
  registerCanvasTexture(textures, 'ranch_market_stall_chicken', createMarketStallCanvas('chicken'), true);
  registerCanvasTexture(textures, 'ranch_prop_hay_bale', createHayBalePropCanvas(), true);
  registerCanvasTexture(textures, 'ranch_prop_feed_sacks', createFeedSacksCanvas(), true);
  registerCanvasTexture(textures, 'ranch_prop_milk_cans', createMilkCansCanvas(), true);
  registerCanvasTexture(textures, 'ranch_prop_egg_basket', createEggBasketCanvas(), true);
  registerCanvasTexture(textures, 'ranch_prop_market_sign', createMarketSignCanvas(), true);

  // 3. Living Animal Multi-Frame Spritesheets
  const registerSheet = (key: string, kind: LivestockKind, canvas: HTMLCanvasElement) => {
    if (textures.exists(key)) return;
    const { w, h } = RANCH_ANIMAL_FRAME_SIZE[kind];
    const tex = textures.addSpriteSheet(key, canvas as any, {
      frameWidth: w,
      frameHeight: h,
    });
    if (tex) {
      tex.setFilter(0 as Phaser.Textures.FilterMode);
    }
  };
  registerSheet('ranch_animal_chicken', 'chicken', createChickenSpriteSheet());
  registerSheet('ranch_animal_pig', 'pig', createPigSpriteSheet());
  registerSheet('ranch_animal_cow', 'cow', createCowSpriteSheet());
}
