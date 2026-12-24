/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Compass, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { FARM_PLOTS, TOWN_PROTECTED_BOUNDS, WORLD_COMPASS, ZONE_SIGNPOSTS } from '../game/constants';
import { HOMESTEAD_PARCELS, isLegacyProtectedRecord } from '../game/data/HomesteadParcels';
import { isTileInNaturePark, NATURE_PARK_BOUNDS } from '../game/data/NatureParkConfig';
import {
  isTileInAnyRanchArea,
  isTileInForestTransitionZone,
  isTileInNorthernRanchZone,
  isTileInOuterMountainZone,
  isTileInWestRanchExpansionZone,
  NORTHERN_RANCH_BOUNDS,
  RANCH_EXPANSION_WEST_BOUNDS,
} from '../game/data/NorthernRanchConfig';
import { RANCH_PLOTS, getRanchPlotOrganicBoundaryPoints } from '../game/data/RanchPlots';
import { LIVESTOCK_MERCHANTS } from '../game/data/LivestockEconomy';
import { PET_SHOP_CONFIG } from '../game/data/PetCatalog';
import { isFenceBuildingType } from '../game/systems/FenceTopology';
import { isDecorativePathType } from '../game/systems/PathTopology';
import { MapSystem } from '../game/systems/MapSystem';
import { FarmPlotOwnersMap, LandParcelsMap, PlacedBuilding, RanchPlotsMap, ResourceNode } from '../game/types';
import { UI_THEME } from './uiTheme';

interface WorldMapModalProps {
  playerCoords: { x: number; y: number };
  currentZone: string;
  mapSystem: MapSystem;
  placedBuildings?: PlacedBuilding[];
  farmPlotOwners?: FarmPlotOwnersMap;
  landParcels?: LandParcelsMap;
  ranchPlots?: RanchPlotsMap;
  currentUserId?: string;
  resourceNodes?: ResourceNode[];
  onlinePlayers?: Array<{ id: string; name: string; tileX: number; tileY: number }>;
  onClose: () => void;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  playerCoords,
  currentZone,
  mapSystem,
  placedBuildings = [],
  farmPlotOwners = {},
  landParcels = {},
  ranchPlots = {},
  currentUserId,
  resourceNodes = [],
  onlinePlayers = [],
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const mapW = mapSystem.width;
  const mapH = mapSystem.height;
  const minX = mapSystem.minX;
  const maxX = mapSystem.maxX;
  const minY = mapSystem.minY;
  const maxY = mapSystem.maxY;

  const toPctX = (tx: number) => ((tx - minX) / mapW) * 100;
  const toPctY = (ty: number) => ((ty - minY) / mapH) * 100;

  // Render accurate expanded world terrain, roads, trails, bridges, lakes, parks, land parcels & buildings onto crisp canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = 3; // Crisp logical pixel buffer aligned with expanded 184x253 world
    canvas.width = mapW * scale;
    canvas.height = mapH * scale;
    ctx.imageSmoothingEnabled = false;

    const cxOf = (tx: number) => (tx - minX) * scale;
    const cyOf = (ty: number) => (ty - minY) * scale;

    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        const tile = mapSystem.getTile(tx, ty);
        const roadTier = mapSystem.getRoadTier(tx, ty);
        let col = '#4f8530';

