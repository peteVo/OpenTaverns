import { describe, expect, it } from 'vitest';
import { archiveText } from '../archive-text';
import { catalogueText } from '../catalogue-text';
import { gameNightText } from '../game-night-text';
import { lobbyText } from '../lobby-text';
import { localeRegistry, resolveLocale, supportedLocales } from './registry';

const sortedKeys = (obj: Record<string, unknown>) => Object.keys(obj).sort();

describe('i18n locale registry & key parity', () => {
  it('resolves BCP-47 tags cleanly and registers metadata for all shipped locales', () => {
    expect(resolveLocale('de-AT')).toBe('de');
    expect(resolveLocale('vi_VN')).toBe('vi');
    expect(resolveLocale('fr-FR')).toBe('en');
    expect(resolveLocale(null)).toBe('en');
    for (const code of supportedLocales) {
      expect(localeRegistry[code].code).toBe(code);
      expect(localeRegistry[code].nativeLabel.length).toBeGreaterThan(0);
    }
  });

  it('maintains identical top-level translation keys across EN/DE/VI shared club bundles', () => {
    for (const bundle of [catalogueText, archiveText, lobbyText, gameNightText]) {
      const enKeys = sortedKeys(bundle.en as Record<string, unknown>);
      for (const code of supportedLocales) {
        expect(sortedKeys(bundle[code] as Record<string, unknown>)).toEqual(enKeys);
      }
    }
  });
});
