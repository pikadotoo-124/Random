/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertCircle, Loader2, WifiOff } from 'lucide-react';
import { useAuth } from '../firebase/AuthContext';
import { LoginBrandPlaque } from './LoginBrandPlaque';
import { LoginSceneArtwork } from './LoginSceneArtwork';

export const LoginScreen: React.FC = () => {
  const { signInWithGoogle, loading, authError, clearAuthError, isOffline } = useAuth();

  return (
    <div className="fixed inset-0 z-50 w-screen h-[100dvh] bg-[#1e1713] select-none overflow-y-auto touch-pan-y">
      {/* Full-bleed golden-hour countryside artwork matching the Design Reference */}
      <LoginSceneArtwork />

      {/* Subtle warm radial contrast scrim behind center stack & bottom edge */}
      <div
        className="fixed inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_50%_54%,rgba(28,18,12,0.22)_0%,rgba(28,18,12,0.06)_48%,rgba(16,11,8,0.28)_100%)]"
        aria-hidden="true"
      />
      <div
        className="fixed inset-x-0 bottom-0 h-24 pointer-events-none bg-gradient-to-t from-black/55 via-black/20 to-transparent"
        aria-hidden="true"
      />

      {/* Responsive Centered Layout */}
      <main className="relative z-10 min-h-full w-full flex flex-col items-center justify-between px-4 pt-4 pb-5 sm:pt-6 sm:pb-6">
        {/* Top / Upper-Center Brand Signboard Plaque */}
        <div className="w-full flex flex-col items-center pt-1 sm:pt-2">
          <LoginBrandPlaque />
        </div>

        {/* Center Google Sign-In CTA + Welcome Motif */}
        <div className="w-full max-w-[390px] flex flex-col items-center my-4 sm:my-6">
          {/* Google Login Button with Reference Leaf Sprigs */}
          <div className="relative w-full flex items-center justify-center">
            {/* Left Green Leaf Sprig Accent */}
            <svg
              className="w-8 h-8 -mr-3.5 z-0 shrink-0 pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
              viewBox="0 0 40 40"
              aria-hidden="true"
            >
              <path
                d="M28 24 C14 26 4 17 12 8 C20 11 26 17 28 24 Z"
                fill="#65a336"
                stroke="#284814"
                strokeWidth="1.8"
              />
              <path
                d="M27 26 C14 33 6 29 14 20 C21 20 26 23 27 26 Z"
                fill="#84cc43"
                stroke="#284814"
                strokeWidth="1.8"
              />
            </svg>

            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={loading}
              aria-label="Sign in with Google"
              className="relative z-10 w-full min-h-[54px] px-6 py-3 rounded-full bg-[#fffefb] hover:bg-white text-[#1f2937] font-semibold text-base sm:text-[17px] tracking-[0.01em] border-2 border-[#3e2918]/85 shadow-[0_10px_26px_rgba(12,8,4,0.42),inset_0_-3px_0_rgba(210,198,180,0.6)] transition-all duration-150 ease-out hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(12,8,4,0.48),inset_0_-3px_0_rgba(210,198,180,0.65)] active:translate-y-0 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/90 flex items-center justify-center gap-3.5 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed disabled:hover:translate-y-0"
            >
              {loading ? (
                <>
                  <Loader2 size={20} className="animate-spin text-amber-700 shrink-0" />
                  <span className="whitespace-nowrap shrink-0 text-sm sm:text-base font-bold text-stone-800">
                    Google သို့ ချိတ်ဆက်နေသည်...
                  </span>
                </>
              ) : (
                <>
                  <svg className="w-6 h-6 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span className="whitespace-nowrap shrink-0">Sign in with Google</span>
                </>
              )}
            </button>

            {/* Right Green Leaf Sprig Accent */}
            <svg
              className="w-8 h-8 -ml-3.5 z-0 shrink-0 pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
              viewBox="0 0 40 40"
              aria-hidden="true"
            >
              <g transform="translate(40,0) scale(-1,1)">
                <path
                  d="M28 24 C14 26 4 17 12 8 C20 11 26 17 28 24 Z"
                  fill="#65a336"
                  stroke="#284814"
                  strokeWidth="1.8"
                />
                <path
                  d="M27 26 C14 33 6 29 14 20 C21 20 26 23 27 26 Z"
                  fill="#84cc43"
                  stroke="#284814"
                  strokeWidth="1.8"
                />
              </g>
            </svg>
          </div>

          {/* "Welcome to Random City" Divider & Sprout Motif */}
          <div className="mt-4 w-full max-w-[320px] flex items-center gap-3">
            <span className="h-px flex-1 bg-white/55 shadow-sm" aria-hidden="true" />
            <span
              className="text-sm sm:text-[15px] italic font-medium font-['Lora',Georgia,serif] text-white tracking-wide whitespace-nowrap drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]"
            >
              Welcome to Random City
            </span>
            <span className="h-px flex-1 bg-white/55 shadow-sm" aria-hidden="true" />
          </div>

          <svg
            className="w-6 h-5 mt-1.5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
            viewBox="0 0 28 22"
            aria-hidden="true"
          >
            <path d="M14 20 V11" stroke="#86efac" strokeWidth="2" strokeLinecap="round" />
            <path
              d="M14 12 C8 12 4 6 9 3 C12 5 14 8 14 12 Z"
              fill="#84cc43"
              stroke="#2a4b15"
              strokeWidth="1.2"
            />
            <path
              d="M14 12 C20 12 24 6 19 3 C16 5 14 8 14 12 Z"
              fill="#65a336"
              stroke="#2a4b15"
              strokeWidth="1.2"
            />
          </svg>

          {/* Conditional Auth Error Banner (Preserving exact existing handler) */}
          {authError && (
            <div
              role="alert"
              className="mt-4 w-full p-3.5 rounded-xl bg-[#2a1416]/92 backdrop-blur-sm border border-rose-400/55 text-rose-100 text-xs flex items-start justify-between gap-2.5 shadow-xl"
            >
              <div className="flex items-start gap-2 leading-relaxed">
                <AlertCircle size={16} className="text-rose-300 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
              <button
                type="button"
                onClick={clearAuthError}
                aria-label="သတိပေးချက် ပိတ်မည်"
                className="text-rose-200 hover:text-white text-xs font-bold min-w-[28px] min-h-[28px] flex items-center justify-center rounded-md hover:bg-rose-500/20 cursor-pointer shrink-0 transition-colors"
              >
                ✕
              </button>
            </div>
          )}

          {/* Conditional Offline Indicator */}
          {isOffline && (
            <div className="mt-3 w-full px-3.5 py-2 rounded-xl bg-[#2c1f10]/90 backdrop-blur-sm border border-amber-400/50 text-amber-100 text-xs flex items-center justify-center gap-2 shadow-lg">
              <WifiOff size={14} className="text-amber-300 shrink-0" />
              <span>အော့ဖ်လိုင်း စနစ်ဖြင့် ကစားနေပါသည်</span>
            </div>
          )}
        </div>

        {/* Quiet Bottom Unboxed Cloud-Save Note */}
        <footer className="w-full max-w-md text-center pb-1">
          <p className="text-xs text-stone-100/95 leading-relaxed drop-shadow-[0_1px_5px_rgba(0,0,0,0.9)]">
            Google အကောင့်ဖြင့် ဝင်ရောက်ကစားပါ · ကစားမှုအချက်အလက်များကို Cloud တွင် အလိုအလျောက် သိမ်းဆည်းပေးမည်
          </p>
        </footer>
      </main>
    </div>
  );
};
