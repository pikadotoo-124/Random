/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

/**
 * Handcrafted Wooden Plaque Brand Logo matching the Design Reference:
 * - Miniature green hillside, pine trees & cozy red-roofed cottage perched on top
 * - Weathered stacked timber signboards with green leaf sprigs & white blossoms
 * - Bold warm gold "RANDOM", crisp ivory "CITY", and lower ribbon "— Your Little World, Your Own Story —"
 */
export const LoginBrandPlaque: React.FC = () => {
  return (
    <div className="relative w-[min(92vw,470px)] mx-auto select-none pointer-events-none">
      <svg
        viewBox="0 0 540 272"
        className="w-full h-auto drop-shadow-[0_14px_24px_rgba(20,10,4,0.52)]"
        role="img"
        aria-label="Random City — Your Little World, Your Own Story"
      >
        <defs>
          <linearGradient id="rcPlaqueWoodTop" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#aa7345" />
            <stop offset="50%" stopColor="#8b5932" />
            <stop offset="100%" stopColor="#694020" />
          </linearGradient>
          <linearGradient id="rcPlaqueWoodSub" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#945f36" />
            <stop offset="100%" stopColor="#663d1e" />
          </linearGradient>
          <linearGradient id="rcTitleGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="48%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#ea8810" />
          </linearGradient>
          <linearGradient id="rcTitleCream" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="65%" stopColor="#fef3c7" />
            <stop offset="100%" stopColor="#e7d3ad" />
          </linearGradient>
        </defs>

        {/* Top Hillside, Pine Trees & Miniature Red-Roofed Cottage */}
        <g transform="translate(0, 2)">
          {/* Tiny Pine Trees Flanking Cottage */}
          <g fill="#3a6b35" stroke="#22431f" strokeWidth="1.5" strokeLinejoin="round">
            <polygon points="154,68 167,29 180,68" />
            <polygon points="172,66 188,18 204,66" />
            <polygon points="196,65 212,24 228,65" />
            <polygon points="312,65 327,25 342,65" />
            <polygon points="335,67 349,33 363,67" />
            <polygon points="358,70 370,40 382,70" />
          </g>

          {/* Miniature Cozy Red-Roofed Cottage */}
          <g transform="translate(232, 6)">
            {/* Chimney */}
            <rect x="46" y="4" width="9" height="18" fill="#a88c77" stroke="#4d3427" strokeWidth="1.5" />
            {/* Walls */}
            <rect x="10" y="29" width="52" height="30" fill="#f3e5cf" stroke="#53321d" strokeWidth="1.8" />
            {/* Side wing */}
            <rect x="52" y="34" width="22" height="25" fill="#e2d1b7" stroke="#53321d" strokeWidth="1.6" />
            {/* Red Roof */}
            <polygon points="4,32 36,6 68,32" fill="#c94b30" stroke="#5e1f14" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="36,6 66,12 80,35 60,33" fill="#aa3923" stroke="#5e1f14" strokeWidth="1.8" strokeLinejoin="round" />
            {/* Door & Warm Window */}
            <rect x="28" y="40" width="12" height="19" rx="3" fill="#7c4724" stroke="#492711" strokeWidth="1.3" />
            <rect x="14" y="38" width="9" height="9" fill="#fde047" stroke="#53321d" strokeWidth="1.2" />
            <rect x="58" y="41" width="9" height="9" fill="#fde047" stroke="#53321d" strokeWidth="1.2" />
          </g>

          {/* Green Grassy Mound Base */}
          <path
            d="M124 72 Q190 52 270 54 Q350 52 416 72 Z"
            fill="#6aa344"
            stroke="#365c21"
            strokeWidth="2"
          />
          <path d="M148 68 Q210 58 270 60 Q330 58 392 68" fill="none" stroke="#8ad158" strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* Main Beveled Wooden Signboard Planks */}
        <g>
          {/* Upper Wide Plank */}
          <path
            d="M46 76 Q270 68 494 76 L508 114 L496 144 Q270 148 44 144 L32 112 Z"
            fill="url(#rcPlaqueWoodTop)"
            stroke="#42240e"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Lower Wide Plank */}
          <path
            d="M44 142 Q270 146 496 142 L506 176 L488 208 Q270 214 52 208 L34 176 Z"
            fill="url(#rcPlaqueWoodTop)"
            stroke="#42240e"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />

          {/* Subtle Wood Grain Lines & Corner Nails */}
          <g stroke="#59351a" strokeWidth="1.6" opacity="0.55" fill="none">
            <path d="M68 92 Q180 88 280 93" />
            <path d="M320 90 Q415 86 476 92" />
            <path d="M58 176 Q175 180 265 174" />
            <path d="M318 178 Q420 182 478 175" />
          </g>
          <g fill="#3a200d">
            <circle cx="58" cy="92" r="3" />
            <circle cx="482" cy="92" r="3" />
            <circle cx="62" cy="192" r="3" />
            <circle cx="478" cy="192" r="3" />
          </g>
        </g>

        {/* Subtitle Wooden Ribbon Plank */}
        <g>
          {/* Hanging wooden pegs */}
          <rect x="116" y="206" width="12" height="18" rx="4" fill="#59351a" />
          <rect x="412" y="206" width="12" height="18" rx="4" fill="#59351a" />
          <path
            d="M84 212 Q270 216 456 212 L462 246 Q270 254 78 246 Z"
            fill="url(#rcPlaqueWoodSub)"
            stroke="#3d200c"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Tiny wooden feet */}
          <circle cx="132" cy="252" r="5" fill="#6d4323" stroke="#3d200c" strokeWidth="2" />
          <circle cx="408" cy="252" r="5" fill="#6d4323" stroke="#3d200c" strokeWidth="2" />
        </g>

        {/* Left & Right Leaf Sprigs + White 5-Petal Blossoms */}
        {[
          { x: 112, y: 74, flip: false },
          { x: 96, y: 184, flip: false },
          { x: 432, y: 184, flip: true },
        ].map((sprig, idx) => (
          <g
            key={`sprig-${idx}`}
            transform={`translate(${sprig.x}, ${sprig.y}) ${sprig.flip ? 'scale(-1,1)' : ''}`}
          >
            {/* Green leaves */}
            <path
              d="M-38 8 C-56 -2 -58 -16 -36 -10 C-26 -8 -22 2 -38 8 Z"
              fill="#65a336"
              stroke="#2d4f16"
              strokeWidth="1.6"
            />
            <path
              d="M-24 18 C-46 22 -54 10 -34 4 C-22 2 -14 10 -24 18 Z"
              fill="#7cc242"
              stroke="#2d4f16"
              strokeWidth="1.6"
            />
            <path
              d="M-12 -14 C-18 -34 -4 -36 2 -18 C4 -8 -4 -4 -12 -14 Z"
              fill="#7cc242"
              stroke="#2d4f16"
              strokeWidth="1.6"
            />
            {/* White 5-petal blossom */}
            <g transform="translate(-8, 2)">
              {[0, 72, 144, 216, 288].map((deg) => (
                <ellipse
                  key={deg}
                  cx="0"
                  cy="-10"
                  rx="6.2"
                  ry="8.4"
                  transform={`rotate(${deg})`}
                  fill="#fffdf5"
                  stroke="#d6cbb2"
                  strokeWidth="1.1"
                />
              ))}
              <circle cx="0" cy="0" r="5.2" fill="#facc15" stroke="#ca8a04" strokeWidth="1" />
            </g>
          </g>
        ))}

        {/* "RANDOM" Gold Storybook Display Lettering */}
        <g>
          {/* Thick warm dark timber outline layer */}
          <text
            x="270"
            y="134"
            textAnchor="middle"
            fontSize="66"
            fontWeight="700"
            letterSpacing="2"
            fontFamily="'Fredoka', 'Plus Jakarta Sans', system-ui, sans-serif"
            fill="none"
            stroke="#42200a"
            strokeWidth="12"
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            RANDOM
          </text>
          <text
            x="270"
            y="134"
            textAnchor="middle"
            fontSize="66"
            fontWeight="700"
            letterSpacing="2"
            fontFamily="'Fredoka', 'Plus Jakarta Sans', system-ui, sans-serif"
            fill="url(#rcTitleGold)"
          >
            RANDOM
          </text>
        </g>

        {/* "CITY" Crisp Ivory Display Lettering */}
        <g>
          <text
            x="270"
            y="196"
            textAnchor="middle"
            fontSize="62"
            fontWeight="700"
            letterSpacing="3"
            fontFamily="'Fredoka', 'Plus Jakarta Sans', system-ui, sans-serif"
            fill="none"
            stroke="#42200a"
            strokeWidth="11"
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            CITY
          </text>
          <text
            x="270"
            y="196"
            textAnchor="middle"
            fontSize="62"
            fontWeight="700"
            letterSpacing="3"
            fontFamily="'Fredoka', 'Plus Jakarta Sans', system-ui, sans-serif"
            fill="url(#rcTitleCream)"
          >
            CITY
          </text>
        </g>

        {/* Tagline on Lower Wooden Ribbon */}
        <text
          x="270"
          y="236"
          textAnchor="middle"
          fontSize="16.5"
          fontWeight="600"
          fontStyle="italic"
          letterSpacing="0.4"
          fontFamily="'Lora', Georgia, serif"
          fill="#fef3c7"
        >
          — Your Little World, Your Own Story —
        </text>
      </svg>
    </div>
  );
};
