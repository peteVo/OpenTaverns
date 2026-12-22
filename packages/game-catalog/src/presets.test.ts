import { describe, expect, it } from 'vitest';
import {
  collectorPresets,
  deepvaultPresets,
  guildforgePresets,
  hearthlandsPresets,
  nightTransitPresets,
  presetVersion,
  werewolfPresets,
  type PresetLocale,
} from './presets';

const locales: PresetLocale[] = ['en', 'de', 'vi', 'fr'];

describe('curated game presets', () => {
  it('tags every preset with presetVersion and EN/DE/VI/FR copy', () => {
    const groups = [werewolfPresets, nightTransitPresets, collectorPresets, deepvaultPresets, guildforgePresets, hearthlandsPresets];
    for (const group of groups) {
      expect(group.length).toBeGreaterThanOrEqual(2);
      const ids = new Set<string>();
      for (const preset of group) {
        expect(preset.version).toBe(presetVersion);
        expect(ids.has(preset.id)).toBe(false);
        ids.add(preset.id);
        for (const loc of locales) {
          expect(preset.labels[loc].length).toBeGreaterThan(0);
          expect(preset.descriptions[loc].length).toBeGreaterThan(0);
        }
      }
    }
  });
});
