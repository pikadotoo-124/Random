/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, X, Move, AlertCircle, MapPin, RotateCw, Sparkles, Wrench } from 'lucide-react';
import { getModularBuildingSpec } from '../game/data/BuildingCatalog';
import {
  computeNonBlockingBuildHudLayout,
  type PlayerScreenAnchor,
  type SafeAreaInsets,
} from '../game/farming/waterPromptPosition';
import { BuildingSystem } from '../game/systems/BuildingSystem';
import { isFenceBuildingType } from '../game/systems/FenceTopology';
import { isDecorativePathType } from '../game/systems/PathTopology';
import { BuildingType, FenceRotation, PlacedBuilding } from '../game/types';
import { UI_THEME } from './uiTheme';

interface BuildingPlacementHUDProps {
  buildingType: BuildingType;
  isMoving?: boolean;
  tileX: number;
  tileY: number;
  rotation?: FenceRotation;
  valid: boolean;
  reason?: string;
  stockLabel?: string;
  comboHint?: string;
  playerScreenAnchor?: PlayerScreenAnchor | null;
  targetTileScreenAnchor?: PlayerScreenAnchor | null;
  isTouchMode?: boolean;
  ownedBuildingAtTile?: PlacedBuilding | null;
  isPinned?: boolean;
  onUnpin?: () => void;
  onManageExisting?: (building: PlacedBuilding) => void;
  onRotate?: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

function readViewportMetrics(): { width: number; height: number; safeArea: SafeAreaInsets } {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { width: 1280, height: 720, safeArea: { top: 0, right: 0, bottom: 0, left: 0 } };
  }
  const vv = window.visualViewport;
  const width = Math.round(vv?.width || window.innerWidth || 1280);
  const height = Math.round(vv?.height || window.innerHeight || 720);

  let safeArea: SafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 };
  try {
    const probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top);padding-right:env(safe-area-inset-right);padding-bottom:env(safe-area-inset-bottom);padding-left:env(safe-area-inset-left);';
    document.body.appendChild(probe);
    const cs = window.getComputedStyle(probe);
    safeArea = {
      top: parseFloat(cs.paddingTop) || 0,
      right: parseFloat(cs.paddingRight) || 0,
      bottom: parseFloat(cs.paddingBottom) || 0,
      left: parseFloat(cs.paddingLeft) || 0,
    };
    probe.remove();
  } catch {
    // Ignore environments without computed safe-area support
  }
  return { width, height, safeArea };
}

