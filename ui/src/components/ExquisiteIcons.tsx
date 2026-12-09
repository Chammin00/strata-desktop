import type { CSSProperties } from 'react';

export type ExquisiteIconName =
  | 'cham'
  | 'emulators'
  | 'gaming'
  | 'ai'
  | 'media'
  | 'labs'
  | 'all-apps'
  | 'applist'
  | 'phone'
  | 'messages'
  | 'gallery'
  | 'ytmusic'
  | 'gemini'
  | 'twitch'
  | 'health'
  | 'cameras'
  | 'weather'
  | 'settings'
  | 'files'
  | 'terminal'
  | 'aistudio'
  | 'gamemode'
  | 'voice';

interface ExquisiteIconProps {
  name: ExquisiteIconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

export function ExquisiteIcon({ name, size = 20, className = '', style }: ExquisiteIconProps) {
  const s = size;
  const cls = `exq-icon ${className}`.trim();

  switch (name) {
    case 'cham':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-cham-bg" x1="4" y1="2" x2="28" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#2A2F3A" />
              <stop offset="100%" stopColor="#12141A" />
            </linearGradient>
            <linearGradient id="exq-cham-gold" x1="6" y1="5" x2="26" y2="27" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE4A3" />
              <stop offset="50%" stopColor="#D7A84E" />
              <stop offset="100%" stopColor="#9A6D22" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-cham-bg)" stroke="url(#exq-cham-gold)" strokeWidth="1.6" />
          <path d="M21.5 11.2C20 9.4 17.8 8.5 15.3 8.8C11.5 9.2 9 12.3 9 16C9 19.7 11.5 22.8 15.3 23.2C17.8 23.5 20 22.6 21.5 20.8" stroke="url(#exq-cham-gold)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="22" cy="16" r="2.2" fill="#42E89B" />
        </svg>
      );

    case 'emulators':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-emu" x1="3" y1="4" x2="29" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7CC2FF" />
              <stop offset="55%" stopColor="#4F7DFF" />
              <stop offset="100%" stopColor="#7C4DFF" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-emu)" fillOpacity="0.22" stroke="url(#exq-emu)" strokeWidth="1.4" />
          <path d="M9.5 12H22.5C24.7 12 26.2 14.1 25.6 16.2L24.4 20.5C24 21.8 22.8 22.5 21.5 22.2L19.2 21.2C18.5 20.9 17.8 20.8 17 20.8H15C14.2 20.8 13.5 20.9 12.8 21.2L10.5 22.2C9.2 22.5 8 21.8 7.6 20.5L6.4 16.2C5.8 14.1 7.3 12 9.5 12Z" fill="url(#exq-emu)" />
          <path d="M11 14.8V18.2M9.3 16.5H12.7" stroke="#0F1422" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="20.2" cy="15.5" r="1.1" fill="#FFE28A" />
          <circle cx="22.3" cy="17.4" r="1.1" fill="#52F2B0" />
        </svg>
      );

