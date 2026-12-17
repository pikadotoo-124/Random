/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Trash2, Move, Package, X, AlertTriangle, MapPin, DoorOpen, Mail, Lock, Globe } from 'lucide-react';
import { getModularBuildingSpec } from '../game/data/BuildingCatalog';
import { isHouseType } from '../game/data/HouseInteriorCatalog';
import {
  computeNonBlockingBuildHudLayout,
  type PlayerScreenAnchor,
  type SafeAreaInsets,
} from '../game/farming/waterPromptPosition';
import {
  isFenceBuildingType,
  isFenceGateType,
  isLampBuildingType,
} from '../game/systems/FenceTopology';
import { isDecorativePathType } from '../game/systems/PathTopology';
import { BuildingType, HouseInteriorPrivacy, PlacedBuilding } from '../game/types';

interface BuildingManageModalProps {
  building: PlacedBuilding;
  playerScreenAnchor?: PlayerScreenAnchor | null;
  isTouchMode?: boolean;
  onMove: (building: PlacedBuilding) => void;
  onDemolish: (building: PlacedBuilding) => void;
  onOpenStorage?: (building: PlacedBuilding) => void;
  onOpenMailbox?: (building: PlacedBuilding) => void;
  unclaimedMailboxCount?: number;
  onToggleGate?: (building: PlacedBuilding) => void;
  onEnterHouse?: (building: PlacedBuilding) => void;
  housePrivacy?: HouseInteriorPrivacy;
  onChangeHousePrivacy?: (building: PlacedBuilding, privacy: HouseInteriorPrivacy) => void;
  onClose: () => void;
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

export const BuildingManageModal: React.FC<BuildingManageModalProps> = ({
  building,
  playerScreenAnchor = null,
  isTouchMode = false,
  onMove,
  onDemolish,
  onOpenStorage,
  onOpenMailbox,
  unclaimedMailboxCount = 0,
  onToggleGate,
  onEnterHouse,
  housePrivacy = 'owner_only',
  onChangeHousePrivacy,
  onClose,
}) => {
  const [isConfirmingDemolish, setIsConfirmingDemolish] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [measuredSize, setMeasuredSize] = useState<{ width: number; height: number } | null>(null);
  const [viewportMetrics, setViewportMetrics] = useState(readViewportMetrics);

  useEffect(() => {
    setIsConfirmingDemolish(false);
  }, [building.id]);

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
  }, [building.id, building.isOpen, housePrivacy, isConfirmingDemolish, isTouchMode]);

  const spec = getModularBuildingSpec(building.type as BuildingType);
  const info = {
    name: spec?.title || 'အဆောက်အအုံ',
    size: `${spec?.sizeLabel || '၁×၁'} ကွက်`,
    icon: spec?.icon || '🏗️',
  };
  const isHouse = isHouseType(building.type);
  const isGate = isFenceGateType(building.type);
  const isRotatable = isFenceBuildingType(building.type) || isDecorativePathType(building.type);
  const attachedLampSpec =
    building.type === 'fence_corner_post' && isLampBuildingType(building.attachedLampType)
      ? getModularBuildingSpec(building.attachedLampType)
      : undefined;

  const effectiveAnchor: PlayerScreenAnchor = playerScreenAnchor ?? {
    x: viewportMetrics.width * 0.5,
    y: viewportMetrics.height * 0.5,
    viewportWidth: viewportMetrics.width,
    viewportHeight: viewportMetrics.height,
  };

  const layout = computeNonBlockingBuildHudLayout(
    {
      ...effectiveAnchor,
      viewportWidth: viewportMetrics.width,
      viewportHeight: viewportMetrics.height,
    },
    null,
    {
      isMobile: isTouchMode || viewportMetrics.width < 640 || viewportMetrics.height <= 500,
      cardWidth: measuredSize?.width,
      cardHeight: measuredSize?.height,
      safeArea: viewportMetrics.safeArea,
      targetFootprint: { width: building.width || 1, height: building.height || 1 },
    }
  );

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto bg-transparent"
      onClick={onClose}
    >
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          left: `${layout.left}px`,
          top: `${layout.top}px`,
          width: `${layout.width}px`,
          maxWidth: `${layout.maxWidth}px`,
        }}
        className="rc-panel-enter fixed rounded-2xl border border-[#c49a6c]/65 bg-gradient-to-b from-[#3d2817]/96 via-[#2f1e11]/96 to-[#21140a]/96 shadow-[0_14px_34px_rgba(10,6,2,0.72),inset_0_1px_0_rgba(254,243,199,0.2)] text-[#fef3c7] backdrop-blur-md p-3 space-y-2.5 transition-[left,top] duration-150 ease-out"
      >
        {/* Compact Wood/Parchment Header */}
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#8e6a45]/45">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#22150a]/90 border border-[#b08350]/55 flex items-center justify-center text-base shrink-0 shadow-inner">
              {info.icon}
            </div>
            <div className="min-w-0 leading-tight">
              <h2 className="text-xs font-bold text-[#fef3c7] truncate">{info.name}</h2>
              <div className="flex items-center flex-wrap gap-1.5 text-[10px] text-[#e6d2b5]/90 mt-0.5 font-mono">
                <span className="inline-flex items-center gap-0.5">
                  <MapPin size={10} className="text-emerald-300" />
                  {building.tileX},{building.tileY}
                </span>
                <span>·</span>
                <span className="font-sans">{info.size}</span>
                {isGate && (
                  <>
                    <span>·</span>
                    <span className={building.isOpen ? 'text-emerald-300 font-bold font-sans' : 'text-amber-200 font-sans'}>
                      {building.isOpen ? 'ဖွင့်' : 'ပိတ်'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ပိတ်မည်"
            className="w-7 h-7 rounded-lg bg-[#22150a]/85 hover:bg-[#4e341e] border border-[#8e6a45]/45 text-[#e6d2b5] hover:text-white flex items-center justify-center shrink-0 transition cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>

        {attachedLampSpec && (
          <div className="px-2.5 py-1.5 rounded-lg bg-[#22150a]/75 border border-[#b08350]/45 flex items-center justify-between gap-2 text-[10px]">
            <span className="text-[#e6d2b5]">တွဲဖက်မီးအိမ်</span>
            <span className="font-bold text-amber-200 truncate">
              {attachedLampSpec.icon} {attachedLampSpec.shortName || attachedLampSpec.title}
            </span>
          </div>
        )}

        {building.type === 'house_sign' && (
          <div className="px-2.5 py-1.5 rounded-lg bg-[#22150a]/75 border border-[#b08350]/45 flex items-center justify-between gap-2 text-[10px]">
            <span className="text-[#e6d2b5]">ပိုင်ရှင်</span>
            <span className="font-bold text-amber-200 truncate">
              🏡 {building.placedBy || 'ပိုင်ရှင်'}
            </span>
          </div>
        )}

        {!isConfirmingDemolish ? (
          <div className="space-y-1.5">
            {isHouse && onEnterHouse && (
              <button
                type="button"
                onClick={() => {
                  onEnterHouse(building);
                  onClose();
                }}
                className="w-full py-2 px-3 min-h-[40px] rounded-xl bg-emerald-600/32 hover:bg-emerald-600/45 border border-emerald-400/55 text-emerald-100 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-[0.98]"
              >
                <DoorOpen size={14} />
                <span>🚪 အိမ်ထဲဝင်ရန်</span>
              </button>
            )}

            {isHouse && onChangeHousePrivacy && (
              <div className="rounded-xl bg-[#22150a]/75 border border-[#8e6a45]/45 p-1.5 space-y-1">
                <div className="px-1 text-[10px] font-semibold text-[#e6d2b5]">
                  ဧည့်သည်ဝင်ခွင့် စည်းမျဉ်း
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => onChangeHousePrivacy(building, 'owner_only')}
                    className={`py-1.5 px-2 min-h-[34px] rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 border transition cursor-pointer ${
                      housePrivacy === 'owner_only'
                        ? 'bg-amber-500/25 border-amber-400/65 text-amber-100'
                        : 'bg-[#191007]/85 border-[#6d4f32]/40 text-[#c9b496] hover:text-white'
                    }`}
                  >
                    <Lock size={11} />
                    <span>ပိုင်ရှင်သာ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeHousePrivacy(building, 'everyone')}
                    className={`py-1.5 px-2 min-h-[34px] rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 border transition cursor-pointer ${
                      housePrivacy === 'everyone'
                        ? 'bg-emerald-500/25 border-emerald-400/65 text-emerald-100'
                        : 'bg-[#191007]/85 border-[#6d4f32]/40 text-[#c9b496] hover:text-white'
                    }`}
                  >
                    <Globe size={11} />
                    <span>အားလုံးဝင်နိုင်</span>
                  </button>
                </div>
              </div>
            )}

            {isGate && onToggleGate && (
              <button
                type="button"
                onClick={() => {
                  onToggleGate(building);
                  onClose();
                }}
                className="w-full py-2 px-3 min-h-[38px] rounded-xl bg-emerald-600/28 hover:bg-emerald-600/40 border border-emerald-400/50 text-emerald-100 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-[0.98]"
              >
                <DoorOpen size={14} />
                <span>{building.isOpen ? '🚪 တံခါးပိတ်မည်' : '🚪 တံခါးဖွင့်မည်'}</span>
              </button>
            )}

            {building.type === 'storage_box' && onOpenStorage && (
              <button
                type="button"
                onClick={() => {
                  onOpenStorage(building);
                  onClose();
                }}
                className="w-full py-2 px-3 min-h-[38px] rounded-xl bg-amber-500/25 hover:bg-amber-500/38 border border-amber-400/50 text-amber-100 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-[0.98]"
              >
                <Package size={14} />
                <span>သိုလှောင်သေတ္တာဖွင့်မည်</span>
              </button>
            )}

            {building.type === 'wooden_mailbox' && onOpenMailbox && (
              <button
                type="button"
                onClick={() => {
                  onOpenMailbox(building);
                  onClose();
                }}
                className="w-full py-2 px-3 min-h-[38px] rounded-xl bg-amber-500/25 hover:bg-amber-500/38 border border-amber-400/50 text-amber-100 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-[0.98]"
              >
                <Mail size={14} />
                <span>
                  📬 စာတိုက်ပုံးဖွင့်မည်
                  {unclaimedMailboxCount > 0 ? ` (${unclaimedMailboxCount})` : ''}
                </span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onMove(building);
                  onClose();
                }}
                className="py-2 px-2.5 min-h-[40px] rounded-xl bg-gradient-to-b from-[#d99b38] to-[#b2741b] hover:from-[#e4aa49] hover:to-[#c28121] text-[#1d1105] border border-[#fde68a]/55 font-bold text-[11px] flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer active:scale-[0.97]"
              >
                <Move size={13} />
                <span>{isRotatable ? 'ရွှေ့ / လှည့်' : 'နေရာရွှေ့'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsConfirmingDemolish(true)}
                className="py-2 px-2.5 min-h-[40px] rounded-xl bg-rose-950/55 hover:bg-rose-900/75 text-rose-200 border border-rose-500/50 font-bold text-[11px] flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-[0.97]"
              >
                <Trash2 size={13} className="text-rose-300" />
                <span>ဖျက်သိမ်း</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2 rounded-xl bg-rose-950/55 border border-rose-500/55 p-2.5">
            <div className="flex items-start gap-2 text-rose-200">
              <AlertTriangle size={15} className="shrink-0 text-rose-300 mt-0.5" />
              <p className="text-[11px] font-semibold leading-snug">
                {attachedLampSpec
                  ? `ခြံထောင့်တိုင် + ${attachedLampSpec.shortName || attachedLampSpec.title} ကို အိတ်ထဲပြန်ထည့်၍ ဖျက်သိမ်းမည်လား?`
                  : 'ဖျက်သိမ်းပြီး ပစ္စည်းကို အိတ်ထဲသို့ ပြန်ထည့်မည်လား?'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setIsConfirmingDemolish(false)}
                className="py-1.5 px-2 min-h-[36px] rounded-lg text-[11px] font-semibold bg-[#22150a]/90 hover:bg-[#3a2614] border border-[#8e6a45]/45 text-[#fef3c7] transition cursor-pointer"
              >
                မဖျက်ပါ
              </button>
              <button
                type="button"
                onClick={() => {
                  onDemolish(building);
                  onClose();
                }}
                className="py-1.5 px-2 min-h-[36px] rounded-lg text-[11px] font-bold bg-rose-600 hover:bg-rose-500 text-white shadow-sm transition cursor-pointer"
              >
                ဖျက်သိမ်းမည်
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
