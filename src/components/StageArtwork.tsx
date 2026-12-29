import { LevelId } from '../game/types';

interface StageArtworkProps {
  levelId: LevelId;
  className?: string;
}

export function StageArtwork({ levelId, className = 'w-full h-44' }: StageArtworkProps) {
  switch (levelId) {
    case 'countryside':
      return (
        <svg viewBox="0 0 400 220" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="ghSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1d4ed8" />
              <stop offset="65%" stopColor="#93c5fd" />
              <stop offset="100%" stopColor="#e0f2fe" />
            </linearGradient>
          </defs>
          <rect width="400" height="220" fill="url(#ghSky)" />
          <circle cx="325" cy="48" r="22" fill="#fef08a" opacity="0.92" />
          <path d="M0 135 L75 72 L155 128 L255 62 L350 120 L400 88 L400 220 L0 220 Z" fill="#166534" />
          <path d="M0 155 Q110 112 220 148 T400 132 L400 220 L0 220 Z" fill="#4d7c0f" />
          {/* Dirt Road */}
          <path d="M0 185 Q120 165 210 176 T400 162 L400 220 L0 220 Z" fill="#854d0e" />
          {/* Wooden Bridge */}
          <rect x="148" y="162" width="104" height="10" rx="2" fill="#78350f" />
          <rect x="155" y="148" width="6" height="24" fill="#451a03" />
          <rect x="197" y="148" width="6" height="24" fill="#451a03" />
          <rect x="239" y="148" width="6" height="24" fill="#451a03" />
          <line x1="150" y1="151" x2="250" y2="151" stroke="#b45309" strokeWidth="3" />
          {/* Pine Trees */}
          <polygon points="35,165 50,115 65,165" fill="#14532d" />
          <polygon points="62,160 80,104 98,160" fill="#15803d" />
          <polygon points="290,152 308,98 326,152" fill="#14532d" />
          <polygon points="335,148 355,88 375,148" fill="#166534" />
        </svg>
      );

    case 'arctic':
      return (
        <svg viewBox="0 0 400 220" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="snSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="65%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#cffafe" />
            </linearGradient>
          </defs>
          <rect width="400" height="220" fill="url(#snSky)" />
          <path d="M0 140 L85 48 L165 135 L255 40 L345 128 L400 72 L400 220 L0 220 Z" fill="#334155" />
          <path d="M85 48 L112 85 L88 80 L76 92 L62 78 Z" fill="#f8fafc" />
          <path d="M255 40 L285 82 L262 76 L246 90 L226 75 Z" fill="#f8fafc" />
          {/* Frozen Lake */}
          <ellipse cx="290" cy="178" rx="120" ry="28" fill="#38bdf8" opacity="0.68" />
          <path d="M0 165 Q120 138 240 166 T400 154 L400 220 L0 220 Z" fill="#e2e8f0" />
          {/* Ice Road */}
          <path d="M0 192 Q150 172 280 185 L400 174 L400 220 L0 220 Z" fill="#94a3b8" />
          {/* Snowflakes */}
          <circle cx="52" cy="42" r="2.2" fill="#fff" />
          <circle cx="135" cy="72" r="1.8" fill="#fff" />
          <circle cx="205" cy="36" r="2.4" fill="#fff" />
          <circle cx="318" cy="64" r="2.0" fill="#fff" />
          <circle cx="362" cy="105" r="2.2" fill="#fff" />
          <polygon points="40,162 56,114 72,162" fill="#0f766e" />
          <polygon points="105,156 120,116 135,156" fill="#115e59" />
        </svg>
      );

    case 'desert':
      return (
        <svg viewBox="0 0 400 220" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="dsSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c2410c" />
              <stop offset="60%" stopColor="#fb923c" />
              <stop offset="100%" stopColor="#fde68a" />
            </linearGradient>
          </defs>
          <rect width="400" height="220" fill="url(#dsSky)" />
          <circle cx="95" cy="62" r="26" fill="#fef3c7" opacity="0.9" />
          {/* Sandstone Mesas */}
          <polygon points="20,145 45,78 120,78 145,145" fill="#9a3412" />
          <polygon points="235,148 262,68 345,68 375,148" fill="#7c2d12" />
          {/* Sandy Hills */}
          <path d="M0 150 Q105 118 220 148 T400 135 L400 220 L0 220 Z" fill="#d97706" />
          <path d="M0 184 Q140 164 260 178 T400 164 L400 220 L0 220 Z" fill="#b45309" />
          {/* Cacti */}
          <rect x="172" y="108" width="8" height="44" rx="4" fill="#15803d" />
          <rect x="160" y="120" width="12" height="6" rx="3" fill="#15803d" />
          <rect x="180" y="116" width="12" height="6" rx="3" fill="#15803d" />
          <polygon points="318,162 332,142 346,162" fill="#78350f" />
        </svg>
      );

    case 'forest_valley':
      return (
        <svg viewBox="0 0 400 220" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="fvSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f766e" />
              <stop offset="60%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#d1fae5" />
            </linearGradient>
          </defs>
          <rect width="400" height="220" fill="url(#fvSky)" />
          {/* Cliff & Waterfall */}
          <polygon points="215,55 390,45 400,175 210,175" fill="#1e293b" />
          <rect x="268" y="65" width="38" height="106" fill="#38bdf8" opacity="0.88" />
          <rect x="276" y="68" width="8" height="100" fill="#e0f2fe" opacity="0.7" />
          <ellipse cx="288" cy="172" rx="42" ry="10" fill="#7dd3fc" />
          {/* Forest Slopes */}
          <path d="M0 142 Q95 102 215 144 T400 138 L400 220 L0 220 Z" fill="#14532d" />
          <path d="M0 176 Q140 156 260 178 T400 165 L400 220 L0 220 Z" fill="#713f12" />
          {/* Dense Pine Layer */}
          <polygon points="18,168 38,94 58,168" fill="#064e3b" />
          <polygon points="48,164 72,82 96,164" fill="#065f46" />
          <polygon points="88,166 110,96 132,166" fill="#047857" />
          <polygon points="132,164 152,104 172,164" fill="#065f46" />
          {/* Wooden Bridge */}
          <rect x="140" y="166" width="95" height="9" fill="#92400e" />
          <line x1="142" y1="157" x2="233" y2="157" stroke="#d97706" strokeWidth="3" />
        </svg>
      );

    case 'village_road':
      return (
        <svg viewBox="0 0 400 220" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="vrSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1d4ed8" />
              <stop offset="65%" stopColor="#93c5fd" />
              <stop offset="100%" stopColor="#fef3c7" />
            </linearGradient>
          </defs>
          <rect width="400" height="220" fill="url(#vrSky)" />
          <path d="M0 132 L110 68 L220 124 L320 62 L400 112 L400 220 L0 220 Z" fill="#365314" />
          <path d="M0 156 Q130 132 250 154 T400 144 L400 220 L0 220 Z" fill="#65a30d" />
          {/* Village Houses */}
          <rect x="46" y="114" width="46" height="36" fill="#fef3c7" />
          <polygon points="40,116 69,90 98,116" fill="#b45309" />
          <rect x="62" y="126" width="12" height="12" fill="#facc15" />
          <rect x="268" y="108" width="54" height="40" fill="#fde68a" />
          <polygon points="260,110 295,82 330,110" fill="#9a3412" />
          <rect x="284" y="120" width="14" height="14" fill="#facc15" />
          {/* Narrow Village Road & Local Car */}
          <path d="M0 186 Q150 164 260 178 T400 166 L400 220 L0 220 Z" fill="#78716c" />
          <rect x="170" y="160" width="38" height="14" rx="4" fill="#0ea5e9" />
          <circle cx="179" cy="175" r="5" fill="#18181b" />
          <circle cx="199" cy="175" r="5" fill="#18181b" />
        </svg>
      );

    case 'mountain':
      return (
        <svg viewBox="0 0 400 220" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="rmSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e3a8a" />
              <stop offset="65%" stopColor="#64748b" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
          </defs>
          <rect width="400" height="220" fill="url(#rmSky)" />
          <polygon points="0,165 65,42 145,148 215,28 310,140 365,55 400,120 400,220 0,220" fill="#334155" />
          <polygon points="215,28 248,72 222,66 196,82" fill="#e2e8f0" />
          <path d="M0 172 L95 148 L195 168 L305 135 L400 158 L400 220 L0 220 Z" fill="#475569" />
          <path d="M0 194 L120 172 L240 184 L400 162 L400 220 L0 220 Z" fill="#1e293b" />
          {/* Boulders */}
          <polygon points="75,176 92,158 108,176" fill="#64748b" />
          <polygon points="285,166 308,142 328,166" fill="#64748b" />
        </svg>
      );

    case 'volcano':
      return (
        <svg viewBox="0 0 400 220" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="vlSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#180909" />
              <stop offset="65%" stopColor="#7f1d1d" />
              <stop offset="100%" stopColor="#dc2626" />
            </linearGradient>
          </defs>
          <rect width="400" height="220" fill="url(#vlSky)" />
          {/* Volcano Cone */}
          <polygon points="95,165 182,42 228,42 320,165" fill="#1c1917" />
          <polygon points="182,42 228,42 214,68 196,60" fill="#f97316" />
          <path d="M198 44 Q205 95 224 150" stroke="#fb923c" strokeWidth="6" fill="none" />
          {/* Dark Rocks & Lava River */}
          <path d="M0 165 L140 145 L260 162 L400 142 L400 220 L0 220 Z" fill="#292524" />
          <path d="M0 192 Q160 176 400 184 L400 220 L0 220 Z" fill="#ea580c" opacity="0.88" />
          <path d="M0 178 L150 164 L290 174 L400 158 L400 190 L0 198 Z" fill="#44403c" />
          {/* Ash & Ember Particles */}
          <circle cx="165" cy="28" r="2.2" fill="#fb923c" />
          <circle cx="242" cy="22" r="2.5" fill="#fde047" />
          <circle cx="88" cy="54" r="1.8" fill="#fca5a5" />
          <circle cx="315" cy="48" r="2.0" fill="#fb923c" />
        </svg>
      );

    case 'highway':
    default:
      return (
        <svg viewBox="0 0 400 220" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="ctSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="65%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#7dd3fc" />
            </linearGradient>
          </defs>
          <rect width="400" height="220" fill="url(#ctSky)" />
          {/* Mountain City Skyscrapers */}
          <rect x="28" y="64" width="44" height="106" fill="#1e293b" />
          <rect x="82" y="42" width="52" height="128" fill="#334155" />
          <rect x="148" y="76" width="40" height="94" fill="#1e293b" />
          <rect x="242" y="34" width="58" height="136" fill="#334155" />
          <rect x="312" y="58" width="54" height="112" fill="#1e293b" />
          {/* Glowing Building Windows */}
          <rect x="92" y="56" width="12" height="8" fill="#fde047" />
          <rect x="112" y="56" width="12" height="8" fill="#38bdf8" />
          <rect x="92" y="76" width="12" height="8" fill="#fde047" />
          <rect x="256" y="52" width="14" height="9" fill="#fde047" />
          <rect x="276" y="52" width="14" height="9" fill="#fde047" />
          <rect x="256" y="74" width="14" height="9" fill="#38bdf8" />
          {/* Urban Mountain Road */}
          <path d="M0 165 L400 156 L400 220 L0 220 Z" fill="#18181b" />
          <line x1="15" y1="188" x2="65" y2="186" stroke="#facc15" strokeWidth="4" />
          <line x1="115" y1="185" x2="175" y2="183" stroke="#facc15" strokeWidth="4" />
          <line x1="225" y1="181" x2="285" y2="179" stroke="#facc15" strokeWidth="4" />
          <line x1="330" y1="178" x2="385" y2="176" stroke="#facc15" strokeWidth="4" />
        </svg>
      );
  }
}
