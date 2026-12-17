/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Armchair,
  Check,
  ChevronDown,
  ChevronUp,
  DoorOpen,
  Globe,
  Lock,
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
    if (buildStatus?.active || selectedFurniture) {
      setIsDrawerOpen(false);
    }
  }, [buildStatus?.active, selectedFurniture]);

  const showBuildCard = Boolean(buildStatus?.active && buildStatus.furnitureType && !isOverlayOpen);
  const showSelectedCard = Boolean(selectedFurniture && !showBuildCard && !isOverlayOpen);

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
  }, [showBuildCard, showSelectedCard, buildStatus?.furnitureType, buildStatus?.valid, buildStatus?.isPinned, selectedFurniture?.furniture.id, selectedFurniture?.furniture.rotation]);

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

  const effectiveAnchor: PlayerScreenAnchor = playerScreenAnchor ?? {
    x: viewportMetrics.width * 0.5,
    y: viewportMetrics.height * 0.5,
    viewportWidth: viewportMetrics.width,
    viewportHeight: viewportMetrics.height,
  };

  const cardLayout =
    showBuildCard || showSelectedCard
      ? computeNonBlockingBuildHudLayout(
          {
            ...effectiveAnchor,
            viewportWidth: viewportMetrics.width,
            viewportHeight: viewportMetrics.height,
          },
          targetTileScreenAnchor,
          {
            isMobile: isTouchMode || viewportMetrics.width < 640 || viewportMetrics.height <= 500,
            cardWidth: measuredCardSize?.width,
            cardHeight: measuredCardSize?.height,
            safeArea: viewportMetrics.safeArea,
            targetFootprint: { width: 1, height: 1 },
          }
        )
      : null;

  const isNextPrivacyOwner = interior.visitorPrivacy !== 'owner_only';

  return (
    <>
      {/* 1. Compact Sub-Header Room Bar (positioned safely below TopNavHUD) */}
      {!isOverlayOpen && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-20 pointer-events-auto max-w-[96vw]"
          style={{
            top: 'max(3.65rem, calc(env(safe-area-inset-top) + 3.25rem))',
          }}
          onTouchStart={stopProp}
          onPointerDown={stopProp}
        >
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-xl border border-[#c49a6c]/65 bg-gradient-to-b from-[#3d2817]/95 via-[#312012]/95 to-[#24160b]/95 shadow-[0_8px_22px_rgba(12,7,3,0.65),inset_0_1px_0_rgba(254,243,199,0.2)] px-2.5 py-1.5 text-[#fef3c7] backdrop-blur-md">
            {/* Room & Occupant Info (clean unboxed metadata) */}
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold leading-none whitespace-nowrap px-1">
              <span>🏡</span>
              <span className="truncate max-w-[130px] sm:max-w-[200px]">{template.titleMy}</span>
              <span className="text-[#a8865d]" aria-hidden="true">·</span>
              <span className="text-[#e6d2b5] font-medium truncate max-w-[85px] sm:max-w-[120px]">
                {interior.ownerName}
              </span>
              <span className="text-[#a8865d]" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-amber-200">{indoorPlayerCount} ဦး</span>
            </div>

            {/* Exit House Action */}
            <button
              type="button"
              onClick={onExitHouse}
              className="min-h-[36px] px-2.5 py-1 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/45 border border-emerald-400/55 text-emerald-100 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition"
            >
              <DoorOpen size={13} />
              <span>အပြင်ထွက်</span>
            </button>

            {/* Owner-Only Privacy Switch & Furniture Picker Toggle */}
            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onChangePrivacy(isNextPrivacyOwner ? 'owner_only' : 'everyone')
                  }
                  title="အိမ်တွင်းဝင်ခွင့် ပြောင်းလဲရန်"
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 border cursor-pointer active:scale-95 transition ${
                    interior.visitorPrivacy === 'owner_only'
                      ? 'bg-[#22150a]/90 border-[#b08350]/55 text-amber-200 hover:bg-[#3a2614]'
                      : 'bg-sky-600/25 border-sky-400/55 text-sky-100 hover:bg-sky-600/40'
                  }`}
                >
                  {interior.visitorPrivacy === 'owner_only' ? (
                    <Lock size={12} />
                  ) : (
                    <Globe size={12} />
                  )}
                  <span>
                    {interior.visitorPrivacy === 'owner_only' ? 'ပိုင်ရှင်သာ' : 'အားလုံးဝင်နိုင်'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsDrawerOpen((prev) => !prev)}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 border cursor-pointer active:scale-95 transition ${
                    isDrawerOpen
                      ? 'bg-gradient-to-b from-[#d99b38] to-[#b2741b] border-[#fde68a]/65 text-[#1d1105]'
                      : 'bg-[#291a0d]/90 border-[#c49a6c]/55 text-[#fde68a] hover:bg-[#3e2815]'
                  }`}
                >
                  <Armchair size={13} />
                  <span>ပရိဘောဂ{totalBagFurnitureCount > 0 ? ` (${totalBagFurnitureCount})` : ''}</span>
                  {isDrawerOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>
              </>
            )}
          </div>

          {/* 2. Collapsible Furniture Bag Drawer for House Owner */}
          {isOwner && isDrawerOpen && !showBuildCard && !showSelectedCard && (
            <div className="mt-1.5 w-[min(92vw,420px)] mx-auto rounded-2xl border border-[#c49a6c]/65 bg-gradient-to-b from-[#3d2817]/97 via-[#2f1e11]/97 to-[#21140a]/97 shadow-[0_14px_34px_rgba(10,6,2,0.75)] p-3 text-[#fef3c7] backdrop-blur-md space-y-2">
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#8e6a45]/45">
                <span className="text-xs font-bold text-[#fde68a]">
                  🪑 အိတ်ထဲရှိ အိမ်တွင်းပရိဘောဂများ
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

              <div className="grid grid-cols-2 gap-1.5 max-h-[220px] overflow-y-auto pr-0.5">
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
                      className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition ${
                        qty > 0
                          ? 'bg-[#28190d]/95 hover:bg-[#422a16] border-[#c49a6c]/60 text-[#fef3c7] cursor-pointer active:scale-[0.98]'
                          : 'bg-[#1a1109]/70 border-[#5e452d]/30 text-[#9c876c] opacity-65 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-base shrink-0">{spec.icon}</span>
                        <span className="text-[11px] font-semibold truncate">{spec.shortName}</span>
                      </div>
                      <span
                        className={`font-mono text-[11px] font-bold tabular-nums shrink-0 ${
                          qty > 0 ? 'text-emerald-300' : 'text-[#877259]'
                        }`}
                      >
                        x{qty}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="text-[10px] text-[#d6be9b] leading-snug text-center pt-0.5">
                {totalBagFurnitureCount > 0
                  ? 'အသုံးပြုလိုသော ပရိဘောဂကို နှိပ်၍ အခန်းတွင်း နေရာချနိုင်ပါသည်'
                  : 'ကုန်စုံဆိုင် သို့မဟုတ် လက်မှုလုပ်ငန်းခုံတွင် ပရိဘောဂများ ဝယ်ယူ / ဖန်တီးနိုင်ပါသည်'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* 3. Non-Blocking Furniture Placement Confirmation HUD */}
      {showBuildCard && buildStatus && buildStatus.furnitureType && cardLayout && (
        <div
          ref={floatingCardRef}
          onTouchStart={stopProp}
          onPointerDown={stopProp}
          style={{
            left: `${cardLayout.left}px`,
            top: `${cardLayout.top}px`,
            width: `${cardLayout.width}px`,
            maxWidth: `${cardLayout.maxWidth}px`,
          }}
          className="rc-panel-enter fixed z-40 pointer-events-auto rounded-2xl border border-[#c49a6c]/70 bg-gradient-to-b from-[#3d2817]/96 via-[#2f1e11]/96 to-[#21140a]/96 shadow-[0_14px_34px_rgba(10,6,2,0.75),inset_0_1px_0_rgba(254,243,199,0.2)] text-[#fef3c7] backdrop-blur-md p-3 space-y-2 transition-[left,top] duration-150 ease-out"
        >
          {(() => {
            const spec = INTERIOR_FURNITURE_CATALOG[buildStatus.furnitureType!];
            return (
              <>
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#8e6a45]/45">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#22150a]/90 border border-[#b08350]/55 flex items-center justify-center text-base shrink-0">
                      {spec?.icon || '🪑'}
                    </div>
                    <div className="min-w-0 leading-tight">
                      <div className="text-xs font-bold text-[#fef3c7] truncate">
                        {buildStatus.movingFurnitureId ? 'နေရာရွှေ့နေသည်: ' : ''}
                        {spec?.shortName || buildStatus.furnitureType}
                      </div>
                      <div className="text-[10px] text-[#e6d2b5] font-mono tabular-nums">
                        ({buildStatus.tileX}, {buildStatus.tileY}) · {ROTATION_LABELS[buildStatus.rotation] || '0°'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onCancelBuild}
                    aria-label="ပယ်ဖျက်မည်"
                    className="w-7 h-7 rounded-lg bg-[#22150a]/85 hover:bg-[#4e341e] border border-[#8e6a45]/45 text-[#e6d2b5] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                </div>

                {!buildStatus.valid && buildStatus.reason && (
                  <div className="px-2 py-1.5 rounded-lg bg-rose-950/60 border border-rose-500/45 text-[10px] font-semibold text-rose-200 leading-snug">
                    {buildStatus.reason}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!buildStatus.valid}
                    onClick={onConfirmBuild}
                    className={`flex-1 min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                      buildStatus.valid
                        ? 'bg-gradient-to-b from-emerald-500 to-emerald-700 hover:from-emerald-400 hover:to-emerald-600 text-white border border-emerald-300/45 cursor-pointer active:scale-[0.98]'
                        : 'bg-[#2a2219] border border-[#4c3e2e] text-[#8a765e] cursor-not-allowed'
                    }`}
                  >
                    <Check size={14} />
                    <span>{buildStatus.movingFurnitureId ? 'ရွှေ့မည်' : 'ချမည်'}</span>
                  </button>

                  {spec?.supportsRotation && (
                    <button
                      type="button"
                      onClick={onRotateBuild}
                      className="min-h-[42px] px-2.5 py-2 rounded-xl bg-[#2a1b0e] hover:bg-[#422a16] border border-[#c49a6c]/55 text-[#fde68a] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer active:scale-[0.97]"
                    >
                      <RotateCw size={13} />
                      <span>လှည့်{isTouchMode ? '' : ' [R]'}</span>
                    </button>
                  )}

                  {buildStatus.isPinned && (
                    <button
                      type="button"
                      onClick={onUnpinBuild}
                      title="နေရာပြန်ရွေးရန် လွှတ်မည်"
                      className="min-h-[42px] px-2.5 py-2 rounded-xl bg-[#22150a] hover:bg-[#3a2513] border border-[#8e6a45]/55 text-[#e6d2b5] text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Unlock size={12} />
                      <span>လွှတ်</span>
                    </button>
                  )}
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* 4. Non-Blocking Selected Placed Furniture Action Card */}
      {showSelectedCard && selectedFurniture && cardLayout && (
        <div
          ref={floatingCardRef}
          onTouchStart={stopProp}
          onPointerDown={stopProp}
          style={{
            left: `${cardLayout.left}px`,
            top: `${cardLayout.top}px`,
            width: `${cardLayout.width}px`,
            maxWidth: `${cardLayout.maxWidth}px`,
          }}
          className="rc-panel-enter fixed z-40 pointer-events-auto rounded-2xl border border-[#c49a6c]/70 bg-gradient-to-b from-[#3d2817]/96 via-[#2f1e11]/96 to-[#21140a]/96 shadow-[0_14px_34px_rgba(10,6,2,0.75),inset_0_1px_0_rgba(254,243,199,0.2)] text-[#fef3c7] backdrop-blur-md p-3 space-y-2 transition-[left,top] duration-150 ease-out"
        >
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#8e6a45]/45">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#22150a]/90 border border-[#b08350]/55 flex items-center justify-center text-base shrink-0">
                {selectedFurniture.icon}
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-bold text-[#fef3c7] truncate">
                  {selectedFurniture.title}
                </div>
                <div className="text-[10px] text-[#e6d2b5]">
                  {selectedFurniture.furniture.isStarter
                    ? 'အိမ်မူလ ပရိဘောဂ'
                    : 'ပြန်သိမ်းပါက အိတ်ထဲ ပြန်ရောက်မည်'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseSelected}
              aria-label="ပိတ်မည်"
              className="w-7 h-7 rounded-lg bg-[#22150a]/85 hover:bg-[#4e341e] border border-[#8e6a45]/45 text-[#e6d2b5] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X size={13} />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={onMoveSelected}
              className="min-h-[42px] px-2 py-2 rounded-xl bg-gradient-to-b from-[#d99b38] to-[#b2741b] hover:from-[#e4aa49] hover:to-[#c28121] text-[#1d1105] border border-[#fde68a]/55 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer active:scale-[0.97]"
            >
              <Move size={12} />
              <span>ရွှေ့</span>
            </button>

            <button
              type="button"
              onClick={onRotateSelected}
              className="min-h-[42px] px-2 py-2 rounded-xl bg-[#2a1b0e] hover:bg-[#422a16] border border-[#c49a6c]/55 text-[#fde68a] font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer active:scale-[0.97]"
            >
              <RotateCw size={12} />
              <span>လှည့်</span>
            </button>

            <button
              type="button"
              onClick={onRemoveSelected}
              className="min-h-[42px] px-2 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/75 text-rose-200 border border-rose-500/50 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer active:scale-[0.97]"
            >
              <Trash2 size={12} />
              <span>သိမ်း</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