    case 'gaming':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-game" x1="4" y1="3" x2="28" y2="29" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF8B94" />
              <stop offset="50%" stopColor="#F04766" />
              <stop offset="100%" stopColor="#A61D42" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-game)" fillOpacity="0.2" stroke="url(#exq-game)" strokeWidth="1.4" />
          <path d="M16 6.5L24.5 11.4V20.6L16 25.5L7.5 20.6V11.4L16 6.5Z" fill="url(#exq-game)" fillOpacity="0.88" />
          <path d="M16 6.5L24.5 11.4L16 16.2L7.5 11.4L16 6.5Z" fill="#FFD1D8" fillOpacity="0.45" />
          <path d="M16 16.2V25.5" stroke="#FFF4F6" strokeOpacity="0.65" strokeWidth="1.3" />
        </svg>
      );

    case 'ai':
    case 'gemini':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-gem" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#5CF2C2" />
              <stop offset="48%" stopColor="#49A8FF" />
              <stop offset="100%" stopColor="#9B6BFF" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-gem)" fillOpacity="0.18" stroke="url(#exq-gem)" strokeWidth="1.4" />
          <path d="M16 6.2C16.9 11.9 20.1 15.1 25.8 16C20.1 16.9 16.9 20.1 16 25.8C15.1 20.1 11.9 16.9 6.2 16C11.9 15.1 15.1 11.9 16 6.2Z" fill="url(#exq-gem)" />
          <circle cx="22.8" cy="9.2" r="1.5" fill="#D9F8FF" />
        </svg>
      );

    case 'media':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-med" x1="3" y1="3" x2="29" y2="29" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE18C" />
              <stop offset="50%" stopColor="#F59E3F" />
              <stop offset="100%" stopColor="#D65A31" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-med)" fillOpacity="0.2" stroke="url(#exq-med)" strokeWidth="1.4" />
          <circle cx="16" cy="16" r="8.2" fill="url(#exq-med)" />
          <path d="M13.8 12.2L20.4 16L13.8 19.8V12.2Z" fill="#1A1410" />
        </svg>
      );

    case 'labs':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-lab" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E4ECFA" />
              <stop offset="55%" stopColor="#9DB2D1" />
              <stop offset="100%" stopColor="#607699" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-lab)" fillOpacity="0.18" stroke="url(#exq-lab)" strokeWidth="1.4" />
          <path d="M13 8H19M14 8V13.2L9.2 21.4C8.6 22.4 9.3 23.6 10.5 23.6H21.5C22.7 23.6 23.4 22.4 22.8 21.4L18 13.2V8" stroke="url(#exq-lab)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M11.6 18.8H20.4L21.9 21.5C22.2 22 21.8 22.6 21.2 22.6H10.8C10.2 22.6 9.8 22 10.1 21.5L11.6 18.8Z" fill="#5CE1E6" />
        </svg>
      );

    case 'all-apps':
    case 'applist':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-grid" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE39B" />
              <stop offset="100%" stopColor="#C9963B" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-grid)" fillOpacity="0.18" stroke="url(#exq-grid)" strokeWidth="1.4" />
          <rect x="7.5" y="7.5" width="7" height="7" rx="2.2" fill="url(#exq-grid)" />
          <rect x="17.5" y="7.5" width="7" height="7" rx="2.2" fill="#7CC2FF" />
          <rect x="7.5" y="17.5" width="7" height="7" rx="2.2" fill="#52E5A8" />
          <rect x="17.5" y="17.5" width="7" height="7" rx="2.2" fill="#FF8599" />
        </svg>
      );

    case 'phone':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-ph" x1="4" y1="3" x2="28" y2="29" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#5CF2A6" />
              <stop offset="100%" stopColor="#16A364" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-ph)" fillOpacity="0.2" stroke="url(#exq-ph)" strokeWidth="1.4" />
          <path d="M11.6 8.5L14 12.2C14.3 12.7 14.2 13.4 13.7 13.8L12.4 14.8C13.3 16.8 15.2 18.7 17.2 19.6L18.2 18.3C18.6 17.8 19.3 17.7 19.8 18L23.5 20.4C24.1 20.8 24.2 21.6 23.8 22.2L22.6 23.6C21.6 24.6 19.9 24.9 18.4 24.3C13.6 22.4 9.6 18.4 7.7 13.6C7.1 12.1 7.4 10.4 8.4 9.4L9.8 8.2C10.4 7.8 11.2 7.9 11.6 8.5Z" fill="url(#exq-ph)" />
        </svg>
      );

    case 'messages':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-msg" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6CE5FF" />
              <stop offset="100%" stopColor="#267BFF" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-msg)" fillOpacity="0.2" stroke="url(#exq-msg)" strokeWidth="1.4" />
          <path d="M8 11.2C8 9.4 9.4 8 11.2 8H20.8C22.6 8 24 9.4 24 11.2V18.2C24 20 22.6 21.4 20.8 21.4H14.5L9.8 24.5V21.4C8.7 20.8 8 19.6 8 18.2V11.2Z" fill="url(#exq-msg)" />
          <circle cx="13" cy="14.7" r="1.2" fill="#0F1828" />
          <circle cx="16.2" cy="14.7" r="1.2" fill="#0F1828" />
          <circle cx="19.4" cy="14.7" r="1.2" fill="#0F1828" />
        </svg>
      );

    case 'gallery':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-gal" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFD86F" />
              <stop offset="50%" stopColor="#FF7E67" />
              <stop offset="100%" stopColor="#C84B8C" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-gal)" fillOpacity="0.22" stroke="url(#exq-gal)" strokeWidth="1.4" />
          <circle cx="11.5" cy="11.5" r="2.3" fill="#FFE58F" />
          <path d="M6.5 23L12.8 15.5L17.2 20L20.5 16.4L25.5 23H6.5Z" fill="url(#exq-gal)" />
        </svg>
      );

    case 'ytmusic':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-ytm" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF6B7A" />
              <stop offset="100%" stopColor="#D91E36" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-ytm)" fillOpacity="0.2" stroke="url(#exq-ytm)" strokeWidth="1.4" />
          <circle cx="16" cy="16" r="8.5" fill="url(#exq-ytm)" />
          <circle cx="16" cy="16" r="6" stroke="#FFE3E6" strokeOpacity="0.55" strokeWidth="1" />
          <path d="M14 12.6L19.8 16L14 19.4V12.6Z" fill="#FFFFFF" />
        </svg>
      );

    case 'twitch':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-tw" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#C49BFF" />
              <stop offset="100%" stopColor="#7738FF" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-tw)" fillOpacity="0.22" stroke="url(#exq-tw)" strokeWidth="1.4" />
          <path d="M9.5 7.5H23.5V18L19.5 22H15.5L12.5 24.5V22H9.5V7.5Z" fill="url(#exq-tw)" />
          <rect x="14.2" y="11.5" width="2" height="5.2" rx="1" fill="#161124" />
          <rect x="18.6" y="11.5" width="2" height="5.2" rx="1" fill="#161124" />
        </svg>
      );

    case 'health':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-hlth" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF8FB1" />
              <stop offset="100%" stopColor="#E63963" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-hlth)" fillOpacity="0.2" stroke="url(#exq-hlth)" strokeWidth="1.4" />
          <path d="M16 24.2C16 24.2 8 19.2 8 13.4C8 10.7 10.1 8.8 12.6 8.8C14.1 8.8 15.3 9.6 16 10.8C16.7 9.6 17.9 8.8 19.4 8.8C21.9 8.8 24 10.7 24 13.4C24 19.2 16 24.2 16 24.2Z" fill="url(#exq-hlth)" />
          <path d="M10.8 15.5H13.5L15 13L17 18L18.5 15.5H21.2" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'cameras':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-cam" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#5CF2B8" />
              <stop offset="100%" stopColor="#1D8A99" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-cam)" fillOpacity="0.2" stroke="url(#exq-cam)" strokeWidth="1.4" />
          <circle cx="16" cy="16" r="7.5" fill="#121820" stroke="url(#exq-cam)" strokeWidth="2" />
          <circle cx="16" cy="16" r="3.4" fill="url(#exq-cam)" />
          <circle cx="14.5" cy="14.5" r="1.1" fill="#E8FFF7" />
        </svg>
      );

    case 'weather':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-wx" x1="5" y1="5" x2="27" y2="27" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE680" />
              <stop offset="100%" stopColor="#F59E2E" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-wx)" fillOpacity="0.18" stroke="url(#exq-wx)" strokeWidth="1.4" />
          <circle cx="14" cy="13.5" r="5" fill="url(#exq-wx)" />
          <path d="M12.5 22.5H22.2C24 22.5 25.4 21.1 25.4 19.3C25.4 17.6 24.1 16.3 22.5 16.1C21.9 14 20 12.5 17.8 12.5C15.1 12.5 13 14.6 12.8 17.2C11.2 17.4 10 18.7 10 20.2C10 21.5 11.1 22.5 12.5 22.5Z" fill="#E6F2FF" />
        </svg>
      );

    case 'aistudio':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-ais" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#80D8FF" />
              <stop offset="100%" stopColor="#3B6BFF" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-ais)" fillOpacity="0.2" stroke="url(#exq-ais)" strokeWidth="1.4" />
          <rect x="9.5" y="9.5" width="13" height="13" rx="3.2" fill="url(#exq-ais)" />
          <circle cx="16" cy="16" r="2.6" fill="#0E1729" />
        </svg>
      );

    case 'gamemode':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-gm" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE17D" />
              <stop offset="100%" stopColor="#FF5E6C" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-gm)" fillOpacity="0.22" stroke="url(#exq-gm)" strokeWidth="1.4" />
          <path d="M17.5 6.8L9.5 17.2H15.5L14.2 25.2L22.5 14.8H16.5L17.5 6.8Z" fill="url(#exq-gm)" />
        </svg>
      );

    case 'voice':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-vc" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#72F2EB" />
              <stop offset="100%" stopColor="#4B7BFF" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-vc)" fillOpacity="0.2" stroke="url(#exq-vc)" strokeWidth="1.4" />
          <rect x="13" y="8" width="6" height="10" rx="3" fill="url(#exq-vc)" />
          <path d="M10.2 15.5C10.2 18.7 12.8 21.2 16 21.2C19.2 21.2 21.8 18.7 21.8 15.5M16 21.2V24.2" stroke="url(#exq-vc)" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );

    case 'files':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-fl" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFD97D" />
              <stop offset="100%" stopColor="#D6922B" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-fl)" fillOpacity="0.18" stroke="url(#exq-fl)" strokeWidth="1.4" />
          <path d="M7.5 11C7.5 9.8 8.4 9 9.5 9H14L15.8 11H22.5C23.6 11 24.5 11.9 24.5 13V21.5C24.5 22.6 23.6 23.5 22.5 23.5H9.5C8.4 23.5 7.5 22.6 7.5 21.5V11Z" fill="url(#exq-fl)" />
        </svg>
      );

    case 'terminal':
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <rect x="2" y="2" width="28" height="28" rx="8" fill="#171C24" stroke="#52E5A8" strokeWidth="1.4" />
          <path d="M9.5 11.5L14.5 16L9.5 20.5M16.5 20.5H22.5" stroke="#52E5A8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'settings':
    default:
      return (
        <svg width={s} height={s} viewBox="0 0 32 32" fill="none" className={cls} style={style} aria-hidden="true">
          <defs>
            <linearGradient id="exq-set" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E6ECF5" />
              <stop offset="100%" stopColor="#8592A6" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#exq-set)" fillOpacity="0.18" stroke="url(#exq-set)" strokeWidth="1.4" />
          <circle cx="16" cy="16" r="5.5" stroke="url(#exq-set)" strokeWidth="2.6" />
          <circle cx="16" cy="16" r="2" fill="#E0BF7A" />
        </svg>
      );
  }
}

export function binderIconName(binderId: string): ExquisiteIconName {
  if (binderId === 'emulators') return 'emulators';
  if (binderId === 'studio') return 'gaming';
  if (binderId === 'ai') return 'ai';
  if (binderId === 'creator') return 'media';
  if (binderId === 'certs') return 'labs';
  if (binderId === 'samsung-pro') return 'gamemode';
  if (binderId === 'windows') return 'all-apps';
  return 'applist';
}
