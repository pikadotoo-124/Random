/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Trash2, Move, Package, X, AlertTriangle, MapPin, DoorOpen, Mail } from 'lucide-react';
import { getModularBuildingSpec } from '../game/data/BuildingCatalog';
import {
  isFenceBuildingType,
  isFenceGateType,
  isLampBuildingType,
} from '../game/systems/FenceTopology';
import { isDecorativePathType } from '../game/systems/PathTopology';
import { BuildingType, PlacedBuilding } from '../game/types';
import { UI_THEME } from './uiTheme';

interface BuildingManageModalProps {
  building: PlacedBuilding;
  onMove: (building: PlacedBuilding) => void;
  onDemolish: (building: PlacedBuilding) => void;
  onOpenStorage?: (building: PlacedBuilding) => void;
  onOpenMailbox?: (building: PlacedBuilding) => void;
  unclaimedMailboxCount?: number;
  onToggleGate?: (building: PlacedBuilding) => void;
  onClose: () => void;
}

export const BuildingManageModal: React.FC<BuildingManageModalProps> = ({
  building,
  onMove,
  onDemolish,
  onOpenStorage,
  onOpenMailbox,
  unclaimedMailboxCount = 0,
  onToggleGate,
  onClose,
}) => {
  const [isConfirmingDemolish, setIsConfirmingDemolish] = useState(false);

  const spec = getModularBuildingSpec(building.type as BuildingType);
  const info = {
    name: spec?.title || 'အဆောက်အအုံ',
    size: `${spec?.sizeLabel || '၁×၁'} ကွက်`,
    icon: spec?.icon || '🏗️',
    desc: spec?.description || 'ဆောက်လုပ်ထားသော အဆောက်အအုံ',
  };
  const isGate = isFenceGateType(building.type);
  const attachedLampSpec =
    building.type === 'fence_corner_post' && isLampBuildingType(building.attachedLampType)
      ? getModularBuildingSpec(building.attachedLampType)
      : undefined;

  return (
    <div className={UI_THEME.backdrop} onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${UI_THEME.panel} max-w-md`}
      >
        {/* Header */}
        <div className={UI_THEME.header}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#252019] border border-[#463c2f] flex items-center justify-center text-2xl shrink-0">
              {info.icon}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white tracking-tight leading-snug truncate">
                {info.name}
              </h2>
              <div className="flex items-center flex-wrap gap-2 text-xs text-[#b7ad9d] mt-0.5">
                <span className="flex items-center gap-1 font-mono">
                  <MapPin size={11} className="text-emerald-400" />
                  X:{building.tileX}, Y:{building.tileY}
                </span>
                <span>•</span>
                <span>{info.size}</span>
                {(isFenceBuildingType(building.type) || isDecorativePathType(building.type)) && (
                  <>
                    <span>•</span>
                    <span className="text-amber-300">
                      {(building.rotation ?? 0) % 2 === 0 ? '↖↘ တန်းလျက်' : '↗↙ ၉၀° လှည့်'}
                    </span>
                  </>
                )}
                {isGate && (
                  <>
                    <span>•</span>
                    <span className={building.isOpen ? 'text-emerald-300 font-semibold' : 'text-stone-300'}>
                      {building.isOpen ? 'ဖွင့်ထားသည်' : 'ပိတ်ထားသည်'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="ပိတ်မည်"
            className={UI_THEME.closeBtn}
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {!isConfirmingDemolish ? (
            <>
              <p className={`text-xs text-[#d1c8b8] leading-relaxed p-3.5 ${UI_THEME.subCard}`}>
                {info.desc}
              </p>

              {attachedLampSpec && (
                <div className="px-3.5 py-2.5 rounded-xl bg-amber-950/35 border border-amber-500/40 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#d3c9b9]">တွဲဖက်မီးအိမ် (Corner Lamp)</span>
                  <span className="font-bold text-amber-200 truncate">
                    {attachedLampSpec.icon} {attachedLampSpec.title}
                  </span>
                </div>
              )}

              {building.type === 'house_sign' && (
                <div className="px-3.5 py-2.5 rounded-xl bg-amber-950/35 border border-amber-500/40 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#d3c9b9]">ဆိုင်းဘုတ်ပိုင်ရှင်အမည်</span>
                  <span className="font-bold text-amber-200 truncate">
                    🏡 {building.placedBy || 'ပိုင်ရှင်'}
                  </span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-1">
                {isGate && onToggleGate && (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleGate(building);
                      onClose();
                    }}
                    className="w-full py-3 px-4 rounded-xl bg-emerald-500/18 border border-emerald-500/45 hover:bg-emerald-500/28 text-emerald-200 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer active:scale-[0.98]"
                  >
                    <DoorOpen size={16} />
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
                    className="w-full py-3 px-4 rounded-xl bg-amber-500/18 border border-amber-500/45 hover:bg-amber-500/28 text-amber-200 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer active:scale-[0.98]"
                  >
                    <Package size={16} />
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
                    className="w-full py-3 px-4 rounded-xl bg-amber-500/18 border border-amber-500/45 hover:bg-amber-500/28 text-amber-200 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer active:scale-[0.98]"
                  >
                    <Mail size={16} />
                    <span>
                      📬 စာတိုက်ပုံး (Inbox) ဖွင့်မည်
                      {unclaimedMailboxCount > 0 ? ` (${unclaimedMailboxCount})` : ''}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onMove(building);
                    onClose();
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-[#27221b] hover:bg-[#332c23] text-stone-100 font-bold text-xs flex items-center justify-center gap-2 border border-[#473e32] transition cursor-pointer active:scale-[0.98]"
                >
                  <Move size={16} className="text-sky-400" />
                  <span>
                    {isFenceBuildingType(building.type) || isDecorativePathType(building.type)
                      ? 'နေရာရွှေ့ / လှည့်မည်'
                      : 'အဆောက်အအုံ နေရာရွှေ့ပြောင်းမည်'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsConfirmingDemolish(true)}
                  className="w-full py-3 px-4 rounded-xl bg-rose-950/35 hover:bg-rose-950/60 text-rose-300 border border-rose-700/55 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer active:scale-[0.98]"
                >
                  <Trash2 size={16} className="text-rose-400" />
                  <span>အဆောက်အအုံ ဖျက်သိမ်းမည်</span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4 bg-rose-950/25 border border-rose-700/50 p-4 rounded-xl">
              <div className="flex items-center gap-2.5 text-rose-300">
                <AlertTriangle size={20} className="shrink-0 text-rose-400" />
                <h3 className="font-bold text-sm leading-snug">
                  အမှန်တကယ် ဖျက်သိမ်းလိုပါသလား?
                </h3>
              </div>

              <p className="text-xs text-[#d6cec0] leading-relaxed">
                {attachedLampSpec
                  ? `ဤခြံထောင့်တိုင်ကို ဖျက်သိမ်းပါက ခြံထောင့်တိုင်နှင့် တွဲဖက်ထားသော ${attachedLampSpec.title} နှစ်ခုစလုံးကို အိတ်ထဲသို့ ပြန်လည်ထည့်သွင်းပေးပါမည်။`
                  : 'ဤအဆောက်အအုံကို ဖျက်သိမ်းပါက ဆောက်လုပ်ရာတွင် အသုံးပြုခဲ့သော ပစ္စည်းများအားလုံးကို အိတ်ထဲသို့ ပြန်လည်ထည့်သွင်းပေးပါမည်။'}
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsConfirmingDemolish(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#28221b] hover:bg-[#352d24] border border-[#453b2f] text-stone-200 transition cursor-pointer"
                >
                  မဖျက်တော့ပါ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDemolish(building);
                    onClose();
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-950/40 transition cursor-pointer"
                >
                  ဖျက်သိမ်းမည်
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
