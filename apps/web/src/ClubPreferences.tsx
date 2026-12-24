import { useEffect, useState } from 'react';
import { catalogueText } from './catalogue-text';
import { toRulesLocale, type SupportedLocale } from './i18n/registry';
import { setSoundEnabled } from './sound';

function read(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function store(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* The preference still applies to this page. */ }
}

export function useClubPreferences(skipStorage = false, initialLocale?: SupportedLocale) {
  const [uiLocale, setUiLocale] = useState<SupportedLocale>(() => {
    if (initialLocale) return initialLocale;
    const saved = skipStorage ? null : read('opentaverns.club.language');
    return saved === 'de' || saved === 'vi' || saved === 'fr' || saved === 'es' ? saved : 'en';
  });
  const [afterHours, setAfterHours] = useState(() => !skipStorage && read('opentaverns.club.theme') === 'after-hours');
  const [sound, setSound] = useState(() => !skipStorage && read('opentaverns.club.sound') === 'on');
  useEffect(() => { setSoundEnabled(sound); }, [sound]);
  return {
    locale: toRulesLocale(uiLocale),
    uiLocale,
    afterHours,
    sound,
    changeLocale(next: SupportedLocale) {
      setUiLocale(next);
      if (!skipStorage) store('opentaverns.club.language', next);
    },
    toggleTheme() {
      setAfterHours(!afterHours);
      if (!skipStorage) store('opentaverns.club.theme', afterHours ? 'daylight' : 'after-hours');
    },
    toggleSound() {
      const next = !sound;
      setSound(next);
      setSoundEnabled(next);
      if (!skipStorage) store('opentaverns.club.sound', next ? 'on' : 'off');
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
  const text = catalogueText[preferences.uiLocale];
  return <>
    <select className="club-language" aria-label={text.language} value={preferences.uiLocale} onChange={event => preferences.changeLocale(event.target.value as SupportedLocale)}>
      <option value="en" lang="en">EN</option><option value="de" lang="de">DE</option><option value="vi" lang="vi">VI</option><option value="fr" lang="fr">FR</option><option value="es" lang="es">ES</option>
    </select>
    <button type="button" className="club-sound" aria-label={text.sound} aria-pressed={preferences.sound} onClick={preferences.toggleSound}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z"/></svg><span>{text.sound}</span>
    </button>
    <button type="button" className="club-theme" aria-label={text.theme} aria-pressed={preferences.afterHours} onClick={preferences.toggleTheme}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 2a8.8 8.8 0 1 0 8.4 12A9.9 9.9 0 0 1 13.5 2Z"/></svg><span>{text.theme}</span>
    </button>
  </>;
}
