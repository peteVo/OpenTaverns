import type { Season, SlotId } from '@opentaverns/millbrook/client';
import type { RulesLocale } from './Rules';

export const millbrookText: Record<RulesLocale, {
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
};
