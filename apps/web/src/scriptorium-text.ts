import type { CardId } from '@opentaverns/scriptorium/client';
import type { SupportedLocale } from './i18n/registry';

type Text = {
  title: string; turn: string; coin: string; buys: string; empty: string;
  marketLabel: string; handLabel: string; playersLabel: string;
  playAll: string; endTurn: string; buyBtn: string; playBtn: string;
  waiting: string; spectator: string; winner: string; shared: string; playAgain: string;
  deck: string; discard: string; vp: string;
  cards: Record<CardId, { name: string; effect: string }>;
};

export const scriptoriumText: Record<SupportedLocale, Text> = {
  en: {
    title: 'Scriptorium', turn: 'Turn', coin: 'Coin', buys: 'Buys', empty: 'Empty piles',
    marketLabel: 'Guild market & folios', handLabel: 'Your private hand', playersLabel: 'Scribes',
    playAll: 'Play all coin', endTurn: 'End turn', buyBtn: 'Buy', playBtn: 'Play',
    waiting: 'Waiting for active scribe…', spectator: 'Spectator view — hands stay private.',
    winner: 'Winner', shared: 'Shared victory', playAgain: 'Play again', deck: 'deck', discard: 'discard', vp: 'VP',
    cards: {
      ink: { name: 'Ink', effect: '+1 coin' }, parchment: { name: 'Parchment', effect: 'Starter' },
      quill: { name: 'Quill', effect: '+1 coin, +1 card' }, ledger: { name: 'Ledger', effect: '+2 coin' },
      charter: { name: 'Charter', effect: '+1 coin, +1 buy, +1 card' }, press: { name: 'Press', effect: '+3 coin' },
      atelier: { name: 'Atelier', effect: '+1 coin, +2 VP' }, guildhall: { name: 'Guildhall', effect: '+3 coin, +1 buy, +1 card' },
      folio: { name: 'Gilded Folio', effect: '+3 VP' }, masterwork: { name: 'Masterwork', effect: '+6 VP' },
    },
  },
  de: {
    title: 'Scriptorium', turn: 'Zug', coin: 'Münzen', buys: 'Käufe', empty: 'Leere Stapel',
    marketLabel: 'Gildenmarkt & Folianten', handLabel: 'Deine geheime Hand', playersLabel: 'Schreiber',
    playAll: 'Alles Geld spielen', endTurn: 'Zug beenden', buyBtn: 'Kaufen', playBtn: 'Spielen',
    waiting: 'Warten auf aktiven Zug…', spectator: 'Zuschaueransicht – Hände bleiben geheim.',
    winner: 'Sieg', shared: 'Geteilter Sieg', playAgain: 'Nochmal spielen', deck: 'Deck', discard: 'Ablage', vp: 'SP',
    cards: {
      ink: { name: 'Tinte', effect: '+1 Münze' }, parchment: { name: 'Pergament', effect: 'Start' },
      quill: { name: 'Feder', effect: '+1 M., +1 Karte' }, ledger: { name: 'Kontobuch', effect: '+2 Münzen' },
      charter: { name: 'Urkunde', effect: '+1 M., +1 Kauf, +1 K.' }, press: { name: 'Presse', effect: '+3 Münzen' },
      atelier: { name: 'Atelier', effect: '+1 M., +2 SP' }, guildhall: { name: 'Gilde', effect: '+3 M., +1 Kauf, +1 K.' },
      folio: { name: 'Goldfoliant', effect: '+3 SP' }, masterwork: { name: 'Meisterwerk', effect: '+6 SP' },
    },
  },
  vi: {
    title: 'Scriptorium', turn: 'Lượt', coin: 'Xu', buys: 'Lượt mua', empty: 'Chồng cạn',
    marketLabel: 'Chợ Hội & Sách cổ', handLabel: 'Bài bí mật trên tay', playersLabel: 'Ký lục',
    playAll: 'Đánh hết tiền', endTurn: 'Hết lượt', buyBtn: 'Mua', playBtn: 'Đánh',
    waiting: 'Chờ người chơi khác…', spectator: 'Khán giả — bài trên tay luôn ẩn.',
    winner: 'Chiến thắng', shared: 'Đồng hạng nhất', playAgain: 'Chơi lại', deck: 'bộ rút', discard: 'bỏ', vp: 'đ',
    cards: {
      ink: { name: 'Mực', effect: '+1 xu' }, parchment: { name: 'Giấy da', effect: 'Khởi đầu' },
      quill: { name: 'Bút lông', effect: '+1 xu, +1 lá' }, ledger: { name: 'Sổ cái', effect: '+2 xu' },
      charter: { name: 'Hiến chương', effect: '+1 xu, +1 mua, +1 lá' }, press: { name: 'Máy in', effect: '+3 xu' },
      atelier: { name: 'Xưởng vẽ', effect: '+1 xu, +2 đ' }, guildhall: { name: 'Hội quán', effect: '+3 xu, +1 mua, +1 lá' },
      folio: { name: 'Sách Mạ Vàng', effect: '+3 đ' }, masterwork: { name: 'Kiệt Tác', effect: '+6 đ' },
    },
  },
  fr: {
    title: 'Scriptorium', turn: 'Tour', coin: 'Or', buys: 'Achats', empty: 'Piles vides',
    marketLabel: 'Marché de guilde & folios', handLabel: 'Votre main privée', playersLabel: 'Scribes',
    playAll: 'Jouer tout l’or', endTurn: 'Fin de tour', buyBtn: 'Acheter', playBtn: 'Jouer',
    waiting: 'En attente du scribe actif…', spectator: 'Vue spectateur — mains cachées.',
    winner: 'Vainqueur', shared: 'Victoire partagée', playAgain: 'Rejouer', deck: 'pioche', discard: 'défausse', vp: 'PV',
    cards: {
      ink: { name: 'Encre', effect: '+1 or' }, parchment: { name: 'Parchemin', effect: 'Départ' },
      quill: { name: 'Plume', effect: '+1 or, +1 carte' }, ledger: { name: 'Registre', effect: '+2 or' },
      charter: { name: 'Charte', effect: '+1 or, +1 achat, +1 c.' }, press: { name: 'Presse', effect: '+3 or' },
      atelier: { name: 'Atelier', effect: '+1 or, +2 PV' }, guildhall: { name: 'Guilde', effect: '+3 or, +1 achat, +1 c.' },
      folio: { name: 'Folio doré', effect: '+3 PV' }, masterwork: { name: 'Chef-d’œuvre', effect: '+6 PV' },
    },
  },
  es: {
    title: 'Scriptorium', turn: 'Turno', coin: 'Oro', buys: 'Compras', empty: 'Pilas vacías',
    marketLabel: 'Mercado del gremio', handLabel: 'Tu mano privada', playersLabel: 'Escribas',
    playAll: 'Jugar todo el oro', endTurn: 'Terminar turno', buyBtn: 'Comprar', playBtn: 'Jugar',
    waiting: 'Esperando al escriba activo…', spectator: 'Vista espectador — manos ocultas.',
    winner: 'Ganador', shared: 'Victoria compartida', playAgain: 'Jugar de nuevo', deck: 'mazo', discard: 'descarte', vp: 'PV',
    cards: {
      ink: { name: 'Tinta', effect: '+1 oro' }, parchment: { name: 'Pergamino', effect: 'Inicial' },
      quill: { name: 'Pluma', effect: '+1 oro, +1 carta' }, ledger: { name: 'Libro mayor', effect: '+2 oro' },
      charter: { name: 'Carta real', effect: '+1 oro, +1 compra, +1 c.' }, press: { name: 'Imprenta', effect: '+3 oro' },
      atelier: { name: 'Taller', effect: '+1 oro, +2 PV' }, guildhall: { name: 'Gremio', effect: '+3 oro, +1 compra, +1 c.' },
      folio: { name: 'Folio dorado', effect: '+3 PV' }, masterwork: { name: 'Obra maestra', effect: '+6 PV' },
    },
  },
};
