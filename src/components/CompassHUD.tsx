/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { WORLD_COMPASS } from '../game/constants';
import { UI_THEME } from './uiTheme';

interface CompassHUDProps {
  coords?: { x: number; y: number };
}

/**
 * Compact Isometric World Compass matching Random City's true isometric projection:
 * - North (-Y / W) -> Screen Upper-Right (↗)
 * - South (+Y / S) -> Screen Lower-Left  (↙)
 * - West  (-X / A) -> Screen Upper-Left  (↖)
 * - East  (+X / D) -> Screen Lower-Right (↘)
 */
export const CompassHUD: React.FC<CompassHUDProps> = ({ coords }) => {
  return (
    <aside
      aria-label="ကမ္ဘာ့သံလိုက်အိမ်မြှောင် (World Compass)"
      className="fixed top-[56px] sm:top-[64px] left-2.5 sm:left-3 z-20 pointer-events-none select-none"
    >
      <div
        className={`${UI_THEME.hudPill} px-2.5 py-2 flex items-center gap-2.5 backdrop-blur-md`}
        title="↗ N မြောက် (-Y) | ↙ S တောင် (+Y) | ↖ W အနောက် (-X) | ↘ E အရှေ့ (+X)"
      >
        {/* Isometric Diamond Compass Rose SVG */}
        <div className="relative w-11 h-11 sm:w-12 sm:h-12 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow">
            {/* Outer warm brass ring */}
            <circle cx="32" cy="32" r="28" fill="#17130f" stroke="#7c6343" strokeWidth="1.6" />
            <circle cx="32" cy="32" r="23" fill="none" stroke="#3c3124" strokeWidth="1" strokeDasharray="2 2" />

            {/* Diagonal Isometric Axis Cross (NW-SE & NE-SW) */}
            <line x1="16" y1="16" x2="48" y2="48" stroke="#4d4030" strokeWidth="1.2" />
            <line x1="48" y1="16" x2="16" y2="48" stroke="#4d4030" strokeWidth="1.2" />

            {/* North Pointer (Upper-Right ↗, -Y) */}
            <polygon points="32,32 45,19 37,24" fill="#ef4444" />
            <polygon points="32,32 45,19 40,27" fill="#b91c1c" />

            {/* South Pointer (Lower-Left ↙, +Y) */}
            <polygon points="32,32 19,45 27,40" fill="#cbd5e1" />
            <polygon points="32,32 19,45 24,37" fill="#64748b" />

            {/* West Pointer (Upper-Left ↖, -X) */}
            <polygon points="32,32 20,20 26,23" fill="#38bdf8" opacity="0.85" />
            {/* East Pointer (Lower-Right ↘, +X) */}
            <polygon points="32,32 44,44 38,41" fill="#fbbf24" opacity="0.85" />

            {/* Center Brass Pin */}
            <circle cx="32" cy="32" r="3" fill="#fbbf24" stroke="#451a03" strokeWidth="1" />

            {/* Crisp Corner Letters inside ring */}
            <text x="48" y="15" textAnchor="middle" fill="#fca5a5" fontSize="9.5" fontWeight="bold">
              N
            </text>
            <text x="15" y="54" textAnchor="middle" fill="#cbd5e1" fontSize="9" fontWeight="bold">
              S
            </text>
            <text x="14" y="15" textAnchor="middle" fill="#7dd3fc" fontSize="9" fontWeight="bold">
              W
            </text>
            <text x="49" y="54" textAnchor="middle" fill="#fde68a" fontSize="9" fontWeight="bold">
              E
            </text>
          </svg>
        </div>

        {/* Compact Isometric Legend & Coords (Hidden labels on tiny phone widths to keep screen crisp) */}
        <div className="hidden sm:flex flex-col text-[10px] leading-tight gap-0.5 pr-0.5">
          <div className="flex items-center gap-2">
            <span className="text-rose-300 font-bold">
              {WORLD_COMPASS.NORTH.screenHint} {WORLD_COMPASS.NORTH.labelEn} {WORLD_COMPASS.NORTH.labelMy}
            </span>
            <span className="text-stone-400">
              {WORLD_COMPASS.SOUTH.screenHint} {WORLD_COMPASS.SOUTH.labelEn} {WORLD_COMPASS.SOUTH.labelMy}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sky-300 font-semibold">
              {WORLD_COMPASS.WEST.screenHint} {WORLD_COMPASS.WEST.labelEn} {WORLD_COMPASS.WEST.labelMy}
            </span>
            <span className="text-amber-300 font-semibold">
              {WORLD_COMPASS.EAST.screenHint} {WORLD_COMPASS.EAST.labelEn} {WORLD_COMPASS.EAST.labelMy}
            </span>
          </div>
          {coords && (
            <div className="text-[9px] font-mono text-[#a69a87] pt-0.5 border-t border-[#3b3126]/80">
              X:{coords.x} Y:{coords.y}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
