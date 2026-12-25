/** Tema seçimi: tokenları CSS değişkenlerine yazar, tercihi saklar, "sisteme uy" seçeneğini izler. */
import { useSyncExternalStore } from 'react';
import { BASE_TOKENS, THEMES, type Theme, type ThemeId } from './tokens';

export type ThemeChoice = ThemeId | 'system';
const KEY = 'theme';
const listeners = new Set<() => void>();
const dark = window.matchMedia('(prefers-color-scheme: dark)');

export function themeChoice(): ThemeChoice {
  const v = localStorage.getItem(KEY);
  return v && v in THEMES ? (v as ThemeId) : 'system';
}

/** Sisteme uyarken: sistemin açık/koyu tercihine uyan ilk tema. */
function resolve(choice: ThemeChoice): ThemeId {
  if (choice !== 'system') return choice;
  const scheme = dark.matches ? 'dark' : 'light';
  return (Object.entries(THEMES) as [ThemeId, Theme][]).find(([, t]) => t.scheme === scheme)![0];
}

export function applyTheme() {
  const id = resolve(themeChoice());
  const theme: Theme = THEMES[id];
  const root = document.documentElement;
  root.dataset.theme = id;
  root.style.colorScheme = theme.scheme;
  for (const [k, v] of Object.entries({ ...BASE_TOKENS, ...theme.colors })) root.style.setProperty(`--${k}`, v);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.colors.rail);
}

export function setTheme(choice: ThemeChoice) {
  localStorage.setItem(KEY, choice);
  applyTheme();
  listeners.forEach((l) => l());
}

export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), themeChoice);
}

dark.addEventListener('change', applyTheme);
applyTheme();
