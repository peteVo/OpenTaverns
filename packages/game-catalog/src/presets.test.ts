import { describe, expect, it } from 'vitest';
import {
  collectorPresets,
  deepvaultPresets,
  expandedPresets,
  guildforgePresets,
  hearthlandsPresets,
  nightTransitPresets,
  presetsForGame,
  presetVersion,
  werewolfPresets,
  type PresetLocale,
} from './presets';

const locales: PresetLocale[] = ['en', 'de', 'vi', 'fr', 'es'];

describe('curated game presets', () => {
  it('tags every preset with presetVersion and EN/DE/VI/FR/ES copy', () => {
    const groups = [
      werewolfPresets, nightTransitPresets, collectorPresets, deepvaultPresets,
      guildforgePresets, hearthlandsPresets, ...Object.values(expandedPresets),
    ];
    expect(Object.keys(expandedPresets).length).toBeGreaterThanOrEqual(10);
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

  it('looks up presets via presetsForGame', () => {
    expect(presetsForGame('collector').length).toBe(2);
    expect(presetsForGame('lanterns').length).toBe(2);
    expect(presetsForGame('werewolf').length).toBe(3);
    expect(presetsForGame('unknown-game')).toEqual([]);
  });
});
