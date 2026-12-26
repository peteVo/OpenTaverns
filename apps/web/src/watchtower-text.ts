import type { TrackId } from '@opentaverns/watchtower/client';
import type { SupportedLocale } from './i18n/registry';

export const watchtowerText: Record<SupportedLocale, {
  title: string;
  watch: string;
  threat: string;
  damage: string;
  tracksLabel: string;
  tracks: Record<TrackId, string>;
  handLabel: string;
  rest: string;
  playOn: (track: string) => string;
  kinds: Record<'fortify' | 'rally' | 'scout' | 'mend', string>;
  waiting: string;
  spectator: string;
  win: string;
  loss: string;
  playAgain: string;
  players: string;
  cards: string;
  anyTrack: string;
}> = {
  en: {
    title: 'Watchtower',
    watch: 'Watch',
    threat: 'Incoming threat',
    damage: 'dmg',
    tracksLabel: 'Tower integrity',
    tracks: { gate: 'Gate', wall: 'Wall', beacon: 'Beacon', stores: 'Stores' },
    handLabel: 'Your private duty hand',
    rest: 'Rest & draw 2 cards',
    playOn: track => `Reinforce ${track}`,
    kinds: { fortify: 'Fortify', rally: 'Rally all', scout: 'Scout', mend: 'Mend' },
    waiting: 'Waiting for the active defender…',
    spectator: 'Watching the bastion.',
    win: 'Victory — dawn breaks and the watchtower stands!',
    loss: 'Defeat — two sections collapsed in the night.',
    playAgain: 'Play again',
    players: 'Defenders',
    cards: 'cards',
    anyTrack: 'Any section',
  },
  de: {
    title: 'Watchtower',
    watch: 'Wache',
    threat: 'Aktuelle Bedrohung',
    damage: 'Sch.',
    tracksLabel: 'Zustand der Festung',
    tracks: { gate: 'Tor', wall: 'Mauer', beacon: 'Leuchtfeuer', stores: 'Vorräte' },
    handLabel: 'Deine geheimen Pflichtkarten',
    rest: 'Rasten & 2 Karten ziehen',
    playOn: track => `${track} stärken`,
    kinds: { fortify: 'Verstärken', rally: 'Alle sammeln', scout: 'Kundschaften', mend: 'Flicken' },
    waiting: 'Warten auf den aktiven Zug…',
    spectator: 'Du beobachtest die Wache.',
    win: 'Sieg – die Morgendämmerung bricht an!',
    loss: 'Niederlage – zwei Abschnitte sind gefallen.',
    playAgain: 'Nochmal spielen',
    players: 'Verteidigung',
    cards: 'Karten',
    anyTrack: 'Beliebiger Abschnitt',
  },
  vi: {
    title: 'Watchtower',
    watch: 'Canh đêm',
    threat: 'Mối đe dọa hiện tại',
    damage: 'st',
    tracksLabel: 'Độ bền pháo đài',
    tracks: { gate: 'Cổng', wall: 'Tường', beacon: 'Hải đăng', stores: 'Kho lương' },
    handLabel: 'Bài nhiệm vụ bí mật của bạn',
    rest: 'Nghỉ & rút 2 lá',
    playOn: track => `Gia cố ${track}`,
    kinds: { fortify: 'Gia cố', rally: 'Hiệu triệu', scout: 'Trinh sát', mend: 'Vá' },
    waiting: 'Đang chờ đồng đội hành động…',
    spectator: 'Đang quan sát pháo đài.',
    win: 'Chiến thắng — bình minh đã đến và pháo đài vững vàng!',
    loss: 'Thất bại — hai khu vực đã sụp đổ.',
    playAgain: 'Chơi lại',
    players: 'Đội phòng thủ',
    cards: 'lá',
    anyTrack: 'Khu vực bất kỳ',
  },
  fr: {
    title: 'Watchtower',
    watch: 'Veille',
    threat: 'Menace en cours',
    damage: 'dég.',
    tracksLabel: 'Intégrité du bastion',
    tracks: { gate: 'Porte', wall: 'Mur', beacon: 'Fanal', stores: 'Réserves' },
    handLabel: 'Votre main secrète',
    rest: 'Reposer & piocher 2',
    playOn: track => `Renforcer ${track}`,
    kinds: { fortify: 'Fortifier', rally: 'Rallier', scout: 'Éclaireur', mend: 'Réparer' },
    waiting: 'En attente du défenseur actif…',
    spectator: 'Observation du bastion.',
    win: 'Victoire — l’aube se lève et la tour tient !',
    loss: 'Défaite — deux sections se sont effondrées.',
    playAgain: 'Rejouer',
    players: 'Défenseurs',
    cards: 'cartes',
    anyTrack: 'N’importe quelle section',
  },
  es: {
    title: 'Watchtower',
    watch: 'Guardia',
    threat: 'Amenaza actual',
    damage: 'daño',
    tracksLabel: 'Integridad del bastión',
    tracks: { gate: 'Puerta', wall: 'Muro', beacon: 'Faro', stores: 'Víveres' },
    handLabel: 'Tu mano de guardia',
    rest: 'Descansar y robar 2',
    playOn: track => `Reforzar ${track}`,
    kinds: { fortify: 'Fortificar', rally: 'Reagrupar', scout: 'Explorar', mend: 'Reparar' },
    waiting: 'Esperando al defensor activo…',
    spectator: 'Observando el bastión.',
    win: '¡Victoria — amanece y la torre resiste!',
    loss: 'Derrota — dos secciones han caído.',
    playAgain: 'Jugar de nuevo',
    players: 'Defensores',
    cards: 'cartas',
    anyTrack: 'Cualquier sección',
  },
};
