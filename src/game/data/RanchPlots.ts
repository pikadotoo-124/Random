/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Step 86: Northern Ranch Zone Land Ownership & Plot Purchase Catalog
 *
 * Strictly derived from Step 85.1 `RANCH_RESERVED_AREAS` inside `NORTHERN_RANCH_BOUNDS` (16..108, -32..4).
 * - Zero overlaps with roads, forest entrance routes, Silverbrook Creek, bridges, or each other.
 * - Organic rounded footprints matching the cozy countryside meadow layout (no Minecraft grids).
 * - Configurable catalog ready for future Ranch plot expansions (Steps 87–90).
 * - NO livestock, buildings, merchants, feeding, production, or sell/transfer/refund logic here.
 */

import {
  ALL_RANCH_AREAS,
  isTileInRanchAreaFootprint,
  type RanchReservedAreaDef,
  type RanchReservedAreaKind,
} from './NorthernRanchConfig';
import type { RanchPlotDefinition, RanchPlotOwnerRecord, RanchPlotType } from '../types';

interface RanchPlotCatalogMeta {
  plotTypeLabel: string;
  description: string;
  purchasePrice: number;
  allowedFutureStructures: readonly string[];
  /** Offset from entryTile [dx, dy] placing the wooden signpost cleanly beside the plot entrance off the road */
  signOffset: readonly [number, number];
  /** Optional tighter outer bounds so plots never overlap main roads or through-trails */
  boundsOverride?: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  };
  /** Optional entry tile override when boundsOverride shifts the front edge */
  entryTileOverride?: readonly [number, number];
}

const RANCH_PLOT_META_BY_ID: Readonly<Record<string, RanchPlotCatalogMeta>> = {
  ranch_cow_pasture: {
    plotTypeLabel: 'နွားမွေးမြူရေး မြက်ခင်းပြင်',
    description: 'မြောက်ဘက် မွေးမြူရေးဇုန်၏ အကျယ်ဝန်းဆုံး မြက်ခင်းပြင်မြေကွက်ဖြစ်ပြီး အနာဂတ်တွင် နွားတင်းကုပ်နှင့် အစာကျွေးနေရာများအတွက် သင့်တော်ပါသည်။',
    purchasePrice: 3500,
    allowedFutureStructures: ['cow_barn', 'animal_feeding_area', 'water_trough'],
    signOffset: [2, 0],
  },
  ranch_pig_area: {
    plotTypeLabel: 'ဝက်မွေးမြူရေး မြေကွက်',
    description: 'အနောက်ဘက် သစ်တောလမ်းမကြီးအနီး တည်ရှိပြီး အနာဂတ် ဝက်ခြံတည်ဆောက်ရန် ကျယ်ဝန်းသင့်လျော်သော မြေကွက်ဖြစ်ပါသည်။',
    purchasePrice: 2000,
    allowedFutureStructures: ['pig_pen', 'animal_feeding_area', 'mud_wallow'],
    signOffset: [2, 0],
  },
  ranch_chicken_area: {
    plotTypeLabel: 'ကြက်မွေးမြူရေး မြေကွက်',
    description: 'အရှေ့ဘက် နေရောင်ခြည်ကောင်းမွန်စွာရရှိသော မြက်ခင်းပြင်ဖြစ်ပြီး အနာဂတ် ကြက်ခြံတည်ဆောက်ရန် အထူးသင့်တော်ပါသည်။',
    purchasePrice: 1800,
    allowedFutureStructures: ['chicken_coop', 'animal_feeding_area', 'nesting_box'],
    signOffset: [2, 0],
  },
  ranch_house_site: {
    plotTypeLabel: 'မွေးမြူရေးအိမ်ရာ မြေကွက်',
    description: 'မြောက်ဘက်လမ်းမကြီးဘေး သာယာလှပသော နေရာဖြစ်ပြီး အနာဂတ် Ranch House ဆောက်လုပ်ရန် သတ်မှတ်ထားသော မြေကွက်ဖြစ်ပါသည်။',
    purchasePrice: 2500,
    allowedFutureStructures: ['ranch_house', 'porch_decor', 'fence_wood'],
    signOffset: [-3, 0],
    boundsOverride: { minX: 18, minY: -6, maxX: 28, maxY: 3 },
    entryTileOverride: [26, -6],
  },
  ranch_expansion_central: {
    plotTypeLabel: 'တိုးချဲ့မြေကွက် (အလယ်)',
    description: 'အဓိကလမ်းမကြီးနှင့် နွားစားကျက်ကြားရှိ အဆင်ပြေသော အနာဂတ်တိုးချဲ့ မွေးမြူရေးမြေကွက် ဖြစ်ပါသည်။',
    purchasePrice: 1500,
    allowedFutureStructures: ['future_expansion'],
    signOffset: [2, 0],
  },
  ranch_workshop_site: {
    plotTypeLabel: 'အလုပ်ရုံနှင့် သိုလှောင်ရုံမြေကွက်',
    description: 'လမ်းဆုံအနီး သွားလာရလွယ်ကူပြီး အနာဂတ် အလုပ်ရုံနှင့် အစာသိုလှောင်ရုံအတွက် သီးသန့်သတ်မှတ်ထားသော မြေကွက်ဖြစ်ပါသည်။',
    purchasePrice: 2200,
    allowedFutureStructures: ['ranch_workshop', 'feed_storage', 'silo'],
    signOffset: [2, 0],
  },
  ranch_expansion_east: {
    plotTypeLabel: 'တိုးချဲ့မြေကွက် (အရှေ့)',
    description: 'အရှေ့ဘက်တောအုပ်လမ်းအနီး အေးချမ်းသာယာသော အနာဂတ်တိုးချဲ့ မွေးမြူရေးမြေကွက် ဖြစ်ပါသည်။',
    purchasePrice: 1400,
    allowedFutureStructures: ['future_expansion'],
    signOffset: [2, 0],
    boundsOverride: { minX: 95, minY: -6, maxX: 106, maxY: 3 },
    entryTileOverride: [98, -6],
  },
};

