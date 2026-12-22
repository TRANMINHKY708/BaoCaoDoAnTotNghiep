import { useCallback, useSyncExternalStore } from 'react';
import { setDomLanguage } from './i18n/domTranslator';

export type Language = 'vi' | 'en';
const STORAGE_KEY = 'mkeai-lang';
const listeners = new Set<() => void>();

const TITLES: Record<Language, string> = {
  vi: 'MK eAI · Phân tích khách hàng',
  en: 'MK eAI · Customer Analytics',
};

function stored(): Language | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === 'en' || value === 'vi' ? value : null;
  } catch {
    return null;
  }
}

export function currentLanguage(): Language {
  return document.documentElement.dataset.lang === 'en' ? 'en' : 'vi';
}

export function applyLanguage(lang: Language, persist = false) {
  document.documentElement.dataset.lang = lang;
  document.documentElement.lang = lang;
  document.title = TITLES[lang];
  if (persist) {
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* the choice still applies for this page view */
    }
  }
  setDomLanguage(lang);
  listeners.forEach((listener) => listener());
}

/** Call once before the first render to apply the saved language (defaults to Vietnamese). */
export function initLanguage() {
  applyLanguage(stored() ?? 'vi');
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLanguage() {
  const lang = useSyncExternalStore(subscribe, currentLanguage, () => 'vi' as Language);
  const toggle = useCallback(
    () => applyLanguage(currentLanguage() === 'en' ? 'vi' : 'en', true),
    [],
  );
  return { lang, toggle };
}
