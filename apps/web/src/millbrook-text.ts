import type { Season, SlotId } from '@opentaverns/millbrook/client';
import type { SupportedLocale } from './i18n/registry';

export const millbrookText: Record<SupportedLocale, {
  title: string; season: string; turn: string;
  seasons: Record<Season, string>;
  slotsLabel: string;
  slots: Record<SlotId, { name: string; yield: string }>;
  contractsLabel: string; optionalBuild: string; noBuild: string; placeBtn: string;
  occupied: string; waiting: string; spectator: string; standings: string;
  wood: string; stone: string; grain: string; coin: string; workers: string; pts: string;
  winner: string; shared: string; playAgain: string;
}> = {
  en: {
    title: 'Millbrook', season: 'Season', turn: 'Turn',
    seasons: { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' },
    slotsLabel: 'Shared village slots',
    slots: {
      forest: { name: 'Forest', yield: '+2 wood' }, quarry: { name: 'Quarry', yield: '+2 stone' },
      granary: { name: 'Granary', yield: '+2 grain' }, market: { name: 'Market', yield: '+2 coin, +1 grain' },
      guildhall: { name: 'Guildhall', yield: '+1 wood/stone/coin' }, chapel: { name: 'Chapel', yield: '+2 pts & start' },
      sawmill: { name: 'Sawmill', yield: '+1 wood, +1 coin' }, farm: { name: 'Farm', yield: '+1 grain, +1 coin' },
    },
    contractsLabel: 'Building contracts (optional)', optionalBuild: 'Build', noBuild: 'No build', placeBtn: 'Place worker',
    occupied: 'Occupied', waiting: 'Waiting for rival miller…', spectator: 'Observing Millbrook.', standings: 'Villagers',
    wood: 'W', stone: 'S', grain: 'G', coin: 'C', workers: 'workers', pts: 'pts',
    winner: 'Winner', shared: 'Shared victory', playAgain: 'Play again',
  },
  de: {
    title: 'Millbrook', season: 'Jahreszeit', turn: 'Am Zug',
    seasons: { spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst', winter: 'Winter' },
    slotsLabel: 'Freie Dorffelder',
    slots: {
      forest: { name: 'Wald', yield: '+2 Holz' }, quarry: { name: 'Steinbruch', yield: '+2 Stein' },
      granary: { name: 'Speicher', yield: '+2 Korn' }, market: { name: 'Markt', yield: '+2 M., +1 Korn' },
      guildhall: { name: 'Gildenhalle', yield: '+1 H/S/M' }, chapel: { name: 'Kapelle', yield: '+2 Pkt. & Start' },
      sawmill: { name: 'Sägewerk', yield: '+1 H., +1 M.' }, farm: { name: 'Hof', yield: '+1 Korn, +1 M.' },
    },
    contractsLabel: 'Bauverträge (optional)', optionalBuild: 'Bauen', noBuild: 'Kein Bau', placeBtn: 'Arbeiter setzen',
    occupied: 'Besetzt', waiting: 'Warte auf anderen Zug…', spectator: 'Du beobachtest Millbrook.', standings: 'Dorfstand',
    wood: 'H', stone: 'S', grain: 'K', coin: 'M', workers: 'Arb.', pts: 'Pkt.',
    winner: 'Sieg', shared: 'Geteilter Sieg', playAgain: 'Nochmal spielen',
  },
  vi: {
    title: 'Millbrook', season: 'Mùa', turn: 'Lượt',
    seasons: { spring: 'Xuân', summer: 'Hạ', autumn: 'Thu', winter: 'Đông' },
    slotsLabel: 'Các ô làng chung',
    slots: {
      forest: { name: 'Rừng', yield: '+2 gỗ' }, quarry: { name: 'Mỏ đá', yield: '+2 đá' },
      granary: { name: 'Kho lúa', yield: '+2 lúa' }, market: { name: 'Chợ', yield: '+2 xu, +1 lúa' },
      guildhall: { name: 'Hội quán', yield: '+1 gỗ/đá/xu' }, chapel: { name: 'Nhà nguyện', yield: '+2 điểm & đầu lượt' },
      sawmill: { name: 'Xưởng cưa', yield: '+1 gỗ, +1 xu' }, farm: { name: 'Trang trại', yield: '+1 lúa, +1 xu' },
    },
    contractsLabel: 'Hợp đồng xây dựng (tùy chọn)', optionalBuild: 'Xây', noBuild: 'Không xây', placeBtn: 'Đặt nhân công',
    occupied: 'Đã kín', waiting: 'Chờ người chơi khác…', spectator: 'Đang quan sát Millbrook.', standings: 'Bảng điểm',
    wood: 'Gỗ', stone: 'Đá', grain: 'Lúa', coin: 'Xu', workers: 'thợ', pts: 'điểm',
    winner: 'Chiến thắng', shared: 'Đồng chiến thắng', playAgain: 'Chơi lại',
  },
  fr: {
    title: 'Millbrook', season: 'Saison', turn: 'Tour',
    seasons: { spring: 'Printemps', summer: 'Été', autumn: 'Automne', winter: 'Hiver' },
    slotsLabel: 'Cases du village',
    slots: {
      forest: { name: 'Forêt', yield: '+2 bois' }, quarry: { name: 'Carrière', yield: '+2 pierre' },
      granary: { name: 'Grenier', yield: '+2 blé' }, market: { name: 'Marché', yield: '+2 or, +1 blé' },
      guildhall: { name: 'Guilde', yield: '+1 b/p/o' }, chapel: { name: 'Chapelle', yield: '+2 pts & 1er' },
      sawmill: { name: 'Scierie', yield: '+1 bois, +1 or' }, farm: { name: 'Ferme', yield: '+1 blé, +1 or' },
    },
    contractsLabel: 'Contrats de bâtiment (optionnel)', optionalBuild: 'Construire', noBuild: 'Passer', placeBtn: 'Placer ouvrier',
    occupied: 'Occupé', waiting: 'En attente du rival…', spectator: 'Observation de Millbrook.', standings: 'Villageois',
    wood: 'B', stone: 'P', grain: 'Bl', coin: 'Or', workers: 'ouvr.', pts: 'pts',
    winner: 'Vainqueur', shared: 'Victoire partagée', playAgain: 'Rejouer',
  },
  es: {
    title: 'Millbrook', season: 'Estación', turn: 'Turno',
    seasons: { spring: 'Primavera', summer: 'Verano', autumn: 'Otoño', winter: 'Invierno' },
    slotsLabel: 'Casillas del pueblo',
    slots: {
      forest: { name: 'Bosque', yield: '+2 madera' }, quarry: { name: 'Cantera', yield: '+2 piedra' },
      granary: { name: 'Granero', yield: '+2 grano' }, market: { name: 'Mercado', yield: '+2 oro, +1 grano' },
      guildhall: { name: 'Gremio', yield: '+1 m/p/o' }, chapel: { name: 'Capilla', yield: '+2 pts y 1º' },
      sawmill: { name: 'Aserradero', yield: '+1 m., +1 oro' }, farm: { name: 'Granja', yield: '+1 grano, +1 oro' },
    },
    contractsLabel: 'Contratos de obra (opcional)', optionalBuild: 'Construir', noBuild: 'No construir', placeBtn: 'Colocar trabajador',
    occupied: 'Ocupado', waiting: 'Esperando rival…', spectator: 'Observando Millbrook.', standings: 'Aldeanos',
    wood: 'M', stone: 'P', grain: 'G', coin: 'O', workers: 'trab.', pts: 'pts',
    winner: 'Ganador', shared: 'Victoria compartida', playAgain: 'Jugar de nuevo',
  },
};
