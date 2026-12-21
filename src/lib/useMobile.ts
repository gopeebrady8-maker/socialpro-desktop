import { useEffect, useState } from 'react';

/** Phone-sized screen (the web app on a phone). The desktop app never gets this narrow. */
const Q = '(max-width: 820px)';
export function useMobile() {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(Q).matches);
  useEffect(() => {
    const mq = window.matchMedia(Q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return m;
}
