/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as Phaser from 'phaser';

export const MYANMAR_WORLD_FONT =
  "'Noto Sans Myanmar', 'Padauk', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";

export type WorldTextPreset =
  | 'npc'
  | 'building'
  | 'signpost'
  | 'player'
  | 'remotePlayer'
  | 'farmPlot'
  | 'floating';

export function getWorldTextResolution(): number {
  if (typeof window === 'undefined') return 2;
  const dpr = Number(window.devicePixelRatio) || 2;
  return Math.min(3, Math.max(2, Math.ceil(dpr)));
}

const PRESET_STYLES: Record<WorldTextPreset, Phaser.Types.GameObjects.Text.TextStyle> = {
  npc: {
    fontFamily: MYANMAR_WORLD_FONT,
    fontSize: '11px',
    fontStyle: 'bold',
    color: '#fef3c7',
    backgroundColor: 'rgba(15, 20, 30, 0.90)',
    padding: { x: 6, y: 3 },
    stroke: '#090d16',
    strokeThickness: 3,
    shadow: { offsetX: 0, offsetY: 1, color: '#000000', blur: 2, fill: true },
  },
  building: {
    fontFamily: MYANMAR_WORLD_FONT,
    fontSize: '11px',
    fontStyle: 'bold',
    color: '#fef08a',
    backgroundColor: 'rgba(15, 20, 30, 0.90)',
    padding: { x: 6, y: 3 },
    stroke: '#090d16',
    strokeThickness: 3,
    shadow: { offsetX: 0, offsetY: 1, color: '#000000', blur: 2, fill: true },
  },
  signpost: {
    fontFamily: MYANMAR_WORLD_FONT,
    fontSize: '11px',
    fontStyle: 'bold',
    color: '#e0f2fe',
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    padding: { x: 7, y: 3 },
    stroke: '#090d16',
    strokeThickness: 3,
    shadow: { offsetX: 0, offsetY: 1, color: '#000000', blur: 2, fill: true },
  },
  player: {
    fontFamily: MYANMAR_WORLD_FONT,
    fontSize: '12px',
    fontStyle: 'bold',
    color: '#ffffff',
    backgroundColor: 'rgba(15, 23, 42, 0.90)',
    padding: { x: 7, y: 3 },
    stroke: '#090d16',
    strokeThickness: 3,
    shadow: { offsetX: 0, offsetY: 1, color: '#000000', blur: 2, fill: true },
  },
  remotePlayer: {
    fontFamily: MYANMAR_WORLD_FONT,
    fontSize: '11px',
    fontStyle: 'bold',
    color: '#67e8f9',
    backgroundColor: 'rgba(15, 23, 42, 0.90)',
    padding: { x: 6, y: 2 },
    stroke: '#090d16',
    strokeThickness: 3,
    shadow: { offsetX: 0, offsetY: 1, color: '#000000', blur: 2, fill: true },
  },
  farmPlot: {
    fontFamily: MYANMAR_WORLD_FONT,
    fontSize: '11px',
    fontStyle: 'bold',
    color: '#fde68a',
    backgroundColor: 'rgba(28, 22, 16, 0.92)',
    padding: { x: 7, y: 3 },
    stroke: '#090d16',
    strokeThickness: 3,
    shadow: { offsetX: 0, offsetY: 1, color: '#000000', blur: 2, fill: true },
  },
  floating: {
    fontFamily: MYANMAR_WORLD_FONT,
    fontSize: '13px',
    fontStyle: 'bold',
    color: '#ffffff',
    backgroundColor: 'rgba(9, 13, 22, 0.88)',
    padding: { x: 7, y: 4 },
    stroke: '#090d16',
    strokeThickness: 4,
    shadow: { offsetX: 0, offsetY: 2, color: '#000000', blur: 3, fill: true },
  },
};

export function createCrispWorldText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  preset: WorldTextPreset,
  overrides?: Partial<Phaser.Types.GameObjects.Text.TextStyle>
): Phaser.GameObjects.Text {
  const base = PRESET_STYLES[preset];
  const mergedStyle: Phaser.Types.GameObjects.Text.TextStyle = {
    ...base,
    ...overrides,
    fontFamily: overrides?.fontFamily ?? base.fontFamily ?? MYANMAR_WORLD_FONT,
  };

  return scene.add
    .text(Math.round(x), Math.round(y), text, mergedStyle)
    .setResolution(getWorldTextResolution());
}
