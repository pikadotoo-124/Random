/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';

export const OFFICIAL_ARTWORK_SRC = '/assets/aistudio/Random_City__Sunrise_Valley_21790a5b.png';

/**
 * Displays the official Random City Sunrise Valley artwork unaltered:
 * - Preserves natural 1672x941 aspect ratio with `object-contain` (never stretched or cropped)
 * - Fills empty viewport bands on portrait mobile / tablet / ultrawide screens with a blurred
 *   harmonized copy of the exact same official image
 * - Provides warm ambient gradient & fallback title badge before load or on image error so
 *   a broken image icon never appears
 */
export const LoginSceneArtwork: React.FC = () => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  return (
    <div
      className="fixed inset-0 w-full h-full overflow-hidden bg-[#1b140e] pointer-events-none select-none"
      aria-hidden="true"
    >
      {/* Warm sunrise ambient base visible immediately while the PNG decodes */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#49578c] via-[#d78b5c] to-[#2e4821]" />

      {/* Harmonious blurred background fill for aspect-ratio margins on mobile & tablet */}
      {!hasError && (
        <img
          src={OFFICIAL_ARTWORK_SRC}
          alt=""
          draggable={false}
          referrerPolicy="no-referrer"
          className={`absolute inset-0 w-full h-full object-cover scale-110 blur-2xl saturate-110 transition-opacity duration-300 ${
            isLoaded ? 'opacity-80' : 'opacity-0'
          }`}
        />
      )}

      {/* Gentle atmospheric tint so the foreground uncropped artwork stands out cleanly */}
      <div className="absolute inset-0 bg-[#140e09]/35" />

      {/* Crisp, unaltered Official Artwork keeping full aspect ratio inside safe margins */}
      {!hasError ? (
        <div className="relative z-10 w-full h-full flex items-center justify-center pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
          <img
            src={OFFICIAL_ARTWORK_SRC}
            alt="Random City Official Artwork"
            draggable={false}
            referrerPolicy="no-referrer"
            onLoad={() => setIsLoaded(true)}
            onError={() => setHasError(true)}
            className={`w-full h-full object-contain object-center drop-shadow-[0_12px_40px_rgba(0,0,0,0.55)] transition-opacity duration-300 ${
              isLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>
      ) : (
        <div className="relative z-10 w-full h-full flex items-center justify-center px-6">
          <div className="px-6 py-4 rounded-2xl bg-[#241a12]/90 border border-amber-400/40 text-center shadow-2xl">
            <div className="text-2xl sm:text-3xl font-extrabold tracking-wide text-amber-300">
              RANDOM CITY
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
