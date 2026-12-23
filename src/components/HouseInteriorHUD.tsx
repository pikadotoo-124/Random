/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Armchair,
  Check,
  ChevronDown,
  ChevronUp,
  DoorOpen,
  Globe,
  Lock,
  MapPin,
  Move,
  RotateCw,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  INTERIOR_FURNITURE_CATALOG,
  INTERIOR_FURNITURE_TYPES,
  getHouseInteriorTemplate,
} from '../game/data/HouseInteriorCatalog';
import {
  computeInteriorRoomBarLayout,
  computeNonBlockingBuildHudLayout,
  type PlayerScreenAnchor,
  type SafeAreaInsets,
} from '../game/farming/waterPromptPosition';
import type {
  InteriorBuildHudStatus,
  InteriorSelectedFurnitureInfo,
} from '../game/scenes/HouseInteriorScene';
import type {
  HouseInteriorPrivacy,
  HouseInteriorRecord,
  InteriorFurnitureType,
  InventorySlot,
} from '../game/types';
import { UI_THEME } from './uiTheme';

interface HouseInteriorHUDProps {
  interior: HouseInteriorRecord;
  isOwner: boolean;
  indoorPlayerCount: number;
  inventorySlots: InventorySlot[];
  inventoryVersion: number;
  buildStatus: InteriorBuildHudStatus | null;
  selectedFurniture: InteriorSelectedFurnitureInfo | null;
  isTouchMode: boolean;
  isOverlayOpen: boolean;
  isHudExpanded?: boolean;
  isContextualHudVisible?: boolean;
  playerScreenAnchor?: PlayerScreenAnchor | null;
  targetTileScreenAnchor?: PlayerScreenAnchor | null;
  onExitHouse: () => void;
  onChangePrivacy: (privacy: HouseInteriorPrivacy) => void;
  onStartPlaceFurniture: (type: InteriorFurnitureType) => void;
  onCancelBuild: () => void;
  onRotateBuild: () => void;
  onConfirmBuild: () => void;
  onUnpinBuild: () => void;
  onMoveSelected: () => void;
  onRotateSelected: () => void;
  onRemoveSelected: () => void;
  onCloseSelected: () => void;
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

const ROTATION_LABELS = ['0°', '90°', '180°', '270°'] as const;

export const HouseInteriorHUD: React.FC<HouseInteriorHUDProps> = ({
  interior,
  isOwner,
  indoorPlayerCount,
  inventorySlots,
  inventoryVersion,
  buildStatus,
  selectedFurniture,
  isTouchMode,
  isOverlayOpen,
  isHudExpanded = true,
  isContextualHudVisible = true,
  playerScreenAnchor = null,
  targetTileScreenAnchor = null,
  onExitHouse,
  onChangePrivacy,
  onStartPlaceFurniture,
  onCancelBuild,
  onRotateBuild,
  onConfirmBuild,
  onUnpinBuild,
  onMoveSelected,
  onRotateSelected,
  onRemoveSelected,
  onCloseSelected,
}) => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [viewportMetrics, setViewportMetrics] = useState(readViewportMetrics);
  const floatingCardRef = useRef<HTMLDivElement | null>(null);
  const [measuredCardSize, setMeasuredCardSize] = useState<{ width: number; height: number } | null>(null);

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

  useEffect(() => {
    if (buildStatus?.active || selectedFurniture || isOverlayOpen || !isContextualHudVisible) {
      setIsDrawerOpen(false);
    }
  }, [buildStatus?.active, selectedFurniture, isOverlayOpen, isContextualHudVisible]);

  const showBuildCard = Boolean(buildStatus?.active && buildStatus.furnitureType && !isOverlayOpen);
  const showSelectedCard = Boolean(selectedFurniture && !showBuildCard && !isOverlayOpen);
  const isBuildOrManageActive = showBuildCard || showSelectedCard;