function computeOrganicTileCount(area: RanchReservedAreaDef): number {
  let count = 0;
  for (let ty = area.minY; ty <= area.maxY; ty++) {
    for (let tx = area.minX; tx <= area.maxX; tx++) {
      if (isTileInRanchAreaFootprint(area, tx, ty, 0)) {
        count += 1;
      }
    }
  }
  return count;
}

function getDefaultMetaForKind(area: RanchReservedAreaDef): RanchPlotCatalogMeta {
  const numMatch = area.id.match(/_(\d+)$/);
  const plotNo = numMatch ? ` #${numMatch[1]}` : '';
  if (area.kind === 'cow_pasture') {
    return {
      plotTypeLabel: `နွားမွေးမြူရေး မြက်ခင်းပြင်${plotNo}`,
      description:
        'အနောက်ဘက် မွေးမြူရေး တိုးချဲ့ချိုင့်ဝှမ်းရှိ နွားတင်းကုပ်နှင့် နွားမွေးမြူရေးအတွက် သင့်တော်သော မြက်ခင်းပြင်မြေကွက်ဖြစ်ပါသည်။',
      purchasePrice: 3500,
      allowedFutureStructures: ['cow_barn', 'animal_feeding_area', 'water_trough'],
      signOffset: [2, 0],
    };
  }
  if (area.kind === 'pig_pen') {
    return {
      plotTypeLabel: `ဝက်မွေးမြူရေး မြေကွက်${plotNo}`,
      description:
        'အနောက်ဘက် မွေးမြူရေး တိုးချဲ့ချိုင့်ဝှမ်းရှိ ဝက်ခြံတည်ဆောက်ရန် ကျယ်ဝန်းသင့်လျော်သော မြေကွက်ဖြစ်ပါသည်။',
      purchasePrice: 2000,
      allowedFutureStructures: ['pig_pen', 'animal_feeding_area', 'mud_wallow'],
      signOffset: [2, 0],
    };
  }
  if (area.kind === 'chicken_coop') {
    return {
      plotTypeLabel: `ကြက်မွေးမြူရေး မြေကွက်${plotNo}`,
      description:
        'အနောက်ဘက် မွေးမြူရေး တိုးချဲ့ချိုင့်ဝှမ်းရှိ နေရောင်ခြည်ကောင်းမွန်သော ကြက်ခြံတည်ဆောက်ရန် မြေကွက်ဖြစ်ပါသည်။',
      purchasePrice: 1800,
      allowedFutureStructures: ['chicken_coop', 'animal_feeding_area', 'nesting_box'],
      signOffset: [2, 0],
    };
  }
  return {
    plotTypeLabel: area.shortLabel,
    description: 'မြောက်ဘက် မွေးမြူရေးဇုန်အတွင်းရှိ ဝယ်ယူပိုင်ဆိုင်နိုင်သော မြေကွက်ဖြစ်ပါသည်။',
    purchasePrice: 1500,
    allowedFutureStructures: ['future_expansion'],
    signOffset: [2, 0],
  };
}

