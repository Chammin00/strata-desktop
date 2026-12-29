export type OneUI7IconKind =
  | 'phone'
  | 'messages'
  | 'chrome'
  | 'gallery'
  | 'camera'
  | 'settings'
  | 'youtube'
  | 'gmail'
  | 'maps'
  | 'calendar'
  | 'notes'
  | 'files'
  | 'calculator'
  | 'clock'
  | 'recorder'
  | 'devicecare'
  | 'tvremotes'
  | 'twitch'
  | 'chess'
  | 'drive'
  | 'antigravity'
  | 'xbox'
  | 'music'
  | 'play'
  | 'ios26'
  | 'rhel10'
  | 'certguide'
  | 'cert3d'
  | 'secplus'
  | 'aws'
  | 'sonic2'
  | 'strata'
  | 'code'
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'twitter'
  | 'reddit'
  | 'snapchat'
  | 'discord'
  | 'threads'
  | 'generic';

interface SamsungOneUI7IconProps {
  kind: OneUI7IconKind;
  dayNumber?: number;
  monthShort?: string;
}

/**
 * Hybrid Icon Pack:
 * - True 1-for-1 Samsung One UI 7 + Official Google + Brand artwork for stock apps
 * - Enhanced sculpted first-party emblems for Chase's Study APKs, Dev tools & custom APKs
 */
