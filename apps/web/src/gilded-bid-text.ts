import type { Suit } from '@opentaverns/gilded-bid/client';
import type { SupportedLocale } from './i18n/registry';

export const gildedBidText: Record<SupportedLocale, {
  title: string;
  round: string;
  lotLabel: string;
  suits: Record<Suit, string>;
  bidLabel: string;
  submitBid: string;
  locked: string;
  waiting: string;
  spectator: string;
  guilders: string;
  score: string;
  lastLot: string;
  unsold: string;
  wonLot: (name: string, bid: number) => string;
  standings: string;
  winner: string;
  shared: string;
  playAgain: string;
}> = {
  en: {
    title: 'Gilded Bid',
    round: 'Lot',
    lotLabel: 'Current auction lot',
    suits: { crown: 'Crown', chalice: 'Chalice', folio: 'Folio', gem: 'Gem' },
    bidLabel: 'Your sealed bid (guilders)',
    submitBid: 'Lock sealed bid',
    locked: 'Bid locked — waiting for rivals.',
    waiting: 'Bidding…',
    spectator: 'Observing the auction house.',
    guilders: 'g',
    score: 'pts',
    lastLot: 'Previous lot result',
    unsold: 'Unsold (tied or zero bids)',
    wonLot: (name, bid) => `Won by ${name} for ${bid}g`,
    standings: 'Collectors',
    winner: 'Winner',
    shared: 'Shared victory',
    playAgain: 'Play again',
  },
  de: {
    title: 'Gilded Bid',
    round: 'Los',
    lotLabel: 'Aktuelles Auktionslos',
    suits: { crown: 'Krone', chalice: 'Kelch', folio: 'Foliant', gem: 'Edelstein' },
    bidLabel: 'Dein verdecktes Gebot (Gulden)',
    submitBid: 'Gebot sichern',
    locked: 'Gebot gesichert – warte auf andere.',
    waiting: 'Bietet…',
    spectator: 'Du beobachtest die Auktion.',
    guilders: 'G',
    score: 'Pkt.',
    lastLot: 'Letztes Ergebnis',
    unsold: 'Unverkauft (Gleichstand oder 0)',
    wonLot: (name, bid) => `Gewonnen von ${name} für ${bid}G`,
    standings: 'Sammler',
    winner: 'Sieg',
    shared: 'Geteilter Sieg',
    playAgain: 'Nochmal spielen',
  },
  vi: {
    title: 'Gilded Bid',
    round: 'Lô',
    lotLabel: 'Lô đấu giá hiện tại',
    suits: { crown: 'Vương miện', chalice: 'Chén thánh', folio: 'Sách cổ', gem: 'Đá quý' },
    bidLabel: 'Giá đặt kín của bạn (vàng)',
    submitBid: 'Khóa giá đặt',
    locked: 'Đã khóa giá — chờ người khác.',
    waiting: 'Đang đặt…',
    spectator: 'Đang xem phiên đấu giá.',
    guilders: 'v',
    score: 'điểm',
    lastLot: 'Kết quả lô trước',
    unsold: 'Không bán được (hòa hoặc 0)',
    wonLot: (name, bid) => `${name} thắng với ${bid}v`,
    standings: 'Nhà sưu tập',
    winner: 'Chiến thắng',
    shared: 'Đồng chiến thắng',
    playAgain: 'Chơi lại',
  },
  fr: {
    title: 'Gilded Bid',
    round: 'Lot',
    lotLabel: 'Lot en cours',
    suits: { crown: 'Couronne', chalice: 'Calice', folio: 'Folio', gem: 'Gemme' },
    bidLabel: 'Votre mise secrète (florins)',
    submitBid: 'Verrouiller la mise',
    locked: 'Mise verrouillée — attente des rivaux.',
    waiting: 'Enchères…',
    spectator: 'Observation de la vente.',
    guilders: 'f',
    score: 'pts',
    lastLot: 'Résultat précédent',
    unsold: 'Invendu (égalité ou zéro)',
    wonLot: (name, bid) => `Remporté par ${name} (${bid}f)`,
    standings: 'Collectionneurs',
    winner: 'Vainqueur',
    shared: 'Victoire partagée',
    playAgain: 'Rejouer',
  },
  es: {
    title: 'Gilded Bid',
    round: 'Lote',
    lotLabel: 'Lote actual',
    suits: { crown: 'Corona', chalice: 'Cáliz', folio: 'Folio', gem: 'Gema' },
    bidLabel: 'Tu puja secreta (florines)',
    submitBid: 'Fijar puja',
    locked: 'Puja fijada — esperando al resto.',
    waiting: 'Pujando…',
    spectator: 'Observando la subasta.',
    guilders: 'f',
    score: 'pts',
    lastLot: 'Lote anterior',
    unsold: 'Sin vender (empate o cero)',
    wonLot: (name, bid) => `Ganado por ${name} (${bid}f)`,
    standings: 'Coleccionistas',
    winner: 'Ganador',
    shared: 'Victoria compartida',
    playAgain: 'Jugar de nuevo',
  },
};