function buildRanchPlotFromReservedArea(area: RanchReservedAreaDef): RanchPlotDefinition {
  const meta = RANCH_PLOT_META_BY_ID[area.id] ?? getDefaultMetaForKind(area);
  const minX = meta.boundsOverride?.minX ?? area.minX;
  const minY = meta.boundsOverride?.minY ?? area.minY;
  const maxX = meta.boundsOverride?.maxX ?? area.maxX;
  const maxY = meta.boundsOverride?.maxY ?? area.maxY;
  const entryX = meta.entryTileOverride?.[0] ?? area.entryTile[0];
  const entryY = meta.entryTileOverride?.[1] ?? area.entryTile[1];
  const effectiveArea: RanchReservedAreaDef = {
    ...area,
    minX,
    minY,
    maxX,
    maxY,
    entryTile: [entryX, entryY],
  };

  const widthTiles = maxX - minX + 1;
  const heightTiles = maxY - minY + 1;
  const signX = Math.max(minX + 1, Math.min(maxX - 1, entryX + (meta.signOffset[0] ?? 2)));
  const signY = Math.max(minY, Math.min(maxY, entryY + (meta.signOffset[1] ?? 0)));

  return {
    id: area.id,
    zoneId: 'northern_ranch',
    plotType: area.kind as RanchPlotType,
    plotTypeLabel: meta.plotTypeLabel || area.shortLabel,
    name: area.name,
    shortLabel: area.shortLabel,
    description:
      meta.description || 'မြောက်ဘက် မွေးမြူရေးဇုန်အတွင်းရှိ ဝယ်ယူပိုင်ဆိုင်နိုင်သော မြေကွက်ဖြစ်ပါသည်။',
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
    },
    cornerRoundness: area.cornerRoundness,
    entryTile: {
      x: entryX,
      y: entryY,
    },
    signTile: {
      x: signX,
      y: signY,
    },
    widthTiles,
    heightTiles,
    tileCount: computeOrganicTileCount(effectiveArea),
    purchasePrice: meta.purchasePrice ?? 1500,
    allowedFutureStructures: meta.allowedFutureStructures ?? ['future_expansion'],
    mapStrokeColor: area.mapStrokeColor,
  };
}

export const RANCH_PLOTS: readonly RanchPlotDefinition[] = ALL_RANCH_AREAS.map(
  buildRanchPlotFromReservedArea
);

export const RANCH_PLOT_BY_ID: ReadonlyMap<string, RanchPlotDefinition> = new Map(
  RANCH_PLOTS.map((p) => [p.id, p])
);

export const RANCH_PLOT_TYPE_LABELS_MY: Readonly<Record<RanchPlotType, string>> = {
  cow_pasture: 'နွားစားကျက်',
  pig_pen: 'ဝက်ခြံမြေ',
  chicken_coop: 'ကြက်ခြံမြေ',
  ranch_house: 'အိမ်ရာမြေ',
  workshop_storage: 'အလုပ်ရုံ/သိုလှောင်',
  future_expansion: 'တိုးချဲ့မြေကွက်',
};

export function getRanchPlotById(plotId: string | null | undefined): RanchPlotDefinition | undefined {
  if (!plotId || typeof plotId !== 'string') return undefined;
  return RANCH_PLOT_BY_ID.get(plotId.trim());
}

export function isTileInRanchPlotFootprint(
  plot: RanchPlotDefinition,
  tx: number,
  ty: number,
  pad = 0
): boolean {
  const pseudoArea: RanchReservedAreaDef = {
    id: plot.id,
    kind: plot.plotType as RanchReservedAreaKind,
    name: plot.name,
    shortLabel: plot.shortLabel,
    minX: plot.bounds.minX,
    minY: plot.bounds.minY,
    maxX: plot.bounds.maxX,
    maxY: plot.bounds.maxY,
    entryTile: [plot.entryTile.x, plot.entryTile.y],
    mapStrokeColor: plot.mapStrokeColor,
    cornerRoundness: plot.cornerRoundness,
  };
  return isTileInRanchAreaFootprint(pseudoArea, tx, ty, pad);
}

/**
 * Generates smooth organic superellipse boundary points in tile space (continuous floats)
 * matching `isTileInRanchAreaFootprint` so WorldScene borders and WorldMap outlines feel natural.
 */
export function getRanchPlotOrganicBoundaryPoints(
  plot: RanchPlotDefinition,
  segments = 36
): Array<{ tx: number; ty: number }> {
  const { minX, minY, maxX, maxY } = plot.bounds;
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const rx = Math.max(1, (maxX - minX) * 0.5 + 0.35);
  const ry = Math.max(1, (maxY - minY) * 0.5 + 0.35);
  const exponent = Math.max(2.6, 5.4 - plot.cornerRoundness * 6.5);
  const invExp = 2 / exponent;

  const pts: Array<{ tx: number; ty: number }> = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const tx = cx + Math.sign(cosT) * Math.pow(Math.abs(cosT), invExp) * rx;
    const ty = cy + Math.sign(sinT) * Math.pow(Math.abs(sinT), invExp) * ry;
    pts.push({ tx, ty });
  }
  return pts;
}

export function getRanchPlotAtTile(tx: number, ty: number): RanchPlotDefinition | undefined {
  for (const plot of RANCH_PLOTS) {
    if (isTileInRanchPlotFootprint(plot, tx, ty, 0)) {
      return plot;
    }
  }
  return undefined;
}

export function getRanchPlotDimensionsLabel(plot: RanchPlotDefinition): string {
  return `${plot.widthTiles}×${plot.heightTiles} (~${plot.tileCount} tiles)`;
}

export function canOwnerUseRanchPlot(
  record: RanchPlotOwnerRecord | undefined | null,
  uid: string | undefined
): boolean {
  if (!record || !uid || uid.trim().length === 0) return false;
  return record.status === 'owned' && record.ownerId === uid.trim();
}
