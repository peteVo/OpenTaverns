export const presetVersion = 1 as const;

export type PresetLocale = 'en' | 'de' | 'vi';

export type WerewolfPresetId = 'classic-village' | 'fast-powers' | 'council-sheriff';
export type NightTransitPresetId = 'guided-chase' | 'noir-expert';

export type WerewolfPresetSettings = {
  ruleset: 'CLASSIC' | 'CLASSIC_PLUS';
  preset: 'BASIC' | 'POWERS';
  sheriff: boolean;
  pacing: 'RELAXED' | 'STANDARD' | 'FAST';
  nightSeconds: number;
  discussionSeconds: number;
  revealDeaths: boolean;
};

export type NightTransitPresetSettings = {
  shadowSeat: number;
  assistance: boolean;
};

export type CuratedPreset<Id extends string, Settings> = {
  version: typeof presetVersion;
  id: Id;
  labels: Record<PresetLocale, string>;
  descriptions: Record<PresetLocale, string>;
  settings: Settings;
};

export const werewolfPresets: readonly CuratedPreset<WerewolfPresetId, WerewolfPresetSettings>[] = [
  {
    version: presetVersion,
    id: 'classic-village',
    labels: { en: 'Classic Village', de: 'Klassisches Dorf', vi: 'Làng cổ điển' },
    descriptions: {
      en: 'Basic roles, standard pacing, death reveals on.',
      de: 'Grundrollen, normales Tempo, Rollen bei Tod zeigen.',
      vi: 'Vai cơ bản, nhịp vừa, công bố vai khi bị loại.',
    },
    settings: { ruleset: 'CLASSIC', preset: 'BASIC', sheriff: false, pacing: 'STANDARD', nightSeconds: 60, discussionSeconds: 180, revealDeaths: true },
  },
  {
    version: presetVersion,
    id: 'fast-powers',
    labels: { en: 'Fast Powers', de: 'Schnelle Sonderrollen', vi: 'Nhịp nhanh đặc biệt' },
    descriptions: {
      en: 'Extra roles, 30s nights, crisp 90s discussions.',
      de: 'Zusatzrollen, 30s Nächte, knackige 90s Diskussion.',
      vi: 'Thêm vai đặc biệt, đêm 30 giây, thảo luận 90 giây.',
    },
    settings: { ruleset: 'CLASSIC_PLUS', preset: 'POWERS', sheriff: false, pacing: 'FAST', nightSeconds: 30, discussionSeconds: 90, revealDeaths: true },
  },
  {
    version: presetVersion,
    id: 'council-sheriff',
    labels: { en: 'Council & Sheriff', de: 'Rat & Hauptmann', vi: 'Hội đồng & Cảnh trưởng' },
    descriptions: {
      en: 'Classic Plus with elected Sheriff and hidden deaths.',
      de: 'Classic Plus mit gewähltem Hauptmann, verdeckte Tote.',
      vi: 'Classic Plus có Cảnh trưởng và ẩn vai khi mất.',
    },
    settings: { ruleset: 'CLASSIC_PLUS', preset: 'POWERS', sheriff: true, pacing: 'RELAXED', nightSeconds: 75, discussionSeconds: 240, revealDeaths: false },
  },
];

export const nightTransitPresets: readonly CuratedPreset<NightTransitPresetId, NightTransitPresetSettings>[] = [
  {
    version: presetVersion,
    id: 'guided-chase',
    labels: { en: 'Guided Chase', de: 'Begleitete Jagd', vi: 'Truy đuổi gợi ý' },
    descriptions: {
      en: 'Route assistance enabled for first-time investigators.',
      de: 'Mit Routenhilfe für neue Ermittler.',
      vi: 'Bật gợi ý tuyến đường cho người mới chơi.',
    },
    settings: { shadowSeat: 0, assistance: true },
  },
  {
    version: presetVersion,
    id: 'noir-expert',
    labels: { en: 'Noir Expert', de: 'Noir-Experte', vi: 'Thám tử kỳ cựu' },
    descriptions: {
      en: 'Pure deduction with no route assistance overlays.',
      de: 'Reine Deduktion ohne Routenhilfe.',
      vi: 'Tự suy luận hoàn toàn, không gợi ý đường đi.',
    },
    settings: { shadowSeat: 0, assistance: false },
  },
];
