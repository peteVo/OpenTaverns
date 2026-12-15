import { useState } from 'react';
import { catalogueText } from './catalogue-text';
import type { RulesLocale } from './Rules';

function read(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function store(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* The preference still applies to this page. */ }
}

export function useClubPreferences(skipStorage = false, initialLocale?: RulesLocale) {
  const [locale, setLocale] = useState<RulesLocale>(() => {
    if (initialLocale) return initialLocale;
    const saved = skipStorage ? null : read('opentaverns.club.language');
    return saved === 'de' || saved === 'vi' ? saved : 'en';
  });
  const [afterHours, setAfterHours] = useState(() => !skipStorage && read('opentaverns.club.theme') === 'after-hours');
  return {
    locale,
    afterHours,
    changeLocale(next: RulesLocale) {
      setLocale(next);
      if (!skipStorage) store('opentaverns.club.language', next);
    },
    toggleTheme() {
      setAfterHours(!afterHours);
      if (!skipStorage) store('opentaverns.club.theme', afterHours ? 'daylight' : 'after-hours');
    },
  };
}

export type ClubPreferences = ReturnType<typeof useClubPreferences>;

export function ClubWordmark() {
  return <a className="club-wordmark" href="/" aria-label="OpenTaverns">
    <svg viewBox="0 0 42 38" aria-hidden="true"><path fill="currentColor" d="M16 1h16v16H16zM1 22h16v16H1zM25 22h16v16H25z"/><circle cx="24" cy="9" r="3"/><circle cx="9" cy="30" r="3"/><circle cx="33" cy="30" r="3"/></svg>
    <span>OpenTaverns</span>
  </a>;
}

export function ClubPreferenceControls({ preferences }: { preferences: ClubPreferences }) {
  const text = catalogueText[preferences.locale];
  return <>
    <select className="club-language" aria-label={text.language} value={preferences.locale} onChange={event => preferences.changeLocale(event.target.value as RulesLocale)}>
      <option value="en" lang="en">EN</option><option value="de" lang="de">DE</option><option value="vi" lang="vi">VI</option>
    </select>
    <button type="button" className="club-theme" aria-label={text.theme} aria-pressed={preferences.afterHours} onClick={preferences.toggleTheme}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 2a8.8 8.8 0 1 0 8.4 12A9.9 9.9 0 0 1 13.5 2Z"/></svg><span>{text.theme}</span>
    </button>
  </>;
}
