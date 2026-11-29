'use client';

import { useSyncExternalStore } from 'react';

const query = '(min-width: 1024px)';
function subscribe(callback: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

// Keep the existing phone interface, including its native system pickers.
export function useDesktopLayout() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}
