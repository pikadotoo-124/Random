/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Clock,
  Coins,
  Edit2,
  FileText,
  Heart,
  Home,
  Lock,
  Package,
  Phone,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  Sprout,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../firebase/AuthContext';
import { ConnectionStatus } from '../game/multiplayer/types';
import { ClothingSystem } from '../game/systems/ClothingSystem';
import {
  buildVerifiedCollections,
  EMPTY_PROFILE_POST_SECTION_STATE,
  VEHICLE_SLOT_TEMPLATES,
} from '../game/systems/CollectionSystem';
import {
  formatCooldownDateLabel,
  getNameChangeCooldownStatus,
  PLAYER_NAME_MAX_LENGTH,
  PLAYER_NAME_MIN_LENGTH,
  validatePlayerName,
} from '../game/systems/PlayerIdentitySystem';
import { resolveVerifiedTitleState } from '../game/systems/TitleSystem';
import {
  EquippedClothingState,
  PlacedBuilding,
  PlayerCollectionsSnapshot,
  PlayerProfile,
  ProfilePostSectionState,
  PublicPlayerProfile,
  TitleDefinition,
} from '../game/types';
import { SoundSynth } from '../game/utils/SoundSynth';
import {
  PlayerProgressionSnapshot,
  buildProgressionSnapshot,
  clampPlayerLevel,
  formatLevelBadgeText,
  getPrestigeTierSpec,
} from '../game/progression/levelProgression';
import { CharacterOutfitPreviewCanvas } from './ClothingPreviewCanvas';
import { UI_THEME } from './uiTheme';

