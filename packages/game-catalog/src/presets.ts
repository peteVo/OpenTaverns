export const presetVersion = 1 as const;

export type PresetLocale = 'en' | 'de' | 'vi' | 'fr' | 'es';

export type WerewolfPresetId = 'classic-village' | 'fast-powers' | 'council-sheriff';
export type NightTransitPresetId = 'guided-chase' | 'noir-expert';
export type CollectorPresetId = 'gallery-quick' | 'curators-hall';
export type DeepvaultPresetId = 'shallow-delve' | 'iron-expedition';
export type GuildforgePresetId = 'apprentice-bench' | 'master-market';
export type HearthlandsPresetId = 'frontier-evening' | 'swift-charter';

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

export type PacingPresetSettings = {
  pacing: 'RELAXED' | 'STANDARD' | 'FAST';
  recommendedRounds?: number;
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
    labels: { en: 'Classic Village', de: 'Klassisches Dorf', vi: 'Làng cổ điển', fr: 'Village classique', es: 'Aldea clásica' },
    descriptions: {
      en: 'Basic roles, standard pacing, death reveals on.',
      de: 'Grundrollen, normales Tempo, Rollen bei Tod zeigen.',
      vi: 'Vai cơ bản, nhịp vừa, công bố vai khi bị loại.',
      fr: 'Rôles de base, rythme standard, révélation des éliminés.',
      es: 'Roles básicos, ritmo normal, revela eliminados.',
    },
    settings: { ruleset: 'CLASSIC', preset: 'BASIC', sheriff: false, pacing: 'STANDARD', nightSeconds: 60, discussionSeconds: 180, revealDeaths: true },
  },
  {
    version: presetVersion,
    id: 'fast-powers',
    labels: { en: 'Fast Powers', de: 'Schnelle Sonderrollen', vi: 'Nhịp nhanh đặc biệt', fr: 'Pouvoirs rapides', es: 'Poderes rápidos' },
    descriptions: {
      en: 'Extra roles, 30s nights, crisp 90s discussions.',
      de: 'Zusatzrollen, 30s Nächte, knackige 90s Diskussion.',
      vi: 'Thêm vai đặc biệt, đêm 30 giây, thảo luận 90 giây.',
      fr: 'Rôles spéciaux, nuits de 30s, débats de 90s.',
      es: 'Roles extra, noches de 30s y debate de 90s.',
    },
    settings: { ruleset: 'CLASSIC_PLUS', preset: 'POWERS', sheriff: false, pacing: 'FAST', nightSeconds: 30, discussionSeconds: 90, revealDeaths: true },
  },
  {
    version: presetVersion,
    id: 'council-sheriff',
    labels: { en: 'Council & Sheriff', de: 'Rat & Hauptmann', vi: 'Hội đồng & Cảnh trưởng', fr: 'Conseil et Shérif', es: 'Consejo y Alguacil' },
    descriptions: {
      en: 'Classic Plus with elected Sheriff and hidden deaths.',
      de: 'Classic Plus mit gewähltem Hauptmann, verdeckte Tote.',
      vi: 'Classic Plus có Cảnh trưởng và ẩn vai khi mất.',
      fr: 'Classique Plus avec Shérif élu et rôles cachés.',
      es: 'Clásico Plus con alguacil elegido y roles ocultos.',
    },
    settings: { ruleset: 'CLASSIC_PLUS', preset: 'POWERS', sheriff: true, pacing: 'RELAXED', nightSeconds: 75, discussionSeconds: 240, revealDeaths: false },
  },
];

export const nightTransitPresets: readonly CuratedPreset<NightTransitPresetId, NightTransitPresetSettings>[] = [
  {
    version: presetVersion,
    id: 'guided-chase',
    labels: { en: 'Guided Chase', de: 'Begleitete Jagd', vi: 'Truy đuổi gợi ý', fr: 'Poursuite guidée', es: 'Persecución guiada' },
    descriptions: {
      en: 'Route assistance enabled for first-time investigators.',
      de: 'Mit Routenhilfe für neue Ermittler.',
      vi: 'Bật gợi ý tuyến đường cho người mới chơi.',
      fr: 'Aide de trajet activée pour les débutants.',
      es: 'Ayuda de rutas activada para principiantes.',
    },
    settings: { shadowSeat: 0, assistance: true },
  },
  {
    version: presetVersion,
    id: 'noir-expert',
    labels: { en: 'Noir Expert', de: 'Noir-Experte', vi: 'Thám tử kỳ cựu', fr: 'Expert noir', es: 'Experto noir' },
    descriptions: {
      en: 'Pure deduction with no route assistance overlays.',
      de: 'Reine Deduktion ohne Routenhilfe.',
      vi: 'Tự suy luận hoàn toàn, không gợi ý đường đi.',
      fr: 'Déduction pure sans aide d’itinéraire.',
      es: 'Deducción pura sin ayudas de ruta.',
    },
    settings: { shadowSeat: 0, assistance: false },
  },
];

