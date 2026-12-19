/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type * as Phaser from 'phaser';
import { TitleDefinition } from '../types';
import {
  PrestigeTierId,
  clampPlayerLevel,
  formatLevelBadgeText,
  getPrestigeTierSpec,
} from '../progression/levelProgression';
import { MYANMAR_WORLD_FONT } from './WorldText';

const NAMEPLATE_BADGE_HEIGHT_PX = 16;
const NAMEPLATE_BASE_WORLD_SCALE = 0.88;
const MAX_CACHED_BADGE_TEXTURES = 96;

interface TierBadgeTheme {
  bgTop: string;
  bgBottom: string;
  border: string;
  lvBg: string;
  lvText: string;
  nameText: string;
  remoteNameText: string;
  glowStroke: string;
  glowFill: string;
}

const TIER_BADGE_THEMES: Record<PrestigeTierId, TierBadgeTheme> = {
  standard: {
    bgTop: 'rgba(18, 25, 38, 0.76)',
    bgBottom: 'rgba(10, 14, 24, 0.82)',
    border: 'rgba(148, 163, 184, 0.42)',
    lvBg: 'rgba(71, 85, 105, 0.65)',
    lvText: '#e2e8f0',
    nameText: '#ffffff',
    remoteNameText: '#bae6fd',
    glowStroke: 'rgba(148, 163, 184, 0)',
    glowFill: 'rgba(148, 163, 184, 0)',
  },
  silver: {
    bgTop: 'rgba(28, 39, 58, 0.82)',
    bgBottom: 'rgba(15, 23, 42, 0.88)',
    border: 'rgba(226, 232, 240, 0.70)',
    lvBg: 'rgba(100, 116, 139, 0.58)',
    lvText: '#f8fafc',
    nameText: '#f8fafc',
    remoteNameText: '#e2e8f0',
    glowStroke: 'rgba(226, 232, 240, 0.28)',
    glowFill: 'rgba(203, 213, 225, 0.12)',
  },
  gold: {
    bgTop: 'rgba(54, 37, 12, 0.84)',
    bgBottom: 'rgba(30, 20, 6, 0.90)',
    border: 'rgba(251, 191, 36, 0.82)',
    lvBg: 'rgba(180, 83, 9, 0.62)',
    lvText: '#fef08a',
    nameText: '#fef9c3',
    remoteNameText: '#fde68a',
    glowStroke: 'rgba(251, 191, 36, 0.36)',
    glowFill: 'rgba(245, 158, 11, 0.14)',
  },
  radiant: {
    bgTop: 'rgba(24, 32, 68, 0.86)',
    bgBottom: 'rgba(14, 18, 44, 0.91)',
    border: 'rgba(56, 189, 248, 0.86)',
    lvBg: 'rgba(126, 34, 206, 0.58)',
    lvText: '#e0f2fe',
    nameText: '#e0f2fe',
    remoteNameText: '#bae6fd',
    glowStroke: 'rgba(56, 189, 248, 0.42)',
    glowFill: 'rgba(168, 85, 247, 0.16)',
  },
  legendary: {
    bgTop: 'rgba(62, 20, 30, 0.86)',
    bgBottom: 'rgba(32, 10, 16, 0.92)',
    border: 'rgba(251, 191, 36, 0.92)',
    lvBg: 'rgba(190, 24, 93, 0.55)',
    lvText: '#fef08a',
    nameText: '#fef08a',
    remoteNameText: '#fde68a',
    glowStroke: 'rgba(251, 191, 36, 0.48)',
    glowFill: 'rgba(244, 63, 94, 0.18)',
  },
};

const cachedBadgeKeys: string[] = [];

function getBadgeSupersample(allowRichFx = true): number {
  const dpr = typeof window !== 'undefined' ? Number(window.devicePixelRatio) || 1.5 : 2;
  if (!allowRichFx) {
    return Math.min(3, Math.max(2.5, Math.ceil(dpr * 1.5)));
  }
  return Math.min(4, Math.max(3, Math.ceil(dpr * 2)));
}