const PrestigeLevelHeaderCard: React.FC<{
  level: number;
  progression?: PlayerProgressionSnapshot | null;
  showExpBar?: boolean;
}> = ({ level, progression, showExpBar = false }) => {
  const safeLevel = clampPlayerLevel(progression?.level ?? level);
  const tier = getPrestigeTierSpec(safeLevel);
  const lvLabel = formatLevelBadgeText(safeLevel);
  const expPct =
    progression && !progression.isLevelCap
      ? Math.max(0, Math.min(100, Math.round(progression.progressRatio * 100)))
      : 100;

  return (
    <div
      className="rounded-xl border p-3.5 space-y-2.5 shadow-lg"
      style={{
        background: `linear-gradient(135deg, ${tier.bgRgba}, rgba(18, 15, 12, 0.96))`,
        borderColor: tier.borderHex,
      }}
    >
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="px-2.5 py-1 rounded-lg border text-xs sm:text-sm font-mono font-extrabold tracking-tight shrink-0 whitespace-nowrap shadow-sm"
            style={{
              color: tier.textHex,
              backgroundColor: 'rgba(12, 10, 8, 0.72)',
              borderColor: tier.borderHex,
            }}
          >
            {tier.badgeTextPrefix ? `${tier.badgeTextPrefix} ` : ''}
            {lvLabel}
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-white truncate">
              {tier.labelMy}
            </div>
            <div className="text-[11px] text-[#cfc5b5] truncate">
              {tier.labelEn} · Level {safeLevel}
            </div>
          </div>
        </div>

        {showExpBar && progression && (
          <span className="text-[11px] font-mono font-semibold text-[#e6dccb] tabular-nums whitespace-nowrap shrink-0">
            {progression.isLevelCap
              ? `${lvLabel}`
              : `${progression.exp.toLocaleString()} / ${progression.nextLevelExp.toLocaleString()} EXP`}
          </span>
        )}
      </div>

      {showExpBar && progression && (
        <div className="space-y-1">
          <div className="w-full h-2 rounded-full bg-black/45 border border-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${expPct}%`,
                background: `linear-gradient(90deg, ${tier.secondaryHex}, ${tier.accentHex})`,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

interface CollectionsDisplaySectionProps {
  collections: PlayerCollectionsSnapshot;
}

const CollectionsDisplaySection: React.FC<CollectionsDisplaySectionProps> = ({ collections }) => {
  return (
    <div className={`${UI_THEME.subCard} p-4 space-y-3.5`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
          <Package size={15} className="text-amber-400 shrink-0" />
          <span>ပိုင်ဆိုင်မှုများ (Collections)</span>
        </div>
        <span className="text-[11px] text-[#9e9484] tabular-nums">
          အိမ် {collections.homes.length}
        </span>
      </div>

      {/* Category 1: Homes */}
      <div className="p-3 rounded-xl bg-[#1a1612] border border-[#322b22] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-stone-100">
            <Home size={14} className="text-sky-400 shrink-0" />
            <span>အိမ်များ (Homes)</span>
          </div>
          <span className="text-[11px] font-mono text-[#a99f8e] tabular-nums">
            {collections.homes.length} လုံး
          </span>
        </div>

        {collections.homes.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {collections.homes.map((home) => (
              <div
                key={home.id}
                className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#231e18] border border-[#3d352a]"
              >
                <div className="w-8 h-8 rounded-lg bg-sky-950/50 border border-sky-700/40 flex items-center justify-center text-base shrink-0">
                  {home.icon}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{home.displayName}</div>
                  <div className="text-[11px] text-[#b7ad9d] truncate">
                    {home.typeLabel} • {home.sizeLabel}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-[11px] text-[#9e9484] py-1">
            ပိုင်ဆိုင်ထားသော အိမ်မရှိသေးပါ
          </div>
        )}
      </div>

      {/* Category 2: Vehicles & Mounts (Modular pre-defined slots) */}
      <div className="p-3 rounded-xl bg-[#1a1612] border border-[#322b22] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold text-stone-100">
            ယာဉ်နှင့် စီးနင်းနိုင်သောအရာများ (Vehicles)
          </div>
          <span className="text-[11px] font-mono text-[#a99f8e] tabular-nums">
            {collections.vehicles.filter((v) => v.owned).length}/{collections.vehicles.length}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {collections.vehicles.map((vehicle) => (
            <div
              key={vehicle.id}
              className={`p-2 rounded-lg border text-center space-y-1 ${
                vehicle.owned
                  ? 'bg-emerald-950/30 border-emerald-500/45'
                  : 'bg-[#201b16] border-[#342c23]'
              }`}
            >
              <div className="text-lg leading-none" aria-hidden="true">
                {vehicle.icon}
              </div>
              <div className="text-[11px] font-bold text-stone-100 truncate">
                {vehicle.displayNameMy}
              </div>
              <div
                className={`text-[10px] font-medium ${
                  vehicle.owned ? 'text-emerald-300' : 'text-[#8c8273]'
                }`}
              >
                {vehicle.owned ? 'ပိုင်ဆိုင်ပြီး' : 'မရှိသေးပါ'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Category 3: Other Assets (Extensible empty foundation) */}
      <div className="p-3 rounded-xl bg-[#1a1612] border border-[#322b22] space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold text-stone-100">
            အခြားပိုင်ဆိုင်မှုများ (Other Assets)
          </div>
          <span className="text-[11px] font-mono text-[#a99f8e] tabular-nums">
            {collections.otherAssets.length} ခု
          </span>
        </div>

        {collections.otherAssets.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {collections.otherAssets.map((asset) => (
              <div
                key={asset.id}
                className="px-2.5 py-1 rounded-lg bg-[#231e18] border border-[#3d352a] text-[11px] text-stone-100 font-semibold flex items-center gap-1.5"
              >
                <span>{asset.icon}</span>
                <span>{asset.displayNameMy || asset.displayName}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-[11px] text-[#9e9484]">
            အခြားပိုင်ဆိုင်မှုများ မရှိသေးပါ
          </div>
        )}
      </div>
    </div>
  );
};

interface ProfilePostsFoundationCardProps {
  postsState: ProfilePostSectionState;
}

const ProfilePostsFoundationCard: React.FC<ProfilePostsFoundationCardProps> = ({ postsState }) => {
  return (
    <div className={`${UI_THEME.subCard} p-4 space-y-2`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-stone-200">
          <FileText size={15} className="text-amber-400 shrink-0" />
          <span>{postsState.placeholderTitle}</span>
        </div>
        <span className="text-[10px] text-[#9e9484] whitespace-nowrap">
          အနာဂတ်စနစ်
        </span>
      </div>

      {postsState.posts.length > 0 ? (
        <div className="space-y-2">
          {postsState.posts.map((post) => (
            <div
              key={post.id}
              className="p-3 rounded-xl bg-[#1a1612] border border-[#322b22] space-y-1"
            >
              <div className="text-xs font-bold text-white">{post.authorName}</div>
              <p className="text-xs text-stone-300 leading-relaxed">{post.content}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-3 rounded-xl bg-[#1a1612] border border-dashed border-[#3a3126] space-y-1">
          <div className="text-xs font-semibold text-stone-300">
            ပို့စ်များ မရှိသေးပါ
          </div>
          <p className="text-[11px] text-[#9e9484] leading-relaxed">
            {postsState.placeholderSubtitle}
          </p>
        </div>
      )}
    </div>
  );
};

const WornOutfitChipList: React.FC<{
  equipped: EquippedClothingState;
  gender: 'male' | 'female';
}> = ({ equipped, gender }) => {
  const layers = useMemo(
    () => ClothingSystem.getEffectiveVisibleOutfit(equipped, gender),
    [equipped, gender]
  );

  if (layers.length === 0) {
    return (
      <div className="text-[11px] text-[#9e9484]">
        ဝတ်စုံ: အခြေခံဝတ်စုံ (Default Outfit)
      </div>
    );
  }

  return (
    <div className="flex flex-wrap justify-center sm:justify-start gap-1.5">
      {layers.map(({ slot, item }) => (
        <span
          key={slot}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1d1813] border border-[#3a3126] text-[11px] text-stone-200 whitespace-nowrap"
        >
          <span aria-hidden="true">{item.icon}</span>
          <span>{item.displayNameMy || item.displayName}</span>
        </span>
      ))}
    </div>
  );
};

interface PlayerProfileModalProps {
  playerProfile: PlayerProfile;
  progression?: PlayerProgressionSnapshot | null;
  userId?: string;
  coins: number;
  connectionStatus: ConnectionStatus;
  ownedFarmPlotsCount: number;
  placedBuildings: PlacedBuilding[];
  lastNameChangedAt?: number | null;
  onNameUpdated: (newName: string, lastNameChangedAt?: number | null) => void;
  onClose: () => void;
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  playerProfile,
  progression,
  userId,
  coins,
  connectionStatus,
  ownedFarmPlotsCount,
  placedBuildings,
  lastNameChangedAt,
  onNameUpdated,
  onClose,
}) => {
  const { updateName } = useAuth();
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(playerProfile.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSuccess, setNameSuccess] = useState<string | null>(null);
  const [isSavingName, setIsSavingName] = useState(false);
  const [previewDirection, setPreviewDirection] = useState<0 | 1 | 2 | 3>(0);

  const partner = playerProfile.partner ?? null;
  const equippedClothing = (playerProfile.equippedClothing || {}) as EquippedClothingState;
  const effectiveLastChangedAt = lastNameChangedAt ?? playerProfile.lastNameChangedAt ?? null;
  const cooldownStatus = useMemo(
    () => getNameChangeCooldownStatus(effectiveLastChangedAt),
    [effectiveLastChangedAt]
  );

  const liveValidation = useMemo(
    () => validatePlayerName(nameInput, playerProfile.name),
    [nameInput, playerProfile.name]
  );

  const titleState = useMemo(
    () =>
      resolveVerifiedTitleState({
        ownedTitleIds: playerProfile.ownedTitleIds,
        equippedTitleId: playerProfile.equippedTitleId,
      }),
    [playerProfile.ownedTitleIds, playerProfile.equippedTitleId]
  );

  const collections = useMemo(
    () =>
      buildVerifiedCollections({
        targetUid: userId || playerProfile.name,
        placedBuildings,
        ownedVehicleIds: playerProfile.ownedVehicleIds,
        ownedOtherAssetIds: playerProfile.ownedOtherAssetIds,
      }),
    [
      userId,
      playerProfile.name,
      placedBuildings,
      playerProfile.ownedVehicleIds,
      playerProfile.ownedOtherAssetIds,
    ]
  );

  useEffect(() => {
    if (!isEditingName) {
      setNameInput(playerProfile.name);
    }
  }, [playerProfile.name, isEditingName]);

  const connectionLabel =
    connectionStatus === 'connected'
      ? 'အွန်လိုင်း (Online)'
      : connectionStatus === 'connecting' || connectionStatus === 'reconnecting'
      ? 'ချိတ်ဆက်နေသည်...'
      : 'အော့ဖ်လိုင်း (Offline)';

  const connectionColor =
    connectionStatus === 'connected'
      ? 'text-emerald-300'
      : connectionStatus === 'connecting' || connectionStatus === 'reconnecting'
      ? 'text-amber-300'
      : 'text-stone-400';

  const handleSaveName = async () => {
    if (!cooldownStatus.eligible) {
      setNameError(
        `အမည်ပြောင်းခွင့် ၃၀ ရက် စောင့်ဆိုင်းရန် လိုအပ်ပါသေးသည် (${cooldownStatus.remainingDays} ရက် ကျန်)။`
      );
      return;
    }

    const check = validatePlayerName(nameInput, playerProfile.name);
    if (!check.valid) {
      setNameError(check.reason || 'အမည် မှားယွင်းနေပါသည်။');
      return;
    }
    if (isSavingName) return;

    setNameError(null);
    setNameSuccess(null);
    setIsSavingName(true);
    try {
      const res = await updateName(check.normalizedName);
      const nextName = res?.playerName || check.normalizedName;
      const nextChangedAt = res?.lastNameChangedAt ?? null;
      onNameUpdated(nextName, nextChangedAt);
      setIsEditingName(false);
      setNameSuccess(`အမည်ကို "${nextName}" သို့ အောင်မြင်စွာ ပြောင်းလဲပြီးပါပြီ။`);
      SoundSynth.playSuccess();
    } catch (err: any) {
      setNameError(err?.message || 'အမည်ပြောင်းလဲ၍ မရပါ။');
    } finally {
      setIsSavingName(false);
    }
  };

  return (
    <div className={UI_THEME.backdrop} onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${UI_THEME.panel} max-w-xl`}
        role="dialog"
        aria-modal="true"
        aria-label="ကစားသမား ကိုယ်ပိုင်ပရိုဖိုင်"
      >
        {/* Header */}
        <div className={UI_THEME.header}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-950/65 border border-amber-700/50 flex items-center justify-center text-amber-300 shrink-0">
              <User size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white tracking-tight leading-snug truncate">
                ကိုယ်ပိုင် ပရိုဖိုင် (My Profile)
              </h2>
              <p className="text-xs text-[#b7ad9d] leading-snug truncate">
                ဇာတ်ကောင်အသွင်အပြင်၊ ပိုင်ဆိုင်မှုနှင့် ကိုယ်ပိုင်အချက်အလက်များ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ပိတ်မည်"
            className={UI_THEME.closeBtn}
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {/* 0. Server-Authoritative Level & Prestige Banner */}
          <PrestigeLevelHeaderCard
            level={progression?.level ?? playerProfile.level ?? 1}
            progression={
              progression ??
              buildProgressionSnapshot(playerProfile.level ?? 1, playerProfile.exp ?? 0)
            }
            showExpBar
          />

          {/* 1. Identity, Live Equipped Avatar & Rename Cooldown */}
          <div className={`${UI_THEME.subCard} p-4 space-y-3`}>
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
              <div className="flex flex-col items-center gap-1.5 shrink-0">
                <div className="w-24 h-28 rounded-xl bg-gradient-to-b from-[#2a231b] to-[#17130f] border border-[#4a3f32] flex items-center justify-center overflow-hidden">
                  <CharacterOutfitPreviewCanvas
                    gender={playerProfile.gender}
                    equipped={equippedClothing}
                    direction={previewDirection}
                    faceShape={playerProfile.faceShape}
                    hairStyle={playerProfile.hairStyle}
                    hairColor={playerProfile.hairColor}
                    skinTone={playerProfile.skinTone}
                    animateIdle
                    className="w-20 h-26"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewDirection((prev) => ((prev + 1) % 4) as 0 | 1 | 2 | 3)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-lg bg-[#241f19] border border-[#3e352b] text-[11px] font-semibold text-stone-200 hover:border-amber-500/45 hover:text-white transition cursor-pointer whitespace-nowrap"
                >
                  <RotateCw size={11} />
                  <span>လှည့်ကြည့်</span>
                </button>
              </div>

              <div className="flex-1 min-w-0 w-full space-y-2.5 text-center sm:text-left">
                <div>
                  <div className="text-[11px] text-[#9e9484] font-medium">ကစားသမား အမည်</div>
                  {isEditingName ? (
                    <div className="space-y-1.5 mt-1">
                      <div className="flex items-center justify-center sm:justify-start gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          value={nameInput}
                          onChange={(e) => {
                            setNameInput(e.target.value);
                            setNameError(null);
                          }}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleSaveName();
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              setIsEditingName(false);
                              setNameInput(playerProfile.name);
                              setNameError(null);
                            }
                          }}
                          minLength={PLAYER_NAME_MIN_LENGTH}
                          maxLength={PLAYER_NAME_MAX_LENGTH}
                          aria-label="ကစားသမား အမည်"
                          className="flex-1 px-3 py-2 min-h-[40px] text-xs rounded-lg bg-[#1d1914] border border-[#564b3c] focus:border-amber-400 focus:outline-none text-white font-bold min-w-0"
                        />
                        <button
                          type="button"
                          disabled={isSavingName || !liveValidation.valid || !cooldownStatus.eligible}
                          onClick={() => void handleSaveName()}
                          className="min-w-[40px] min-h-[40px] p-2 rounded-lg bg-amber-500 text-stone-950 hover:bg-amber-400 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shrink-0 flex items-center justify-center"
                          title="သိမ်းဆည်းမည်"
                          aria-label="သိမ်းဆည်းမည်"
                        >
                          <Check size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsEditingName(false);
                            setNameInput(playerProfile.name);
                            setNameError(null);
                          }}
                          className="min-w-[40px] min-h-[40px] p-2 rounded-lg bg-[#2a241d] text-stone-300 hover:text-white cursor-pointer shrink-0 flex items-center justify-center"
                          title="ပယ်ဖျက်မည်"
                          aria-label="ပယ်ဖျက်မည်"
                        >
                          <X size={16} />
                        </button>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-[#9e9484] px-0.5">
                        <span>မြန်မာ / English ({PLAYER_NAME_MIN_LENGTH}–{PLAYER_NAME_MAX_LENGTH} လုံး)</span>
                        <span className="font-mono tabular-nums">
                          {Array.from(nameInput.trim()).length}/{PLAYER_NAME_MAX_LENGTH}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center sm:justify-start gap-2 mt-0.5">
                      <span className="text-base sm:text-lg font-bold text-white truncate">
                        {playerProfile.name}
                      </span>
                      <button
                        type="button"
                        disabled={!cooldownStatus.eligible}
                        onClick={() => {
                          if (!cooldownStatus.eligible) return;
                          setNameInput(playerProfile.name);
                          setNameError(null);
                          setNameSuccess(null);
                          setIsEditingName(true);
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[34px] rounded-lg border text-[11px] font-semibold transition shrink-0 whitespace-nowrap ${
                          cooldownStatus.eligible
                            ? 'bg-[#262018] border-[#483e32] text-amber-200 hover:border-amber-400/60 hover:text-white cursor-pointer'
                            : 'bg-[#1c1813] border-[#322b23] text-[#7b7164] cursor-not-allowed'
                        }`}
                        title={
                          cooldownStatus.eligible
                            ? 'အမည်ပြောင်းမည်'
                            : `နောက် ${cooldownStatus.remainingDays} ရက်ကြာမှ ပြောင်းနိုင်မည်`
                        }
                        aria-label="အမည်ပြောင်းမည်"
                      >
                        {cooldownStatus.eligible ? <Edit2 size={12} /> : <Lock size={12} />}
                        <span>{cooldownStatus.eligible ? 'ပြောင်းမည်' : 'စောင့်ဆိုင်း'}</span>
                      </button>
                    </div>
                  )}

                  {nameError && (
                    <div className="text-[11px] text-rose-400 mt-1.5 font-medium">{nameError}</div>
                  )}
                  {nameSuccess && !nameError && (
                    <div className="text-[11px] text-emerald-300 mt-1.5 font-medium">
                      {nameSuccess}
                    </div>
                  )}
                </div>

                {/* Cooldown Status */}
                <div
                  className={`p-2.5 rounded-lg border text-left flex items-start gap-2 ${
                    cooldownStatus.eligible
                      ? 'bg-[#1a1612] border-[#322b22]'
                      : 'bg-amber-950/25 border-amber-600/35'
                  }`}
                >
                  <Clock
                    size={13}
                    className={`shrink-0 mt-0.5 ${
                      cooldownStatus.eligible ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  />
                  <div className="text-[11px] leading-snug">
                    {cooldownStatus.eligible ? (
                      <span className="text-stone-300">
                        အမည်ပြောင်းခွင့် ရရှိနိုင်သည် (ပြောင်းလဲပြီးလျှင် ရက် ၃၀ စောင့်ရပါမည်)
                      </span>
                    ) : (
                      <span className="text-amber-200 tabular-nums">
                        နောက်ထပ် အမည်ပြောင်းခွင့်{' '}
                        <strong className="font-bold">{cooldownStatus.remainingDays} ရက်</strong> ကျန် (
                        {formatCooldownDateLabel(cooldownStatus.nextEligibleAt)})
                      </span>
                    )}
                  </div>
                </div>

                {/* Equipped Title Slot — rendered strictly when verified & equipped */}
                {titleState.equippedTitle && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-950/40 border border-amber-500/45 text-xs font-bold text-amber-200">
                    <Award size={13} className="text-amber-400 shrink-0" />
                    <span>
                      {titleState.equippedTitle.icon ? `${titleState.equippedTitle.icon} ` : ''}
                      {titleState.equippedTitle.nameMy || titleState.equippedTitle.name}
                    </span>
                  </div>
                )}

                <WornOutfitChipList equipped={equippedClothing} gender={playerProfile.gender} />

                <div className="grid grid-cols-2 gap-2 pt-0.5 text-left">
                  <div className="p-2 rounded-lg bg-[#1b1713] border border-[#322b22]">
                    <div className="text-[10px] text-[#9e9484]">ဇာတ်ကောင်</div>
                    <div className="text-xs font-semibold text-stone-100 mt-0.5">
                      {playerProfile.gender === 'female' ? 'အမျိုးသမီး' : 'အမျိုးသား'}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#1b1713] border border-[#322b22]">
                    <div className="text-[10px] text-[#9e9484]">ချိတ်ဆက်မှု</div>
                    <div className={`text-xs font-semibold mt-0.5 ${connectionColor}`}>
                      {connectionLabel}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Categorized Collections (Homes, Vehicles, Other Assets) */}
          <CollectionsDisplaySection collections={collections} />

          {/* 3. Strictly Private Account Summary (Gold, Farm Plots, Partner) */}
          <div className={`${UI_THEME.subCard} p-4 space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-200">
                <ShieldCheck size={15} className="text-emerald-400 shrink-0" />
                <span>ကိုယ်ပိုင် အချက်အလက်များ (Private Summary)</span>
              </div>
              <span className="text-[10px] text-[#9e9484] whitespace-nowrap">
                သင်တစ်ဦးတည်း မြင်နိုင်သည်
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-[#1a1612] border border-amber-500/35 flex items-center gap-2.5">
                <Coins size={16} className="text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] text-[#b7ad9d]">ရွှေလက်ကျန်</div>
                  <div className="text-sm font-mono font-bold text-amber-300 tabular-nums">
                    🪙 {coins}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#1a1612] border border-[#322b22] flex items-center gap-2.5">
                <Sprout size={16} className="text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] text-[#9e9484]">စိုက်ပျိုးမြေကွက်</div>
                  <div className="text-sm font-mono font-bold text-stone-100 tabular-nums">
                    {ownedFarmPlotsCount} ကွက်
                  </div>
                </div>
              </div>
            </div>

            {/* Private Couple / Partner Section */}
            <div className="p-3 rounded-xl bg-[#1a1612] border border-[#322b22] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-200">
                  <Heart size={14} className="text-rose-400 shrink-0" />
                  <span>Couple / Partner</span>
                </div>
                <span className="text-[11px] text-[#9e9484]">
                  {partner ? 'ချိတ်ဆက်ပြီး' : 'ပြင်ဆင်ပြီးအဆင့်'}
                </span>
              </div>

              {partner ? (
                <div className="text-xs font-bold text-white truncate">
                  {partner.partnerName} — ချိတ်ဆက်ထားသည်
                </div>
              ) : (
                <p className="text-[11px] text-[#9e9484] leading-relaxed">
                  Partner မရှိသေးပါ။ အနာဂတ် Update တွင် Invite / Accept စနစ်ဖြင့် ချိတ်ဆက်နိုင်ပါမည်။
                </p>
              )}
            </div>
          </div>

          {/* 4. Profile Posts Foundation (Structure Only) */}
          <ProfilePostsFoundationCard postsState={EMPTY_PROFILE_POST_SECTION_STATE} />
        </div>
      </div>
    </div>
  );
};

interface PublicPlayerProfileModalProps {
  targetName: string;
  targetGender: 'male' | 'female';
  fallbackLevel?: number;
  fallbackClothing?: EquippedClothingState;
  fallbackTitle?: TitleDefinition | null;
  profile: PublicPlayerProfile | null;
  isLoading: boolean;
  error: string | null;
  resolvedStatusBadge?: 'online' | 'busy' | 'offline';
  shouldShowVoiceCall?: boolean;
  canStartVoiceCall?: boolean;
  voiceCallButtonLabel?: string;
  voiceCallDisabledReason?: string | null;
  onStartVoiceCall?: () => void;
  onRetry?: () => void;
  onClose: () => void;
}

const EMPTY_PUBLIC_COLLECTIONS: PlayerCollectionsSnapshot = {
  homes: [],
  vehicles: VEHICLE_SLOT_TEMPLATES.map((tpl) => ({
    id: `vehicle_slot_${tpl.categoryId}`,
    categoryId: tpl.categoryId,
    displayName: tpl.displayName,
    displayNameMy: tpl.displayNameMy,
    icon: tpl.icon,
    movementMode: tpl.movementMode,
    owned: false,
  })),
  otherAssets: [],
};

export const PublicPlayerProfileModal: React.FC<PublicPlayerProfileModalProps> = ({
  targetName,
  targetGender,
  fallbackLevel,
  fallbackClothing,
  fallbackTitle,
  profile,
  isLoading,
  error,
  resolvedStatusBadge,
  shouldShowVoiceCall = true,
  canStartVoiceCall = false,
  voiceCallButtonLabel = 'Voice Call',
  voiceCallDisabledReason = null,
  onStartVoiceCall,
  onRetry,
  onClose,
}) => {
  const [previewDirection, setPreviewDirection] = useState<0 | 1 | 2 | 3>(0);

  const displayName = profile?.displayName || targetName || 'ကစားသမား';
  const displayGender = profile?.gender || targetGender || 'male';
  const displayLevel = clampPlayerLevel(profile?.level ?? fallbackLevel ?? 1);
  const displayClothing = (profile?.equippedClothing || fallbackClothing || {}) as EquippedClothingState;
  const displayTitle = profile ? profile.equippedTitle : fallbackTitle || null;
  const collections = profile?.collections || EMPTY_PUBLIC_COLLECTIONS;
  const postsState = profile?.postsState || EMPTY_PROFILE_POST_SECTION_STATE;
  const effectiveStatusBadge: 'online' | 'busy' | 'offline' | null =
    resolvedStatusBadge ||
    (profile
      ? profile.isOnline
        ? profile.isInVoiceCall
          ? 'busy'
          : 'online'
        : 'offline'
      : null);

  return (
    <div className={UI_THEME.backdrop} onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${UI_THEME.panel} max-w-xl`}
        role="dialog"
        aria-modal="true"
        aria-label={`${displayName} အများမြင် ပရိုဖိုင်`}
      >
        {/* Header with prominent Back & Close actions */}
        <div className={UI_THEME.header}>
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="ဂိမ်းသို့ ပြန်သွားမည်"
              className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#27221b] border border-[#453c30] text-stone-200 hover:text-white hover:border-amber-400/50 flex items-center justify-center gap-1.5 text-xs font-semibold transition cursor-pointer shrink-0 whitespace-nowrap"
            >
              <ArrowLeft size={15} />
              <span className="hidden sm:inline">ပြန်သွားမည်</span>
            </button>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white tracking-tight leading-snug truncate">
                ကစားသမား ပရိုဖိုင် (Public Profile)
              </h2>
              <p className="text-xs text-[#b7ad9d] leading-snug truncate">
                အများမြင် ကိုယ်ရေးအချက်အလက်နှင့် ပိုင်ဆိုင်မှုများ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ပိတ်မည်"
            className={UI_THEME.closeBtn}
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {/* 0. Public Verified Level & Prestige Banner (no Gold/EXP leaked) */}
          <PrestigeLevelHeaderCard level={displayLevel} showExpBar={false} />

          {/* 1. Public Character Identity & Live Avatar */}
          <div className={`${UI_THEME.subCard} p-4 flex flex-col sm:flex-row items-center sm:items-start gap-4`}>
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <div className="w-24 h-28 rounded-xl bg-gradient-to-b from-[#2a231b] to-[#17130f] border border-[#4a3f32] flex items-center justify-center overflow-hidden">
                <CharacterOutfitPreviewCanvas
                  gender={displayGender}
                  equipped={displayClothing}
                  direction={previewDirection}
                  faceShape={profile?.faceShape}
                  hairStyle={profile?.hairStyle}
                  hairColor={profile?.hairColor}
                  skinTone={profile?.skinTone}
                  animateIdle
                  className="w-20 h-26"
                />
              </div>
              <button
                type="button"
                onClick={() => setPreviewDirection((prev) => ((prev + 1) % 4) as 0 | 1 | 2 | 3)}
                className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-lg bg-[#241f19] border border-[#3e352b] text-[11px] font-semibold text-stone-200 hover:border-amber-500/45 hover:text-white transition cursor-pointer whitespace-nowrap"
              >
                <RotateCw size={11} />
                <span>လှည့်ကြည့်</span>
              </button>
            </div>

            <div className="flex-1 min-w-0 w-full space-y-2.5 text-center sm:text-left">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <h3 className="text-lg font-bold text-white truncate">{displayName}</h3>
                  {effectiveStatusBadge && (
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap ${
                        effectiveStatusBadge === 'online'
                          ? 'bg-emerald-950/45 border-emerald-500/40 text-emerald-300'
                          : effectiveStatusBadge === 'busy'
                          ? 'bg-amber-950/50 border-amber-500/45 text-amber-300'
                          : 'bg-[#221d17] border-[#3d352a] text-stone-300'
                      }`}
                    >
                      {effectiveStatusBadge === 'online'
                        ? 'Online'
                        : effectiveStatusBadge === 'busy'
                        ? 'Busy (In Call)'
                        : 'Offline'}
                    </span>
                  )}
                </div>

                <div className="text-xs text-[#b7ad9d]">
                  {displayGender === 'female' ? 'အမျိုးသမီး ဇာတ်ကောင်' : 'အမျိုးသား ဇာတ်ကောင်'}
                </div>
              </div>

              {/* Equipped Title Slot — strictly omitted when empty */}
              {displayTitle && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-950/40 border border-amber-500/45 text-xs font-bold text-amber-200">
                  <Award size={13} className="text-amber-400 shrink-0" />
                  <span>
                    {displayTitle.icon ? `${displayTitle.icon} ` : ''}
                    {displayTitle.nameMy || displayTitle.name}
                  </span>
                </div>
              )}

              <WornOutfitChipList equipped={displayClothing} gender={displayGender} />

              {shouldShowVoiceCall && onStartVoiceCall && (
                <div className="pt-1.5 flex flex-col sm:flex-row sm:items-center gap-2">
                  <button
                    type="button"
                    disabled={!canStartVoiceCall}
                    onClick={onStartVoiceCall}
                    aria-label={voiceCallButtonLabel}
                    className={`w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                      canStartVoiceCall ? UI_THEME.primaryGreenBtn : UI_THEME.disabledBtn
                    }`}
                  >
                    <Phone size={15} className="shrink-0" />
                    <span>{voiceCallButtonLabel}</span>
                  </button>
                  {!canStartVoiceCall && voiceCallDisabledReason && (
                    <span className="text-[11px] text-[#b7ad9d] leading-snug">
                      {voiceCallDisabledReason}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 2. Server-Verified Collections (or crisp loading / error feedback) */}
          {isLoading && !profile ? (
            <div className={`${UI_THEME.subCard} p-5 text-center space-y-2`}>
              <div className="text-xs font-semibold text-amber-200">
                ပိုင်ဆိုင်မှုများ စစ်ဆေးဖတ်ယူနေသည်...
              </div>
              <div className="text-[11px] text-[#9e9484]">
                ဆာဗာမှ အတည်ပြုထားသော အိမ်နှင့် ပိုင်ဆိုင်မှုစာရင်းကို စောင့်ဆိုင်းနေပါသည်။
              </div>
            </div>
          ) : error && !profile ? (
            <div className={`${UI_THEME.subCard} p-4 space-y-2.5 text-center`}>
              <div className="text-xs font-semibold text-rose-300">{error}</div>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#27221b] border border-[#453c30] text-xs font-bold text-stone-100 hover:border-amber-400/50 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw size={13} />
                  <span>ထပ်မံဖတ်ယူမည်</span>
                </button>
              )}
            </div>
          ) : (
            <CollectionsDisplaySection collections={collections} />
          )}

          {/* 3. Profile Posts Foundation (Structure Only) */}
          <ProfilePostsFoundationCard postsState={postsState} />
        </div>
      </div>
    </div>
  );
};
