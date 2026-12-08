/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Loader2 } from 'lucide-react';
import { LoginSceneArtwork } from './LoginSceneArtwork';

export type LoadingStagePercent = 25 | 45 | 65 | 85 | 100;

interface LoadingScreenProps {
  progress: LoadingStagePercent;
  statusText: string;
  nonBlocking?: boolean;
  zIndexClass?: string;
}

const PROGRESS_WIDTH_CLASS: Record<LoadingStagePercent, string> = {
  25: 'w-[25%]',
  45: 'w-[45%]',
  65: 'w-[65%]',
  85: 'w-[85%]',
  100: 'w-full',
};

/**
 * Unified Loading Screen sharing the exact Official Random City Artwork as LoginScreen.
 * Driven strictly by real Auth / Cloud hydration / Phaser world-ready stages (no fake timers).
 */
export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  progress,
  statusText,
  nonBlocking = false,
  zIndexClass = 'z-50',
}) => {
  const widthClass = PROGRESS_WIDTH_CLASS[progress] ?? 'w-[65%]';

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} w-screen h-[100dvh] bg-[#1b140e] select-none overflow-hidden ${
        nonBlocking ? 'pointer-events-none' : ''
      }`}
      role="status"
      aria-live="polite"
      aria-label={statusText}
    >
      {/* Official Random City Artwork backdrop matching LoginScreen */}
      <LoginSceneArtwork />

      {/* Bottom edge scrim for crisp progress bar readability */}
      <div
        className="fixed inset-x-0 bottom-0 h-40 sm:h-36 pointer-events-none z-10 bg-gradient-to-t from-black/65 via-black/30 to-transparent"
        aria-hidden="true"
      />

      {/* Safe-area bottom-center Loading Progress Bar (never shows Google Login button) */}
      <div className="relative z-20 w-full h-full flex flex-col items-center justify-end px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,calc(env(safe-area-inset-bottom)+1rem))] sm:pb-[max(1.75rem,calc(env(safe-area-inset-bottom)+1.25rem))]">
        <div className="w-full max-w-[380px] sm:max-w-[420px] rounded-2xl bg-[#1a130d]/88 backdrop-blur-md border border-[#d6a85a]/45 px-4 py-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.55)] space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Loader2 size={16} className="animate-spin text-amber-300 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold text-stone-100 truncate">
                {statusText}
              </span>
            </div>
            <span className="text-xs font-mono font-bold text-amber-300 tabular-nums shrink-0">
              {progress}%
            </span>
          </div>

          <div
            className="w-full h-2.5 rounded-full bg-[#0e0a07]/90 border border-[#4a3b2a]/80 overflow-hidden"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div
              className={`h-full rounded-full bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-300 transition-all duration-300 ease-out ${widthClass}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
