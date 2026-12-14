import { useId } from 'react';

/** SocialPro mark: a speech bubble (social) with a rising line (growth) and a spark (AI). */
export function LogoMark({ size = 36, className }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} role="img" aria-label="SocialPro" className={className} style={{ flex: 'none' }}>
      <defs>
    <linearGradient id={`${id}bg`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2A2C31"/><stop offset="1" stopColor="#0F1012"/></linearGradient>
    <linearGradient id={`${id}ch`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FF4A6A"/><stop offset=".6" stopColor="#D2042D"/><stop offset="1" stopColor="#9A0222"/></linearGradient>
  </defs>
  <rect width="64" height="64" rx="18" fill={`url(#${id}bg)`}/>
  <path d="M12 21c0-4.4 3.6-8 8-8h20c4.4 0 8 3.6 8 8v14c0 4.4-3.6 8-8 8H26.5l-8.2 7.2c-.9.8-2.3.1-2.3-1.1V42.4c-2.4-1.4-4-4-4-7z" fill={`url(#${id}ch)`}/>
  <path d="M19.5 34.5l7-7.2 5.2 4.6 8.8-9.4" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
  <path d="M35 22.3h6.2v6.2" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
  <path d="M52 44l1.7 4.3 4.3 1.7-4.3 1.7L52 56l-1.7-4.3-4.3-1.7 4.3-1.7z" fill="#FF4A6A"/>
    </svg>
  );
}
