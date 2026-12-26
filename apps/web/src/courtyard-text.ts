import type { SupportedLocale } from './i18n/registry';

type Text = {
  title: string; round: string; turn: string; offersLabel: string; rotateBtn: string;
  pebbleBtn: string; tileMode: string; gridLabel: string; standings: string; pts: string;
  waiting: string; spectator: string; winner: string; shared: string; playAgain: string;
  stone: string; blossom: string; fountain: string; empty: string;
};

export const courtyardText: Record<SupportedLocale, Text> = {
  en: {
    title: 'Courtyard', round: 'Round', turn: 'Turn', offersLabel: 'Next 3 garden tiles', rotateBtn: 'Rotate 90°',
    pebbleBtn: 'Pebble fill (1×1)', tileMode: 'Place tile', gridLabel: 'Your 6×6 courtyard', standings: 'Gardeners', pts: 'pts',
    waiting: 'Waiting for active gardener…', spectator: 'Observing the courtyards.',
    winner: 'Winner', shared: 'Shared victory', playAgain: 'Play again',
    stone: 'Stone', blossom: 'Blossom', fountain: 'Fountain', empty: 'Empty',
  },
  de: {
    title: 'Courtyard', round: 'Runde', turn: 'Am Zug', offersLabel: 'Nächste 3 Gartenplättchen', rotateBtn: '90° drehen',
    pebbleBtn: 'Kieselstein (1×1)', tileMode: 'Plättchen legen', gridLabel: 'Dein 6×6-Innenhof', standings: 'Gärtner', pts: 'Pkt.',
    waiting: 'Warten auf aktiven Zug…', spectator: 'Du beobachtest die Innenhöfe.',
    winner: 'Sieg', shared: 'Geteilter Sieg', playAgain: 'Nochmal spielen',
    stone: 'Stein', blossom: 'Blüte', fountain: 'Brunnen', empty: 'Frei',
  },
  vi: {
    title: 'Courtyard', round: 'Vòng', turn: 'Lượt', offersLabel: '3 viên gạch kế tiếp', rotateBtn: 'Xoay 90°',
    pebbleBtn: 'Đá cuội (1×1)', tileMode: 'Đặt gạch', gridLabel: 'Sân 6×6 của bạn', standings: 'Người làm vườn', pts: 'đ',
    waiting: 'Chờ người làm vườn…', spectator: 'Đang xem sân vườn.',
    winner: 'Chiến thắng', shared: 'Đồng hạng nhất', playAgain: 'Chơi lại',
    stone: 'Đá', blossom: 'Hoa', fountain: 'Đài phun', empty: 'Trống',
  },
  fr: {
    title: 'Courtyard', round: 'Manche', turn: 'Tour', offersLabel: '3 prochaines tuiles', rotateBtn: 'Pivoter 90°',
    pebbleBtn: 'Galet (1×1)', tileMode: 'Poser tuile', gridLabel: 'Votre cour 6×6', standings: 'Jardiniers', pts: 'pts',
    waiting: 'En attente du jardinier…', spectator: 'Observation des cours.',
    winner: 'Vainqueur', shared: 'Victoire partagée', playAgain: 'Rejouer',
    stone: 'Pierre', blossom: 'Fleur', fountain: 'Fontaine', empty: 'Vide',
  },
  es: {
    title: 'Courtyard', round: 'Ronda', turn: 'Turno', offersLabel: '3 próximas losetas', rotateBtn: 'Rotar 90°',
    pebbleBtn: 'Guijarro (1×1)', tileMode: 'Colocar loseta', gridLabel: 'Tu patio 6×6', standings: 'Jardineros', pts: 'pts',
    waiting: 'Esperando al jardinero…', spectator: 'Observando los patios.',
    winner: 'Ganador', shared: 'Victoria compartida', playAgain: 'Jugar de nuevo',
    stone: 'Piedra', blossom: 'Flor', fountain: 'Fuente', empty: 'Vacío',
  },
};
