import type { JSX } from 'solid-js';

const S = (props: { children: JSX.Element; size?: number; viewBox?: string }) => (
  <svg
    width={props.size ?? 16}
    height={props.size ?? 16}
    viewBox={props.viewBox ?? '0 0 24 24'}
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    {props.children}
  </svg>
);

export type IconName =
  | 'cursor'
  | 'trend'
  | 'channel'
  | 'pitchfork'
  | 'fib'
  | 'gann'
  | 'pattern'
  | 'elliott'
  | 'forecast'
  | 'brush'
  | 'note'
  | 'cycle'
  | 'volume'
  | 'undo'
  | 'redo'
  | 'trash'
  | 'search'
  | 'settings'
  | 'plus'
  | 'close'
  | 'chevron'
  | 'code'
  | 'indicator'
  | 'magnet'
  | 'eye'
  | 'eyeOff'
  | 'sun'
  | 'moon'
  | 'wifi'
  | 'check'
  | 'lock'
  | 'fit'
  | 'list'
  | 'objects';

export function Icon(props: { name: IconName; size?: number }) {
  const n = props.size ?? 16;
  switch (props.name) {
    case 'cursor':
      return (
        <S size={n}>
          <path d="M5 3l14 8-6 1.5L10 19z" />
        </S>
      );
    case 'trend':
      return (
        <S size={n}>
          <path d="M4 17L10 10l4 4 6-8" />
          <circle cx="4" cy="17" r="1.6" />
          <circle cx="20" cy="6" r="1.6" />
        </S>
      );
    case 'channel':
      return (
        <S size={n}>
          <path d="M3 16l7-8" />
          <path d="M9 20l7-8" />
          <path d="M3 16h6M16 12h5" />
        </S>
      );
    case 'pitchfork':
      return (
        <S size={n}>
          <path d="M4 20L12 4l8 16" />
          <path d="M12 4v16" />
        </S>
      );
    case 'fib':
      return (
        <S size={n}>
          <path d="M4 5h16M4 9h16M4 13h16M4 17h16M4 21h16" stroke-dasharray="2 3" />
        </S>
      );
    case 'gann':
      return (
        <S size={n}>
          <path d="M4 4h16v16H4z" />
          <path d="M4 20L20 4M4 12h16M12 4v16" />
        </S>
      );
    case 'pattern':
      return (
        <S size={n}>
          <path d="M3 18l5-7 4 4 4-8 5 5" />
        </S>
      );
    case 'elliott':
      return (
        <S size={n}>
          <path d="M3 19c3 0 4-11 7-11s4 8 7 8 3-5 4-9" />
        </S>
      );
    case 'forecast':
      return (
        <S size={n}>
          <path d="M4 8v8M20 8v8" />
          <path d="M4 12h16" stroke-dasharray="3 2" />
          <path d="M12 8v8" />
        </S>
      );
    case 'brush':
      return (
        <S size={n}>
          <path d="M4 20c3 0 4-2 4-5l9-9 3 3-9 9c-1 3-3 4-7 2z" />
        </S>
      );
    case 'note':
      return (
        <S size={n}>
          <path d="M4 5h16v10l-4 4H4z" />
          <path d="M16 19v-4h4" />
        </S>
      );
    case 'cycle':
      return (
        <S size={n}>
          <path d="M4 12a8 8 0 0114-5.3M20 12a8 8 0 01-14 5.3" />
          <path d="M18 3v4h-4M6 21v-4h4" />
        </S>
      );
    case 'volume':
      return (
        <S size={n}>
          <path d="M4 20V10M9 20V6M14 20v-7M19 20V9" />
        </S>
      );
    case 'undo':
      return (
        <S size={n}>
          <path d="M9 7L4 12l5 5" />
          <path d="M4 12h9a6 6 0 010 12h-1" transform="translate(0,-4)" />
        </S>
      );
    case 'redo':
      return (
        <S size={n}>
          <path d="M15 7l5 5-5 5" />
          <path d="M20 12h-9a6 6 0 000 12h1" transform="translate(0,-4)" />
        </S>
      );
    case 'trash':
      return (
        <S size={n}>
          <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
        </S>
      );
    case 'search':
      return (
        <S size={n}>
          <circle cx="11" cy="11" r="6" />
          <path d="M16 16l4 4" />
        </S>
      );
    case 'settings':
      return (
        <S size={n}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" />
        </S>
      );
    case 'plus':
      return (
        <S size={n}>
          <path d="M12 5v14M5 12h14" />
        </S>
      );
    case 'close':
      return (
        <S size={n}>
          <path d="M6 6l12 12M18 6L6 18" />
        </S>
      );
    case 'chevron':
      return (
        <S size={n}>
          <path d="M8 10l4 4 4-4" />
        </S>
      );
    case 'code':
      return (
        <S size={n}>
          <path d="M9 8l-4 4 4 4M15 8l4 4-4 4" />
        </S>
      );
    case 'indicator':
      return (
        <S size={n}>
          <path d="M3 16c3 0 4-9 7-9s3 6 5 6 3-4 6-4" />
          <path d="M3 20h18" stroke-dasharray="2 3" />
        </S>
      );
    case 'magnet':
      return (
        <S size={n}>
          <path d="M6 4v8a6 6 0 0012 0V4" />
          <path d="M6 8h4M14 8h4" />
        </S>
      );
    case 'eye':
      return (
        <S size={n}>
          <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6z" />
          <circle cx="12" cy="12" r="2.6" />
        </S>
      );
    case 'eyeOff':
      return (
        <S size={n}>
          <path d="M3 3l18 18" />
          <path d="M10.6 6.2A9.7 9.7 0 0112 6c6.4 0 10 6 10 6a17 17 0 01-3 3.6M6.3 7.8A17 17 0 002 12s3.6 6 10 6c1 0 1.9-.1 2.7-.4" />
        </S>
      );
    case 'sun':
      return (
        <S size={n}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
        </S>
      );
    case 'moon':
      return (
        <S size={n}>
          <path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z" />
        </S>
      );
    case 'wifi':
      return (
        <S size={n}>
          <path d="M2 8.5a16 16 0 0120 0M5.5 12.5a11 11 0 0113 0M9 16.5a6 6 0 016 0" />
          <circle cx="12" cy="20" r="1" fill="currentColor" stroke="none" />
        </S>
      );
    case 'check':
      return (
        <S size={n}>
          <path d="M4 12.5l5 5L20 6.5" />
        </S>
      );
    case 'lock':
      return (
        <S size={n}>
          <rect x="5" y="10" width="14" height="10" rx="2" />
          <path d="M8 10V7a4 4 0 018 0v3" />
        </S>
      );
    case 'fit':
      return (
        <S size={n}>
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        </S>
      );
    case 'list':
      return (
        <S size={n}>
          <path d="M8 6h12M8 12h12M8 18h12" />
          <circle cx="4" cy="6" r="1.2" />
          <circle cx="4" cy="12" r="1.2" />
          <circle cx="4" cy="18" r="1.2" />
        </S>
      );
    case 'objects':
      return (
        <S size={n}>
          <path d="M4 18l5-6 4 3 7-9" />
          <circle cx="4" cy="18" r="1.4" />
          <circle cx="20" cy="6" r="1.4" />
        </S>
      );
    default:
      return <S size={n}><circle cx="12" cy="12" r="7" /></S>;
  }
}
