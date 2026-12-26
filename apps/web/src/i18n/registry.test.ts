import { describe, expect, it } from 'vitest';
import { archiveText } from '../archive-text';
import { catalogueText } from '../catalogue-text';
import { gameNightText } from '../game-night-text';
import { lobbyText } from '../lobby-text';
import { rulesByLanguage as hearthlandsRules } from '@opentaverns/hearthlands/rules';
import { rulesByLanguage as saigonGridRules } from '@opentaverns/saigon-grid/rules';
import { rulesByLanguage as blackoutRules } from '@opentaverns/blackout/rules';
import { rulesByLanguage as tidecallRules } from '@opentaverns/tidecall/rules';
import { rulesByLanguage as werewolfRules } from '@opentaverns/werewolf/rules';
import { rulesByLanguage as mosaicRules } from '@opentaverns/mosaic/rules';
import { rulesByLanguage as wildwaysRules } from '@opentaverns/wildways/rules';
import { rulesByLanguage as nightTransitRules } from '@opentaverns/night-transit/rules';
import { rulesByLanguage as starloomRules } from '@opentaverns/starloom/rules';
import { rulesByLanguage as clockworkRules } from '@opentaverns/clockwork-couriers/rules';
import { rulesByLanguage as watchtowerRules } from '@opentaverns/watchtower/rules';
import { rulesByLanguage as inkRidgeRules } from '@opentaverns/ink-and-ridge/rules';
import { rulesByLanguage as gildedBidRules } from '@opentaverns/gilded-bid/rules';
import { rulesByLanguage as crownlandsRules } from '@opentaverns/crownlands/rules';
import { rulesByLanguage as telegraphRules } from '@opentaverns/telegraph/rules';
import { rulesByLanguage as railwrightRules } from '@opentaverns/railwright/rules';
import { rulesByLanguage as millbrookRules } from '@opentaverns/millbrook/rules';
import { rulesByLanguage as marketbellRules } from '@opentaverns/marketbell/rules';
import { rulesByLanguage as ironbridgeRules } from '@opentaverns/ironbridge/rules';
import { rulesByLanguage as lanternsRules } from '@opentaverns/lanterns/rules';
import { rulesByLanguage as chaliceRules } from '@opentaverns/chalice/rules';
import { rulesByLanguage as scriptoriumRules } from '@opentaverns/scriptorium/rules';
import { rulesByLanguage as courtyardRules } from '@opentaverns/courtyard/rules';
import { rulesByLanguage as beaconRules } from '@opentaverns/beacon/rules';
import { rulesByLanguage as compassRules } from '@opentaverns/compass/rules';
import { cipherText } from '../cipher-text';
import { text as guildforgeText } from '../guildforge-text';
import { collectorText } from '../collector-text';
import { labyrinthText } from '../labyrinth-text';
import { deepvaultText } from '../deepvault-text';
import { localeRegistry, resolveLocale, supportedLocales } from './registry';
import { frenchRules } from './rules-fr';
import { spanishRules } from './rules-es';

const sortedKeys = (obj: Record<string, unknown>) => Object.keys(obj).sort();

describe('i18n locale registry & key parity', () => {
  it('resolves BCP-47 tags cleanly and registers metadata for all shipped locales', () => {
    expect(resolveLocale('de-AT')).toBe('de');
    expect(resolveLocale('vi_VN')).toBe('vi');
    expect(resolveLocale('fr-FR')).toBe('fr');
    expect(resolveLocale('es-MX')).toBe('es');
    expect(resolveLocale('ja-JP')).toBe('en');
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

  it('provides EN/DE/VI and lazy French & Spanish rulebook parity for all 30 games', () => {
    const rulebooks: [keyof typeof frenchRules, Record<'en' | 'de' | 'vi', { title: string; summary: string; quick: readonly string[]; sections: readonly { id: string }[] }>][] = [
      ['hearthlands', hearthlandsRules], ['saigon-grid', saigonGridRules], ['blackout', blackoutRules],
      ['tidecall', tidecallRules], ['werewolf', werewolfRules], ['mosaic', mosaicRules],
      ['wildways', wildwaysRules], ['night-transit', nightTransitRules], ['starloom', starloomRules],
      ['clockwork-couriers', clockworkRules], ['watchtower', watchtowerRules], ['ink-and-ridge', inkRidgeRules],
      ['gilded-bid', gildedBidRules], ['crownlands', crownlandsRules], ['telegraph', telegraphRules], ['railwright', railwrightRules], ['millbrook', millbrookRules], ['marketbell', marketbellRules], ['ironbridge', ironbridgeRules], ['lanterns', lanternsRules], ['chalice', chaliceRules], ['scriptorium', scriptoriumRules], ['courtyard', courtyardRules], ['beacon', beaconRules], ['compass', compassRules],
    ];
    for (const [id, book] of rulebooks) {
      const enIds = book.en.sections.map(s => s.id);
      for (const code of ['en', 'de', 'vi'] as const) {
        expect(book[code].title.length).toBeGreaterThan(0);
        expect(book[code].summary.length).toBeGreaterThan(0);
        expect(book[code].quick.length).toBeGreaterThan(0);
        expect(book[code].sections.map(s => s.id)).toEqual(enIds);
      }
      const frBook = frenchRules[id];
      expect(frBook, `Missing French rulebook for ${id}`).toBeDefined();
      expect(frBook.sections.map(s => s.id)).toEqual(enIds);
      const esBook = spanishRules[id];
      expect(esBook, `Missing Spanish rulebook for ${id}`).toBeDefined();
      expect(esBook.sections.map(s => s.id)).toEqual(enIds);
    }
    for (const id of ['cipher', 'guildforge', 'collector', 'labyrinth', 'deepvault'] as const) {
      expect(frenchRules[id].title.length).toBeGreaterThan(0);
      expect(frenchRules[id].sections.length).toBeGreaterThan(0);
      expect(spanishRules[id].title.length).toBeGreaterThan(0);
      expect(spanishRules[id].sections.length).toBeGreaterThan(0);
    }
    for (const textBundle of [cipherText, guildforgeText, collectorText, labyrinthText, deepvaultText]) {
      for (const code of ['en', 'de', 'vi'] as const) {
        expect(Object.keys(textBundle[code]).length).toBeGreaterThan(0);
      }
    }
  });
});