  useLayoutEffect(() => {
    const el = floatingCardRef.current;
    if (!el || (!showBuildCard && !showSelectedCard)) return;
    const syncMeasure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nextW = Math.ceil(rect.width);
        const nextH = Math.ceil(rect.height);
        setMeasuredCardSize((prev) =>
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
  }, [
    showBuildCard,
    showSelectedCard,
    buildStatus?.furnitureType,
    buildStatus?.valid,
    buildStatus?.isPinned,
    buildStatus?.reason,
    selectedFurniture?.furniture.id,
    selectedFurniture?.furniture.rotation,
  ]);

  const bagCounts = useMemo(() => {
    const map = new Map<InteriorFurnitureType, number>();
    for (const slot of inventorySlots) {
      if (INTERIOR_FURNITURE_TYPES.includes(slot.item as InteriorFurnitureType)) {
        const key = slot.item as InteriorFurnitureType;
        map.set(key, (map.get(key) || 0) + (slot.quantity || 0));
      }
    }
    return map;
  }, [inventorySlots, inventoryVersion]);

  const totalBagFurnitureCount = useMemo(() => {
    let total = 0;
    for (const qty of bagCounts.values()) total += qty;
    return total;
  }, [bagCounts]);

  const template = getHouseInteriorTemplate(interior.houseType);
  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const roomBarLayout = computeInteriorRoomBarLayout({
    viewportWidth: viewportMetrics.width,
    viewportHeight: viewportMetrics.height,
    safeArea: viewportMetrics.safeArea,
    isHudExpanded,
    isBuildActive: isBuildOrManageActive,
  });

  const isCompactLandscape = Boolean(
    (isTouchMode || viewportMetrics.width < 640 || viewportMetrics.height <= 500) &&
      viewportMetrics.width > viewportMetrics.height &&
      viewportMetrics.height <= 500
  );
  const isMobileLayout = isTouchMode || viewportMetrics.width < 640 || viewportMetrics.height <= 500;

  const effectiveAnchor: PlayerScreenAnchor = playerScreenAnchor ?? {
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

  const cardLayout =
    showBuildCard || showSelectedCard
      ? computeNonBlockingBuildHudLayout(
          {
            ...effectiveAnchor,
            viewportWidth: viewportMetrics.width,
            viewportHeight: viewportMetrics.height,
          },
          effectiveTargetAnchor,
          {
            isMobile: isMobileLayout,
            cardWidth: measuredCardSize?.width,
            cardHeight: measuredCardSize?.height,
            safeArea: viewportMetrics.safeArea,
            targetFootprint: { width: 1, height: 1 },
            topReserveExtra: isCompactLandscape ? 42 : viewportMetrics.width >= 640 ? 34 : 0,
            extraAvoidBoxes: [roomBarLayout.avoidBox],
          }
        )
      : null;

  const isNextPrivacyOwner = interior.visitorPrivacy !== 'owner_only';

  const showRoomBar = Boolean(!isOverlayOpen && (isContextualHudVisible || isBuildOrManageActive));

  return (
    <>
      {/* 1. Compact Single-Row Sub-Header Room Bar (docked clear of TopNavHUD menu & center room) */}
      {showRoomBar && (
        <div
          className="fixed z-20 pointer-events-auto"
          style={{
            left: `${roomBarLayout.left}px`,
            top: `${roomBarLayout.top}px`,
            maxWidth: `${roomBarLayout.maxWidth}px`,
          }}
          onTouchStart={stopProp}
          onPointerDown={stopProp}
        >
          <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5 rounded-xl border border-[#c49a6c]/65 bg-gradient-to-b from-[#3d2817]/95 via-[#312012]/95 to-[#24160b]/95 shadow-[0_8px_20px_rgba(12,7,3,0.62),inset_0_1px_0_rgba(254,243,199,0.2)] px-2 py-1 text-[#fef3c7] backdrop-blur-md overflow-hidden">
            {/* Compact Room & Occupant Info */}
            <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-bold leading-none whitespace-nowrap min-w-0">
              <span className="shrink-0" aria-hidden="true">
                🏡
              </span>
              <span className="truncate max-w-[90px] sm:max-w-[140px]">
                {template.titleMy}
              </span>
              <span className="hidden md:inline text-[#a8865d]" aria-hidden="true">
                ·
              </span>
              <span className="hidden md:inline text-[#e6d2b5] font-medium truncate max-w-[84px]">
                {interior.ownerName}
              </span>
              <span className="text-[#a8865d]" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-amber-200 shrink-0">
                {indoorPlayerCount}ဦး
              </span>
            </div>

            {/* Exit House Action */}
            <button
              type="button"
              onClick={onExitHouse}
              title="အိမ်အပြင်သို့ ထွက်မည် [E]"
              className="min-h-[34px] sm:min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/45 border border-emerald-400/55 text-emerald-100 text-[10px] sm:text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition"
            >
              <DoorOpen size={12} />
              <span>ထွက်</span>
            </button>

            {/* Owner-Only Privacy Switch & Furniture Picker Toggle */}
            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onChangePrivacy(isNextPrivacyOwner ? 'owner_only' : 'everyone')
                  }
                  title={
                    interior.visitorPrivacy === 'owner_only'
                      ? 'လက်ရှိ: ပိုင်ရှင်သာ (နှိပ်၍ အားလုံးဝင်နိုင်အောင် ပြောင်းမည်)'
                      : 'လက်ရှိ: အားလုံးဝင်နိုင် (နှိပ်၍ ပိုင်ရှင်သာ ပြောင်းမည်)'
                  }
                  aria-label="အိမ်တွင်းဝင်ခွင့် ပြောင်းလဲရန်"
                  className={`min-h-[34px] sm:min-h-[32px] px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 border cursor-pointer active:scale-95 transition ${
                    interior.visitorPrivacy === 'owner_only'
                      ? 'bg-[#22150a]/90 border-[#b08350]/55 text-amber-200 hover:bg-[#3a2614]'
                      : 'bg-sky-600/25 border-sky-400/55 text-sky-100 hover:bg-sky-600/40'
                  }`}
                >
                  {interior.visitorPrivacy === 'owner_only' ? (
                    <Lock size={11} />
                  ) : (
                    <Globe size={11} />
                  )}
                  <span className="hidden sm:inline">
                    {interior.visitorPrivacy === 'owner_only' ? 'ပိုင်ရှင်သာ' : 'အားလုံး'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsDrawerOpen((prev) => !prev)}
                  title="အိမ်တွင်း ပရိဘောဂအိတ် ဖွင့်/ပိတ်"
                  className={`min-h-[34px] sm:min-h-[32px] px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 border cursor-pointer active:scale-95 transition ${
                    isDrawerOpen
                      ? 'bg-gradient-to-b from-[#d99b38] to-[#b2741b] border-[#fde68a]/65 text-[#1d1105]'
                      : 'bg-[#291a0d]/90 border-[#c49a6c]/55 text-[#fde68a] hover:bg-[#3e2815]'
                  }`}
                >
                  <Armchair size={12} />
                  <span>
                    ပရိဘောဂ{totalBagFurnitureCount > 0 ? ` (${totalBagFurnitureCount})` : ''}
                  </span>
                  {isDrawerOpen ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                </button>
              </>
            )}
          </div>

          {/* 2. Scrollable Furniture Bag Drawer with Sticky Header & Sticky Footer */}
          {isOwner && isDrawerOpen && !showBuildCard && !showSelectedCard && (
            <div
              className="mt-1.5 w-[min(92vw,340px)] flex flex-col rounded-xl border border-[#c49a6c]/65 bg-gradient-to-b from-[#3d2817]/97 via-[#2f1e11]/97 to-[#21140a]/97 shadow-[0_12px_30px_rgba(10,6,2,0.75)] text-[#fef3c7] backdrop-blur-md overflow-hidden"
              style={{
                maxHeight: `${Math.max(
                  190,
                  viewportMetrics.height -
                    roomBarLayout.top -
                    (isCompactLandscape ? 58 : isMobileLayout ? 140 : 88)
                )}px`,
              }}
            >
              {/* Sticky Header */}
              <div className="shrink-0 flex items-center justify-between gap-2 px-2.5 py-2 border-b border-[#8e6a45]/45 bg-[#362313]/95">
                <span className="text-[11px] font-bold text-[#fde68a] truncate">
                  🪑 ပရိဘောဂများ ({totalBagFurnitureCount})
                </span>
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  aria-label="ပရိဘောဂစာရင်းပိတ်မည်"
                  className="w-7 h-7 rounded-lg bg-[#22150a]/85 hover:bg-[#4e341e] border border-[#8e6a45]/45 text-[#e6d2b5] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>

              {/* Scrollable Grid Body */}
              <div className="flex-1 overflow-y-auto p-2 grid grid-cols-2 gap-1.5 overscroll-contain">
                {INTERIOR_FURNITURE_TYPES.map((ftype) => {
                  const spec = INTERIOR_FURNITURE_CATALOG[ftype];
                  const qty = bagCounts.get(ftype) || 0;
                  return (
                    <button
                      key={ftype}
                      type="button"
                      disabled={qty <= 0}
                      onClick={() => {
                        setIsDrawerOpen(false);
                        onStartPlaceFurniture(ftype);
                      }}
                      className={`min-h-[40px] px-2 py-1.5 rounded-lg border text-left flex items-center justify-between gap-1.5 transition ${
                        qty > 0
                          ? 'bg-[#28190d]/95 hover:bg-[#422a16] border-[#c49a6c]/60 text-[#fef3c7] cursor-pointer active:scale-[0.98]'
                          : 'bg-[#1a1109]/70 border-[#5e452d]/30 text-[#9c876c] opacity-55 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm shrink-0">{spec.icon}</span>
                        <span className="text-[11px] font-semibold truncate">{spec.shortName}</span>
                      </div>
                      <span
                        className={`font-mono text-[10px] font-bold tabular-nums shrink-0 ${
                          qty > 0 ? 'text-emerald-300' : 'text-[#877259]'
                        }`}
                      >
                        ×{qty}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Sticky Footer */}
              <div className="shrink-0 flex items-center justify-between gap-2 px-2.5 py-2 border-t border-[#8e6a45]/45 bg-[#24160b]/95">
                <span className="text-[10px] text-[#d6be9b] leading-snug truncate">
                  {totalBagFurnitureCount > 0 ? 'နှိပ်၍ နေရာချပါ' : 'ဆိုင်/လက်မှုခုံတွင် ရယူနိုင်'}
                </span>
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="px-3 py-1 min-h-[30px] rounded-lg border border-[#8e6a45]/60 bg-[#3a2614] hover:bg-[#4d331b] text-[11px] font-bold text-[#fef3c7] whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition"
                >
                  ပိတ်မည်
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. Non-Blocking Furniture Placement Confirmation HUD (matches compact BuildingPlacementHUD) */}
      {showBuildCard && buildStatus && buildStatus.furnitureType && cardLayout && (
        <div
          ref={floatingCardRef}
          onTouchStart={stopProp}
          onPointerDown={stopProp}
          onPointerMove={stopProp}
          style={{
            left: `${cardLayout.left}px`,
            top: `${cardLayout.top}px`,
            width: `${cardLayout.width}px`,
            maxWidth: `${cardLayout.maxWidth}px`,
          }}
          className="rc-panel-enter fixed z-40 select-none pointer-events-auto transition-[left,top] duration-150 ease-out"
        >
          {(() => {
            const spec = INTERIOR_FURNITURE_CATALOG[buildStatus.furnitureType!];
            return (
              <div className="flex flex-col max-h-[calc(100dvh-132px)] rounded-xl border border-[#c49a6c]/65 bg-gradient-to-b from-[#3d2817]/95 via-[#312012]/95 to-[#24160b]/95 shadow-[0_10px_28px_rgba(12,7,3,0.72),inset_0_1px_0_rgba(254,243,199,0.2)] p-2.5 text-[#fef3c7] backdrop-blur-sm gap-1.5 overflow-hidden">
                {/* Compact Sticky Header */}
                <div className="shrink-0 flex items-center justify-between gap-1.5 border-b border-[#b08350]/35 pb-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-base leading-none shrink-0">{spec?.icon || '🪑'}</span>
                    <div className="min-w-0">
                      <h3 className="text-[11px] sm:text-xs font-bold text-[#fef3c7] leading-tight truncate">
                        {buildStatus.movingFurnitureId ? 'ရွှေ့: ' : ''}
                        {spec?.shortName || buildStatus.furnitureType}
                      </h3>
                      <div className="text-[9px] text-[#e6d2b5] font-mono tabular-nums leading-tight">
                        {ROTATION_LABELS[buildStatus.rotation] || '0°'}
                      </div>
                    </div>
                  </div>

                  {buildStatus.isPinned && !isTouchMode ? (
                    <button
                      type="button"
                      onClick={onUnpinBuild}
                      title="မောက်စ်ဖြင့် နေရာလွတ်ပြန်ရွှေ့ရန် (Unlock)"
                      className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-950/85 hover:bg-amber-900/90 border border-amber-400/60 text-[10px] font-mono text-amber-200 shrink-0 cursor-pointer transition"
                    >
                      <MapPin size={10} className="text-amber-300 shrink-0" />
                      <span>
                        {buildStatus.tileX},{buildStatus.tileY}
                      </span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#22150a]/90 border border-[#b08350]/50 text-[10px] font-mono text-[#fde68a] shrink-0">
                      <MapPin size={10} className="text-emerald-300 shrink-0" />
                      <span>
                        {buildStatus.tileX},{buildStatus.tileY}
                      </span>
                    </div>
                  )}
                </div>

                {/* Scrollable Status Body */}
                <div className="overflow-y-auto min-h-0">
                  <div
                    className={`flex items-start gap-1.5 px-2 py-1 rounded-lg text-[10px] font-semibold border ${
                      buildStatus.valid
                        ? 'bg-emerald-950/70 border-emerald-500/45 text-emerald-200'
                        : 'bg-rose-950/75 border-rose-500/50 text-rose-200'
                    }`}
                  >
                    {buildStatus.valid ? (
                      <>
                        <Check size={12} className="text-emerald-300 shrink-0 mt-0.5" />
                        <span className="leading-snug truncate">နေရာချနိုင်သည်</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle size={12} className="text-rose-300 shrink-0 mt-0.5" />
                        <span className="leading-snug line-clamp-2 break-words">
                          {buildStatus.reason || 'ဤနေရာတွင် မရပါ'}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Sticky Action Row */}
                <div className="shrink-0 flex flex-wrap items-center justify-end gap-1.5 pt-0.5">
                  {spec?.supportsRotation && (
                    <button
                      type="button"
                      onClick={onRotateBuild}
                      title="လှည့်မည် [R]"
                      aria-label="လှည့်မည်"
                      className="px-2 py-1.5 min-h-[38px] sm:min-h-[36px] rounded-lg text-[11px] font-bold bg-[#22150a]/90 hover:bg-[#4e341e] text-[#fde68a] border border-[#b08350]/55 transition flex items-center gap-1 cursor-pointer active:scale-95 shrink-0"
                    >
                      <RotateCw size={12} />
                      {!isTouchMode && <span className="font-mono text-[10px]">R</span>}
                    </button>
                  )}

                  {buildStatus.isPinned && isTouchMode && (
                    <button
                      type="button"
                      onClick={onUnpinBuild}
                      title="နေရာပြန်ရွေးရန် လွှတ်မည်"
                      className="px-2 py-1.5 min-h-[38px] sm:min-h-[36px] rounded-lg text-[10px] font-bold bg-[#22150a]/90 hover:bg-[#3a2513] border border-[#8e6a45]/55 text-[#e6d2b5] transition flex items-center gap-1 cursor-pointer active:scale-95 shrink-0"
                    >
                      <Unlock size={11} />
                      <span>လွှတ်</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onCancelBuild}
                    aria-label="ပယ်ဖျက်"
                    className="px-2.5 py-1.5 min-h-[38px] sm:min-h-[36px] rounded-lg text-[11px] font-semibold bg-[#22150a]/90 border border-[#b08350]/50 hover:bg-[#4e341e] text-[#f5e6cf] transition flex items-center gap-1 cursor-pointer active:scale-95 shrink-0"
                  >
                    <X size={12} />
                    <span>ပိတ်</span>
                  </button>

                  <button
                    type="button"
                    disabled={!buildStatus.valid}
                    onClick={onConfirmBuild}
                    className={`px-3 py-1.5 min-h-[38px] sm:min-h-[36px] rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 ${
                      buildStatus.valid ? UI_THEME.primaryGreenBtn : UI_THEME.disabledBtn
                    }`}
                  >
                    {buildStatus.movingFurnitureId ? <Move size={12} /> : <Check size={12} />}
                    <span>{buildStatus.movingFurnitureId ? 'ရွှေ့' : 'ချ'}</span>
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 4. Non-Blocking Selected Placed Furniture Action Card (compact, beside furniture/player) */}
      {showSelectedCard && selectedFurniture && cardLayout && (
        <div
          ref={floatingCardRef}
          onTouchStart={stopProp}
          onPointerDown={stopProp}
          onPointerMove={stopProp}
          style={{
            left: `${cardLayout.left}px`,
            top: `${cardLayout.top}px`,
            width: `${cardLayout.width}px`,
            maxWidth: `${cardLayout.maxWidth}px`,
          }}
          className="rc-panel-enter fixed z-40 select-none pointer-events-auto transition-[left,top] duration-150 ease-out"
        >
          {(() => {
            const spec = INTERIOR_FURNITURE_CATALOG[selectedFurniture.furniture.type];
            return (
              <div className="flex flex-col max-h-[calc(100dvh-132px)] rounded-xl border border-[#c49a6c]/65 bg-gradient-to-b from-[#3d2817]/95 via-[#312012]/95 to-[#24160b]/95 shadow-[0_10px_28px_rgba(12,7,3,0.72),inset_0_1px_0_rgba(254,243,199,0.2)] p-2.5 text-[#fef3c7] backdrop-blur-sm gap-1.5 overflow-hidden">
                <div className="shrink-0 flex items-center justify-between gap-1.5 border-b border-[#b08350]/35 pb-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-base leading-none shrink-0">{selectedFurniture.icon}</span>
                    <div className="min-w-0 leading-tight">
                      <div className="text-[11px] sm:text-xs font-bold text-[#fef3c7] truncate">
                        {spec?.shortName || selectedFurniture.title}
                      </div>
                      <div className="text-[9px] text-[#e6d2b5] truncate">
                        {selectedFurniture.furniture.isStarter
                          ? 'မူလပရိဘောဂ'
                          : 'သိမ်းပါက အိတ်ထဲပြန်ရောက်မည်'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onCloseSelected}
                    aria-label="ပိတ်မည်"
                    className="w-7 h-7 sm:w-6 sm:h-6 rounded-lg bg-[#22150a]/85 hover:bg-[#4e341e] border border-[#8e6a45]/45 text-[#e6d2b5] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                </div>

                <div className="shrink-0 flex items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={onMoveSelected}
                    className="flex-1 min-h-[38px] sm:min-h-[36px] px-2 py-1.5 rounded-lg bg-gradient-to-b from-[#d99b38] to-[#b2741b] hover:from-[#e4aa49] hover:to-[#c28121] text-[#1d1105] border border-[#fde68a]/55 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer active:scale-[0.97]"
                  >
                    <Move size={12} />
                    <span>ရွှေ့</span>
                  </button>

                  {spec?.supportsRotation && (
                    <button
                      type="button"
                      onClick={onRotateSelected}
                      className="flex-1 min-h-[38px] sm:min-h-[36px] px-2 py-1.5 rounded-lg bg-[#2a1b0e] hover:bg-[#422a16] border border-[#c49a6c]/55 text-[#fde68a] font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer active:scale-[0.97]"
                    >
                      <RotateCw size={12} />
                      <span>လှည့်</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onRemoveSelected}
                    className="flex-1 min-h-[38px] sm:min-h-[36px] px-2 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/75 text-rose-200 border border-rose-500/50 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer active:scale-[0.97]"
                  >
                    <Trash2 size={12} />
                    <span>သိမ်း</span>
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </>
  );
};
