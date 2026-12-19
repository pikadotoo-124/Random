/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Loader2, LogOut, RotateCw, Sparkles } from 'lucide-react';
import {
  FaceShapeId,
  HairStyleId,
  NATURAL_HAIR_COLORS,
  NATURAL_SKIN_TONES,
  getDefaultAppearanceForGender,
  getFaceShapesForGender,
  getHairStylesForGender,
} from '../game/data/AppearanceCatalog';
import { validatePlayerName } from '../game/systems/PlayerIdentitySystem';
import { PlayerProfile } from '../game/types';
import { useAuth } from '../firebase/AuthContext';
import { CharacterOutfitPreviewCanvas } from './ClothingPreviewCanvas';
import { UI_THEME } from './uiTheme';

interface CharacterSelectModalProps {
  onStart: (profile: PlayerProfile) => Promise<void> | void;
  isLoading?: boolean;
}

export const CharacterSelectModal: React.FC<CharacterSelectModalProps> = ({
  onStart,
  isLoading = false,
}) => {
  const { user, signOutUser } = useAuth();

  const initialSafeName = useMemo(() => {
    const rawFirst = user?.displayName?.trim().split(/\s+/)[0] || '';
    const sliced = rawFirst.slice(0, 16);
    if (sliced && validatePlayerName(sliced).valid) {
      return sliced;
    }
    return 'Settler';
  }, [user?.displayName]);

  const [name, setName] = useState(initialSafeName);
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [previewDir, setPreviewDir] = useState<0 | 1 | 2 | 3>(0);

  const maleDefaults = useMemo(() => getDefaultAppearanceForGender('male'), []);
  const femaleDefaults = useMemo(() => getDefaultAppearanceForGender('female'), []);

  const [faceShape, setFaceShape] = useState<FaceShapeId>(maleDefaults.faceShape);
  const [hairStyle, setHairStyle] = useState<HairStyleId>(maleDefaults.hairStyle);
  const [hairColor, setHairColor] = useState<string>(maleDefaults.hairColor);
  const [skinTone, setSkinTone] = useState<string>(maleDefaults.skinTone);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [localSubmitting, setLocalSubmitting] = useState(false);
  const submitGuardRef = useRef(false);

  const availableFaceShapes = useMemo(() => getFaceShapesForGender(gender), [gender]);
  const availableHairStyles = useMemo(() => getHairStylesForGender(gender), [gender]);

  const busy = isLoading || localSubmitting;

  const currentHairIdx = Math.max(
    0,
    availableHairStyles.findIndex((s) => s.id === hairStyle)
  );

  const cycleHairStyle = (delta: -1 | 1) => {
    if (busy || availableHairStyles.length === 0) return;
    const nextIdx = (currentHairIdx + delta + availableHairStyles.length) % availableHairStyles.length;
    setHairStyle(availableHairStyles[nextIdx].id);
  };

  const handleSelectGender = (nextGender: 'male' | 'female') => {
    if (busy) return;
    setGender(nextGender);
    const defaults = nextGender === 'female' ? femaleDefaults : maleDefaults;
    setFaceShape(defaults.faceShape);
    setHairStyle(defaults.hairStyle);
    setHairColor(defaults.hairColor);
    setSkinTone(defaults.skinTone);
    setSubmitError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitGuardRef.current || busy) return;

    const check = validatePlayerName(name);
    if (!check.valid) {
      setValidationError(check.reason || 'ကစားသမား အမည် မှားယွင်းနေပါသည်။');
      return;
    }

    setValidationError(null);
    setSubmitError(null);
    submitGuardRef.current = true;
    setLocalSubmitting(true);

    try {
      await onStart({
        name: check.normalizedName,
        gender,
        skinTone,
        faceShape,
        hairColor,
        hairStyle,
        clothesColor: gender === 'male' ? '#3b5b7a' : '#4c7a5f',
        coins: 25,
        currentTool: 'axe_basic',
      });
    } catch (err: any) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Cloud ပရိုဖိုင် ဖန်တီး၍ မရနိုင်သေးပါ။ ထပ်မံကြိုးစားပါ။';
      setSubmitError(msg);
    } finally {
      submitGuardRef.current = false;
      setLocalSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#12100d] p-2 sm:p-4 select-none overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.14),transparent_55%),radial-gradient(circle_at_bottom_right,_rgba(245,158,11,0.12),transparent_50%)] pointer-events-none" />

      <form
        noValidate
        onSubmit={(e) => void handleSubmit(e)}
        className={`${UI_THEME.panel} relative w-full max-w-3xl flex flex-col max-h-[94dvh] overflow-hidden`}
      >
        {/* Sticky Top Header */}
        <div className="px-4 sm:px-6 pt-3.5 pb-3 border-b border-[#322c23] bg-[#16130f] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/12 border border-amber-500/35 text-amber-300 text-[11px] font-semibold mb-1">
              <Sparkles size={12} />
              <span>ကစားသမား အသစ်မှတ်ပုံတင်ခြင်း</span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white font-serif leading-snug truncate">
              သင့်ဇာတ်ကောင်ကို ဖန်တီးပါ
            </h1>
          </div>

          {user && (
            <div className="flex items-center gap-2 bg-[#1e1a15] border border-[#3a3228] rounded-xl px-2.5 py-1.5 shrink-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt="ပရိုဖိုင်ပုံ"
                  className="w-6 h-6 rounded-full border border-[#5c5040] shrink-0"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-[#2a241d] flex items-center justify-center text-[10px] shrink-0">
                  ●
                </span>
              )}
              <span className="hidden sm:inline text-xs text-stone-200 font-medium truncate max-w-[130px]">
                {user.displayName || 'Google အကောင့်'}
              </span>
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="text-[#a99f8e] hover:text-stone-100 flex items-center gap-1 text-[11px] cursor-pointer pl-1 border-l border-[#3a3228]"
                title="အကောင့်ပြောင်းမည်"
              >
                <LogOut size={12} />
                <span className="hidden xs:inline">ပြောင်း</span>
              </button>
            </div>
          )}
        </div>

        {/* Scrollable 2-Column Studio Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-3.5 sm:py-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 sm:gap-4 items-start">
            {/* Left Studio Card: Live Animated Character Portrait + Gender Switch */}
            <div className="md:col-span-5 flex flex-col gap-3">
              <div className={`${UI_THEME.subCard} p-3 sm:p-4 flex flex-col items-center gap-2.5 border-amber-500/20`}>
                <div className="w-full flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#c7beae]">တိုက်ရိုက်ပုံစံ (Live Preview)</span>
                  <button
                    type="button"
                    onClick={() => setPreviewDir((d) => (((d + 1) % 4) as 0 | 1 | 2 | 3))}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#241f19] border border-[#3f362b] text-amber-300 hover:text-amber-200 cursor-pointer"
                  >
                    <RotateCw size={11} />
                    <span>လှည့်ကြည့်</span>
                  </button>
                </div>

                <div className="w-28 h-36 sm:w-32 sm:h-44 rounded-2xl bg-gradient-to-b from-[#2f271e] via-[#221c15] to-[#15110d] border border-[#493e30] shadow-inner flex items-center justify-center overflow-hidden">
                  <CharacterOutfitPreviewCanvas
                    gender={gender}
                    equipped={{}}
                    direction={previewDir}
                    faceShape={faceShape}
                    hairStyle={hairStyle}
                    hairColor={hairColor}
                    skinTone={skinTone}
                    animateIdle
                    className="w-28 h-36 sm:w-32 sm:h-44"
                  />
                </div>

                {/* Gender Switch */}
                <div className="grid grid-cols-2 gap-2 w-full">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSelectGender('male')}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      gender === 'male'
                        ? 'border-amber-400 bg-amber-500/18 text-white ring-1 ring-amber-400/30'
                        : 'border-[#342d24] bg-[#14110e] text-[#9e9484] hover:border-[#524738]'
                    }`}
                  >
                    👨 အမျိုးသား
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSelectGender('female')}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      gender === 'female'
                        ? 'border-emerald-400 bg-emerald-500/18 text-white ring-1 ring-emerald-400/30'
                        : 'border-[#342d24] bg-[#14110e] text-[#9e9484] hover:border-[#524738]'
                    }`}
                  >
                    👩 အမျိုးသမီး
                  </button>
                </div>
              </div>

              {/* Starter kit summary */}
              <div className={`hidden md:block p-3 ${UI_THEME.subCard} text-xs text-[#b7ad9d] space-y-1.5`}>
                <div className="font-semibold text-stone-200">စတင်ကစားချိန် ပါရှိမည့်ပစ္စည်းများ:</div>
                <div className="grid grid-cols-2 gap-1.5 text-stone-200 text-[11px]">
                  <span>🪓 လက်ကိုင်ပုဆိန်</span>
                  <span>⛏️ ပေါက်ဆိန်</span>
                  <span>🎣 ငါးမျှားတံ</span>
                  <span>🪙 ၂၅ ရွှေဒင်္ဂါး</span>
                </div>
              </div>
            </div>

            {/* Right Controls: Name, Face Shape, Hair Style, Hair Color, Skin Tone */}
            <div className="md:col-span-7 space-y-3">
              {/* Player Name */}
              <div className={`${UI_THEME.subCard} p-3`}>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="char-create-name" className="text-xs font-semibold text-[#b7ad9d]">
                    ကစားသမား အမည်
                  </label>
                  <span className="text-[11px] text-[#8f8575] font-mono">
                    {Array.from(name.trim()).length}/16 စာလုံး
                  </span>
                </div>
                <input
                  id="char-create-name"
                  type="text"
                  value={name}
                  disabled={busy}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (validationError) setValidationError(null);
                    if (submitError) setSubmitError(null);
                  }}
                  maxLength={16}
                  placeholder="စာလုံးရေ ၃ မှ ၁၆ လုံးအတွင်း ရိုက်ထည့်ပါ"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#13110e] border border-[#453c30] focus:border-amber-400 focus:outline-none text-white font-medium text-sm transition"
                />
                {validationError && (
                  <p className="text-xs text-rose-400 mt-1.5 font-medium">{validationError}</p>
                )}
              </div>

              {/* Face Shape */}
              <div className={`${UI_THEME.subCard} p-3 space-y-2`}>
                <div className="text-[11px] font-semibold text-[#b7ad9d]">မျက်နှာပုံစံ (Face Shape)</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {availableFaceShapes.map((shape) => {
                    const selected = faceShape === shape.id;
                    return (
                      <button
                        key={shape.id}
                        type="button"
                        disabled={busy}
                        onClick={() => setFaceShape(shape.id)}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer truncate ${
                          selected
                            ? 'border-amber-400 bg-amber-500/18 text-amber-200'
                            : 'border-[#3a3228] bg-[#16130f] text-[#b7ad9d] hover:border-[#5b4e3e] hover:text-white'
                        }`}
                      >
                        {shape.labelMy}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hair Style */}
              <div className={`${UI_THEME.subCard} p-3 space-y-2`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-semibold text-[#b7ad9d]">
                    ဆံပင်ပုံစံ ({availableHairStyles.length} မျိုး)
                  </div>
                  <div className="flex items-center gap-1 bg-[#16130f] border border-[#3a3228] rounded-lg px-0.5 py-0.5">
                    <button
                      type="button"
                      disabled={busy}
                      data-testid="hair-prev-btn"
                      aria-label="ယခင် ဆံပင်ပုံစံ"
                      onClick={() => cycleHairStyle(-1)}
                      className="w-6 h-6 flex items-center justify-center rounded text-stone-300 hover:text-amber-300 hover:bg-[#262018] transition cursor-pointer"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <span className="text-[10px] font-mono text-amber-300 px-1 min-w-[2.2rem] text-center">
                      {currentHairIdx + 1}/{availableHairStyles.length}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      data-testid="hair-next-btn"
                      aria-label="နောက်ထပ် ဆံပင်ပုံစံ"
                      onClick={() => cycleHairStyle(1)}
                      className="w-6 h-6 flex items-center justify-center rounded text-stone-300 hover:text-amber-300 hover:bg-[#262018] transition cursor-pointer"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {availableHairStyles.map((style) => {
                    const selected = hairStyle === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        disabled={busy}
                        data-testid={`hair-style-${style.id}`}
                        aria-pressed={selected}
                        onClick={() => setHairStyle(style.id)}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer truncate ${
                          selected
                            ? 'border-amber-400 bg-amber-500/20 text-amber-100 ring-1 ring-amber-400/35'
                            : 'border-[#3a3228] bg-[#16130f] text-[#b7ad9d] hover:border-[#5b4e3e] hover:text-white'
                        }`}
                      >
                        {style.labelMy}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hair Color + Skin Tone */}
              <div className={`${UI_THEME.subCard} p-3 grid grid-cols-1 sm:grid-cols-2 gap-3`}>
                <div>
                  <div className="text-[11px] font-semibold text-[#b7ad9d] mb-1.5">
                    ဆံပင်အရောင် ({NATURAL_HAIR_COLORS.length})
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {NATURAL_HAIR_COLORS.map((swatch) => {
                      const active = hairColor.toLowerCase() === swatch.hex.toLowerCase();
                      return (
                        <button
                          key={swatch.id}
                          type="button"
                          disabled={busy}
                          title={swatch.labelMy}
                          aria-label={swatch.labelMy}
                          onClick={() => setHairColor(swatch.hex)}
                          className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                            active
                              ? 'border-amber-400 scale-110 ring-2 ring-amber-400/35'
                              : 'border-[#463c2f]'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-[#b7ad9d] mb-1.5">
                    အသားအရောင် ({NATURAL_SKIN_TONES.length})
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {NATURAL_SKIN_TONES.map((swatch) => {
                      const active = skinTone.toLowerCase() === swatch.hex.toLowerCase();
                      return (
                        <button
                          key={swatch.id}
                          type="button"
                          disabled={busy}
                          title={swatch.labelMy}
                          aria-label={swatch.labelMy}
                          onClick={() => setSkinTone(swatch.hex)}
                          className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                            active
                              ? 'border-amber-400 scale-110 ring-2 ring-amber-400/35'
                              : 'border-[#463c2f]'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Bottom CTA Footer (Always visible and clickable on every viewport) */}
        <div className="px-4 sm:px-6 py-3 border-t border-[#322c23] bg-[#16130f] shrink-0 space-y-2">
          {submitError && (
            <div className="px-3 py-2 rounded-xl bg-rose-950/50 border border-rose-500/45 text-rose-200 text-xs flex items-center gap-2">
              <AlertCircle size={15} className="text-rose-400 shrink-0" />
              <span className="flex-1 leading-snug">{submitError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            data-testid="character-create-submit"
            className={`w-full min-h-[48px] py-2.5 px-4 rounded-xl font-bold tracking-wide flex items-center justify-center gap-2 disabled:opacity-55 ${UI_THEME.primaryAmberBtn}`}
          >
            {busy ? (
              <>
                <Loader2 size={16} className="animate-spin text-stone-950" />
                <span>Cloud ပရိုဖိုင် ဖန်တီးနေသည်...</span>
              </>
            ) : submitError ? (
              <span>ထပ်မံကြိုးစားမည် (Retry)</span>
            ) : (
              <span>Random City ဘဝ စတင်မည်</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
