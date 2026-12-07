/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

/**
 * Full-bleed golden-hour countryside scene matching the Random City Login Design Reference:
 * sunset mountain sky, sun-lit lake, cascading waterfall & windmill cliff, left timber cottage
 * with striped awning & chimney smoke, hanging glowing lantern, wooden pier & rowboat,
 * foreground fence with sleeping ginger tabby cat, hydrangea clusters, and rustic signpost.
 */
export const LoginSceneArtwork: React.FC = () => {
  return (
    <svg
      className="fixed inset-0 w-full h-full pointer-events-none select-none"
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        {/* Golden-hour sky gradient */}
        <linearGradient id="rcSkyGrad" x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0%" stopColor="#5a6ba3" />
          <stop offset="28%" stopColor="#b97291" />
          <stop offset="56%" stopColor="#ef9666" />
          <stop offset="82%" stopColor="#fbd382" />
          <stop offset="100%" stopColor="#fef0b5" />
        </linearGradient>

        {/* Sun aura */}
        <radialGradient id="rcSunAura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fffef2" stopOpacity="1" />
          <stop offset="22%" stopColor="#fde68a" stopOpacity="0.92" />
          <stop offset="55%" stopColor="#fb923c" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
        </radialGradient>

        {/* Hanging lantern radial glow */}
        <radialGradient id="rcLanternAura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.98" />
          <stop offset="30%" stopColor="#fbbf24" stopOpacity="0.6" />
          <stop offset="70%" stopColor="#f59e0b" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>

        {/* Lake base gradient */}
        <linearGradient id="rcLakeGrad" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stopColor="#94b6cf" />
          <stop offset="28%" stopColor="#6b94b4" />
          <stop offset="68%" stopColor="#467294" />
          <stop offset="100%" stopColor="#355873" />
        </linearGradient>

        {/* Sun reflection on water */}
        <linearGradient id="rcWaterSunColumn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fffbeb" stopOpacity="0.92" />
          <stop offset="38%" stopColor="#fde047" stopOpacity="0.58" />
          <stop offset="80%" stopColor="#fb923c" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
        </linearGradient>

        {/* Waterfall gradient */}
        <linearGradient id="rcWaterfallGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.95" />
          <stop offset="65%" stopColor="#bae6fd" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#f8fafc" stopOpacity="0.95" />
        </linearGradient>

        {/* Distant & mid mountains */}
        <linearGradient id="rcFarMtn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7784b2" />
          <stop offset="100%" stopColor="#9894b6" />
        </linearGradient>
        <linearGradient id="rcMidMtn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5d6f98" />
          <stop offset="100%" stopColor="#72809f" />
        </linearGradient>

        {/* Terracotta roof shingle gradient */}
        <linearGradient id="rcRoofRed" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#cf5c3d" />
          <stop offset="55%" stopColor="#b03e28" />
          <stop offset="100%" stopColor="#862918" />
        </linearGradient>

        {/* Meadow grass slope */}
        <linearGradient id="rcMeadowGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#769e4a" />
          <stop offset="50%" stopColor="#557d39" />
          <stop offset="100%" stopColor="#3b5e29" />
        </linearGradient>

        {/* Dirt path sunlit */}
        <linearGradient id="rcPathGrad" x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0%" stopColor="#c79e6f" />
          <stop offset="55%" stopColor="#dfba85" />
          <stop offset="100%" stopColor="#e8c793" />
        </linearGradient>

        {/* Warm wood planks */}
        <linearGradient id="rcWoodRail" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b88454" />
          <stop offset="48%" stopColor="#966338" />
          <stop offset="100%" stopColor="#6f4624" />
        </linearGradient>

        <linearGradient id="rcWoodDark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8d5c34" />
          <stop offset="100%" stopColor="#5b371b" />
        </linearGradient>

        {/* Warm glowing window */}
        <radialGradient id="rcWinGlow" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#fffbeb" />
          <stop offset="60%" stopColor="#fcd34d" />
          <stop offset="100%" stopColor="#d97706" />
        </radialGradient>
      </defs>

      {/* 1. Sky & Warm Clouds */}
      <rect width="1600" height="900" fill="url(#rcSkyGrad)" />
      <g opacity="0.52">
        <path
          d="M-40 165 Q120 120 270 155 Q410 115 540 168 Q650 148 770 185 L-40 205 Z"
          fill="#f7c8b8"
        />
        <path
          d="M910 150 Q1035 110 1180 140 Q1335 95 1475 135 Q1545 120 1640 155 L1640 220 L890 210 Z"
          fill="#fbd6a8"
        />
        <ellipse cx="1040" cy="245" rx="230" ry="34" fill="#fde5b4" opacity="0.72" />
        <ellipse cx="520" cy="240" rx="200" ry="28" fill="#f9c2ac" opacity="0.55" />
      </g>

      {/* Glowing Sun Disc */}
      <circle cx="1142" cy="364" r="245" fill="url(#rcSunAura)" />
      <circle cx="1142" cy="364" r="42" fill="#fffbeb" opacity="0.96" />

      {/* 2. Distant & Mid Mountain Ranges */}
      <path
        d="M-20 420 L130 300 L275 368 L415 245 L585 352 L735 280 L895 378 L1045 335 L1195 390 L1355 268 L1495 170 L1625 255 L1625 460 L-20 460 Z"
        fill="url(#rcFarMtn)"
      />
      {/* Mountain highlight facets */}
      <path
        d="M415 245 L495 352 L418 360 Z M1495 170 L1570 290 L1478 298 Z M735 280 L812 378 L735 378 Z"
        fill="#a8a6cb"
        opacity="0.34"
      />
      <path
        d="M-20 450 L95 348 L235 415 L370 302 L525 395 L685 338 L835 425 L985 385 L1145 435 L1280 342 L1455 245 L1625 340 L1625 495 L-20 495 Z"
        fill="url(#rcMidMtn)"
      />

      {/* Horizon forest band */}
      <path
        d="M520 462 Q680 412 850 442 Q1000 416 1165 444 L1600 444 L1600 505 L520 505 Z"
        fill="#44624c"
      />

      {/* Flying Silhouette Birds */}
      <g stroke="#5a4146" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity="0.82">
        <path d="M1248 164 Q1256 155 1265 162 Q1274 155 1283 164" />
        <path d="M1282 192 Q1290 183 1299 190 Q1308 183 1317 192" />
        <path d="M1325 160 Q1333 151 1341 158 Q1349 151 1358 160" />
        <path d="M1310 216 Q1317 209 1324 214 Q1331 209 1338 216" />
      </g>

      {/* 3. Right Cliff Bluff, Pine Ridge, Windmill & Waterfall */}
      <g>
        {/* Distant pine silhouettes along right hill */}
        <g fill="#3a593f">
          <polygon points="1185,435 1200,375 1215,435" />
          <polygon points="1208,432 1226,356 1244,432" />
          <polygon points="1238,430 1255,365 1272,430" />
          <polygon points="1268,425 1288,350 1308,425" />
          <polygon points="1302,422 1320,362 1338,422" />
          <polygon points="1332,418 1352,348 1372,418" />
          <polygon points="1500,408 1522,334 1544,408" />
          <polygon points="1534,406 1558,318 1582,406" />
        </g>

        {/* Right cliff rock face & sunlit grassy top */}
        <path
          d="M1158 468 Q1235 422 1355 404 Q1480 390 1605 404 L1605 630 L1142 615 Z"
          fill="#5c5358"
        />
        <path
          d="M1175 478 L1220 456 L1245 595 L1162 595 Z M1315 446 L1390 434 L1412 585 L1295 588 Z M1460 435 L1560 426 L1582 598 L1435 595 Z"
          fill="#766866"
          opacity="0.65"
        />
        <path
          d="M1148 456 Q1230 412 1360 394 Q1490 378 1605 392 L1605 438 Q1470 425 1350 438 Q1235 452 1152 476 Z"
          fill="#709648"
        />

        {/* Cascading Waterfall into the lake */}
        <path
          d="M1238 452 Q1254 452 1264 468 Q1272 528 1280 595 L1226 595 Q1232 522 1238 452 Z"
          fill="url(#rcWaterfallGrad)"
        />
        <g stroke="#ffffff" strokeWidth="2.2" opacity="0.72" strokeLinecap="round">
          <line x1="1245" y1="464" x2="1240" y2="578" />
          <line x1="1254" y1="466" x2="1255" y2="584" />
          <line x1="1261" y1="478" x2="1268" y2="580" />
        </g>
        {/* Waterfall splash mist */}
        <ellipse cx="1253" cy="596" rx="42" ry="11" fill="#f0f9ff" opacity="0.82" />
        <ellipse cx="1253" cy="593" rx="26" ry="7" fill="#ffffff" opacity="0.9" />

        {/* Hilltop Windmill & Small Cottage */}
        <g transform="translate(1412, 260)">
          {/* Windmill Tower */}
          <polygon points="-24,132 24,132 16,40 -16,40" fill="#efe4d3" stroke="#6f4c34" strokeWidth="2" />
          <polygon points="-20,42 20,42 0,14" fill="#b8432b" stroke="#682215" strokeWidth="2" />
          <rect x="-5" y="102" width="10" height="22" rx="4" fill="#7c4a28" />
          <circle cx="0" cy="68" r="5" fill="#7c4a28" />
          {/* Windmill Sails */}
          <g transform="translate(0, 38) rotate(36)" stroke="#7b4927" strokeWidth="2">
            <line x1="0" y1="-78" x2="0" y2="78" strokeWidth="3.5" />
            <line x1="-78" y1="0" x2="78" y2="0" strokeWidth="3.5" />
            <rect x="2" y="-74" width="16" height="54" fill="#e7d7be" fillOpacity="0.82" />
            <rect x="-18" y="20" width="16" height="54" fill="#e7d7be" fillOpacity="0.82" />
            <rect x="20" y="2" width="54" height="16" fill="#e7d7be" fillOpacity="0.82" />
            <rect x="-74" y="-18" width="54" height="16" fill="#e7d7be" fillOpacity="0.82" />
          </g>
          {/* Small companion red-roofed cottage beside windmill */}
          <g transform="translate(48, 92)">
            <rect x="0" y="16" width="42" height="26" fill="#f2e4ce" stroke="#684127" strokeWidth="1.5" />
            <polygon points="-5,18 21,0 47,18" fill="#bf482f" stroke="#6b2316" strokeWidth="1.5" />
            <rect x="8" y="24" width="8" height="9" fill="#fcd34d" />
            <rect x="24" y="24" width="8" height="18" fill="#7c4928" />
          </g>
        </g>
      </g>

      {/* 4. Tranquil Reflective Lake & Golden Sun Path */}
      <path
        d="M520 500 L1250 495 L1600 580 L1600 840 L480 840 L470 545 Z"
        fill="url(#rcLakeGrad)"
      />
      {/* Shimmering Golden Sun Reflection */}
      <g className="rc-water-shimmer">
        <polygon points="1115,495 1172,495 1235,815 1030,815" fill="url(#rcWaterSunColumn)" />
        <g fill="#fef9c3" opacity="0.72">
          <rect x="1118" y="512" width="50" height="4" rx="2" />
          <rect x="1108" y="532" width="68" height="4.5" rx="2" />
          <rect x="1098" y="556" width="86" height="5" rx="2" />
          <rect x="1090" y="584" width="98" height="5" rx="2" />
          <rect x="1082" y="616" width="110" height="5.5" rx="2" />
          <rect x="1074" y="654" width="118" height="6" rx="2" />
          <rect x="1068" y="698" width="116" height="6" rx="2" />
          <rect x="1084" y="746" width="92" height="5" rx="2" />
        </g>
      </g>

      {/* Distant tiny riverside cabin near horizon shore */}
      <g transform="translate(972, 470)">
        <rect x="0" y="10" width="28" height="17" fill="#ecd8bd" stroke="#5b3720" strokeWidth="1.2" />
        <polygon points="-4,11 14,-2 32,11" fill="#b3442c" stroke="#5f2114" strokeWidth="1.2" />
        <rect x="11" y="16" width="6" height="6" fill="#fde047" />
      </g>

      {/* 5. Wooden Dock / Pier & Moored Wooden Rowboat */}
      <g transform="translate(1148, 608)">
        {/* Dock shadow */}
        <polygon points="-8,45 190,14 235,44 26,82" fill="#1e3a52" opacity="0.45" />
        {/* Pier posts */}
        <g fill="#6d4323" stroke="#422611" strokeWidth="1.5">
          <rect x="0" y="6" width="12" height="48" rx="2" />
          <rect x="76" y="-8" width="12" height="48" rx="2" />
          <rect x="150" y="-22" width="12" height="48" rx="2" />
          <rect x="34" y="34" width="12" height="52" rx="2" />
          <rect x="112" y="18" width="12" height="50" rx="2" />
          <rect x="184" y="4" width="12" height="48" rx="2" />
        </g>
        {/* Pier wooden decking */}
        <polygon
          points="-6,28 192,-8 228,16 32,56"
          fill="#a97546"
          stroke="#5c381c"
          strokeWidth="2"
        />
        <g stroke="#6c4322" strokeWidth="1.6" opacity="0.72">
          <line x1="16" y1="24" x2="50" y2="52" />
          <line x1="42" y1="19" x2="76" y2="47" />
          <line x1="68" y1="14" x2="102" y2="42" />
          <line x1="94" y1="9" x2="128" y2="37" />
          <line x1="120" y1="4" x2="154" y2="32" />
          <line x1="146" y1="-1" x2="180" y2="27" />
          <line x1="172" y1="-6" x2="206" y2="22" />
        </g>
      </g>

      {/* Moored Wooden Rowboat */}
      <g transform="translate(944, 668)">
        <ellipse cx="94" cy="48" rx="88" ry="15" fill="#1d384f" opacity="0.45" />
        <ellipse cx="94" cy="51" rx="102" ry="16" fill="none" stroke="#bae6fd" strokeWidth="1.2" opacity="0.35" />
        {/* Hull */}
        <path
          d="M6 26 Q72 48 176 24 L158 50 Q84 64 26 48 Z"
          fill="#8c5830"
          stroke="#4c2c13"
          strokeWidth="2"
        />
        <path
          d="M4 24 Q84 6 178 24 Q92 40 4 24 Z"
          fill="#b47b49"
          stroke="#533015"
          strokeWidth="2"
        />
        {/* Inner bench planks */}
        <polygon points="52,18 66,18 60,33 46,32" fill="#704422" />
        <polygon points="104,18 118,18 112,33 98,33" fill="#704422" />
        {/* Oar resting across */}
        <line x1="38" y1="26" x2="146" y2="12" stroke="#dcb482" strokeWidth="3.2" strokeLinecap="round" />
        {/* Mooring rope to pier */}
        <path d="M174 22 Q196 34 214 6" fill="none" stroke="#d4b483" strokeWidth="1.6" strokeDasharray="3 2" />
      </g>

      {/* 6. Left Rolling Meadow, Path & Cozy Storybook Cottage (Architectural Reference) */}
      <path
        d="M-20 475 Q220 432 490 482 Q695 520 790 618 L790 910 L-20 910 Z"
        fill="url(#rcMeadowGrad)"
      />
      {/* Lush Mid-ground Tree Canopy behind Cottage */}
      <g>
        <circle cx="155" cy="410" r="68" fill="#3a6332" />
        <circle cx="225" cy="390" r="62" fill="#4f7c3c" />
        <circle cx="115" cy="445" r="56" fill="#4c7a3a" />
        <circle cx="515" cy="458" r="46" fill="#467237" />
        <circle cx="568" cy="470" r="42" fill="#5e8a43" />
      </g>

      {/* Winding Sunlit Dirt Path from Cottage Door to Foreground Gate */}
      <path
        d="M362 562 Q335 618 440 676 Q645 768 625 910 L960 910 Q915 795 725 718 Q540 645 410 562 Z"
        fill="url(#rcPathGrad)"
      />
      {/* Warm Stepping Stones on Path */}
      <g fill="#bfa387" stroke="#7d644d" strokeWidth="1.2" opacity="0.88">
        <ellipse cx="775" cy="836" rx="22" ry="10" />
        <ellipse cx="826" cy="858" rx="18" ry="8" />
        <ellipse cx="742" cy="868" rx="16" ry="7" />
        <ellipse cx="868" cy="882" rx="20" ry="8" />
        <ellipse cx="792" cy="888" rx="15" ry="6" />
      </g>

      {/* Left Cozy Storybook Half-Timbered Cottage */}
      <g transform="translate(216, 368)">
        {/* Ground shadow */}
        <ellipse cx="145" cy="196" rx="135" ry="24" fill="#253b1b" opacity="0.45" />

        {/* Chimney & Rising Smoke */}
        <g transform="translate(100, -14)">
          <ellipse cx="14" cy="-26" rx="13" ry="9" fill="#ffffff" opacity="0.5" className="rc-smoke-puff" />
          <ellipse cx="22" cy="-42" rx="17" ry="11" fill="#ffffff" opacity="0.38" className="rc-smoke-puff-delay" />
          <rect x="0" y="0" width="24" height="58" fill="#a88b76" stroke="#5b4335" strokeWidth="2" />
          <rect x="-4" y="-4" width="32" height="9" rx="2" fill="#8b6f5d" stroke="#4f392c" strokeWidth="1.8" />
          <line x1="2" y1="16" x2="22" y2="16" stroke="#725747" strokeWidth="1.4" />
          <line x1="2" y1="30" x2="22" y2="30" stroke="#725747" strokeWidth="1.4" />
        </g>

        {/* Main Cottage Walls (Warm Cream Plaster + Oak Timber Framing) */}
        <polygon points="35,95 110,48 184,95 184,186 35,186" fill="#efe2cc" stroke="#58351e" strokeWidth="2.5" />
        <polygon points="184,95 276,84 276,174 184,186" fill="#dfd0b6" stroke="#58351e" strokeWidth="2.5" />

        {/* Stone Plinth Base */}
        <rect x="34" y="168" width="151" height="20" fill="#8f857b" stroke="#4f463f" strokeWidth="1.5" />
        <polygon points="185,168 276,158 276,175 185,188" fill="#776d63" stroke="#4f463f" strokeWidth="1.5" />

        {/* Half-timber framing beams */}
        <g stroke="#5b3820" strokeWidth="4.2" strokeLinecap="round">
          <line x1="40" y1="110" x2="180" y2="110" />
          <line x1="65" y1="80" x2="65" y2="168" />
          <line x1="154" y1="80" x2="154" y2="168" />
          <line x1="110" y1="52" x2="110" y2="110" />
          <line x1="65" y1="110" x2="42" y2="132" />
          <line x1="154" y1="110" x2="178" y2="132" />
          <line x1="228" y1="90" x2="228" y2="164" />
        </g>

        {/* Glowing Multi-Pane Windows */}
        <g>
          {/* Upper Gable Window + Flower Box */}
          <rect x="94" y="72" width="32" height="28" rx="3" fill="url(#rcWinGlow)" stroke="#5b371e" strokeWidth="2.5" />
          <line x1="110" y1="72" x2="110" y2="100" stroke="#5b371e" strokeWidth="2" />
          <line x1="94" y1="86" x2="126" y2="86" stroke="#5b371e" strokeWidth="2" />
          <rect x="89" y="99" width="42" height="9" rx="2" fill="#7c4b27" />
          <circle cx="98" cy="98" r="4" fill="#ef4444" />
          <circle cx="107" cy="97" r="4.5" fill="#ec4899" />
          <circle cx="117" cy="98" r="4" fill="#f97316" />
          <circle cx="124" cy="99" r="3.5" fill="#4ade80" />

          {/* Lower Front Windows */}
          <rect x="134" y="124" width="34" height="32" rx="2" fill="url(#rcWinGlow)" stroke="#5b371e" strokeWidth="2.5" />
          <line x1="151" y1="124" x2="151" y2="156" stroke="#5b371e" strokeWidth="2" />
          <line x1="134" y1="140" x2="168" y2="140" stroke="#5b371e" strokeWidth="2" />

          {/* Side Window & Arched Oak Door */}
          <rect x="195" y="114" width="24" height="28" rx="2" fill="url(#rcWinGlow)" stroke="#5b371e" strokeWidth="2.2" />
          <rect x="236" y="122" width="24" height="44" rx="10" fill="#6b3e1e" stroke="#45250f" strokeWidth="2" />
          <circle cx="254" cy="144" r="2.2" fill="#fbbf24" />
        </g>

        {/* Steep Pitched Terracotta Shingle Roofs */}
        <polygon points="18,104 110,30 202,104 186,104 110,44 34,104" fill="#f5e6cf" stroke="#5b3820" strokeWidth="2" />
        <polygon points="108,28 232,18 296,86 196,98" fill="url(#rcRoofRed)" stroke="#5e1f14" strokeWidth="2.5" />
        <polygon points="18,104 110,28 198,100 184,104 110,42 32,106" fill="#c74e32" stroke="#5e1f14" strokeWidth="2" />
        {/* Roof Dormer Accent */}
        <polygon points="154,68 186,44 218,68" fill="#b33f28" stroke="#5e1f14" strokeWidth="2" />
        <rect x="176" y="64" width="20" height="16" fill="url(#rcWinGlow)" stroke="#5b371e" strokeWidth="2" />

        {/* Striped Lavender & Cream Side Porch Awning */}
        <g transform="translate(22, 114)">
          <polygon points="-8,30 68,20 82,42 4,54" fill="#f5efe6" stroke="#5b4335" strokeWidth="1.8" />
          <polygon points="4,28 16,26 28,48 16,51" fill="#9c82ad" />
          <polygon points="28,25 40,23 52,44 40,46" fill="#9c82ad" />
          <polygon points="52,22 64,20 76,41 64,43" fill="#9c82ad" />
          {/* Wooden porch posts & crates */}
          <rect x="8" y="48" width="6" height="36" fill="#6e4423" />
          <rect x="64" y="38" width="6" height="44" fill="#6e4423" />
          <rect x="18" y="64" width="22" height="18" fill="#a87042" stroke="#5a3619" strokeWidth="1.5" />
          <ellipse cx="48" cy="73" rx="9" ry="12" fill="#8f5a30" stroke="#4f2d14" strokeWidth="1.5" />
        </g>

        {/* Cottage Picket Yard Fence */}
        <g stroke="#5c381c" strokeWidth="1.4" fill="#b07c4b">
          <rect x="-12" y="176" width="122" height="6" />
          <rect x="-8" y="164" width="7" height="28" rx="1" />
          <rect x="14" y="164" width="7" height="28" rx="1" />
          <rect x="36" y="164" width="7" height="28" rx="1" />
          <rect x="58" y="164" width="7" height="28" rx="1" />
          <rect x="80" y="164" width="7" height="28" rx="1" />
          <rect x="102" y="164" width="7" height="28" rx="1" />
        </g>
      </g>

      {/* 7. Foreground Left Oak Tree Trunk, Overhanging Canopy & Glowing Lantern */}
      <g>
        {/* Tree Trunk & Thick Branch */}
        <path
          d="M-15 80 Q65 260 40 695 L138 695 Q132 390 120 220 Q168 148 312 108 L295 72 Q152 94 98 148 Q75 60 88 -10 Z"
          fill="#6d4324"
          stroke="#422510"
          strokeWidth="3"
        />
        <path
          d="M42 220 Q60 390 48 630 M86 185 Q102 360 95 610"
          fill="none"
          stroke="#4f2d15"
          strokeWidth="4"
          opacity="0.65"
        />

        {/* Hanging Iron Hook & Glowing Golden Lantern */}
        <g transform="translate(256, 114)">
          <line x1="0" y1="0" x2="0" y2="38" stroke="#2c221c" strokeWidth="3.5" />
          <circle cx="0" cy="40" r="4" fill="none" stroke="#2c221c" strokeWidth="2.5" />
          {/* Warm Amber Aura */}
          <circle cx="0" cy="74" r="95" fill="url(#rcLanternAura)" className="rc-lantern-glow" />
          {/* Lantern Cap & Glass Housing */}
          <polygon points="-24,52 24,52 10,41 -10,41" fill="#3a2b24" stroke="#1e1511" strokeWidth="2" />
          <polygon points="-18,52 18,52 14,96 -14,96" fill="#fde68a" stroke="#3a2b24" strokeWidth="2.5" />
          <polygon points="-11,56 11,56 9,92 -9,92" fill="#fffbeb" opacity="0.92" />
          <line x1="0" y1="52" x2="0" y2="96" stroke="#3a2b24" strokeWidth="2.2" />
          <polygon points="-16,96 16,96 10,104 -10,104" fill="#3a2b24" />
        </g>

        {/* Sunlit Leafy Canopy (top-left) */}
        <g>
          <circle cx="48" cy="42" r="95" fill="#4f7c33" />
          <circle cx="168" cy="28" r="88" fill="#68983d" />
          <circle cx="298" cy="36" r="76" fill="#7cad44" />
          <circle cx="412" cy="18" r="64" fill="#8dbe4c" />
          <circle cx="115" cy="95" r="70" fill="#5e8d38" />
          <circle cx="222" cy="84" r="56" fill="#89ba4a" />
          <circle cx="350" cy="76" r="46" fill="#9ccb54" />
          <circle cx="26" cy="152" r="62" fill="#46702d" />
        </g>
      </g>

      {/* 8. Right-Side & Left-Side Lush Shrubs Framing Foreground */}
      <g>
        <circle cx="1510" cy="690" r="86" fill="#3c662e" />
        <circle cx="1410" cy="735" r="74" fill="#4f7e38" />
        <circle cx="1555" cy="785" r="96" fill="#355b27" />
        <circle cx="1310" cy="795" r="68" fill="#5c8b3f" />
      </g>

      {/* 9. Foreground Right & Center-Left Rustic Wooden Fence */}
      {/* Right Fence Rails */}
      <g>
        <polygon points="895,786 1190,746 1190,762 895,802" fill="url(#rcWoodRail)" stroke="#4c2c13" strokeWidth="1.5" />
        <polygon points="895,826 1190,784 1190,798 895,840" fill="url(#rcWoodRail)" stroke="#4c2c13" strokeWidth="1.5" />
        <rect x="892" y="758" width="24" height="106" rx="4" fill="url(#rcWoodDark)" stroke="#442710" strokeWidth="1.8" />
        <rect x="1032" y="742" width="20" height="92" rx="3" fill="url(#rcWoodDark)" stroke="#442710" strokeWidth="1.8" />
        <rect x="1172" y="724" width="20" height="86" rx="3" fill="url(#rcWoodDark)" stroke="#442710" strokeWidth="1.8" />
        {/* Right gate anchor post */}
        <rect x="1248" y="786" width="52" height="120" rx="6" fill="url(#rcWoodDark)" stroke="#42240e" strokeWidth="2.4" />
        <ellipse cx="1274" cy="788" rx="25" ry="7" fill="#b48050" stroke="#4c2c13" strokeWidth="1.8" />
      </g>

      {/* Left Foreground Sweeping Wooden Fence + Sleeping Ginger Tabby Cat */}
      <g>
        {/* Rail Shadows & Rails */}
        <polygon points="-10,695 660,828 660,856 -10,730" fill="url(#rcWoodRail)" stroke="#4a2b12" strokeWidth="2.2" />
        <polygon points="-10,768 655,882 655,908 -10,802" fill="url(#rcWoodRail)" stroke="#4a2b12" strokeWidth="2.2" />

        {/* Chunky Fence Posts */}
        <rect x="46" y="644" width="52" height="258" rx="6" fill="url(#rcWoodDark)" stroke="#40230e" strokeWidth="2.4" />
        <ellipse cx="72" cy="645" rx="25" ry="7" fill="#bc8856" stroke="#4a2b12" strokeWidth="1.8" />

        <rect x="172" y="618" width="128" height="284" rx="10" fill="url(#rcWoodDark)" stroke="#40230e" strokeWidth="2.6" />
        <ellipse cx="236" cy="620" rx="62" ry="13" fill="#c79360" stroke="#4a2b12" strokeWidth="2" />

        <rect x="478" y="704" width="46" height="200" rx="6" fill="url(#rcWoodDark)" stroke="#40230e" strokeWidth="2.4" />
        <ellipse cx="501" cy="705" rx="22" ry="7" fill="#bc8856" stroke="#4a2b12" strokeWidth="1.8" />

        <rect x="634" y="794" width="46" height="114" rx="6" fill="url(#rcWoodDark)" stroke="#40230e" strokeWidth="2.4" />
        <ellipse cx="657" cy="795" rx="22" ry="7" fill="#bc8856" stroke="#4a2b12" strokeWidth="1.8" />

        {/* Sleeping Ginger Tabby Cat curled atop the broad post */}
        <g transform="translate(234, 594)">
          <ellipse cx="4" cy="22" rx="48" ry="10" fill="#4e2b12" opacity="0.45" />
          {/* Curled ginger body */}
          <ellipse cx="6" cy="4" rx="42" ry="22" fill="#ea8c3e" stroke="#8c4212" strokeWidth="2" />
          <ellipse cx="14" cy="12" rx="28" ry="12" fill="#f7c894" opacity="0.7" />
          {/* Tabby stripes on back */}
          <path
            d="M-16 -14 Q-10 -4 -14 5 M0 -17 Q5 -5 1 4 M16 -15 Q20 -4 17 4"
            fill="none"
            stroke="#c45c1c"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          {/* Curled tail */}
          <path
            d="M-28 12 Q-48 22 -16 25 Q16 27 32 18"
            fill="none"
            stroke="#e07c2e"
            strokeWidth="10"
            strokeLinecap="round"
          />
          {/* Head & Ears */}
          <circle cx="30" cy="-2" r="19" fill="#f29b4b" stroke="#8c4212" strokeWidth="2" />
          <polygon points="16,-15 21,-30 30,-17" fill="#ea8c3e" stroke="#8c4212" strokeWidth="1.8" />
          <polygon points="34,-17 43,-30 46,-14" fill="#ea8c3e" stroke="#8c4212" strokeWidth="1.8" />
          <polygon points="19,-16 22,-25 27,-17" fill="#fbcfe8" />
          <polygon points="37,-17 42,-25 44,-15" fill="#fbcfe8" />
          {/* Peaceful closed eyes & pink nose */}
          <ellipse cx="33" cy="5" rx="11" ry="8" fill="#fde5c4" />
          <path d="M21 -1 Q25 3 29 -1 M35 -1 Q39 3 43 -1" fill="none" stroke="#6b320d" strokeWidth="2" strokeLinecap="round" />
          <polygon points="31,3 35,3 33,6" fill="#f472b6" />
        </g>
      </g>

      {/* 10. Foreground Hydrangea Clusters & Wildflowers */}
      {/* Bottom-left hydrangeas */}
      <g>
        <circle cx="52" cy="836" r="54" fill="#2e5225" />
        <circle cx="195" cy="842" r="58" fill="#2e5225" />
        <circle cx="356" cy="856" r="50" fill="#3b662d" />
        {/* Blue, Violet, and Pink Hydrangea Heads */}
        {[
          { cx: 38, cy: 760, r: 34, c: '#769be8', hi: '#a9c5ff' },
          { cx: 112, cy: 842, r: 38, c: '#d97fb5', hi: '#f7b2db' },
          { cx: 190, cy: 794, r: 42, c: '#9a84df', hi: '#c7b8fa' },
          { cx: 294, cy: 836, r: 34, c: '#6e96e5', hi: '#a3c1fb' },
          { cx: 368, cy: 866, r: 28, c: '#86a7eb', hi: '#b9d0ff' },
          { cx: 256, cy: 740, r: 22, c: '#b394e6', hi: '#dac7fb' },
        ].map((h, idx) => (
          <g key={`hyd-l-${idx}`}>
            <circle cx={h.cx} cy={h.cy} r={h.r} fill={h.c} />
            <circle cx={h.cx - h.r * 0.3} cy={h.cy - h.r * 0.25} r={h.r * 0.42} fill={h.hi} opacity="0.82" />
            <circle cx={h.cx + h.r * 0.28} cy={h.cy - h.r * 0.15} r={h.r * 0.34} fill={h.hi} opacity="0.72" />
            <circle cx={h.cx} cy={h.cy + h.r * 0.28} r={h.r * 0.35} fill={h.hi} opacity="0.58" />
          </g>
        ))}
      </g>

      {/* Pathside Wildflowers (left-center & right-center) */}
      <g>
        {[
          [556, 735, '#f9a8d4'],
          [588, 756, '#fde68a'],
          [618, 782, '#c4b5fd'],
          [520, 796, '#fda4af'],
          [442, 742, '#93c5fd'],
          [945, 762, '#fbcfe8'],
          [992, 745, '#fde047'],
          [1326, 845, '#f472b6'],
          [1362, 828, '#fde68a'],
          [1486, 858, '#c084fc'],
          [1536, 822, '#f9a8d4'],
        ].map(([x, y, col], i) => (
          <g key={`wf-${i}`} transform={`translate(${x}, ${y})`}>
            <circle cx="0" cy="0" r="8" fill={col as string} />
            <circle cx="0" cy="0" r="3" fill="#fef08a" />
          </g>
        ))}
      </g>

      {/* 11. Bottom-Right Rustic Wooden Signpost (Scenic Artwork matching reference) */}
      <g transform="translate(1350, 560)">
        {/* Vertical Timber Post */}
        <rect x="86" y="10" width="24" height="330" rx="5" fill="url(#rcWoodDark)" stroke="#3d210c" strokeWidth="2.4" />
        <ellipse cx="98" cy="12" rx="12" ry="4.5" fill="#b88454" stroke="#3d210c" strokeWidth="1.6" />

        {/* 4 Angled Wooden Directional Planks */}
        {[
          { y: 34, label: 'Farm', icon: 'sprout', dir: 'left' },
          { y: 92, label: 'Build', icon: 'home', dir: 'right' },
          { y: 150, label: 'Explore', icon: 'tree', dir: 'left' },
          { y: 208, label: 'Play Together', icon: 'people', dir: 'right' },
        ].map((sign, i) => {
          const isLeft = sign.dir === 'left';
          const points = isLeft
            ? '12,0 176,4 176,42 12,44 -12,22'
            : '16,2 184,0 208,22 184,44 16,42';
          return (
            <g key={sign.label} transform={`translate(0, ${sign.y})`}>
              <polygon
                points={points}
                fill={i % 2 === 0 ? '#9e693c' : '#8d5b32'}
                stroke="#43250e"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              {/* Nail heads */}
              <circle cx="98" cy="14" r="2.2" fill="#3a210e" />
              <circle cx="98" cy="30" r="2.2" fill="#3a210e" />
              {/* Small clean motif */}
              {sign.icon === 'sprout' && (
                <path
                  d="M44 29 V20 M44 21 C38 15 34 19 42 23 M44 20 C50 14 54 18 46 23"
                  fill="none"
                  stroke="#a7f3d0"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              )}
              {sign.icon === 'home' && (
                <path
                  d="M42 29 V21 L49 15 L56 21 V29 Z"
                  fill="#fde68a"
                  stroke="#5b371b"
                  strokeWidth="1.2"
                />
              )}
              {sign.icon === 'tree' && (
                <path d="M44 29 V24 M38 24 L44 13 L50 24 Z" fill="#86efac" stroke="#365314" strokeWidth="1.1" />
              )}
              {sign.icon === 'people' && (
                <g fill="#fde68a">
                  <circle cx="38" cy="19" r="3" />
                  <circle cx="46" cy="20" r="2.8" />
                  <path d="M33 29 C33 24 43 24 43 29 M41 29 C41 25 51 25 51 29" />
                </g>
              )}
              <text
                x={isLeft ? 105 : 114}
                y="30"
                textAnchor="middle"
                fill="#281408"
                opacity="0.7"
                fontSize={sign.label === 'Play Together' ? '18' : '21'}
                fontWeight="700"
                fontFamily="'Fredoka', 'Plus Jakarta Sans', sans-serif"
              >
                {sign.label}
              </text>
              <text
                x={isLeft ? 105 : 114}
                y="29"
                textAnchor="middle"
                fill="#fffbeb"
                fontSize={sign.label === 'Play Together' ? '18' : '21'}
                fontWeight="700"
                fontFamily="'Fredoka', 'Plus Jakarta Sans', sans-serif"
              >
                {sign.label}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
};