        if (tile === 'grass') {
          if (isTileInNaturePark(tx, ty)) {
            col = Math.abs(tx + ty) % 2 === 0 ? '#22c55e' : '#16a34a';
          } else if (isTileInNorthernRanchZone(tx, ty) || isTileInWestRanchExpansionZone(tx, ty)) {
            if (isTileInAnyRanchArea(tx, ty)) {
              col = Math.abs(tx + ty) % 2 === 0 ? '#8eb844' : '#82aa3d';
            } else {
              col = Math.abs(tx + ty) % 2 === 0 ? '#6f9c3a' : '#638e33';
            }
          } else if (isTileInOuterMountainZone(tx, ty)) {
            col = Math.abs(tx + ty) % 2 === 0 ? '#4d5b49' : '#445041';
          } else if (isTileInForestTransitionZone(tx, ty)) {
            col = Math.abs(tx + ty) % 2 === 0 ? '#1b6e3c' : '#165d32';
          } else if (tx >= 10 && tx < 38 && ty >= 18 && ty < 40) {
            col = '#65a30d';
          } else if (tx >= 38 && ty < 48) {
            col = '#15803d';
          } else if (tx >= 99 && ty <= 114) {
            col = '#166534';
          } else if (tx < -10) {
            col = Math.abs(tx + ty) % 2 === 0 ? '#5c9335' : '#4d802f';
          } else if (ty > 114) {
            col = Math.abs(tx + ty) % 2 === 0 ? '#568d33' : '#4a7a2c';
          } else if (tx < 10) {
            col = Math.abs(tx + ty) % 2 === 0 ? '#5c9335' : '#528730';
          } else {
            col = (tx + ty) % 2 === 0 ? '#528732' : '#4d802f';
          }
        } else if (tile === 'water') {
          col =
            (tx >= 74 && tx <= 98 && ty >= 14 && ty <= 30) || isTileInNaturePark(tx, ty)
              ? '#0d9488'
              : '#0284c7';
        } else if (tile === 'sand') {
          col = '#d97706';
        } else if (tile === 'cobble') {
          col = '#78716c';
        } else if (tile === 'cliff') {
          col = ty <= minY + 4 || ty >= maxY - 2 || tx <= minX + 2 || (ty <= 2 && tx >= maxX - 2)
            ? '#44403c'
            : '#57534e';
        } else if (tile === 'farmland') {
          col = '#784421';
        } else if (tile === 'bridge') {
          col = '#b45309';
        } else if (tile === 'dirt') {
          col = roadTier === 'main' ? '#d4a373' : '#9c6644';
        }

        const px = cxOf(tx);
        const py = cyOf(ty);
        ctx.fillStyle = col;
        ctx.fillRect(px, py, scale, scale);