function drawVectorPrestigeIcon(
  ctx: CanvasRenderingContext2D,
  tierId: PrestigeTierId,
  cx: number,
  cy: number,
  r: number
): void {
  if (tierId === 'standard') return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (tierId === 'silver') {
    // Faceted 4-point silver sparkle star
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = r * 0.22;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 1.04 : r * 0.36;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (tierId === 'gold') {
    // Crisp 5-point gold star
    const g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    g.addColorStop(0, '#fef9c3');
    g.addColorStop(0.55, '#fbbf24');
    g.addColorStop(1, '#d97706');
    ctx.fillStyle = g;
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.78)';
    ctx.lineWidth = r * 0.2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 1.08 : r * 0.48;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (tierId === 'radiant') {
    // Faceted cyan/violet diamond gem
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, '#e0f2fe');
    g.addColorStop(0.5, '#38bdf8');
    g.addColorStop(1, '#a855f7');
    ctx.fillStyle = g;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.lineWidth = r * 0.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.05);
    ctx.lineTo(cx + r * 0.92, cy);
    ctx.lineTo(cx, cy + r * 1.05);
    ctx.lineTo(cx - r * 0.92, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.65);
    ctx.lineTo(cx + r * 0.35, cy);
    ctx.lineTo(cx, cy - r * 0.05);
    ctx.lineTo(cx - r * 0.35, cy);
    ctx.closePath();
    ctx.fill();
  } else if (tierId === 'legendary') {
    // Royal golden 3-point crown with ruby jewel
    const g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    g.addColorStop(0, '#fef9c3');
    g.addColorStop(0.5, '#fbbf24');
    g.addColorStop(1, '#b45309');
    ctx.fillStyle = g;
    ctx.strokeStyle = 'rgba(44, 11, 18, 0.85)';
    ctx.lineWidth = r * 0.2;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.96, cy + r * 0.68);
    ctx.lineTo(cx - r * 1.05, cy - r * 0.42);
    ctx.lineTo(cx - r * 0.42, cy + r * 0.08);
    ctx.lineTo(cx, cy - r * 0.85);
    ctx.lineTo(cx + r * 0.42, cy + r * 0.08);
    ctx.lineTo(cx + r * 1.05, cy - r * 0.42);
    ctx.lineTo(cx + r * 0.96, cy + r * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Ruby jewel center
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.24, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function hashKey(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function buildRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, rad);
  } else {
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
}

export function formatPrestigeNameplateText(params: {
  name: string;
  level?: number;
  title?: TitleDefinition | null;
}): string {
  const cleanName = (params.name || 'ကစားသမား').trim() || 'ကစားသမား';
  const lv = clampPlayerLevel(params.level);
  const tier = getPrestigeTierSpec(lv);
  const lvText = formatLevelBadgeText(lv);
  const prefix = tier.badgeTextPrefix ? `${tier.badgeTextPrefix} ` : '';
  const titleLabel = params.title
    ? (params.title.nameMy || params.title.name || '').trim()
    : '';
  const titleSegment = titleLabel
    ? `${params.title?.icon ? `${params.title.icon} ` : ''}${titleLabel} · `
    : '';
  return `${prefix}[${lvText}] ${titleSegment}${cleanName}`;
}

export function computeNameplateScaleForZoom(cameraZoom: number): number {
  const z = Number.isFinite(cameraZoom) && cameraZoom > 0.1 ? cameraZoom : 1;
  // Keeps nameplate crisp and visually steady on screen across Zoom In & Zoom Out
  const compensated = NAMEPLATE_BASE_WORLD_SCALE / Math.pow(z, 0.72);
  return Math.max(0.68, Math.min(1.42, compensated));
}

