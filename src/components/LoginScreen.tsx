/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertCircle, Loader2, WifiOff } from 'lucide-react';
import { useAuth } from '../firebase/AuthContext';
import { LoginSceneArtwork } from './LoginSceneArtwork';

export const LoginScreen: React.FC = () => {
  const { signInWithGoogle, loading, authError, clearAuthError, isOffline } = useAuth();

  return (
    <div className="fixed inset-0 z-50 w-screen h-[100dvh] bg-[#1b140e] select-none overflow-hidden">
      {/* Unaltered Official Random City Artwork backdrop */}
      <LoginSceneArtwork />

      {/* Subtle bottom-edge contrast scrim only behind the CTA area */}
      <div
        className="fixed inset-x-0 bottom-0 h-40 sm:h-36 pointer-events-none z-10 bg-gradient-to-t from-black/60 via-black/25 to-transparent"
        aria-hidden="true"
      />

      {/* Safe-area responsive CTA anchor at bottom-center (never obscures logo, village, cat, or dock) */}
      <main className="relative z-20 w-full h-full flex flex-col items-center justify-end px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,calc(env(safe-area-inset-bottom)+1rem))] sm:pb-[max(1.75rem,calc(env(safe-area-inset-bottom)+1.25rem))]">
        <div className="w-full max-w-[360px] flex flex-col items-center gap-3">
          {/* Conditional Auth Error Banner (Preserving exact existing handler) */}
          {authError && (
            <div
              role="alert"
              className="w-full p-3.5 rounded-xl bg-[#2a1416]/92 backdrop-blur-sm border border-rose-400/55 text-rose-100 text-xs flex items-start justify-between gap-2.5 shadow-xl"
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
            <div className="w-full px-3.5 py-2 rounded-xl bg-[#2c1f10]/90 backdrop-blur-sm border border-amber-400/50 text-amber-100 text-xs flex items-center justify-center gap-2 shadow-lg">
              <WifiOff size={14} className="text-amber-300 shrink-0" />
              <span>အော့ဖ်လိုင်း စနစ်ဖြင့် ကစားနေပါသည်</span>
            </div>
          )}

          {/* Single Official White Rounded Google Sign-In Button */}
          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={loading}
            aria-label="Sign in with Google"
            className="w-full max-w-[320px] sm:max-w-[340px] min-h-[50px] sm:min-h-[54px] px-6 py-3 rounded-full bg-white hover:bg-[#f8f9fa] active:bg-[#f1f3f4] text-[#1f1f1f] font-semibold text-[15px] sm:text-base tracking-[0.01em] border border-[#dadce0] shadow-[0_10px_28px_rgba(0,0,0,0.45)] transition-all duration-150 ease-out hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(0,0,0,0.52)] active:translate-y-0 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/90 flex items-center justify-center gap-3 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:translate-y-0"
          >
            {loading ? (
              <>
                <Loader2 size={20} className="animate-spin text-[#4285F4] shrink-0" />
                <span className="whitespace-nowrap shrink-0 text-sm sm:text-base font-semibold text-[#1f1f1f]">
                  Google သို့ ချိတ်ဆက်နေသည်...
                </span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
        </div>
      </main>
    </div>
  );
};