        if (tile === 'farmland' && ty % 2 === 0) {
          ctx.fillStyle = '#522d14';
          ctx.fillRect(px, py, scale, 1.2);
        }
      }
    }

    // Expanded Town Center, Homestead District & South Nature Park markers
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      cxOf(TOWN_PROTECTED_BOUNDS.minX),
      cyOf(TOWN_PROTECTED_BOUNDS.minY),
      (TOWN_PROTECTED_BOUNDS.maxX - TOWN_PROTECTED_BOUNDS.minX + 1) * scale,
      (TOWN_PROTECTED_BOUNDS.maxY - TOWN_PROTECTED_BOUNDS.minY + 1) * scale
    );

    ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(cxOf(40), cyOf(40), 75 * scale, 75 * scale);
    ctx.setLineDash([]);

    // South Nature Park & Playground public area frame
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.strokeRect(
      cxOf(NATURE_PARK_BOUNDS.minX),
      cyOf(NATURE_PARK_BOUNDS.minY),
      (NATURE_PARK_BOUNDS.maxX - NATURE_PARK_BOUNDS.minX + 1) * scale,
      (NATURE_PARK_BOUNDS.maxY - NATURE_PARK_BOUNDS.minY + 1) * scale
    );
    ctx.setLineDash([]);

    // Step 85/86: Northern Ranch Zone outer frame & live organic plot ownership outlines
    ctx.strokeStyle = 'rgba(163, 230, 53, 0.72)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(
      cxOf(NORTHERN_RANCH_BOUNDS.minX),
      cyOf(NORTHERN_RANCH_BOUNDS.minY),
      (NORTHERN_RANCH_BOUNDS.maxX - NORTHERN_RANCH_BOUNDS.minX + 1) * scale,
      (NORTHERN_RANCH_BOUNDS.maxY - NORTHERN_RANCH_BOUNDS.minY + 1) * scale
    );
    ctx.strokeStyle = 'rgba(132, 204, 22, 0.56)';
    ctx.strokeRect(
      cxOf(RANCH_EXPANSION_WEST_BOUNDS.minX),
      cyOf(RANCH_EXPANSION_WEST_BOUNDS.minY),
      (RANCH_EXPANSION_WEST_BOUNDS.maxX - RANCH_EXPANSION_WEST_BOUNDS.minX + 1) * scale,
      (RANCH_EXPANSION_WEST_BOUNDS.maxY - RANCH_EXPANSION_WEST_BOUNDS.minY + 1) * scale
    );
    ctx.setLineDash([]);
    for (const plot of RANCH_PLOTS) {
      const owner = ranchPlots[plot.id];
      const isOwned = Boolean(owner && owner.status === 'owned');
      const isMine = Boolean(isOwned && currentUserId && owner?.ownerId === currentUserId);
      const pts = getRanchPlotOrganicBoundaryPoints(plot, 28);
      if (pts.length < 3) continue;

      ctx.beginPath();
      ctx.moveTo(cxOf(pts[0].tx), cyOf(pts[0].ty));
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(cxOf(pts[i].tx), cyOf(pts[i].ty));
      }
      ctx.closePath();
      ctx.fillStyle = isMine
        ? 'rgba(34, 197, 94, 0.24)'
        : isOwned
        ? 'rgba(56, 189, 248, 0.22)'
        : 'rgba(245, 158, 11, 0.08)';
      ctx.fill();
      ctx.strokeStyle = isMine ? '#22c55e' : isOwned ? '#38bdf8' : 'rgba(245, 158, 11, 0.78)';
      ctx.lineWidth = isOwned ? 1.6 : 1.05;
      ctx.setLineDash(isOwned ? [] : [2, 2]);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Step 87/92: Consolidated Central Livestock Market Frame & Merchant Pins
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.fillStyle = 'rgba(251, 191, 36, 0.12)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(cxOf(42), cyOf(-15), 16 * scale, 5 * scale);
    ctx.strokeRect(cxOf(42), cyOf(-15), 16 * scale, 5 * scale);
    for (const merchant of LIVESTOCK_MERCHANTS) {
      const mx = cxOf(merchant.tileX);
      const my = cyOf(merchant.tileY);
      ctx.beginPath();
      ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = merchant.accentColor;
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.0;
      ctx.stroke();
    }

    // Step 95: Town Center Premium Pet Shop marker
    {
      const px = cxOf(PET_SHOP_CONFIG.merchant.tileX);
      const py = cyOf(PET_SHOP_CONFIG.merchant.tileY - 1);
      ctx.beginPath();
      ctx.arc(px, py, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // Homestead Land Ownership Parcels
    for (const parcel of HOMESTEAD_PARCELS) {
      const owner = landParcels[parcel.id];
      const legacy = isLegacyProtectedRecord(owner);
      const isMine = Boolean(owner && !legacy && currentUserId && owner.ownerId === currentUserId);
      ctx.strokeStyle = legacy
        ? '#a855f7'
        : isMine
        ? '#22c55e'
        : owner
        ? '#38bdf8'
        : 'rgba(245, 158, 11, 0.58)';
      ctx.lineWidth = owner ? 1.4 : 0.9;
      ctx.strokeRect(
        cxOf(parcel.bounds.minX),
        cyOf(parcel.bounds.minY),
        (parcel.bounds.maxX - parcel.bounds.minX + 1) * scale,
        (parcel.bounds.maxY - parcel.bounds.minY + 1) * scale
      );
    }

    // Farming District Plot ownership markers
    for (const plot of FARM_PLOTS) {
      const owner = farmPlotOwners[plot.id];
      const isMine = Boolean(owner && currentUserId && owner.ownerId === currentUserId);
      ctx.strokeStyle = isMine ? '#22c55e' : owner ? '#38bdf8' : 'rgba(245, 158, 11, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(
        cxOf(plot.bounds.minX),
        cyOf(plot.bounds.minY),
        (plot.bounds.maxX - plot.bounds.minX + 1) * scale,
        (plot.bounds.maxY - plot.bounds.minY + 1) * scale
      );
    }

    // Active fishing spots
    for (const node of resourceNodes) {
      if (node.type !== 'lake_fish') continue;
      if (node.depletedUntil && node.depletedUntil > Date.now()) continue;
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(cxOf(node.tileX) + 0.5 * scale, cyOf(node.tileY) + 0.5 * scale, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Placed Homestead buildings
    for (const b of placedBuildings) {
      ctx.fillStyle = b.type.startsWith('house')
        ? '#f97316'
        : isDecorativePathType(b.type)
        ? '#a88463'
        : b.type.startsWith('decor_')
        ? '#ec4899'
        : isFenceBuildingType(b.type)
        ? '#d97706'
        : '#fbbf24';
      const bx = cxOf(b.tileX);
      const by = cyOf(b.tileY);
      ctx.fillRect(bx, by, Math.max(1, b.width) * scale, Math.max(1, b.height) * scale);
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(bx, by, Math.max(1, b.width) * scale, Math.max(1, b.height) * scale);
    }

    // Zone Signposts
    for (const sign of ZONE_SIGNPOSTS) {
      const sx = cxOf(sign.tileX) + 0.5 * scale;
      const sy = cyOf(sign.tileY) + 0.5 * scale;
      ctx.fillStyle = sign.color;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 3);
      ctx.lineTo(sx + 3, sy);
      ctx.lineTo(sx, sy + 3);
      ctx.lineTo(sx - 3, sy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    // Multiplayer peers
    for (const peer of onlinePlayers) {
      const px = cxOf(peer.tileX) + 0.5 * scale;
      const py = cyOf(peer.tileY) + 0.5 * scale;
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(px, py, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  }, [
    mapSystem,
    mapW,
    mapH,
    minX,
    maxX,
    minY,
    maxY,
    placedBuildings,
    farmPlotOwners,
    landParcels,
    ranchPlots,
    currentUserId,
    resourceNodes,
    onlinePlayers,
  ]);

  const clampPan = (nx: number, ny: number, targetZoom: number) => {
    const maxOffset = Math.max(0, (targetZoom - 1) * 180);
    return {
      x: Math.max(-maxOffset, Math.min(maxOffset, nx)),
      y: Math.max(-maxOffset, Math.min(maxOffset, ny)),
    };
  };

  const applyZoom = (nextZoom: number) => {
    const clamped = Math.max(1, Math.min(3.5, Number(nextZoom.toFixed(2))));
    setZoom(clamped);
    setPan((prev) => (clamped === 1 ? { x: 0, y: 0 } : clampPan(prev.x, prev.y, clamped)));
  };

  return (
    <div className={UI_THEME.backdrop} onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${UI_THEME.panel} max-w-2xl`}
      >
        {/* Header */}
        <div className={UI_THEME.header}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-950/75 border border-emerald-700/50 flex items-center justify-center text-emerald-300 shrink-0">
              <Compass size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white tracking-tight leading-snug truncate">
                Random City ကမ္ဘာ့မြေပုံ ({mapW} × {mapH})
              </h2>
              <p className="text-xs text-[#b7ad9d] leading-snug truncate">
                လက်ရှိဇုန်: <span className="text-amber-300 font-semibold">{currentZone}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="text-xs text-[#b7ad9d] font-mono hidden sm:block">
              <span className="text-white font-bold">X: {playerCoords.x}, Y: {playerCoords.y}</span>
            </div>

            <button
              onClick={onClose}
              aria-label="ကမ္ဘာ့မြေပုံ ပိတ်မည်"
              className={UI_THEME.closeBtn}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Interactive Map Body */}
        <div className="p-3 sm:p-5 overflow-y-auto flex flex-col items-center gap-3">
          {/* Zoom Toolbar & Compass Reference */}
          <div className="flex items-center justify-between w-full max-w-lg gap-2">
            <div className="text-[11px] text-[#b7ad9d] font-mono sm:hidden">
              X: <span className="text-white font-bold">{playerCoords.x}</span>, Y:{' '}
              <span className="text-white font-bold">{playerCoords.y}</span>
            </div>
            <div className="hidden sm:flex items-center gap-2 text-[10px] text-[#b7ad9d]">
              <span className="text-rose-300 font-bold">N (-Y)</span>
              <span>•</span>
              <span className="text-stone-300 font-bold">S (+Y)</span>
              <span>•</span>
              <span className="text-sky-300 font-bold">W (-X)</span>
              <span>•</span>
              <span className="text-amber-300 font-bold">E (+X)</span>
            </div>
            <div className="flex items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={() => applyZoom(zoom - 0.5)}
                disabled={zoom <= 1}
                aria-label="မြေပုံ ချုံ့မည်"
                title="မြေပုံ ချုံ့မည်"
                className="w-8 h-8 rounded-lg bg-[#27221b] hover:bg-[#352d24] disabled:opacity-40 text-stone-200 flex items-center justify-center border border-[#463c2f] cursor-pointer transition"
              >
                <ZoomOut size={14} />
              </button>
              <span className="text-xs font-mono text-stone-200 min-w-[44px] text-center">
                {zoom.toFixed(1)}x
              </span>
              <button
                type="button"
                onClick={() => applyZoom(zoom + 0.5)}
                disabled={zoom >= 3.5}
                aria-label="မြေပုံ ချဲ့မည်"
                title="မြေပုံ ချဲ့မည်"
                className="w-8 h-8 rounded-lg bg-[#27221b] hover:bg-[#352d24] disabled:opacity-40 text-stone-200 flex items-center justify-center border border-[#463c2f] cursor-pointer transition"
              >
                <ZoomIn size={14} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className="w-8 h-8 rounded-lg bg-[#27221b] hover:bg-[#352d24] text-stone-200 flex items-center justify-center border border-[#463c2f] cursor-pointer transition"
                title="မြေပုံချုံ့/ချဲ့ ပြန်စမည်"
                aria-label="မြေပုံချုံ့/ချဲ့ ပြန်စမည်"
              >
                <RotateCcw size={14} />
              </button>
            </div>
          </div>

          {/* Compass-Framed Interactive Zoomable / Pannable Map Viewport (proportional to expanded mapW:mapH) */}
          <div className="flex flex-col items-center gap-1.5 w-full">
            <div className="text-[10px] sm:text-[11px] font-bold text-rose-300 tracking-wide">
              ▲ {WORLD_COMPASS.NORTH.labelEn} {WORLD_COMPASS.NORTH.labelMy} (တောင်တန်း • -Y)
            </div>

            <div className="flex items-center justify-center gap-1.5 sm:gap-2 w-full">
              <div className="hidden sm:flex flex-col items-center text-[10px] font-bold text-sky-300 leading-tight shrink-0 w-11 text-center">
                <span>◀</span>
                <span>{WORLD_COMPASS.WEST.labelEn}</span>
                <span>{WORLD_COMPASS.WEST.labelMy}</span>
                <span className="text-[9px] text-sky-400/80 font-mono">(-X)</span>
              </div>

              <div
                style={{ aspectRatio: `${mapW} / ${mapH}` }}
                className="relative w-[272px] sm:w-[376px] max-w-full rounded-xl border-2 border-[#4d4234] bg-[#12100d] overflow-hidden shadow-2xl touch-none select-none shrink-0"
                onWheel={(e) => {
                  e.preventDefault();
                  applyZoom(zoom + (e.deltaY < 0 ? 0.35 : -0.35));
                }}
                onPointerDown={(e) => {
                  dragRef.current = {
                    active: true,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: pan.x,
                    origY: pan.y,
                  };
                }}
                onPointerMove={(e) => {
                  if (!dragRef.current.active || zoom <= 1) return;
                  const dx = e.clientX - dragRef.current.startX;
                  const dy = e.clientY - dragRef.current.startY;
                  setPan(clampPan(dragRef.current.origX + dx, dragRef.current.origY + dy, zoom));
                }}
                onPointerUp={() => {
                  dragRef.current.active = false;
                }}
                onPointerLeave={() => {
                  dragRef.current.active = false;
                }}
              >
                <div
                  style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    transformOrigin: 'center center',
                  }}
                  className="relative w-full h-full transition-transform duration-75 ease-out"
                >
                  <canvas ref={canvasRef} className="w-full h-full block" />

                  {/* Compact Zone Labels & Landmark Pins */}
                  <div
                    style={{ left: `${toPctX(30)}%`, top: `${toPctY(29)}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 text-[11px] pointer-events-none drop-shadow"
                    title="မြို့လယ်ရေပန်း"
                  >
                    ⛲
                  </div>
                  <div
                    style={{ left: `${toPctX(13)}%`, top: `${toPctY(23)}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 text-[10px] pointer-events-none drop-shadow"
                    title="မြို့တော်ခန်းမ (Town Hall)"
                  >
                    🏛️
                  </div>
                  <div
                    style={{ left: `${toPctX(23)}%`, top: `${toPctY(27)}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 text-[10px] pointer-events-none"
                    title="ဘားနဘီ ကုန်စုံဆိုင်"
                  >
                    🏪
                  </div>
                  <div
                    style={{ left: `${toPctX(34)}%`, top: `${toPctY(25)}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 text-[10px] pointer-events-none"
                    title="လက်မှုလုပ်ငန်းခုံ"
                  >
                    🔨
                  </div>
                  <div
                    style={{ left: `${toPctX(35)}%`, top: `${toPctY(87)}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 text-[10px] pointer-events-none"
                    title="ရွာရေတွင်း (Water Well)"
                  >
                    💧
                  </div>
                  <div
                    style={{ left: `${toPctX(39)}%`, top: `${toPctY(90)}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 text-[10px] pointer-events-none"
                    title="လယ်သမားကြီး မျိုးစေ့ဆိုင် (Farmer Thomas)"
                  >
                    🌾
                  </div>
                  <div
                    style={{ left: `${toPctX(-12)}%`, top: `${toPctY(63)}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 text-[10px] pointer-events-none"
                    title="မှန်ကြည်ရေကန် အနောက်ဆိပ်ခံတံတား"
                  >
                    🎣
                  </div>
                  <div
                    style={{ left: `${toPctX(72)}%`, top: `${toPctY(129)}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 text-[11px] pointer-events-none drop-shadow"
                    title="တောင်ဘက် သဘာဝဥယျာဉ်နှင့် ကလေးကစားကွင်း"
                  >
                    🎡
                  </div>

                  {/* Zone Overlays */}
                  <span
                    style={{ left: `${toPctX(42)}%`, top: `${toPctY(-54)}%` }}
                    className="absolute -translate-x-1/2 text-[7.5px] font-bold text-stone-200 bg-stone-950/85 px-1 rounded pointer-events-none whitespace-nowrap"
                  >
                    မြောက်ဘက် တောင်တန်းကြီး ⛰️
                  </span>
                  <span
                    style={{ left: `${toPctX(62)}%`, top: `${toPctY(-20)}%` }}
                    className="absolute -translate-x-1/2 text-[7.5px] font-bold text-lime-200 bg-stone-950/80 px-1 rounded pointer-events-none whitespace-nowrap"
                  >
                    မြောက်ဘက် မွေးမြူရေးဇုန်
                  </span>
                  <span
                    style={{ left: `${toPctX(-22)}%`, top: `${toPctY(-39)}%` }}
                    className="absolute -translate-x-1/2 text-[7.5px] font-bold text-emerald-200 bg-stone-950/75 px-1 rounded pointer-events-none whitespace-nowrap"
                  >
                    တောင်တန်းသစ်တော
                  </span>
                  <span
                    style={{ left: `${toPctX(-40)}%`, top: `${toPctY(62)}%` }}
                    className="absolute -translate-x-1/2 text-[7.5px] font-bold text-sky-200 bg-stone-950/75 px-1 rounded pointer-events-none whitespace-nowrap"
                  >
                    နေဝင်ဆည်းဆာအိုင်
                  </span>
                  <span
                    style={{ left: `${toPctX(-22)}%`, top: `${toPctY(105)}%` }}
                    className="absolute -translate-x-1/2 text-[7.5px] font-bold text-lime-200 bg-stone-950/75 px-1 rounded pointer-events-none whitespace-nowrap"
                  >
                    အနောက်မြက်ခင်း
                  </span>
                  <span
                    style={{ left: `${toPctX(24)}%`, top: `${toPctY(12)}%` }}
                    className="absolute -translate-x-1/2 text-[7.5px] font-bold text-lime-200 bg-stone-950/75 px-1 rounded pointer-events-none whitespace-nowrap"
                  >
                    မြောက်မြက်ခင်း
                  </span>
                  <span
                    style={{ left: `${toPctX(82)}%`, top: `${toPctY(18)}%` }}
                    className="absolute -translate-x-1/2 text-[7.5px] font-bold text-emerald-200 bg-stone-950/75 px-1 rounded pointer-events-none whitespace-nowrap"
                  >
                    သစ်တောကြီး
                  </span>
                  <span
                    style={{ left: `${toPctX(10)}%`, top: `${toPctY(64)}%` }}
                    className="absolute -translate-x-1/2 text-[7.5px] font-bold text-sky-200 bg-stone-950/75 px-1 rounded pointer-events-none whitespace-nowrap"
                  >
                    မှန်ကြည်ရေကန် 🐊
                  </span>
                  <span
                    style={{ left: `${toPctX(11)}%`, top: `${toPctY(100)}%` }}
                    className="absolute -translate-x-1/2 text-[7.5px] font-bold text-teal-200 bg-stone-950/80 px-1 rounded pointer-events-none whitespace-nowrap"
                  >
                    တောအုပ်ရေကန် 🐊
                  </span>
                  <span
                    style={{ left: `${toPctX(78)}%`, top: `${toPctY(72)}%` }}
                    className="absolute -translate-x-1/2 text-[7.5px] font-bold text-amber-200 bg-stone-950/75 px-1 rounded pointer-events-none whitespace-nowrap"
                  >
                    အခြေချရပ်ကွက်
                  </span>
                  <span
                    style={{ left: `${toPctX(73)}%`, top: `${toPctY(144)}%` }}
                    className="absolute -translate-x-1/2 text-[7.5px] font-bold text-emerald-200 bg-stone-950/80 px-1 rounded pointer-events-none whitespace-nowrap"
                  >
                    တောင်ဘက်ဥယျာဉ် 🌳
                  </span>
                  <span
                    style={{ left: `${toPctX(28)}%`, top: `${toPctY(164)}%` }}
                    className="absolute -translate-x-1/2 text-[7.5px] font-bold text-lime-200 bg-stone-950/75 px-1 rounded pointer-events-none whitespace-nowrap"
                  >
                    တောင်ဘက်လွင်ပြင်
                  </span>

                  {/* Pulsing Local Player Pin */}
                  <div
                    style={{
                      left: `${toPctX(playerCoords.x)}%`,
                      top: `${toPctY(playerCoords.y)}%`,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center pointer-events-none"
                  >
                    <div className="w-3.5 h-3.5 rounded-full bg-red-500/80 animate-ping absolute" />
                    <div className="w-3 h-3 rounded-full bg-red-500 border-2 border-white shadow relative flex items-center justify-center text-[7px] text-white font-bold">
                      ▲
                    </div>
                    <span className="text-[8px] font-bold bg-black/85 text-white px-1 rounded mt-0.5 whitespace-nowrap shadow">
                      သင်
                    </span>
                  </div>
                </div>
              </div>

              <div className="hidden sm:flex flex-col items-center text-[10px] font-bold text-amber-300 leading-tight shrink-0 w-11 text-center">
                <span>▶</span>
                <span>{WORLD_COMPASS.EAST.labelEn}</span>
                <span>{WORLD_COMPASS.EAST.labelMy}</span>
                <span className="text-[9px] text-amber-400/80 font-mono">(+X)</span>
              </div>
            </div>

            <div className="text-[10px] sm:text-[11px] font-bold text-stone-300 tracking-wide">
              ▼ {WORLD_COMPASS.SOUTH.labelEn} {WORLD_COMPASS.SOUTH.labelMy} (တောင်ဘက် • +Y)
            </div>
          </div>

          {/* Compact Legend */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-stone-200 w-full max-w-xl">
            <div className={`flex items-center gap-1.5 p-2 ${UI_THEME.subCard}`}>
              <span className="w-3 h-3 rounded-sm bg-[#d4a373] shrink-0" />
              <span className="truncate">လမ်းမ / တံတား</span>
            </div>
            <div className={`flex items-center gap-1.5 p-2 ${UI_THEME.subCard}`}>
              <span className="w-3 h-3 rounded-sm bg-[#0284c7] shrink-0" />
              <span className="truncate">ရေကန် / မြစ် (🐟)</span>
            </div>
            <div className={`flex items-center gap-1.5 p-2 ${UI_THEME.subCard}`}>
              <span className="w-3 h-3 rounded-sm border-2 border-[#22c55e] bg-[#16a34a]/40 shrink-0" />
              <span className="truncate">သင့်မြေကွက် / ဥယျာဉ်</span>
            </div>
            <div className={`flex items-center gap-1.5 p-2 ${UI_THEME.subCard}`}>
              <span className="w-3 h-3 rounded-sm border-2 border-[#f59e0b] shrink-0" />
              <span className="truncate">ဝယ်ယူနိုင်သော မြေကွက်</span>
            </div>
            <div className={`flex items-center gap-1.5 p-2 ${UI_THEME.subCard}`}>
              <span className="w-3 h-3 rounded-sm bg-[#f97316] shrink-0" />
              <span className="truncate">အိမ်ခြံ ({placedBuildings.length})</span>
            </div>
            <div className={`flex items-center gap-1.5 p-2 ${UI_THEME.subCard}`}>
              <span className="text-red-400 font-bold shrink-0">▲</span>
              <span className="truncate">သင့်တည်နေရာ</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
