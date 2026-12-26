import type { CardKind, Faction } from '@opentaverns/ironbridge/client';
import type { SupportedLocale } from './i18n/registry';

export const ironbridgeText: Record<SupportedLocale, {
  title: string; clash: string; turn: string; bridgeLabel: string; span: string;
  factions: Record<Faction, string>;
  cards: Record<CardKind, { name: string; desc: string }>;
  handLabel: string; playBtn: string; waiting: string; spectator: string;
  standings: string; controlled: string; winner: string; shared: string; playAgain: string;
}> = {
  en: {
    title: 'Ironbridge', clash: 'Clash', turn: 'Turn', bridgeLabel: 'Five bridge spans', span: 'Span',
    factions: { vanguard: 'Vanguard', sappers: 'Sappers' },
    cards: {
      shieldwall: { name: 'Shieldwall', desc: '+1 push (+2 if losing span)' },
      charge: { name: 'Charge', desc: '+2 push on span' },
      banner: { name: 'Banner', desc: '+1 here & left span' },
      siege: { name: 'Siege', desc: '+2 here, −1 right span' },
      rally: { name: 'Rally', desc: '+1 on spans 1, 3 & 5' },
      mine: { name: 'Mine', desc: '−2 push on span' },
      flank: { name: 'Flank', desc: '−1 on both neighbor spans' },
      smoke: { name: 'Smoke', desc: 'Reset span to 0, then −1' },
      breach: { name: 'Breach', desc: '−1 push (−2 if losing span)' },
      sabotage: { name: 'Sabotage', desc: '−1 here & +2 mod 5' },
    },
    handLabel: 'Your private faction hand', playBtn: 'Deploy', waiting: 'Waiting for opponent…', spectator: 'Watching the duel.',
    standings: 'Factions', controlled: 'spans held', winner: 'Winner', shared: 'Draw', playAgain: 'Rematch',
  },
  de: {
    title: 'Ironbridge', clash: 'Runde', turn: 'Am Zug', bridgeLabel: 'Fünf Brückenfelder', span: 'Feld',
    factions: { vanguard: 'Vorhut', sappers: 'Pioniere' },
    cards: {
      shieldwall: { name: 'Schildwall', desc: '+1 (+2 bei Rückstand)' },
      charge: { name: 'Sturm', desc: '+2 auf Feld' },
      banner: { name: 'Banner', desc: '+1 hier & links' },
      siege: { name: 'Belagerung', desc: '+2 hier, −1 rechts' },
      rally: { name: 'Appell', desc: '+1 auf Feld 1, 3 & 5' },
      mine: { name: 'Mine', desc: '−2 auf Feld' },
      flank: { name: 'Flanke', desc: '−1 auf beide Nachbarn' },
      smoke: { name: 'Rauch', desc: 'Reset auf 0, dann −1' },
      breach: { name: 'Bresche', desc: '−1 (−2 bei Rückstand)' },
      sabotage: { name: 'Sabotage', desc: '−1 hier & +2 mod 5' },
    },
    handLabel: 'Deine geheime Fraktionshand', playBtn: 'Spielen', waiting: 'Warte auf Gegenseite…', spectator: 'Du beobachtest das Duell.',
    standings: 'Fraktionen', controlled: 'Felder', winner: 'Sieg', shared: 'Unentschieden', playAgain: 'Revanche',
  },
  vi: {
    title: 'Ironbridge', clash: 'Hiệp', turn: 'Lượt', bridgeLabel: 'Năm nhịp cầu sắt', span: 'Nhịp',
    factions: { vanguard: 'Tiên phong', sappers: 'Công binh' },
    cards: {
      shieldwall: { name: 'Tường khiên', desc: '+1 (+2 nếu đang thua)' },
      charge: { name: 'Xung phong', desc: '+2 lên nhịp cầu' },
      banner: { name: 'Cờ hiệu', desc: '+1 tại chỗ & trái' },
      siege: { name: 'Công thành', desc: '+2 tại chỗ, −1 phải' },
      rally: { name: 'Tập hợp', desc: '+1 ở nhịp 1, 3 & 5' },
      mine: { name: 'Đặt mìn', desc: '−2 lên nhịp cầu' },
      flank: { name: 'Đánh sườn', desc: '−1 hai nhịp kề' },
      smoke: { name: 'Bom khói', desc: 'Đưa về 0 rồi −1' },
      breach: { name: 'Phá vỡ', desc: '−1 (−2 nếu đang thua)' },
      sabotage: { name: 'Phá hoại', desc: '−1 tại chỗ & +2 mod 5' },
    },
    handLabel: 'Bài bí mật phe bạn', playBtn: 'Đánh', waiting: 'Chờ đối thủ…', spectator: 'Đang xem trận đấu.',
    standings: 'Hai phe', controlled: 'nhịp', winner: 'Chiến thắng', shared: 'Hòa', playAgain: 'Đấu lại',
  },
  fr: {
    title: 'Ironbridge', clash: 'Assaut', turn: 'Tour', bridgeLabel: 'Cinq travées du pont', span: 'Travée',
    factions: { vanguard: 'Avant-garde', sappers: 'Sapeurs' },
    cards: {
      shieldwall: { name: 'Mur d’écus', desc: '+1 (+2 si mené)' },
      charge: { name: 'Charge', desc: '+2 sur la travée' },
      banner: { name: 'Bannière', desc: '+1 ici & à gauche' },
      siege: { name: 'Siège', desc: '+2 ici, −1 à droite' },
      rally: { name: 'Ralliement', desc: '+1 sur travées 1, 3 & 5' },
      mine: { name: 'Mine', desc: '−2 sur la travée' },
      flank: { name: 'Flanc', desc: '−1 sur les deux voisins' },
      smoke: { name: 'Fumigène', desc: 'Remise à 0, puis −1' },
      breach: { name: 'Brèche', desc: '−1 (−2 si mené)' },
      sabotage: { name: 'Sabotage', desc: '−1 ici & +2 mod 5' },
    },
    handLabel: 'Votre main secrète', playBtn: 'Déployer', waiting: 'En attente de l’adversaire…', spectator: 'Observation du duel.',
    standings: 'Factions', controlled: 'travées', winner: 'Vainqueur', shared: 'Égalité', playAgain: 'Revanche',
  },
  es: {
    title: 'Ironbridge', clash: 'Choque', turn: 'Turno', bridgeLabel: 'Cinco tramos del puente', span: 'Tramo',
    factions: { vanguard: 'Vanguardia', sappers: 'Zapadores' },
    cards: {
      shieldwall: { name: 'Muro escudos', desc: '+1 (+2 si pierdes)' },
      charge: { name: 'Carga', desc: '+2 en el tramo' },
      banner: { name: 'Estandarte', desc: '+1 aquí e izquierda' },
      siege: { name: 'Asedio', desc: '+2 aquí, −1 derecha' },
      rally: { name: 'Reagrupar', desc: '+1 en tramos 1, 3 y 5' },
      mine: { name: 'Mina', desc: '−2 en el tramo' },
      flank: { name: 'Flanco', desc: '−1 a ambos vecinos' },
      smoke: { name: 'Humo', desc: 'Reinicia a 0, luego −1' },
      breach: { name: 'Brecha', desc: '−1 (−2 si pierdes)' },
      sabotage: { name: 'Sabotaje', desc: '−1 aquí y +2 mod 5' },
    },
    handLabel: 'Tu mano privada', playBtn: 'Desplegar', waiting: 'Esperando rival…', spectator: 'Viendo el duelo.',
    standings: 'Facciones', controlled: 'tramos', winner: 'Ganador', shared: 'Empate', playAgain: 'Revancha',
  },
};