function ensureCrispBadgeTexture(
  scene: Phaser.Scene,
  params: {
    name: string;
    level: number;
    title?: TitleDefinition | null;
    isLocal: boolean;
    supersample: number;
  }
): { key: string; logicalW: number; logicalH: number } {
  const cleanName = (params.name || 'ကစားသမား').trim() || 'ကစားသမား';
  const lv = clampPlayerLevel(params.level);
  const tier = getPrestigeTierSpec(lv);
  const theme = TIER_BADGE_THEMES[tier.id];
  const lvText = formatLevelBadgeText(lv);
  const titleLabel = params.title
    ? (params.title.nameMy || params.title.name || '').trim()
    : '';
  const displayLabel = titleLabel
    ? `${params.title?.icon ? `${params.title.icon} ` : ''}${titleLabel} · ${cleanName}`
    : cleanName;

  const s = params.supersample;
  const sig = `${tier.id}|${lvText}|${displayLabel}|${params.isLocal ? 'L' : 'R'}|s${s}`;
  const key = `rc_np_badge_${hashKey(sig)}`;

  if (scene.textures.exists(key)) {
    const existing = scene.textures.get(key);
    const src = existing.getSourceImage() as { width?: number; height?: number };
    const lw = src?.width ? src.width / s : 80;
    const lh = src?.height ? src.height / s : NAMEPLATE_BADGE_HEIGHT_PX;
    return { key, logicalW: lw, logicalH: lh };
  }

  // Bound texture cache cleanly during long multiplayer sessions
  while (cachedBadgeKeys.length >= MAX_CACHED_BADGE_TEXTURES) {
    const oldest = cachedBadgeKeys.shift();
    if (oldest && scene.textures.exists(oldest)) {
      scene.textures.remove(oldest);
    }
  }

  const padX = 5.5;
  const gap = 3.2;
  const iconSlotW = tier.id === 'standard' ? 0 : 9.2;
  const lvFontPx = 7.6;
  const nameFontPx = 9.0;
  const outerBleed = tier.id === 'standard' ? 1.5 : 3.0;

  // Measure using offscreen canvas at target supersample resolution
  const probeCanvas = document.createElement('canvas');
  const pCtx = probeCanvas.getContext('2d')!;
  pCtx.font = `800 ${lvFontPx * s}px 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif`;
  const lvTextW = pCtx.measureText(lvText).width / s;
  const lvChipW = Math.ceil(lvTextW + 5.2);
  const lvChipH = 10.6;

  pCtx.font = `700 ${nameFontPx * s}px ${MYANMAR_WORLD_FONT}`;
  const nameTextW = pCtx.measureText(displayLabel).width / s;

  const pillW = Math.ceil(
    padX + (iconSlotW > 0 ? iconSlotW + gap : 0) + lvChipW + gap + nameTextW + padX
  );
  const pillH = NAMEPLATE_BADGE_HEIGHT_PX;
  const logicalW = pillW + outerBleed * 2;
  const logicalH = pillH + outerBleed * 2;

  const texW = Math.max(16, Math.ceil(logicalW * s));
  const texH = Math.max(16, Math.ceil(logicalH * s));
  const canvasTex = scene.textures.createCanvas(key, texW, texH);
  if (!canvasTex) {
    return { key, logicalW, logicalH };
  }

  // Override pixelArt: true NEAREST sampling with FilterMode.LINEAR (0) for silky-sharp text at ANY zoom!
  canvasTex.setFilter(0 as Phaser.Textures.FilterMode);

  const ctx = canvasTex.getContext();
  ctx.clearRect(0, 0, texW, texH);
  ctx.save();
  ctx.scale(s, s);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const px = outerBleed;
  const py = outerBleed;
  const radius = pillH * 0.45;

  // Subtle outer prestige halo rim (compact, clean — never a giant disc)
  if (tier.id !== 'standard') {
    buildRoundedRectPath(ctx, px - 1.4, py - 1.4, pillW + 2.8, pillH + 2.8, radius + 1.4);
    ctx.fillStyle = theme.glowFill;
    ctx.fill();
    ctx.strokeStyle = theme.glowStroke;
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }

  // Translucent dark-glass pill body
  const bgGrad = ctx.createLinearGradient(px, py, px, py + pillH);
  bgGrad.addColorStop(0, theme.bgTop);
  bgGrad.addColorStop(1, theme.bgBottom);
  buildRoundedRectPath(ctx, px, py, pillW, pillH, radius);
  ctx.fillStyle = bgGrad;
  ctx.fill();

  // Crisp 1px top highlight bevel + tier accent border
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 0.95;
  ctx.stroke();

  buildRoundedRectPath(ctx, px + 0.8, py + 0.8, pillW - 1.6, pillH * 0.42, radius * 0.8);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fill();

  let cursorX = px + padX;
  const midY = py + pillH / 2;

  // Crisp vector prestige icon
  if (iconSlotW > 0) {
    drawVectorPrestigeIcon(ctx, tier.id, cursorX + iconSlotW / 2 - 0.4, midY - 0.1, 4.15);
    cursorX += iconSlotW + gap;
  }

  // Crisp rounded level chip (strictly numeric Lv1..Lv100 format only)
  const chipY = midY - lvChipH / 2;
  buildRoundedRectPath(ctx, cursorX, chipY, lvChipW, lvChipH, 3.6);
  ctx.fillStyle = theme.lvBg;
  ctx.fill();

  ctx.font = `800 ${lvFontPx}px 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.strokeText(lvText, cursorX + lvChipW / 2, midY + 0.25);
  ctx.fillStyle = theme.lvText;
  ctx.fillText(lvText, cursorX + lvChipW / 2, midY + 0.25);
  cursorX += lvChipW + gap;

  // Crisp Myanmar + English player name
  ctx.font = `700 ${nameFontPx}px ${MYANMAR_WORLD_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = 'rgba(9, 13, 22, 0.86)';
  ctx.lineJoin = 'round';
  ctx.strokeText(displayLabel, cursorX, midY + 0.35);
  ctx.fillStyle = params.isLocal ? theme.nameText : theme.remoteNameText;
  ctx.fillText(displayLabel, cursorX, midY + 0.35);

  ctx.restore();
  canvasTex.refresh();
  cachedBadgeKeys.push(key);

  return { key, logicalW, logicalH };
}

export interface PlayerNameplateOptions {
  scene: Phaser.Scene;
  x: number;
  y: number;
  name: string;
  level?: number;
  title?: TitleDefinition | null;
  isLocal: boolean;
  depth: number;
  interactive?: boolean;
}

export class PlayerNameplateVisual {
  public readonly badgeImage: Phaser.GameObjects.Image;
  /** Alias kept for existing WorldScene/HouseInteriorScene hit-test references */
  public readonly textObj: Phaser.GameObjects.Image;
  private tierId: PrestigeTierId = 'standard';
  private baseDepth: number;
  private isLocal: boolean;
  private phaseSeed: number;
  private lastX: number;
  private lastY: number;
  private logicalW = 72;
  private logicalH = NAMEPLATE_BADGE_HEIGHT_PX;
  private lastZoom = 1;
  private currentName: string;
  private currentLevel: number;
  private currentTitle: TitleDefinition | null | undefined;
  private lastSupersample = 3;

  constructor(opts: PlayerNameplateOptions) {
    this.isLocal = opts.isLocal;
    this.baseDepth = opts.depth;
    this.lastX = opts.x;
    this.lastY = opts.y;
    this.currentName = opts.name;
    this.currentLevel = clampPlayerLevel(opts.level);
    this.currentTitle = opts.title;
    this.phaseSeed = (Math.abs(opts.name.length * 17 + (opts.level ?? 1) * 31) % 628) / 100;

    const s = getBadgeSupersample(true);
    this.lastSupersample = s;
    const badge = ensureCrispBadgeTexture(opts.scene, {
      name: this.currentName,
      level: this.currentLevel,
      title: this.currentTitle,
      isLocal: this.isLocal,
      supersample: s,
    });
    this.logicalW = badge.logicalW;
    this.logicalH = badge.logicalH;
    this.tierId = getPrestigeTierSpec(this.currentLevel).id;

    this.badgeImage = opts.scene.add
      .image(this.lastX, this.lastY, badge.key)
      .setOrigin(0.5)
      .setDepth(this.baseDepth);
    this.textObj = this.badgeImage;

    if (opts.interactive) {
      this.badgeImage.setInteractive({ useHandCursor: true });
    }

    const initialZoom = opts.scene.cameras?.main?.zoom || 1;
    this.applyTransform(this.lastX, this.lastY, initialZoom);
  }

  public update(params: {
    scene: Phaser.Scene;
    name: string;
    level?: number;
    title?: TitleDefinition | null;
    allowRichFx?: boolean;
  }): void {
    this.currentName = params.name;
    this.currentLevel = clampPlayerLevel(params.level);
    this.currentTitle = params.title;
    this.tierId = getPrestigeTierSpec(this.currentLevel).id;

    const s = getBadgeSupersample(params.allowRichFx !== false);
    this.lastSupersample = s;
    const badge = ensureCrispBadgeTexture(params.scene, {
      name: this.currentName,
      level: this.currentLevel,
      title: this.currentTitle,
      isLocal: this.isLocal,
      supersample: s,
    });
    this.logicalW = badge.logicalW;
    this.logicalH = badge.logicalH;

    if (this.badgeImage.texture.key !== badge.key) {
      this.badgeImage.setTexture(badge.key);
    }
    if (this.badgeImage.input?.hitArea) {
      const ha = this.badgeImage.input.hitArea as { setTo?: (x: number, y: number, w: number, h: number) => void; x?: number; y?: number; width?: number; height?: number };
      if (typeof ha.setTo === 'function') {
        ha.setTo(0, 0, this.badgeImage.width, this.badgeImage.height);
      } else {
        ha.x = 0;
        ha.y = 0;
        ha.width = this.badgeImage.width;
        ha.height = this.badgeImage.height;
      }
    }

    this.applyTransform(this.lastX, this.lastY, this.lastZoom);
  }

  private applyTransform(x: number, y: number, cameraZoom: number): void {
    const z = Number.isFinite(cameraZoom) && cameraZoom > 0.1 ? cameraZoom : 1;
    this.lastZoom = z;
    // Exact screen-pixel snap avoids subpixel shimmering during camera follow & walking
    const sx = Math.round(x * z) / z;
    const sy = Math.round(y * z) / z;
    this.lastX = x;
    this.lastY = y;

    const scale = computeNameplateScaleForZoom(z);
    this.badgeImage.setPosition(sx, sy);
    this.badgeImage.setDisplaySize(this.logicalW * scale, this.logicalH * scale);
  }

  public setPosition(x: number, y: number, cameraZoom?: number): void {
    const zoom =
      typeof cameraZoom === 'number' && cameraZoom > 0
        ? cameraZoom
        : this.badgeImage.scene?.cameras?.main?.zoom || this.lastZoom;
    this.applyTransform(x, y, zoom);
  }

  public setVisible(visible: boolean): void {
    this.badgeImage.setVisible(visible);
  }

  public get visible(): boolean {
    return this.badgeImage.visible;
  }

  public updateAnimation(timeMs: number, allowRichFx = true): void {
    if (!this.badgeImage.visible) return;
    if (!allowRichFx || this.tierId === 'standard' || this.tierId === 'silver') {
      if (this.badgeImage.alpha !== 1) this.badgeImage.setAlpha(1);
      return;
    }
    if (this.tierId === 'gold') {
      this.badgeImage.setAlpha(0.94 + Math.sin(timeMs * 0.0028 + this.phaseSeed) * 0.06);
      return;
    }
    if (this.tierId === 'radiant') {
      this.badgeImage.setAlpha(0.93 + Math.sin(timeMs * 0.0036 + this.phaseSeed) * 0.07);
      return;
    }
    if (this.tierId === 'legendary') {
      this.badgeImage.setAlpha(0.92 + Math.sin(timeMs * 0.0042 + this.phaseSeed) * 0.08);
    }
  }

  public destroy(): void {
    this.badgeImage.destroy();
  }
}
