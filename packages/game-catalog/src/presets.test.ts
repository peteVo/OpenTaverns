import { describe, expect, it } from 'vitest';
import { nightTransitPresets, presetVersion, werewolfPresets } from './presets';

describe('curated house-rule presets', () => {
  it('tags every preset with version 1, unique IDs, and EN/DE/VI copy', () => {
    const wwIds = new Set(werewolfPresets.map(p => p.id));
    expect(wwIds.size).toBe(werewolfPresets.length);
    for (const p of werewolfPresets) {
      expect(p.version).toBe(presetVersion);
      expect(p.labels.en && p.labels.de && p.labels.vi).toBeTruthy();
      expect(p.descriptions.en && p.descriptions.de && p.descriptions.vi).toBeTruthy();
      expect(p.settings.nightSeconds).toBeGreaterThanOrEqual(10);
      expect(p.settings.discussionSeconds).toBeLessThanOrEqual(3600);
    }

    const ntIds = new Set(nightTransitPresets.map(p => p.id));
    expect(ntIds.size).toBe(nightTransitPresets.length);
    for (const p of nightTransitPresets) {
      expect(p.version).toBe(presetVersion);
      expect(p.labels.en && p.labels.de && p.labels.vi).toBeTruthy();
      expect(p.settings.shadowSeat).toBeGreaterThanOrEqual(0);
    }
  });
});
