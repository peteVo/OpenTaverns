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

export type ExpandedPresetGameId =
  | 'watchtower' | 'ink-and-ridge' | 'gilded-bid' | 'crownlands' | 'telegraph'
  | 'railwright' | 'millbrook' | 'marketbell' | 'ironbridge' | 'lanterns' | 'chalice' | 'scriptorium' | 'courtyard' | 'beacon' | 'compass';

const makePair = (
  id: string,
  quickLabels: Record<PresetLocale, string>,
  quickDesc: Record<PresetLocale, string>,
  fullLabels: Record<PresetLocale, string>,
  fullDesc: Record<PresetLocale, string>,
  rounds?: [number, number],
): readonly CuratedPreset<string, PacingPresetSettings>[] => [
  { version: presetVersion, id: `${id}-quick`, labels: quickLabels, descriptions: quickDesc, settings: { pacing: 'FAST', ...(rounds ? { recommendedRounds: rounds[0] } : {}) } },
  { version: presetVersion, id: `${id}-full`, labels: fullLabels, descriptions: fullDesc, settings: { pacing: 'STANDARD', ...(rounds ? { recommendedRounds: rounds[1] } : {}) } },
];

export const expandedPresets: Record<ExpandedPresetGameId, readonly CuratedPreset<string, PacingPresetSettings>[]> = {
  watchtower: makePair('watchtower',
    { en: 'Night Squall', de: 'Nachtböe', vi: 'Đêm gió dữ', fr: 'Grain nocturne', es: 'Turbonada' },
    { en: 'Snappy 6-watch defense warm-up.', de: 'Flotte Verteidigung über 6 Wachen.', vi: 'Phòng thủ nhanh 6 ca trực.', fr: 'Défense vive en 6 veilles.', es: 'Defensa ágil de 6 guardias.' },
    { en: 'Full Siege', de: 'Volle Belagerung', vi: 'Trọn đêm vây hãm', fr: 'Siège complet', es: 'Asedio completo' },
    { en: 'Standard 8-watch cooperative stand.', de: 'Volle kooperative 8-Wachen-Runde.', vi: 'Đủ 8 ca trực phối hợp.', fr: 'Défense complète en 8 veilles.', es: 'Defensa cooperativa de 8 guardias.' },
    [6, 8],
  ),
  'ink-and-ridge': makePair('ink-ridge',
    { en: 'Field Sketch', de: 'Feldskizze', vi: 'Phác thảo nhanh', fr: 'Croquis rapide', es: 'Boceto rápido' },
    { en: 'Quick 6-round survey card sprint.', de: 'Schnelle Kartierung in 6 Runden.', vi: 'Khảo sát nhanh 6 vòng.', fr: 'Relevé rapide en 6 manches.', es: 'Mapa ágil de 6 rondas.' },
    { en: 'Grand Atlas', de: 'Großer Atlas', vi: 'Đại bản đồ', fr: 'Grand atlas', es: 'Gran atlas' },
    { en: 'Standard 8-round full survey grid.', de: 'Komplette 8-Runden-Kartierung.', vi: 'Đủ 8 vòng vẽ bản đồ.', fr: 'Carte complète en 8 manches.', es: 'Cuadrícula completa de 8 rondas.' },
    [6, 8],
  ),
  'gilded-bid': makePair('gilded-bid',
    { en: 'Parlor Sale', de: 'Salonauktion', vi: 'Phiên đấu gọn', fr: 'Vente de salon', es: 'Venta de salón' },
    { en: 'Fast sealed-bid tension for large groups.', de: 'Schnelle verdeckte Gebote.', vi: 'Đấu giá kín nhịp nhanh.', fr: 'Enchères scellées rapides.', es: 'Pujas cerradas ágiles.' },
    { en: 'Estate Auction', de: 'Nachlassauktion', vi: 'Phiên đấu di sản', fr: 'Grande vente', es: 'Gran subasta' },
    { en: 'Full 6-lot valuation showdown.', de: 'Volle 6-Lose-Auktion.', vi: 'Đủ 6 lô cổ vật.', fr: 'Vente complète de 6 lots.', es: 'Subasta completa de 6 lotes.' },
    [4, 6],
  ),
  crownlands: makePair('crownlands',
    { en: 'Skirmish', de: 'Scharmützel', vi: 'Giao tranh gọn', fr: 'Escarmouche', es: 'Escaramuza' },
    { en: 'Fast command turns for 2–5 rulers.', de: 'Schnelle Befehlszüge für 2–5.', vi: 'Lượt ra lệnh nhanh cho 2–5 người.', fr: 'Ordres rapides à 2–5.', es: 'Órdenes rápidas de 2–5.' },
    { en: 'Royal Decree', de: 'Königlicher Erlass', vi: 'Chiếu chỉ hoàng gia', fr: 'Décret royal', es: 'Decreto real' },
    { en: 'Full 4-round area-majority campaign.', de: 'Volle 4-Runden-Kampagne.', vi: 'Đủ 4 vòng tranh đa số.', fr: 'Campagne complète de 4 manches.', es: 'Campaña completa de 4 rondas.' },
    [2, 4],
  ),
  telegraph: makePair('telegraph',
    { en: 'Express Wire', de: 'Eiltelegramm', vi: 'Điện tín tốc độ', fr: 'Fil express', es: 'Cable exprés' },
    { en: 'Quick 8-round signal pattern race.', de: 'Flottes Musterrennen über 8 Runden.', vi: 'Đua mẫu tín hiệu 8 vòng.', fr: 'Course rapide en 8 manches.', es: 'Carrera de patrones de 8 rondas.' },
    { en: 'Night Relay', de: 'Nachtrelais', vi: 'Trạm đêm đầy đủ', fr: 'Relais nocturne', es: 'Relé nocturno' },
    { en: 'Full 12-round pattern showdown.', de: 'Volle 12-Runden-Partie.', vi: 'Đủ 12 vòng ghép mẫu.', fr: 'Partie complète en 12 manches.', es: 'Partida completa de 12 rondas.' },
    [8, 12],
  ),
  railwright: makePair('railwright',
    { en: 'Branch Line', de: 'Nebenbahn', vi: 'Tuyến nhánh gọn', fr: 'Ligne locale', es: 'Ramal corto' },
    { en: 'Fast contract sprint across 10 cities.', de: 'Schneller Ausbau über 10 Städte.', vi: 'Chạy nước rút nối 10 thành phố.', fr: 'Sprint de contrats sur 10 villes.', es: 'Carrera rápida entre 10 ciudades.' },
    { en: 'Continental', de: 'Hauptstrecke', vi: 'Tuyến xuyên lục địa', fr: 'Continentale', es: 'Continental' },
    { en: 'Standard network race with relaxed turns.', de: 'Klassisches Streckennetz in Ruhe.', vi: 'Đua mạng đường sắt thong thả.', fr: 'Réseau complet au rythme posé.', es: 'Red completa con calma.' },
    [12, 16],
  ),
  millbrook: makePair('millbrook',
    { en: 'Short Harvest', de: 'Kurze Ernte', vi: 'Vụ mùa ngắn', fr: 'Récolte courte', es: 'Cosecha corta' },
    { en: 'Brisk seasonal worker placement.', de: 'Flottes Einsetzen über die Saisons.', vi: 'Đặt nhân công nhịp nhanh.', fr: 'Pose d’ouvriers rapide.', es: 'Colocación ágil de trabajadores.' },
    { en: 'Four Seasons', de: 'Vier Jahreszeiten', vi: 'Bốn mùa trọn vẹn', fr: 'Quatre saisons', es: 'Cuatro estaciones' },
    { en: 'Full 4-season village engine match.', de: 'Alle 4 Saisons mit voller Planung.', vi: 'Đủ 4 mùa xây dựng làng.', fr: 'Partie complète en 4 saisons.', es: 'Partida completa de 4 estaciones.' },
    [3, 4],
  ),
  marketbell: makePair('marketbell',
    { en: 'Flash Bell', de: 'Blitzglocke', vi: 'Phiên nhanh', fr: 'Cloche éclair', es: 'Campana rápida' },
    { en: 'Tight 4-round sealed market swings.', de: '4 knackige Handelsrunden.', vi: '4 vòng giao dịch kín kịch tính.', fr: '4 manches tendues de marché.', es: '4 rondas ágiles de mercado.' },
    { en: 'Full Exchange', de: 'Volle Börse', vi: 'Sàn giao dịch đầy đủ', fr: 'Bourse complète', es: 'Bolsa completa' },
    { en: 'Standard 6-round commodity cycle.', de: 'Alle 6 Runden Warenzyklus.', vi: 'Đủ 6 vòng biến động giá.', fr: 'Cycle complet de 6 manches.', es: 'Ciclo completo de 6 rondas.' },
    [4, 6],
  ),
  ironbridge: makePair('ironbridge',
    { en: 'Rapid Clash', de: 'Schnellgefecht', vi: 'Giao tranh nhanh', fr: 'Duel éclair', es: 'Choque rápido' },
    { en: 'Brisk tactical turns across 5 spans.', de: 'Flotte Züge über 5 Brückenfelder.', vi: 'Đánh nhanh trên 5 nhịp cầu.', fr: 'Tours vifs sur 5 travées.', es: 'Turnos rápidos en 5 tramos.' },
    { en: 'Full Crossing', de: 'Voller Übergang', vi: 'Toàn chiến dịch cầu', fr: 'Traversée complète', es: 'Cruce completo' },
    { en: 'Standard 8-clash asymmetric duel.', de: 'Volles 8-Runden-Duell.', vi: 'Đủ 8 lượt đối đầu bất đối xứng.', fr: 'Duel asymétrique en 8 assauts.', es: 'Duelo asimétrico de 8 choques.' },
    [6, 8],
  ),
  lanterns: makePair('lanterns',
    { en: 'Quick Watch', de: 'Kurze Wache', vi: 'Ca đèn nhanh', fr: 'Veille rapide', es: 'Vigilia rápida' },
    { en: 'Fast co-op trick-taking cadence.', de: 'Schnelle kooperative Stiche.', vi: 'Đánh lượt phối hợp nhanh.', fr: 'Plis coopératifs rapides.', es: 'Bazas cooperativas ágiles.' },
    { en: 'Festival Night', de: 'Laternenfest', vi: 'Đêm hội đèn lồng', fr: 'Nuit des lanternes', es: 'Noche de linternas' },
    { en: 'Standard 3-mission lantern watch.', de: 'Volle 3-Missionen-Runde.', vi: 'Đủ 3 nhiệm vụ đèn lồng.', fr: 'Veille complète de 3 missions.', es: 'Vigilia completa de 3 misiones.' },
    [3, 3],
  ),
  chalice: makePair('chalice',
    { en: 'Quick Toast', de: 'Kurzer Trunk', vi: 'Nâng chén nhanh', fr: 'Toast rapide', es: 'Brindis rápido' },
    { en: 'Fast-paced bluffing round for table warm-ups.', de: 'Flotte Bluff-Runde zum Aufwärmen.', vi: 'Ván đánh lừa nhanh làm nóng bàn.', fr: 'Bluff rapide pour lancer la soirée.', es: 'Faroleo rápido para empezar.' },
    { en: 'Grand Chalice', de: 'Großer Kelch', vi: 'Chén vàng đầy đủ', fr: 'Grand calice', es: 'Gran cáliz' },
    { en: 'Standard first-to-2-points coaster duel.', de: 'Klassisches Duell bis 2 Punkte.', vi: 'Đấu đế lót ly chuẩn tới 2 điểm.', fr: 'Duel classique jusqu’à 2 points.', es: 'Duelo clásico a 2 puntos.' },
    [2, 2],
  ),
  scriptorium: makePair('scriptorium',
    { en: 'Short Press', de: 'Kurzer Druck', vi: 'In nhanh', fr: 'Tirage court', es: 'Tirada corta' },
    { en: 'Brisk deck-building turns.', de: 'Flotte Deckbau-Züge.', vi: 'Lượt xây bộ bài nhanh gọn.', fr: 'Tours de deck-building rapides.', es: 'Turnos ágiles de mazos.' },
    { en: 'Grand Library', de: 'Große Bibliothek', vi: 'Đại thư viện', fr: 'Grande bibliothèque', es: 'Gran biblioteca' },
    { en: 'Standard guild market race for Masterworks.', de: 'Klassisches Rennen um Meisterwerke.', vi: 'Đua mua Kiệt Tác chuẩn.', fr: 'Course classique aux chefs-d’œuvre.', es: 'Carrera clásica por obras maestras.' },
    [8, 8],
  ),
  courtyard: makePair('courtyard',
    { en: 'Pocket Plot', de: 'Kleines Beet', vi: 'Vườn nhỏ', fr: 'Petit jardin', es: 'Patio corto' },
    { en: 'Quick polyomino packing session.', de: 'Schnelles Garten-Puzzle.', vi: 'Xếp gạch vườn nhanh gọn.', fr: 'Puzzle rapide de tuiles.', es: 'Puzle rápido de losetas.' },
    { en: 'Royal Garden', de: 'Königsgarten', vi: 'Ngự uyển', fr: 'Jardin royal', es: 'Jardín real' },
    { en: 'Standard 6-round courtyard design.', de: 'Klassische 6-Runden-Gartenplanung.', vi: 'Đủ 6 vòng thiết kế sân vườn.', fr: 'Création complète en 6 manches.', es: 'Diseño completo de 6 rondas.' },
    [6, 6],
  ),
  beacon: makePair('beacon',
    { en: 'Twilight Signal', de: 'Dämmersignal', vi: 'Tín hiệu hoàng hôn', fr: 'Signal du soir', es: 'Señal al alba' },
    { en: 'Fast co-op clue rounds for lively tables.', de: 'Flotte kooperative Hinweisrunden.', vi: 'Vòng gợi ý phối hợp nhịp nhanh.', fr: 'Manches coopératives rapides.', es: 'Rondas cooperativas ágiles.' },
    { en: 'Harbor Watch', de: 'Hafenwache', vi: 'Gác hải đăng', fr: 'Veille du port', es: 'Guardia del faro' },
    { en: 'Full 8-round crew word challenge.', de: 'Volle 8-Runden-Wortjagd im Team.', vi: 'Đủ 8 vòng đoán từ cả đội.', fr: 'Défi complet en 8 manches.', es: 'Reto completo de 8 rondas.' },
    [8, 8],
  ),
  compass: makePair('compass',
    { en: 'Short Crossing', de: 'Kurze Überfahrt', vi: 'Chuyến biển ngắn', fr: 'Courte traversée', es: 'Travesía corta' },
    { en: 'Brisk exact-bid trick-taking.', de: 'Flottes Stichspiel mit Ansage.', vi: 'Đánh lượt đoán số vòng nhanh.', fr: 'Plis annoncés rapides.', es: 'Bazas con apuesta ágiles.' },
    { en: 'Grand Voyage', de: 'Große Reise', vi: 'Đại hải trình', fr: 'Grand voyage', es: 'Gran travesía' },
    { en: 'Full 5-round escalating trick campaign.', de: 'Alle 5 Runden mit steigender Hand.', vi: 'Đủ 5 vòng bài tăng dần.', fr: 'Campagne complète en 5 manches.', es: 'Campaña completa de 5 rondas.' },
    [5, 5],
  ),
};

export type AnyPreset = CuratedPreset<string, Record<string, unknown>>;

const presetsByGame: Partial<Record<string, readonly AnyPreset[]>> = {
  werewolf: werewolfPresets as readonly AnyPreset[],
  'night-transit': nightTransitPresets as readonly AnyPreset[],
  collector: collectorPresets as readonly AnyPreset[],
  deepvault: deepvaultPresets as readonly AnyPreset[],
  guildforge: guildforgePresets as readonly AnyPreset[],
  hearthlands: hearthlandsPresets as readonly AnyPreset[],
  ...expandedPresets,
};

/** Returns curated 5-locale presets for a game ID, or an empty list if none exist. */
export function presetsForGame(gameId: string): readonly AnyPreset[] {
  return presetsByGame[gameId] ?? [];
}