export const collectorPresets: readonly CuratedPreset<CollectorPresetId, PacingPresetSettings>[] = [
  {
    version: presetVersion,
    id: 'gallery-quick',
    labels: { en: 'Quick Gallery', de: 'Kurze Galerie', vi: 'Phòng tranh nhanh', fr: 'Galerie rapide', es: 'Galería rápida' },
    descriptions: {
      en: 'Brisk draft cadence for casual 15-minute sets.',
      de: 'Flottes Tempo für lockere 15-Minuten-Runden.',
      vi: 'Nhịp nhanh gọn cho ván 15 phút.',
      fr: 'Rythme vif pour des parties de 15 minutes.',
      es: 'Ritmo ágil para partidas de 15 minutos.',
    },
    settings: { pacing: 'FAST', recommendedRounds: 8 },
  },
  {
    version: presetVersion,
    id: 'curators-hall',
    labels: { en: 'Curator’s Hall', de: 'Kuratorenhalle', vi: 'Đại sảnh giám tuyển', fr: 'Salle du conservateur', es: 'Sala del curador' },
    descriptions: {
      en: 'Full 10-round exhibition with relaxed planning.',
      de: 'Volle 10-Runden-Ausstellung mit entspannter Planung.',
      vi: 'Trọn 10 vòng trưng bày thong thả.',
      fr: 'Exposition complète en 10 manches.',
      es: 'Exposición completa de 10 rondas.',
    },
    settings: { pacing: 'RELAXED', recommendedRounds: 10 },
  },
];

export const deepvaultPresets: readonly CuratedPreset<DeepvaultPresetId, PacingPresetSettings>[] = [
  {
    version: presetVersion,
    id: 'shallow-delve',
    labels: { en: 'Shallow Delve', de: 'Kurzer Abstieg', vi: 'Thám hiểm ngắn', fr: 'Descente rapide', es: 'Descenso corto' },
    descriptions: {
      en: 'Snappy 3-expedition warm-up for new crews.',
      de: 'Knackiges Aufwärmen über 3 Expeditionen.',
      vi: 'Khởi động nhanh 3 chuyến thám hiểm.',
      fr: 'Mise en jambe rapide en 3 expéditions.',
      es: 'Calentamiento ágil de 3 expediciones.',
    },
    settings: { pacing: 'FAST', recommendedRounds: 3 },
  },
  {
    version: presetVersion,
    id: 'iron-expedition',
    labels: { en: 'Iron Expedition', de: 'Eiserne Expedition', vi: 'Hành trình sắt', fr: 'Expédition de fer', es: 'Expedición de hierro' },
    descriptions: {
      en: 'Full 5-expedition descent with standard timers.',
      de: 'Alle 5 Expeditionen mit Standardzeit.',
      vi: 'Đủ 5 chuyến thám hiểm tiêu chuẩn.',
      fr: 'Descente complète en 5 expéditions.',
      es: 'Descenso completo de 5 expediciones.',
    },
    settings: { pacing: 'STANDARD', recommendedRounds: 5 },
  },
];

export const guildforgePresets: readonly CuratedPreset<GuildforgePresetId, PacingPresetSettings>[] = [
  {
    version: presetVersion,
    id: 'apprentice-bench',
    labels: { en: 'Apprentice Bench', de: 'Gesellenbank', vi: 'Bàn học việc', fr: 'Établi d’apprenti', es: 'Banco de aprendiz' },
    descriptions: {
      en: 'Relaxed pacing for first-time deckbuilders.',
      de: 'Entspanntes Tempo für neue Werkstätten.',
      vi: 'Nhịp thong thả cho người mới xây bộ bài.',
      fr: 'Rythme détendu pour découvrir la forge.',
      es: 'Ritmo tranquilo para empezar a forjar.',
    },
    settings: { pacing: 'RELAXED' },
  },
  {
    version: presetVersion,
    id: 'master-market',
    labels: { en: 'Master Market', de: 'Meistermarkt', vi: 'Chợ bậc thầy', fr: 'Marché des maîtres', es: 'Mercado maestro' },
    descriptions: {
      en: 'Tighter cadence for experienced artisans.',
      de: 'Zügiges Tempo für geübte Handwerker.',
      vi: 'Nhịp chặt chẽ cho nghệ nhân quen tay.',
      fr: 'Cadence soutenue pour artisans aguerris.',
      es: 'Cadencia rápida para artesanos expertos.',
    },
    settings: { pacing: 'FAST' },
  },
];

export const hearthlandsPresets: readonly CuratedPreset<HearthlandsPresetId, PacingPresetSettings>[] = [
  {
    version: presetVersion,
    id: 'frontier-evening',
    labels: { en: 'Frontier Evening', de: 'Grenzland-Abend', vi: 'Đêm biên viễn', fr: 'Soirée frontière', es: 'Tarde fronteriza' },
    descriptions: {
      en: 'Relaxed negotiation and full chronicle pacing.',
      de: 'Entspanntes Handeln und ruhige Runden.',
      vi: 'Thoải mái thương lượng và phát triển dài hơi.',
      fr: 'Négociation tranquille et rythme posé.',
      es: 'Negociación pausada y crónica completa.',
    },
    settings: { pacing: 'RELAXED' },
  },
  {
    version: presetVersion,
    id: 'swift-charter',
    labels: { en: 'Swift Charter', de: 'Eil-Urkunde', vi: 'Hiến chương tốc độ', fr: 'Charte rapide', es: 'Carta rápida' },
    descriptions: {
      en: 'Fast turns suited for multi-game Game Nights.',
      de: 'Schnelle Züge für lange Spieleabende.',
      vi: 'Lượt nhanh phù hợp chuỗi Đêm trò chơi.',
      fr: 'Tours rapides adaptés aux soirées multi-jeux.',
      es: 'Turnos rápidos para noches de varios juegos.',
    },
    settings: { pacing: 'FAST' },
  },
];