export function SamsungOneUI7Icon({ kind, dayNumber, monthShort }: SamsungOneUI7IconProps) {
  const day = dayNumber ?? new Date().getDate();
  const mon = (monthShort ?? new Date().toLocaleDateString([], { month: 'short' })).toUpperCase().slice(0, 3);

  switch (kind) {
    // 1. Samsung One UI 7 Phone (Green squircle + solid curved handset)
    case 'phone':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-phone" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#3de06c" />
              <stop offset="100%" stopColor="#13993d" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-phone)" />
          <path
            d="M21.4 16.5c1.6-.6 3.5.1 4.4 1.6l3.3 5.5c.8 1.3.5 3-.6 4l-2.6 2.3c1.9 3.6 4.8 6.5 8.4 8.4l2.3-2.6c1-1.1 2.7-1.4 4-.6l5.5 3.3c1.5.9 2.2 2.8 1.6 4.4l-1.2 3.2c-.8 2.1-3 3.4-5.2 3.1-13.9-1.8-25-12.9-26.8-26.8-.3-2.2 1-4.4 3.1-5.2l3.8-1.6z"
            fill="#ffffff"
          />
        </svg>
      );

    // 2. Samsung / Google Messages (Royal One UI 7 blue + sculpted overlapping chat bubble)
    case 'messages':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-msg" x1="0" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#46a3ff" />
              <stop offset="100%" stopColor="#1a63e6" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-msg)" />
          <path
            d="M32 15c-10.4 0-18.5 7-18.5 15.8 0 4.2 1.9 8 5 10.8L16.5 49l8.2-2.7c2.3.7 4.7 1.1 7.3 1.1 10.4 0 18.5-7 18.5-15.8S42.4 15 32 15z"
            fill="#ffffff"
          />
          <rect x="23" y="26.5" width="18" height="3.2" rx="1.6" fill="#2573f0" />
          <rect x="23" y="33" width="12.5" height="3.2" rx="1.6" fill="#2573f0" opacity="0.72" />
        </svg>
      );

    // 3. Official Google Chrome (4-color wheel on clean One UI 7 white squircle)
    case 'chrome':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#ffffff" />
          <g transform="translate(32,32)">
            <path d="M0,-21 A21,21 0 0,1 18.2,-10.5 L0,-10.5 Z" fill="#ea4335" />
            <path d="M-18.2,-10.5 A21,21 0 0,1 0,-21 L0,-10.5 Z" fill="#ea4335" />
            <path d="M18.2,-10.5 A21,21 0 0,1 0,21 L9.1,5.2 Z" fill="#fbbc04" />
            <path d="M0,21 A21,21 0 0,1 -18.2,-10.5 L-9.1,5.2 Z" fill="#34a853" />
            <path d="M0,-10.5 L18.2,-10.5 L9.1,5.2 Z" fill="#fbbc04" />
            <path d="M-18.2,-10.5 L-9.1,5.2 L0,21 L-18.2,-10.5 Z" fill="#34a853" />
            <circle r="10.2" fill="#ffffff" />
            <circle r="7.8" fill="#4285f4" />
          </g>
        </svg>
      );

    // 4. Samsung One UI 7 Gallery (Signature 6-petal multicolor flower on pearl white)
    case 'gallery':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-gal-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#f4f1f5" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-gal-bg)" />
          <g transform="translate(32,32)">
            <ellipse cx="0" cy="-13" rx="6.2" ry="10.5" fill="#ff3b5c" />
            <ellipse cx="0" cy="-13" rx="6.2" ry="10.5" fill="#ff8a1f" transform="rotate(60)" />
            <ellipse cx="0" cy="-13" rx="6.2" ry="10.5" fill="#facc15" transform="rotate(120)" />
            <ellipse cx="0" cy="-13" rx="6.2" ry="10.5" fill="#22c55e" transform="rotate(180)" />
            <ellipse cx="0" cy="-13" rx="6.2" ry="10.5" fill="#2b8aff" transform="rotate(240)" />
            <ellipse cx="0" cy="-13" rx="6.2" ry="10.5" fill="#b43be0" transform="rotate(300)" />
            <circle r="4.6" fill="#ffffff" />
          </g>
        </svg>
      );

    // 5. Samsung One UI 7 Camera (Crimson red squircle + sculpted 3D optical lens)
    case 'camera':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-cam" x1="0" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#ff4659" />
              <stop offset="100%" stopColor="#bf1530" />
            </linearGradient>
            <radialGradient id="ou7-lens" cx="38%" cy="34%" r="68%">
              <stop offset="0%" stopColor="#3b4963" />
              <stop offset="55%" stopColor="#141926" />
              <stop offset="100%" stopColor="#07090f" />
            </radialGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-cam)" />
          <rect x="11" y="19" width="42" height="30" rx="8.5" fill="#ffffff" />
          <path d="M23 19l3.2-5h11.6l3.2 5z" fill="#ffffff" />
          <circle cx="45.5" cy="25" r="2.3" fill="#ff4659" />
          <circle cx="32" cy="34" r="10.5" fill="#d9dfe8" />
          <circle cx="32" cy="34" r="8.2" fill="url(#ou7-lens)" />
          <circle cx="29.2" cy="31.2" r="2.3" fill="#7dd3fc" opacity="0.72" />
        </svg>
      );

    // 6. Official Google Play Store (4-color prism on white squircle)
    case 'play':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#ffffff" />
          <path d="M18 14.5c-.6.6-1 1.6-1 2.8v29.4c0 1.2.4 2.2 1 2.8l17.5-17.5L18 14.5z" fill="#4285f4" />
          <path d="M35.5 32L18 14.5c.8-.7 2-.8 3.3-.1l21.6 12.2L35.5 32z" fill="#34a853" />
          <path d="M42.9 26.6L35.5 32l7.4 5.4 5.9-3.3c1.6-.9 1.6-3.3 0-4.2l-5.9-3.3z" fill="#fbbc04" />
          <path d="M35.5 32l7.4 5.4-21.6 12.2c-1.3.7-2.5.6-3.3-.1L35.5 32z" fill="#ea4335" />
        </svg>
      );

    // 7. Samsung One UI 7 Notes (Vibrant coral-orange pad + white folded note + stylus)
    case 'notes':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-notes" x1="0" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#ff8833" />
              <stop offset="100%" stopColor="#e54d12" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-notes)" />
          <rect x="16" y="14" width="28" height="36" rx="5.5" fill="#ffffff" />
          <rect x="21" y="22" width="16" height="2.8" rx="1.4" fill="#ff7a29" opacity="0.85" />
          <rect x="21" y="28.5" width="14" height="2.8" rx="1.4" fill="#ff7a29" opacity="0.55" />
          <rect x="21" y="35" width="10" height="2.8" rx="1.4" fill="#ff7a29" opacity="0.4" />
          <path d="M37 41.5L48.5 30l4 4L41 45.5l-5.2 1.2z" fill="#fff7ed" stroke="#c2410c" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );

    // 8. Samsung One UI 7 Calendar (LIVE month bar + real today day number!)
    case 'calendar':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#ffffff" />
          <rect width="64" height="22" fill="#e1343e" />
          <text
            x="32"
            y="16"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="11.5"
            fontWeight="700"
            fontFamily="system-ui, -apple-system, sans-serif"
            letterSpacing="1"
          >
            {mon}
          </text>
          <text
            x="32"
            y="50"
            textAnchor="middle"
            fill="#181c24"
            fontSize="28"
            fontWeight="700"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            {day}
          </text>
        </svg>
      );

    // 9. Samsung One UI 7 My Files (Sculpted warm amber folder)
    case 'files':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-files" x1="0" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#ffc533" />
              <stop offset="100%" stopColor="#e68a00" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-files)" />
          <path d="M13 21c0-3 2.3-5 5.2-5h9.5l3.6 4.5H46c2.8 0 5 2.2 5 5v20.5c0 2.8-2.2 5-5 5H18c-2.8 0-5-2.2-5-5V21z" fill="#ffffff" opacity="0.96" />
          <rect x="13" y="26" width="38" height="22" rx="4.5" fill="#fff7db" />
        </svg>
      );

    // 10. Samsung One UI 7 Settings (Brushed slate-steel machined precision gear)
    case 'settings':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-set" x1="0" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#778ba3" />
              <stop offset="100%" stopColor="#3c4c63" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-set)" />
          <g transform="translate(32,32)" fill="#ffffff">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <rect key={deg} x="-4" y="-21" width="8" height="9" rx="2.5" transform={`rotate(${deg})`} />
            ))}
            <circle r="15.5" />
            <circle r="7.2" fill="#4f617a" />
          </g>
        </svg>
      );

    // 10B. Samsung One UI 7 Calculator (Crisp 2x2 operator keypad with signature green =)
    case 'calculator':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#ffffff" />
          <rect x="12" y="12" width="18" height="18" rx="5.5" fill="#e8edf5" />
          <rect x="34" y="12" width="18" height="18" rx="5.5" fill="#e8edf5" />
          <rect x="12" y="34" width="18" height="18" rx="5.5" fill="#e8edf5" />
          <rect x="34" y="34" width="18" height="18" rx="5.5" fill="#27b864" />
          <path d="M21 16.5v9M16.5 21h9" stroke="#2c3a4f" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M38.5 21h9" stroke="#2c3a4f" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M17.5 39.5l7 7M24.5 39.5l-7 7" stroke="#2c3a4f" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M38.5 40.5h9M38.5 45.5h9" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    // 10C. Samsung One UI 7 Clock (Live analog hands matching current local time)
    case 'clock': {
      const now = new Date();
      const hourDeg = ((now.getHours() % 12) + now.getMinutes() / 60) * 30;
      const minDeg = now.getMinutes() * 6;
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-clk" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-clk)" />
          <circle cx="32" cy="32" r="21" fill="#ffffff" />
          {[0, 90, 180, 270].map((deg) => (
            <rect key={deg} x="31" y="13.5" width="2" height="4.2" rx="1" fill="#94a3b8" transform={`rotate(${deg} 32 32)`} />
          ))}
          <line x1="32" y1="32" x2="32" y2="21" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" transform={`rotate(${hourDeg} 32 32)`} />
          <line x1="32" y1="32" x2="32" y2="16.5" stroke="#2563eb" strokeWidth="2.4" strokeLinecap="round" transform={`rotate(${minDeg} 32 32)`} />
          <circle cx="32" cy="32" r="2.8" fill="#1e293b" />
        </svg>
      );
    }

    // 10D. Samsung One UI 7 Voice Recorder (Crimson squircle + live audio waveform)
    case 'recorder':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-rec" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#ff4757" />
              <stop offset="100%" stopColor="#c81e32" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-rec)" />
          <rect x="14" y="27" width="4.5" height="10" rx="2.25" fill="#ffffff" opacity="0.82" />
          <rect x="22" y="20" width="4.5" height="24" rx="2.25" fill="#ffffff" />
          <rect x="30" y="14" width="4.5" height="36" rx="2.25" fill="#ffffff" />
          <rect x="38" y="21" width="4.5" height="22" rx="2.25" fill="#ffffff" />
          <rect x="46" y="27" width="4.5" height="10" rx="2.25" fill="#ffffff" opacity="0.82" />
        </svg>
      );

    // 10E. Samsung One UI 7 Device Care (Teal shield + crisp optimization ring)
    case 'devicecare':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-dc" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#14b8a6" />
              <stop offset="100%" stopColor="#0f766e" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-dc)" />
          <circle cx="32" cy="32" r="18" fill="none" stroke="#ffffff" strokeWidth="4.5" opacity="0.3" />
          <path d="M32 14a18 18 0 1 1-15.6 27" fill="none" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M24.5 32.5l5 5 10.5-11" fill="none" stroke="#ffffff" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    // 10F. Chase's Custom TV Remotes App (Sculpted charcoal/champagne universal remote)
    case 'tvremotes':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-rem" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#2c313d" />
              <stop offset="100%" stopColor="#12141a" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-rem)" />
          <path d="M24 12a12 12 0 0 1 16 0" fill="none" stroke="#d4b475" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="20" y="16" width="24" height="38" rx="6.5" fill="#f5f1e8" />
          <circle cx="27" cy="23" r="2.6" fill="#dc2626" />
          <circle cx="37" cy="23" r="2" fill="#475569" />
          <circle cx="32" cy="34" r="6.2" fill="#1e2430" />
          <circle cx="32" cy="34" r="2.3" fill="#d4b475" />
          <rect x="24.5" y="44" width="6" height="4" rx="1.5" fill="#94a3b8" />
          <rect x="33.5" y="44" width="6" height="4" rx="1.5" fill="#94a3b8" />
        </svg>
      );

    // 10G. Official Twitch Brand Icon
    case 'twitch':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-tw" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#772ce8" />
              <stop offset="100%" stopColor="#5219ad" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-tw)" />
          <path d="M18 14l-3 7v25h9v6l6-6h8l11-11V14H18zm27 19l-6 6h-9l-5 5v-5h-6V18h26v15z" fill="#ffffff" />
          <rect x="35" y="23" width="3.5" height="10" rx="1" fill="#ffffff" />
          <rect x="27" y="23" width="3.5" height="10" rx="1" fill="#ffffff" />
        </svg>
      );

    // 10H. Chess.com Official Green Pawn / Knight Emblem
    case 'chess':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-ch" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#81b64c" />
              <stop offset="100%" stopColor="#4c7a24" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-ch)" />
          <circle cx="32" cy="21" r="7.5" fill="#ffffff" />
          <path d="M24 30h16c1.5 0 2 2 0 3.2h-2l3.8 11.8H22.2L26 33.2h-2c-2-1.2-1.5-3.2 0-3.2z" fill="#ffffff" />
          <rect x="18" y="45.5" width="28" height="5.5" rx="2.75" fill="#ffffff" />
        </svg>
      );

    // 10I. Official Google Drive 4-Color Triangle on White Squircle
    case 'drive':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#ffffff" />
          <polygon points="24,16 40,16 53,39 37,39" fill="#fbbc04" />
          <polygon points="24,16 32,30 19,52 11,39" fill="#00ac47" />
          <polygon points="19,52 45,52 53,39 27,39" fill="#2684fc" />
          <polygon points="37,39 53,39 45,52" fill="#0066da" />
          <polygon points="11,39 27,39 19,52" fill="#00832d" />
          <polygon points="24,16 40,16 32,30" fill="#ea4335" opacity="0.22" />
        </svg>
      );

    // 10J. Antigravity Sculpted Orbital Emblem
    case 'antigravity':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-ag" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1b2236" />
              <stop offset="100%" stopColor="#090c14" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-ag)" />
          <ellipse cx="32" cy="34" rx="20" ry="8" fill="none" stroke="#d4b475" strokeWidth="2.4" transform="rotate(-18 32 34)" />
          <path d="M32 14L44 45h-6.2l-2.6-7.2h-6.4L26.2 45H20L32 14zm0 11.2L29.7 32h4.6L32 25.2z" fill="#ffffff" />
        </svg>
      );

    // 10K. Official Xbox Green Sphere Emblem
    case 'xbox':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-xb" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#16a34a" />
              <stop offset="100%" stopColor="#0b5c1c" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-xb)" />
          <circle cx="32" cy="32" r="20" fill="none" stroke="#ffffff" strokeWidth="3.2" opacity="0.95" />
          <path d="M21 19c7 4.5 15 12.5 22 26M43 19c-7 4.5-15 12.5-22 26" fill="none" stroke="#ffffff" strokeWidth="4.2" strokeLinecap="round" />
        </svg>
      );

    // 11. Official YouTube (Crimson rounded play badge)
    case 'youtube':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-yt" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#ff2222" />
              <stop offset="100%" stopColor="#c40000" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-yt)" />
          <polygon points="26,21 45,32 26,43" fill="#ffffff" />
        </svg>
      );

    // 12. Official Gmail (4-color Google M on white)
    case 'gmail':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#ffffff" />
          <path d="M14 45V23.5l7 5.2V45h-4.5c-1.4 0-2.5-1.1-2.5-2.5z" fill="#4285f4" />
          <path d="M50 45V23.5l-7 5.2V45h4.5c1.4 0 2.5-1.1 2.5-2.5z" fill="#34a853" />
          <path d="M43 28.7V19l7-1.2v5.7l-7 5.2z" fill="#fbbc04" />
          <path d="M21 28.7V19l11 8.2L43 19v9.7L32 36.8 21 28.7z" fill="#ea4335" />
          <path d="M14 23.5v-3.2c0-2.1 2.4-3.3 4.1-2L21 20.5v8.2l-7-5.2z" fill="#c5221f" />
          <path d="M50 23.5v-3.2c0-2.1-2.4-3.3-4.1-2L43 20.5v8.2l7-5.2z" fill="#fbbc04" />
        </svg>
      );

    // 13. Official Google Maps (4-color pin on white)
    case 'maps':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#ffffff" />
          <path d="M32 13c-8.3 0-15 6.7-15 15 0 11 15 24 15 24s15-13 15-24c0-8.3-6.7-15-15-15z" fill="#34a853" />
          <path d="M32 13c-8.3 0-15 6.7-15 15 0 3.7 1.7 7.6 4.2 11.2L37.5 14C35.8 13.4 34 13 32 13z" fill="#ea4335" />
          <path d="M32 13c2 0 3.8.4 5.5 1L28 25.5l12.5-10.2C44.5 18 47 22.7 47 28c0 1.8-.3 3.6-.8 5.4L32 52c0 0-3-2.6-6.2-6.4L44.2 21.8" fill="#4285f4" opacity="0.92" />
          <circle cx="32" cy="27.5" r="5.8" fill="#ffffff" />
        </svg>
      );

    // 14. YouTube Music / Media
    case 'music':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#ff1e3c" />
          <circle cx="32" cy="32" r="19" fill="none" stroke="#ffffff" strokeWidth="2.6" />
          <polygon points="27,23 42,32 27,41" fill="#ffffff" />
        </svg>
      );

    // 15. Social Vault Brand Icons
    case 'instagram':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-ig" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#feda75" />
              <stop offset="35%" stopColor="#fa7e1e" />
              <stop offset="68%" stopColor="#d62976" />
              <stop offset="100%" stopColor="#4f5bd5" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-ig)" />
          <rect x="16" y="16" width="32" height="32" rx="9" fill="none" stroke="#ffffff" strokeWidth="3.2" />
          <circle cx="32" cy="32" r="7.5" fill="none" stroke="#ffffff" strokeWidth="3.2" />
          <circle cx="41.5" cy="22.5" r="2.2" fill="#ffffff" />
        </svg>
      );

    case 'facebook':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#1877f2" />
          <path d="M36.5 52V35h5.7l.9-6.8h-6.6v-4.3c0-2 .6-3.3 3.4-3.3H43v-6.1c-.6-.1-2.8-.3-5.2-.3-5.2 0-8.7 3.1-8.7 8.9v5.1h-5.8V35h5.8v17h7.4z" fill="#ffffff" />
        </svg>
      );

    case 'tiktok':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#0d0f14" />
          <path d="M37 16v22.5a8.5 8.5 0 1 1-6.5-8.2v5.4a3.3 3.3 0 1 0 2 3V16h4.5c.8 4.4 4.2 7.5 8.5 8v4.6c-3.4-.2-6.4-1.5-8.5-3.6z" fill="#25f4ee" transform="translate(-1.8,-1.5)" />
          <path d="M37 16v22.5a8.5 8.5 0 1 1-6.5-8.2v5.4a3.3 3.3 0 1 0 2 3V16h4.5c.8 4.4 4.2 7.5 8.5 8v4.6c-3.4-.2-6.4-1.5-8.5-3.6z" fill="#fe2c55" transform="translate(1.8,1.5)" />
          <path d="M37 16v22.5a8.5 8.5 0 1 1-6.5-8.2v5.4a3.3 3.3 0 1 0 2 3V16h4.5c.8 4.4 4.2 7.5 8.5 8v4.6c-3.4-.2-6.4-1.5-8.5-3.6z" fill="#ffffff" />
        </svg>
      );

    case 'twitter':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#0b0d10" />
          <path d="M18 17h6.8l9.1 12.2L44.2 17H48L35.7 31.3 49 48h-6.8l-9.9-13.2L21.3 48h-3.8l13-15.1L18 17zm4.5 2.5l19 26h2.8l-19-26h-2.8z" fill="#ffffff" />
        </svg>
      );

    case 'reddit':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#ff4500" />
          <ellipse cx="32" cy="37" rx="16.5" ry="11.5" fill="#ffffff" />
          <circle cx="17" cy="33" r="4" fill="#ffffff" />
          <circle cx="47" cy="33" r="4" fill="#ffffff" />
          <circle cx="26" cy="36" r="2.5" fill="#ff4500" />
          <circle cx="38" cy="36" r="2.5" fill="#ff4500" />
          <path d="M26 42.5c2.2 1.8 9.8 1.8 12 0" fill="none" stroke="#ff4500" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M32 25.5l3-9.5 8 1.8" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="44" cy="18" r="2.8" fill="#ffffff" />
        </svg>
      );

    case 'snapchat':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#fffc00" />
          <path
            d="M32 16c-6.5 0-10.5 4.8-10.5 11.2 0 1.8.2 3.3.3 4.2-1.4.4-3.1.8-3.1 2.2 0 1.5 2 1.9 3.2 2.4-.5 2.4-2.8 5.2-6.2 6.4-.8.3-.7 1.3.1 1.6 2.1.8 4.4 1.2 5.4 2.4.7.8 1.6 2.1 4.1 2.1 2.1 0 3.7-1.1 6.7-1.1s4.6 1.1 6.7 1.1c2.5 0 3.4-1.3 4.1-2.1 1-1.2 3.3-1.6 5.4-2.4.8-.3.9-1.3.1-1.6-3.4-1.2-5.7-4-6.2-6.4 1.2-.5 3.2-.9 3.2-2.4 0-1.4-1.7-1.8-3.1-2.2.1-.9.3-2.4.3-4.2C42.5 20.8 38.5 16 32 16z"
            fill="#ffffff"
            stroke="#111318"
            strokeWidth="2.2"
          />
        </svg>
      );

    case 'discord':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#5865f2" />
          <path d="M44.5 21.5a26 26 0 0 0-6.5-2l-.9 1.8a23 23 0 0 0-10.2 0l-.9-1.8a26 26 0 0 0-6.5 2C15.5 27.6 14.3 33.6 15 39.5a26.5 26.5 0 0 0 8 4l1.7-2.7a17 17 0 0 1-2.7-1.3l.6-.5a18.8 18.8 0 0 0 18.8 0l.6.5a17 17 0 0 1-2.7 1.3l1.7 2.7a26.5 26.5 0 0 0 8-4c.8-6.8-1.2-12.7-4.5-18z" fill="#ffffff" />
          <circle cx="26.2" cy="33.5" r="2.7" fill="#5865f2" />
          <circle cx="37.8" cy="33.5" r="2.7" fill="#5865f2" />
        </svg>
      );

    case 'threads':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#101216" />
          <text
            x="32"
            y="44"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="36"
            fontWeight="700"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            @
          </text>
        </svg>
      );

    // ==================== ENHANCED BESPOKE CUSTOM APKS & STUDY APPS ====================
    case 'rhel10':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-rhel" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#ee1818" />
              <stop offset="100%" stopColor="#7f0909" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-rhel)" />
          <ellipse cx="32" cy="35" rx="20" ry="7.5" fill="#111318" opacity="0.32" />
          <path d="M18 33c1.5-8.5 7.2-13.5 14-13.5S44.5 24.5 46 33c-5 2.5-23 2.5-28 0z" fill="#ffffff" />
          <path d="M11 33.5c6.5 5.2 35.5 5.2 42 0 1.8 2.8-4.5 6.8-21 6.8s-22.8-4-21-6.8z" fill="#ffffff" />
          <rect x="20" y="45" width="24" height="11" rx="5.5" fill="#140808" opacity="0.85" />
          <text x="32" y="53.5" textAnchor="middle" fill="#ffffff" fontSize="8.8" fontWeight="700" fontFamily="system-ui, sans-serif">RH10</text>
        </svg>
      );

    case 'certguide':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-cg" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#2b5ef5" />
              <stop offset="100%" stopColor="#172554" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-cg)" />
          <path d="M15 20h14a4 4 0 0 1 3 1.4A4 4 0 0 1 35 20h14v24H35a3 3 0 0 0-3 2 3 3 0 0 0-3-2H15V20z" fill="#ffffff" opacity="0.95" />
          <line x1="32" y1="21" x2="32" y2="46" stroke="#1e3a8a" strokeWidth="2.2" />
          <rect x="19" y="26" width="9" height="2.4" rx="1.2" fill="#3b82f6" />
          <rect x="19" y="31.5" width="9" height="2.4" rx="1.2" fill="#93c5fd" />
          <rect x="36" y="26" width="9" height="2.4" rx="1.2" fill="#3b82f6" />
          <rect x="36" y="31.5" width="9" height="2.4" rx="1.2" fill="#93c5fd" />
        </svg>
      );

    case 'cert3d':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-3d" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#26211a" />
              <stop offset="100%" stopColor="#0f0d0b" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-3d)" />
          <polygon points="32,12 49,21.5 32,31 15,21.5" fill="#e6c88a" />
          <polygon points="15,21.5 32,31 32,50 15,40.5" fill="#b38d47" />
          <polygon points="49,21.5 32,31 32,50 49,40.5" fill="#82632b" />
          <text x="32" y="24.5" textAnchor="middle" fill="#1c1812" fontSize="9.5" fontWeight="800" fontFamily="system-ui, sans-serif">3D</text>
        </svg>
      );

    case 'secplus':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-sec" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#14b87a" />
              <stop offset="100%" stopColor="#065f46" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-sec)" />
          <path d="M32 13l16 6.5v13c0 10-6.8 17.5-16 20.5-9.2-3-16-10.5-16-20.5v-13L32 13z" fill="#ffffff" />
          <text x="32" y="38" textAnchor="middle" fill="#065f46" fontSize="15.5" fontWeight="800" fontFamily="system-ui, sans-serif">S+</text>
        </svg>
      );

    case 'aws':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-aws" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#273649" />
              <stop offset="100%" stopColor="#111924" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-aws)" />
          <text x="32" y="34" textAnchor="middle" fill="#ffffff" fontSize="16" fontWeight="800" fontFamily="system-ui, sans-serif" letterSpacing="0.5">AWS</text>
          <path d="M16 42c9 6.5 23 6.5 32 0" fill="none" stroke="#ff9900" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M44 39.5l5 1.8-1.5 5.2" fill="none" stroke="#ff9900" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'sonic2':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-s2" x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#102a78" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-s2)" />
          <circle cx="32" cy="32" r="16" fill="none" stroke="#facc15" strokeWidth="6" />
          <circle cx="32" cy="32" r="16" fill="none" stroke="#fef08a" strokeWidth="1.8" strokeDasharray="16 28" />
        </svg>
      );

    case 'ios26':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-ios" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-ios)" />
          <rect x="13" y="13" width="38" height="38" rx="11" fill="#ffffff" opacity="0.18" />
          <text x="32" y="40" textAnchor="middle" fill="#ffffff" fontSize="22" fontWeight="800" fontFamily="system-ui, sans-serif">26</text>
        </svg>
      );

    case 'strata':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <defs>
            <linearGradient id="ou7-st" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#d4b475" />
              <stop offset="100%" stopColor="#7a5b24" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#ou7-st)" />
          <rect x="15" y="18" width="34" height="7" rx="3.5" fill="#ffffff" />
          <rect x="15" y="29" width="26" height="7" rx="3.5" fill="#ffffff" opacity="0.82" />
          <rect x="15" y="40" width="18" height="7" rx="3.5" fill="#ffffff" opacity="0.62" />
        </svg>
      );

    case 'code':
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#181f2c" />
          <path d="M25 22L15 32l10 10M39 22l10 10-10 10M35 19l-6 26" fill="none" stroke="#93c5fd" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
          <rect width="64" height="64" fill="#2c3a54" />
          <circle cx="32" cy="32" r="14" fill="none" stroke="#dbeafe" strokeWidth="3" />
          <polygon points="32,21 37,32 32,43 27,32" fill="#93c5fd" />
        </svg>
      );
  }
}

interface EmulatorBadgeIconProps {
  id: string;
  accent: string;
  bg: string;
}

const EMU_MONOGAMS: Record<string, string> = {
  'emu-retroarch': 'RA',
  'emu-dolphin': 'WII',
  'emu-nethersx2': 'PS2',
  'emu-ppsspp': 'PSP',
  'emu-duckstation': 'PS1',
  'emu-melonds': 'DS',
  'emu-azahar': '3DS',
  'emu-m64': 'N64',
  'emu-flycast': 'DC',
  'emu-winlator': 'PC',
};

/** Enhanced sculpted console-branded squircle badge for all 10 1-click emulators */
export function EmulatorBadgeIcon({ id, accent, bg }: EmulatorBadgeIconProps) {
  const tag = EMU_MONOGAMS[id] ?? 'EMU';
  return (
    <span
      className="oneui-emu-badge"
      style={{
        background: bg,
        ['--emu-accent' as string]: accent,
      }}
      aria-hidden="true"
    >
      <span className="oneui-emu-badge-stripe" />
      <span className="oneui-emu-badge-tag">{tag}</span>
    </span>
  );
}