export const BuildingPlacementHUD: React.FC<BuildingPlacementHUDProps> = ({
  buildingType,
  isMoving = false,
  tileX,
  tileY,
  rotation = 0,
  valid,
  reason,
  stockLabel,
  comboHint,
  playerScreenAnchor = null,
  targetTileScreenAnchor = null,
  isTouchMode = false,
  ownedBuildingAtTile = null,
  isPinned = false,
  onUnpin,
  onManageExisting,
  onRotate,
  onConfirm,
  onCancel,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [measuredSize, setMeasuredSize] = useState<{ width: number; height: number } | null>(null);
  const [viewportMetrics, setViewportMetrics] = useState(readViewportMetrics);

  const spec = getModularBuildingSpec(buildingType);
  const footprint = BuildingSystem.getFootprint(buildingType);
  const info = {
    name: spec?.title || 'အဆောက်အအုံ',
    size: spec?.sizeLabel || '၁×၁',
    icon: spec?.icon || '🏗️',
  };

  const isFence = isFenceBuildingType(buildingType);
  const isPath = isDecorativePathType(buildingType);
  const supportsRotate = isFence || isPath;

  useEffect(() => {
    const update = () => setViewportMetrics(readViewportMetrics());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, []);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const syncMeasure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nextW = Math.ceil(rect.width);
        const nextH = Math.ceil(rect.height);
        setMeasuredSize((prev) =>
          prev && Math.abs(prev.width - nextW) <= 1 && Math.abs(prev.height - nextH) <= 1
            ? prev
            : { width: nextW, height: nextH }
        );
      }
    };
    syncMeasure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncMeasure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [buildingType, isMoving, valid, reason, stockLabel, comboHint, ownedBuildingAtTile, isTouchMode]);

  const effectivePlayerAnchor: PlayerScreenAnchor = playerScreenAnchor ?? {
    x: viewportMetrics.width * 0.5,
    y: viewportMetrics.height * 0.5,
    viewportWidth: viewportMetrics.width,
    viewportHeight: viewportMetrics.height,
  };
  const effectiveTargetAnchor: PlayerScreenAnchor | null = targetTileScreenAnchor
    ? {
        ...targetTileScreenAnchor,
        viewportWidth: viewportMetrics.width,
        viewportHeight: viewportMetrics.height,
      }
    : null;

  const layout = computeNonBlockingBuildHudLayout(
    {
      ...effectivePlayerAnchor,
      viewportWidth: viewportMetrics.width,
      viewportHeight: viewportMetrics.height,
    },
    effectiveTargetAnchor,
    {
      isMobile: isTouchMode,
      cardHeight: measuredSize?.height,
      safeArea: viewportMetrics.safeArea,
      targetFootprint: footprint,
    }
  );

  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      ref={cardRef}
      onTouchStart={stopProp}
      onPointerDown={stopProp}
      onPointerMove={stopProp}
      style={{
        left: `${layout.left}px`,
        top: `${layout.top}px`,
        width: `${layout.width}px`,
        maxWidth: `${layout.maxWidth}px`,
      }}
      className="fixed z-40 select-none pointer-events-auto transition-[left,top] duration-150 ease-out"
    >
      <div className="rc-panel-enter rounded-xl border border-[#c49a6c]/65 bg-gradient-to-b from-[#3d2817]/95 via-[#312012]/95 to-[#24160b]/95 shadow-[0_10px_28px_rgba(12,7,3,0.72),inset_0_1px_0_rgba(254,243,199,0.2)] p-2.5 text-[#fef3c7] backdrop-blur-sm space-y-1.5 overflow-hidden">
        {/* Compact Header */}
        <div className="flex items-center justify-between gap-1.5 border-b border-[#b08350]/35 pb-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-base leading-none shrink-0">{info.icon}</span>
            <div className="min-w-0">
              <div className="flex items-center gap-1 min-w-0">
                <h3 className="text-[11px] sm:text-xs font-bold text-[#fef3c7] leading-tight truncate">
                  {isMoving ? `ရွှေ့: ${info.name}` : info.name}
                </h3>
                <span className="text-[9px] px-1 py-0.5 rounded bg-[#22150a]/90 border border-[#b08350]/45 text-[#e6d2b5] font-mono shrink-0">
                  {info.size}
                </span>
              </div>
              {(supportsRotate || (isFence && stockLabel)) && (
                <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                  {supportsRotate && (
                    <span className="text-[9px] px-1 py-0.2 rounded bg-amber-500/20 border border-amber-400/35 text-amber-200 leading-tight">
                      {isPath ? (rotation % 2 === 0 ? '↖↘' : '↗↙') : `R${rotation + 1}`}
                    </span>
                  )}
                  {isFence && stockLabel && (
                    <span className="text-[9px] px-1 py-0.2 rounded bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 font-mono leading-tight">
                      {stockLabel}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {isPinned && !isTouchMode && onUnpin ? (
            <button
              type="button"
              onClick={onUnpin}
              title="မောက်စ်ဖြင့် နေရာလွတ်ပြန်ရွှေ့ရန် (Unlock hover)"
              className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-950/85 hover:bg-amber-900/90 border border-amber-400/60 text-[10px] font-mono text-amber-200 shrink-0 cursor-pointer transition"
            >
              <MapPin size={10} className="text-amber-300 shrink-0" />
              <span>
                {tileX},{tileY}
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#22150a]/90 border border-[#b08350]/50 text-[10px] font-mono text-[#fde68a] shrink-0">
              <MapPin size={10} className="text-emerald-300 shrink-0" />
              <span>
                {tileX},{tileY}
              </span>
            </div>
          )}
        </div>

        {/* Status Indicator (Wraps safely across 2 lines without horizontal overflow) */}
        {valid && comboHint ? (
          <div className="flex items-start gap-1.5 px-2 py-1 rounded-lg text-[10px] font-semibold border bg-amber-950/70 border-amber-400/50 text-amber-200">
            <Sparkles size={12} className="text-amber-300 shrink-0 mt-0.5" />
            <span className="leading-snug line-clamp-2 break-words">{comboHint}</span>
          </div>
        ) : (
          <div
            className={`flex items-start gap-1.5 px-2 py-1 rounded-lg text-[10px] font-semibold border ${
              valid
                ? 'bg-emerald-950/70 border-emerald-500/45 text-emerald-200'
                : 'bg-rose-950/75 border-rose-500/50 text-rose-200'
            }`}
          >
            {valid ? (
              <>
                <Check size={12} className="text-emerald-300 shrink-0 mt-0.5" />
                <span className="leading-snug line-clamp-2">ဆောက်လုပ်နိုင်သည်</span>
              </>
            ) : (
              <>
                <AlertCircle size={12} className="text-rose-300 shrink-0 mt-0.5" />
                <span className="leading-snug line-clamp-2 break-words">
                  {reason || 'ဤနေရာတွင် မရပါ'}
                </span>
              </>
            )}
          </div>
        )}

        {/* Responsive Action Row (Flex-wrap guarantees zero horizontal clipping even on 360px portrait) */}
        <div className="flex flex-wrap items-center justify-end gap-1.5 pt-0.5">
          {supportsRotate && onRotate && (
            <button
              type="button"
              onClick={onRotate}
              title="လှည့်မည် [R]"
              aria-label="လှည့်မည်"
              className="px-2 py-1.5 min-h-[36px] rounded-lg text-[11px] font-bold bg-[#22150a]/90 hover:bg-[#4e341e] text-[#fde68a] border border-[#b08350]/55 transition flex items-center gap-1 cursor-pointer active:scale-95 shrink-0"
            >
              <RotateCw size={12} />
              {!isTouchMode && <span className="font-mono text-[10px]">R</span>}
            </button>
          )}

          {ownedBuildingAtTile && onManageExisting && (
            <button
              type="button"
              onClick={() => onManageExisting(ownedBuildingAtTile)}
              title="ရှိပြီးသားပစ္စည်းကို စီမံ/ဖျက်မည်"
              className="px-2 py-1.5 min-h-[36px] rounded-lg text-[10px] font-bold bg-amber-900/75 hover:bg-amber-800/85 text-amber-100 border border-amber-400/50 transition flex items-center gap-1 cursor-pointer active:scale-95 shrink-0"
            >
              <Wrench size={11} />
              <span>စီမံ/ဖျက်</span>
            </button>
          )}

          <button
            type="button"
            onClick={onCancel}
            aria-label="ပယ်ဖျက်"
            className="px-2.5 py-1.5 min-h-[36px] rounded-lg text-[11px] font-semibold bg-[#22150a]/90 border border-[#b08350]/50 hover:bg-[#4e341e] text-[#f5e6cf] transition flex items-center gap-1 cursor-pointer active:scale-95 shrink-0"
          >
            <X size={12} />
            <span>ပိတ်</span>
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={!valid}
            className={`px-3 py-1.5 min-h-[36px] rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 ${
              valid ? UI_THEME.primaryGreenBtn : UI_THEME.disabledBtn
            }`}
          >
            {isMoving ? <Move size={12} /> : <Check size={12} />}
            <span>{isMoving ? 'ရွှေ့' : 'ဆောက်'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

