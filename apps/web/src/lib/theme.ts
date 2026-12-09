import { useEffect, useState } from 'react';

export type ThemePref = 'system' | 'light' | 'dark';

// Keep in sync with the pre-paint script in index.html, which also follows device changes
// while the preference is 'system'.
const KEY = 'crumb-theme';

function read(): ThemePref {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
}

function apply(pref: ThemePref) {
  const isDark =
    pref === 'dark' || (pref === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', isDark ? '#0d0f12' : '#f3f5f7');
}

/** Light / dark / follow the device. Stored on this device only. */
export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(read);
  useEffect(() => {
    apply(pref);
    if (pref === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  }, [pref]);
  return [pref, setPref] as const;
}
