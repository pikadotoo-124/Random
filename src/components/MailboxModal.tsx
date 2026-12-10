/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Gift,
  Inbox,
  Loader2,
  Mail,
  Minus,
  PackageCheck,
  Plus,
  RefreshCw,
  Send,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { ITEMS } from '../game/constants';
import type { GameManager } from '../game/GameManager';
import { filterGiftableInventorySlots } from '../game/mailbox/giftCatalog';
import { InventorySlot, ItemId, MailboxParcel, PlacedBuilding } from '../game/types';
import { UI_THEME } from './uiTheme';

const MAX_PARCEL_STACKS = 6;
const MAX_PARCEL_ITEM_QTY = 99;
const MAX_NOTE_CHARS = 200;

interface MailboxModalProps {
  building: PlacedBuilding;
  isOwner: boolean;
  isConnected: boolean;
  inventorySlots: InventorySlot[];
  gameManager: GameManager;
  onManageBuilding?: (building: PlacedBuilding) => void;
  onClose: () => void;
}

interface DraftGiftStack {
  itemId: ItemId;
  quantity: number;
}

export const MailboxModal: React.FC<MailboxModalProps> = ({
  building,
  isOwner,
  isConnected,
  inventorySlots,
  gameManager,
  onManageBuilding,
  onClose,
}) => {
  // Owner Inbox State
  const [parcels, setParcels] = useState<MailboxParcel[]>([]);
  const [unclaimedCount, setUnclaimedCount] = useState<number>(
    gameManager.networkSystem.unclaimedMailboxCount
  );
  const [maxCapacity, setMaxCapacity] = useState<number>(20);
  const [selectedParcelId, setSelectedParcelId] = useState<string | null>(null);
  const [isLoadingInbox, setIsLoadingInbox] = useState<boolean>(isOwner);
  const [claimingParcelId, setClaimingParcelId] = useState<string | null>(null);
  const [inboxFeedback, setInboxFeedback] = useState<{
    kind: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Visitor Send Gift State
  const [draftItems, setDraftItems] = useState<DraftGiftStack[]>([]);
  const [note, setNote] = useState<string>('');
  const [isReviewStep, setIsReviewStep] = useState<boolean>(false);
  const [isSendingGift, setIsSendingGift] = useState<boolean>(false);
  const [sendFeedback, setSendFeedback] = useState<{
    kind: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const recipientName = (building.placedBy || 'ကစားသမား').trim() || 'ကစားသမား';
  const recipientUid = (building.ownerId || '').trim();

  const loadInbox = useCallback(async () => {
    if (!isOwner) return;
    setIsLoadingInbox(true);
    setInboxFeedback(null);
    const res = await gameManager.requestMailboxInbox();
    setParcels(Array.isArray(res.parcels) ? res.parcels : []);
    setUnclaimedCount(Math.max(0, res.unclaimedCount ?? 0));
    setMaxCapacity(Math.max(1, res.maxCapacity ?? 20));
    if (res.parcels && res.parcels.length > 0) {
      setSelectedParcelId((prev) =>
        prev && res.parcels.some((p) => p.id === prev) ? prev : res.parcels[0].id
      );
    } else {
      setSelectedParcelId(null);
    }
    if (!res.ok && res.reason) {
      setInboxFeedback({ kind: 'error', text: res.reason });
    }
    setIsLoadingInbox(false);
  }, [gameManager, isOwner]);

  useEffect(() => {
    if (isOwner) {
      void loadInbox();
    }
  }, [isOwner, loadInbox]);

  const selectedParcel = useMemo(
    () => parcels.find((p) => p.id === selectedParcelId) || parcels[0] || null,
    [parcels, selectedParcelId]
  );

  const giftableSlots = useMemo(
    () => filterGiftableInventorySlots(inventorySlots),
    [inventorySlots]
  );

  const ownedByItemId = useMemo(() => {
    const map = new Map<ItemId, number>();
    for (const slot of giftableSlots) {
      map.set(slot.item, slot.quantity);
    }
    return map;
  }, [giftableSlots]);

  const handleSetDraftQty = (itemId: ItemId, targetQty: number) => {
    const maxAllowed = Math.min(ownedByItemId.get(itemId) ?? 0, MAX_PARCEL_ITEM_QTY);
    const clamped = Math.max(0, Math.min(maxAllowed, Math.floor(targetQty)));
    setSendFeedback(null);

    setDraftItems((prev) => {
      const existingIdx = prev.findIndex((d) => d.itemId === itemId);
      if (clamped <= 0) {
        if (existingIdx < 0) return prev;
        return prev.filter((d) => d.itemId !== itemId);
      }
      if (existingIdx >= 0) {
        return prev.map((d, idx) => (idx === existingIdx ? { ...d, quantity: clamped } : d));
      }
      if (prev.length >= MAX_PARCEL_STACKS) {
        setSendFeedback({
          kind: 'error',
          text: `တစ်ကြိမ်လျှင် ပစ္စည်းအမျိုးအစား အများဆုံး ${MAX_PARCEL_STACKS} မျိုးသာ ထည့်သွင်းနိုင်ပါသည်`,
        });
        return prev;
      }
      return [...prev, { itemId, quantity: clamped }];
    });
  };

  const handleClaimParcel = async (parcel: MailboxParcel) => {
    if (claimingParcelId) return;
    setClaimingParcelId(parcel.id);
    setInboxFeedback(null);
    const res = await gameManager.claimMailboxParcel(parcel.id);
    if (Array.isArray(res.parcels)) {
      setParcels(res.parcels);
      if (res.parcels.length > 0) {
        setSelectedParcelId((prev) =>
          prev && res.parcels.some((p) => p.id === prev) ? prev : res.parcels[0].id
        );
      } else {
        setSelectedParcelId(null);
      }
    }
    if (typeof res.unclaimedCount === 'number') {
      setUnclaimedCount(Math.max(0, res.unclaimedCount));
    }
    if (res.ok) {
      setInboxFeedback({
        kind: 'success',
        text: `🎁 ${parcel.senderName} ထံမှ လက်ဆောင်ပါဆယ်ကို အိတ်ထဲသို့ ထည့်သွင်းပြီးပါပြီ!`,
      });
    } else {
      const slotsMsg =
        res.code === 'INVENTORY_FULL' && typeof res.slotsNeeded === 'number'
          ? ` (အိတ်နေရာ ${res.slotsNeeded} ကွက် လိုအပ်ပါသည်)`
          : '';
      setInboxFeedback({
        kind: 'error',
        text: `${res.reason || 'ပါဆယ်ထုတ်ယူမှု မအောင်မြင်ပါ'}${slotsMsg}`,
      });
    }
    setClaimingParcelId(null);
  };

  const handleSendGift = async () => {
    if (isSendingGift) return;
    if (!isConnected) {
      setSendFeedback({
        kind: 'error',
        text: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ လက်ဆောင်ပေးပို့နိုင်ပါသည်',
      });
      return;
    }
    if (!recipientUid) {
      setSendFeedback({
        kind: 'error',
        text: 'ဤစာတိုက်ပုံးပိုင်ရှင်၏ UID ကို ရှာမတွေ့ပါ',
      });
      return;
    }
    if (draftItems.length === 0) {
      setSendFeedback({
        kind: 'error',
        text: 'ပေးပို့မည့် လက်ဆောင်ပစ္စည်း အနည်းဆုံး ၁ ခု ရွေးချယ်ပါ',
      });
      return;
    }

    setIsSendingGift(true);
    setSendFeedback(null);
    const res = await gameManager.sendMailboxGift({
      recipientUid,
      recipientName,
      items: draftItems.map((d) => ({ itemId: d.itemId, quantity: d.quantity })),
      note: note.trim(),
    });

    if (res.ok) {
      setDraftItems([]);
      setNote('');
      setIsReviewStep(false);
      setSendFeedback({
        kind: 'success',
        text: `🎁 ${recipientName} ၏ စာတိုက်ပုံးသို့ လက်ဆောင်ပါဆယ် ပေးပို့ပြီးပါပြီ!`,
      });
    } else {
      setSendFeedback({
        kind: 'error',
        text: res.reason || 'လက်ဆောင်ပေးပို့မှု မအောင်မြင်ပါ',
      });
    }
    setIsSendingGift(false);
  };

  const formatTimestamp = (ts: number) => {
    try {
      return new Date(ts).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <div
      className={UI_THEME.backdrop}
      onClick={onClose}
      onTouchStart={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${UI_THEME.panel} ${isOwner ? 'max-w-3xl' : 'max-w-2xl'}`}
      >
        {/* Header */}
        <div className={UI_THEME.header}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-amber-950/65 border border-amber-500/45 flex items-center justify-center text-2xl shrink-0">
              {isOwner ? '📬' : '🎁'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center flex-wrap gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white leading-snug truncate">
                  {isOwner
                    ? 'ကိုယ်ပိုင်စာတိုက်ပုံး (Mailbox Inbox)'
                    : `${recipientName} ထံ လက်ဆောင်ပေးပို့မည်`}
                </h2>
                {isOwner && (
                  <span
                    className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border tabular-nums ${
                      unclaimedCount >= maxCapacity
                        ? 'bg-rose-500/20 border-rose-500/45 text-rose-200'
                        : unclaimedCount > 0
                        ? 'bg-amber-500/20 border-amber-500/45 text-amber-200'
                        : 'bg-stone-800/70 border-stone-600/45 text-stone-300'
                    }`}
                  >
                    {unclaimedCount}/{maxCapacity} ပါဆယ်
                  </span>
                )}
              </div>
              <p className="text-xs text-[#b7ad9d] truncate">
                {isOwner
                  ? 'သူငယ်ချင်းများ ပေးပို့ထားသော လက်ဆောင်များနှင့် စာတိုများကို ထုတ်ယူပါ'
                  : 'သီးနှံ၊ မျိုးစေ့၊ အစားအစာ၊ သဘာဝပစ္စည်းနှင့် ပန်းအလှပစ္စည်းများ ပေးပို့နိုင်ပါသည်'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isOwner && (
              <button
                type="button"
                onClick={() => void loadInbox()}
                disabled={isLoadingInbox}
                aria-label="စာတိုက်ပုံး ပြန်လည်စစ်ဆေးမည်"
                title="ပြန်လည်စစ်ဆေးမည်"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#c7beae] hover:text-white bg-[#27221b] border border-[#453c30] hover:bg-[#342d24] transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={15} className={isLoadingInbox ? 'animate-spin' : ''} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="ပိတ်မည်"
              className={UI_THEME.closeBtn}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        {isOwner ? (
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
            {inboxFeedback && (
              <div
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-start gap-2 leading-relaxed ${
                  inboxFeedback.kind === 'success'
                    ? 'bg-emerald-950/55 border-emerald-500/45 text-emerald-200'
                    : inboxFeedback.kind === 'error'
                    ? 'bg-rose-950/60 border-rose-500/45 text-rose-200'
                    : 'bg-amber-950/55 border-amber-500/45 text-amber-200'
                }`}
              >
                {inboxFeedback.kind === 'success' ? (
                  <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                )}
                <span>{inboxFeedback.text}</span>
              </div>
            )}

            {!isConnected && (
              <div className="px-3.5 py-2.5 rounded-xl bg-amber-950/45 border border-amber-500/40 text-xs text-amber-200 leading-relaxed">
                အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ စာတိုက်ပုံးထဲမှ ပါဆယ်များကို စစ်ဆေး/ထုတ်ယူနိုင်ပါမည်။
              </div>
            )}

            {isLoadingInbox ? (
              <div className={`${UI_THEME.subCard} p-10 flex flex-col items-center justify-center gap-3 text-[#b7ad9d]`}>
                <Loader2 size={24} className="animate-spin text-amber-400" />
                <span className="text-xs font-semibold">စာတိုက်ပုံး စစ်ဆေးနေသည်...</span>
              </div>
            ) : parcels.length === 0 ? (
              <div className={`${UI_THEME.subCard} p-8 text-center space-y-2.5`}>
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#27221b] border border-[#453c30] flex items-center justify-center text-amber-300">
                  <Inbox size={24} />
                </div>
                <div className="text-sm font-bold text-white">
                  လက်ခံရရှိထားသော လက်ဆောင်ပါဆယ် မရှိသေးပါ
                </div>
                <p className="text-xs text-[#9e9484] max-w-md mx-auto leading-relaxed">
                  အခြားကစားသမားများက သင့်စာတိုက်ပုံးသို့ လာရောက်၍ လက်ဆောင်ပေးပို့သည့်အခါ ဤနေရာတွင် ပေါ်လာပါမည်။
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
                {/* Parcel List */}
                <div className="md:col-span-5 space-y-2 max-h-[340px] overflow-y-auto pr-0.5">
                  {parcels.map((parcel) => {
                    const isSelected = selectedParcel?.id === parcel.id;
                    const totalQty = parcel.items.reduce((sum, it) => sum + it.quantity, 0);
                    return (
                      <button
                        key={parcel.id}
                        type="button"
                        onClick={() => {
                          setSelectedParcelId(parcel.id);
                          setInboxFeedback(null);
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                          isSelected
                            ? 'bg-amber-950/45 border-amber-400/70 shadow-md'
                            : 'bg-[#14110e]/85 border-[#342d24] hover:border-[#524637]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">
                            ✉️ {parcel.senderName}
                          </span>
                          <span className="text-[10px] font-mono font-bold text-amber-300 shrink-0 tabular-nums">
                            {parcel.items.length} မျိုး ({totalQty})
                          </span>
                        </div>
                        {parcel.note ? (
                          <p className="text-[11px] text-[#c7beae] truncate mt-1">
                            “{parcel.note}”
                          </p>
                        ) : (
                          <p className="text-[11px] text-[#8d8475] italic mt-1">
                            မှတ်ချက်စာသား မပါဝင်ပါ
                          </p>
                        )}
                        <div className="text-[10px] text-[#8d8475] font-mono mt-1">
                          {formatTimestamp(parcel.createdAt)}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Parcel Details */}
                <div className="md:col-span-7">
                  {selectedParcel && (
                    <div className={`${UI_THEME.subCard} p-4 space-y-3.5 h-full flex flex-col justify-between`}>
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#342d24]">
                          <div className="min-w-0">
                            <div className="text-[11px] text-[#a99f8e]">ပေးပို့သူ (Sender)</div>
                            <div className="text-sm font-bold text-white truncate">
                              {selectedParcel.senderName}
                            </div>
                          </div>
                          <span className="text-[10px] font-mono text-[#9e9484] shrink-0">
                            {formatTimestamp(selectedParcel.createdAt)}
                          </span>
                        </div>

                        {selectedParcel.note && (
                          <div className="p-3 rounded-xl bg-[#181410] border border-[#3a3126] text-xs text-amber-100 leading-relaxed whitespace-pre-wrap break-words">
                            <div className="text-[10px] font-bold text-amber-300/90 mb-1 flex items-center gap-1">
                              <Mail size={11} />
                              <span>အမှာစာ (Note)</span>
                            </div>
                            {selectedParcel.note}
                          </div>
                        )}

                        <div className="space-y-1.5">
                          <div className="text-[11px] font-bold text-[#c7beae]">
                            ပါဝင်သော လက်ဆောင်ပစ္စည်းများ
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {selectedParcel.items.map((giftItem) => {
                              const def = ITEMS[giftItem.itemId];
                              return (
                                <div
                                  key={giftItem.itemId}
                                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#14110e] border border-[#2f2820]"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-lg shrink-0">{def?.icon || '🎁'}</span>
                                    <span className="text-xs font-semibold text-stone-100 truncate">
                                      {def?.name || giftItem.itemId}
                                    </span>
                                  </div>
                                  <span className="text-xs font-mono font-bold text-amber-300 shrink-0 tabular-nums">
                                    x{giftItem.quantity}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2">
                        <button
                          type="button"
                          disabled={!isConnected || claimingParcelId === selectedParcel.id}
                          onClick={() => void handleClaimParcel(selectedParcel)}
                          className={`w-full py-3 min-h-[44px] px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${
                            isConnected && claimingParcelId !== selectedParcel.id
                              ? UI_THEME.primaryGreenBtn
                              : UI_THEME.disabledBtn
                          }`}
                        >
                          {claimingParcelId === selectedParcel.id ? (
                            <>
                              <Loader2 size={15} className="animate-spin" />
                              <span>အိတ်ထဲသို့ ထည့်သွင်းနေသည်...</span>
                            </>
                          ) : (
                            <>
                              <PackageCheck size={16} />
                              <span>🎁 အိတ်ထဲသို့ ထုတ်ယူမည် (Claim)</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Owner Quick Manage Action */}
            {onManageBuilding && (
              <div className="pt-2 border-t border-[#342d24] flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#9e9484]">
                  စာတိုက်ပုံးကို နေရာရွှေ့ရန် သို့မဟုတ် ဖျက်သိမ်းရန်:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onManageBuilding(building);
                  }}
                  className="px-3.5 py-2 min-h-[38px] rounded-xl bg-[#27221b] hover:bg-[#342d24] border border-[#473e32] text-xs font-bold text-stone-200 inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Settings2 size={14} className="text-sky-400" />
                  <span>စာတိုက်ပုံး ရွှေ့/ဖျက်မည်</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Visitor Send Gift View */
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
            {sendFeedback && (
              <div
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-start gap-2 leading-relaxed ${
                  sendFeedback.kind === 'success'
                    ? 'bg-emerald-950/55 border-emerald-500/45 text-emerald-200'
                    : sendFeedback.kind === 'error'
                    ? 'bg-rose-950/60 border-rose-500/45 text-rose-200'
                    : 'bg-amber-950/55 border-amber-500/45 text-amber-200'
                }`}
              >
                {sendFeedback.kind === 'success' ? (
                  <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                )}
                <span>{sendFeedback.text}</span>
              </div>
            )}

            {!isConnected && (
              <div className="px-3.5 py-2.5 rounded-xl bg-amber-950/45 border border-amber-500/40 text-xs text-amber-200 leading-relaxed">
                အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ လက်ဆောင်ပေးပို့နိုင်ပါမည်။
              </div>
            )}

            {!isReviewStep ? (
              <>
                {/* Giftable Bag Items Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-stone-200">
                      ပေးပို့နိုင်သော အိတ်ထဲမှ ပစ္စည်းများ
                    </span>
                    <span className="text-[11px] font-mono text-amber-300 tabular-nums">
                      ရွေးပြီး {draftItems.length}/{MAX_PARCEL_STACKS} မျိုး
                    </span>
                  </div>

                  {giftableSlots.length === 0 ? (
                    <div className={`${UI_THEME.subCard} p-6 text-center text-xs text-[#9e9484] leading-relaxed`}>
                      သင့်အိတ်ထဲတွင် လက်ဆောင်ပေးပို့နိုင်သော ပစ္စည်း (သီးနှံ၊ မျိုးစေ့၊ အစားအစာ၊ သဘာဝပစ္စည်း၊ ပန်းအလှပစ္စည်း) မရှိသေးပါ။
                      <br />
                      <span className="text-[11px] text-[#847b6c]">
                        (ကိရိယာများ၊ လက်နက်များ၊ အိမ်နှင့် ပရိဘောဂများကို လက်ဆောင်ပို့၍ မရပါ)
                      </span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[235px] overflow-y-auto pr-0.5">
                      {giftableSlots.map((slot) => {
                        const def = ITEMS[slot.item];
                        const maxQty = Math.min(slot.quantity, MAX_PARCEL_ITEM_QTY);
                        const selectedQty =
                          draftItems.find((d) => d.itemId === slot.item)?.quantity ?? 0;

                        return (
                          <div
                            key={slot.item}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition ${
                              selectedQty > 0
                                ? 'bg-amber-950/35 border-amber-500/55'
                                : 'bg-[#14110e]/85 border-[#342d24]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-2xl shrink-0">{def?.icon || '📦'}</span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">
                                  {def?.name || slot.item}
                                </div>
                                <div className="text-[10px] text-[#b7ad9d] font-mono tabular-nums">
                                  ရှိပြီး: x{slot.quantity}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={selectedQty <= 0}
                                onClick={() => handleSetDraftQty(slot.item, selectedQty - 1)}
                                aria-label="လျှော့မည်"
                                className="w-7 h-7 rounded-lg bg-[#27221b] hover:bg-[#352d24] border border-[#463c2f] flex items-center justify-center text-stone-200 disabled:opacity-35 cursor-pointer"
                              >
                                <Minus size={12} />
                              </button>
                              <span className="w-8 text-center text-xs font-mono font-bold text-amber-200 tabular-nums">
                                {selectedQty}
                              </span>
                              <button
                                type="button"
                                disabled={selectedQty >= maxQty}
                                onClick={() => handleSetDraftQty(slot.item, selectedQty + 1)}
                                aria-label="တိုးမည်"
                                className="w-7 h-7 rounded-lg bg-[#27221b] hover:bg-[#352d24] border border-[#463c2f] flex items-center justify-center text-stone-200 disabled:opacity-35 cursor-pointer"
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Selected Parcel Cart Summary */}
                {draftItems.length > 0 && (
                  <div className={`${UI_THEME.subCard} p-3 space-y-2`}>
                    <div className="text-[11px] font-bold text-amber-200 flex items-center gap-1.5">
                      <Gift size={13} />
                      <span>ပါဆယ်ထဲသို့ ထည့်သွင်းထားသော ပစ္စည်းများ</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {draftItems.map((d) => {
                        const def = ITEMS[d.itemId];
                        return (
                          <span
                            key={d.itemId}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#181410] border border-amber-500/35 text-xs text-stone-100"
                          >
                            <span>{def?.icon}</span>
                            <span className="font-semibold truncate max-w-[130px]">{def?.name}</span>
                            <span className="font-mono font-bold text-amber-300 tabular-nums">
                              x{d.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSetDraftQty(d.itemId, 0)}
                              aria-label="ဖယ်ရှားမည်"
                              className="text-stone-400 hover:text-rose-300 cursor-pointer ml-0.5"
                            >
                              <Trash2 size={12} />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Burmese Note Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="mailbox-gift-note" className="font-bold text-stone-200">
                      အမှာစာ / မှတ်ချက် (ရွေးချယ်နိုင်သည်)
                    </label>
                    <span className="text-[10px] font-mono text-[#9e9484] tabular-nums">
                      {note.length}/{MAX_NOTE_CHARS}
                    </span>
                  </div>
                  <textarea
                    id="mailbox-gift-note"
                    value={note}
                    maxLength={MAX_NOTE_CHARS}
                    onChange={(e) => setNote(e.target.value.slice(0, MAX_NOTE_CHARS))}
                    rows={2}
                    placeholder="ဥပမာ — မင်္ဂလာပါ သူငယ်ချင်း၊ စိုက်ပျိုးရေးအတွက် လက်ဆောင်ပေးလိုက်ပါတယ်!"
                    className="w-full rounded-xl bg-[#14110e] border border-[#3d3428] focus:border-amber-400/70 focus:outline-none px-3 py-2 text-xs text-stone-100 placeholder:text-[#786f62] resize-none leading-relaxed"
                  />
                </div>

                {/* Action Footer */}
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold bg-[#27221b] hover:bg-[#352d24] border border-[#463c2f] text-stone-200 transition cursor-pointer"
                  >
                    ပိတ်မည်
                  </button>
                  <button
                    type="button"
                    disabled={!isConnected || draftItems.length === 0}
                    onClick={() => {
                      setSendFeedback(null);
                      setIsReviewStep(true);
                    }}
                    className={`px-5 py-2.5 min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${
                      isConnected && draftItems.length > 0
                        ? UI_THEME.primaryAmberBtn
                        : UI_THEME.disabledBtn
                    }`}
                  >
                    <Gift size={15} />
                    <span>စစ်ဆေးမည် (Review)</span>
                  </button>
                </div>
              </>
            ) : (
              /* Visitor Review & Confirm Step */
              <div className="space-y-4">
                <div className={`${UI_THEME.subCard} p-4 space-y-3`}>
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#342d24]">
                    <span className="text-xs text-[#b7ad9d]">လက်ခံမည့်သူ (Recipient)</span>
                    <span className="text-sm font-bold text-amber-200">{recipientName}</span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-stone-200">
                      ပေးပို့မည့် ပစ္စည်းစာရင်း ({draftItems.length} မျိုး)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {draftItems.map((d) => {
                        const def = ITEMS[d.itemId];
                        return (
                          <div
                            key={d.itemId}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#14110e] border border-[#2f2820]"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-lg shrink-0">{def?.icon || '🎁'}</span>
                              <span className="text-xs font-semibold text-stone-100 truncate">
                                {def?.name || d.itemId}
                              </span>
                            </div>
                            <span className="text-xs font-mono font-bold text-amber-300 shrink-0 tabular-nums">
                              x{d.quantity}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {note.trim() && (
                    <div className="p-3 rounded-xl bg-[#181410] border border-[#3a3126] text-xs text-amber-100 leading-relaxed whitespace-pre-wrap break-words">
                      <div className="text-[10px] font-bold text-amber-300/90 mb-1">အမှာစာ</div>
                      {note.trim()}
                    </div>
                  )}

                  <p className="text-[11px] text-[#9e9484] leading-relaxed">
                    အတည်ပြုပြီးသည်နှင့် သင့်အိတ်ထဲမှ ပစ္စည်းများကို ချက်ချင်းနုတ်ယူပြီး {recipientName} ၏ စာတိုက်ပုံးသို့ ပေးပို့ပါမည်။
                  </p>
                </div>

                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isSendingGift}
                    onClick={() => setIsReviewStep(false)}
                    className="px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold bg-[#27221b] hover:bg-[#352d24] border border-[#463c2f] text-stone-200 transition cursor-pointer disabled:opacity-50"
                  >
                    ပြင်ဆင်မည်
                  </button>
                  <button
                    type="button"
                    disabled={isSendingGift || !isConnected}
                    onClick={() => void handleSendGift()}
                    className={`px-5 py-2.5 min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${
                      !isSendingGift && isConnected ? UI_THEME.primaryGreenBtn : UI_THEME.disabledBtn
                    }`}
                  >
                    {isSendingGift ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        <span>ပေးပို့နေသည်...</span>
                      </>
                    ) : (
                      <>
                        <Send size={15} />
                        <span>🎁 လက်ဆောင်ပေးပို့မည်</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
