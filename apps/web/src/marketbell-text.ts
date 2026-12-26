import type { GoodId } from '@opentaverns/marketbell/client';
import type { SupportedLocale } from './i18n/registry';

export const marketbellText: Record<SupportedLocale, {
  title: string; round: string; marketLabel: string;
  goods: Record<GoodId, string>;
  orderLabel: string; sideBuy: string; sideSell: string; sideHold: string;
  qty: string; submit: string; locked: string; waiting: string; spectator: string;
  cash: string; value: string; standings: string; lastRound: string;
  winner: string; shared: string; playAgain: string;
}> = {
  en: {
    title: 'Marketbell', round: 'Round', marketLabel: 'Exchange ticker',
    goods: { spice: 'Spice', silk: 'Silk', amber: 'Amber', tea: 'Tea' },
    orderLabel: 'Your sealed order', sideBuy: 'Buy', sideSell: 'Sell', sideHold: 'Hold',
    qty: 'Qty', submit: 'Lock sealed order', locked: 'Order locked — waiting for rivals.',
    waiting: 'Trading…', spectator: 'Observing the exchange floor.',
    cash: 'Cash', value: 'Net worth', standings: 'Traders', lastRound: 'Previous round orders',
    winner: 'Winner', shared: 'Shared victory', playAgain: 'Play again',
  },
  de: {
    title: 'Marketbell', round: 'Runde', marketLabel: 'Börsentafel',
    goods: { spice: 'Gewürz', silk: 'Seide', amber: 'Bernstein', tea: 'Tee' },
    orderLabel: 'Dein verdeckter Auftrag', sideBuy: 'Kaufen', sideSell: 'Verkaufen', sideHold: 'Halten',
    qty: 'Menge', submit: 'Auftrag sichern', locked: 'Auftrag gesichert – warte auf andere.',
    waiting: 'Handelt…', spectator: 'Du beobachtest die Börse.',
    cash: 'Bargeld', value: 'Vermögen', standings: 'Händler', lastRound: 'Letzte Aufträge',
    winner: 'Sieg', shared: 'Geteilter Sieg', playAgain: 'Nochmal spielen',
  },
  vi: {
    title: 'Marketbell', round: 'Vòng', marketLabel: 'Bảng giá sàn',
    goods: { spice: 'Gia vị', silk: 'Lụa', amber: 'Hổ phách', tea: 'Trà' },
    orderLabel: 'Lệnh kín của bạn', sideBuy: 'Mua', sideSell: 'Bán', sideHold: 'Giữ',
    qty: 'Số lượng', submit: 'Khóa lệnh kín', locked: 'Đã khóa lệnh — chờ người khác.',
    waiting: 'Đang đặt…', spectator: 'Đang xem sàn giao dịch.',
    cash: 'Tiền mặt', value: 'Tài sản', standings: 'Thương nhân', lastRound: 'Lệnh vòng trước',
    winner: 'Chiến thắng', shared: 'Đồng chiến thắng', playAgain: 'Chơi lại',
  },
  fr: {
    title: 'Marketbell', round: 'Manche', marketLabel: 'Cours du marché',
    goods: { spice: 'Épice', silk: 'Soie', amber: 'Ambre', tea: 'Thé' },
    orderLabel: 'Votre ordre secret', sideBuy: 'Acheter', sideSell: 'Vendre', sideHold: 'Garder',
    qty: 'Qté', submit: 'Valider l’ordre', locked: 'Ordre verrouillé — attente des rivaux.',
    waiting: 'Échanges…', spectator: 'Observation de la place.',
    cash: 'Or', value: 'Valeur', standings: 'Marchands', lastRound: 'Ordres précédents',
    winner: 'Vainqueur', shared: 'Victoire partagée', playAgain: 'Rejouer',
  },
  es: {
    title: 'Marketbell', round: 'Ronda', marketLabel: 'Precios del mercado',
    goods: { spice: 'Especia', silk: 'Seda', amber: 'Ámbar', tea: 'Té' },
    orderLabel: 'Tu orden sellada', sideBuy: 'Comprar', sideSell: 'Vender', sideHold: 'Mantener',
    qty: 'Cant.', submit: 'Fijar orden', locked: 'Orden fijada — esperando al resto.',
    waiting: 'Comerciando…', spectator: 'Observando el mercado.',
    cash: 'Efectivo', value: 'Patrimonio', standings: 'Mercaderes', lastRound: 'Ronda previa',
    winner: 'Ganador', shared: 'Victoria compartida', playAgain: 'Jugar de nuevo',
  },
};
