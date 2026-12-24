export const supportedLocales = ['en', 'de', 'vi', 'fr', 'es'] as const;
export type SupportedLocale = typeof supportedLocales[number];
export type RulesLocale = 'en' | 'de' | 'vi';

export type LocaleMeta = {
  code: SupportedLocale;
  nativeLabel: string;
  englishLabel: string;
  direction: 'ltr' | 'rtl';
};

export const localeRegistry: Record<SupportedLocale, LocaleMeta> = {
  en: { code: 'en', nativeLabel: 'English', englishLabel: 'English', direction: 'ltr' },
  de: { code: 'de', nativeLabel: 'Deutsch', englishLabel: 'German', direction: 'ltr' },
  vi: { code: 'vi', nativeLabel: 'Tiếng Việt', englishLabel: 'Vietnamese', direction: 'ltr' },
  fr: { code: 'fr', nativeLabel: 'Français', englishLabel: 'French', direction: 'ltr' },
  es: { code: 'es', nativeLabel: 'Español', englishLabel: 'Spanish', direction: 'ltr' },
};

/** Resolves a BCP-47 tag (e.g. `de-AT`, `fr-FR`, `es-MX`, `vi-VN`) to a supported OpenTaverns locale, defaulting to `en`. */
export function resolveLocale(tag: string | null | undefined): SupportedLocale {
  if (!tag) return 'en';
  const base = tag.trim().toLowerCase().split(/[-_]/)[0];
  return (supportedLocales as readonly string[]).includes(base ?? '') ? (base as SupportedLocale) : 'en';
}

/** Falls back locales without per-game interactive UI translations (`fr`, `es`) to `en`. */
export function toRulesLocale(locale: SupportedLocale): RulesLocale {
  return locale === 'de' || locale === 'vi' ? locale : 'en';
}
