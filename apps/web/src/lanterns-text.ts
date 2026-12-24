import type { Suit } from '@opentaverns/lanterns/client';
import type { RulesLocale } from './Rules';

type Text = {
  title: string;
  trick: string;
  trump: string;
  lead: string;
  none: string;
  turn: string;
  waiting: string;
  spectator: string;
  missionsLabel: string;
  trickLabel: string;
  handLabel: string;
  standings: string;
  tricksWon: string;
  cards: string;
  win: string;
  loss: string;
  playAgain: string;
  missionDone: string;
  missionFail: string;
  missionOpen: string;
  mustFollow: string;
  playCard: string;
  suits: Record<Suit, { name: string; glyph: string }>;
};

export const lanternsText: Record<RulesLocale, Text> = {
  en: {
    title: 'Lanterns',
    trick: 'Trick',
    trump: 'Trump',
    lead: 'Lead suit',
    none: 'Any suit',
    turn: 'Active',
    waiting: 'Waiting for the active keeper…',
    spectator: 'Spectator view — private hands are concealed.',
    missionsLabel: 'Crew missions',
    trickLabel: 'Current trick',
    handLabel: 'Your private hand',
    standings: 'Keepers',
    tricksWon: 'tricks',
    cards: 'cards',
    win: 'All 3 lanterns lit — Crew victory!',
    loss: 'A lantern mission slipped away — Crew defeat.',
    playAgain: 'Play again',
    missionDone: 'Lit',
    missionFail: 'Lost',
    missionOpen: 'Open',
    mustFollow: 'Follow lead suit if held.',
    playCard: 'Play',
    suits: {
      amber: { name: 'Amber', glyph: '◆' },
      jade: { name: 'Jade', glyph: '♣' },
      cobalt: { name: 'Cobalt', glyph: '●' },
      crimson: { name: 'Crimson', glyph: '★' },
    },
  },
  de: {
    title: 'Lanterns',
    trick: 'Stich',
    trump: 'Trumpf',
    lead: 'Angespielt',
    none: 'Freie Wahl',
    turn: 'Am Zug',
    waiting: 'Wartet auf den aktiven Zug…',
    spectator: 'Zuschaueransicht – Hände bleiben geheim.',
    missionsLabel: 'Crew-Missionen',
    trickLabel: 'Aktueller Stich',
    handLabel: 'Deine geheime Hand',
    standings: 'Runde',
    tricksWon: 'Stiche',
    cards: 'Karten',
    win: 'Alle 3 Laternen leuchten – Crew-Sieg!',
    loss: 'Eine Mission ging verloren – Niederlage.',
    playAgain: 'Nochmal spielen',
    missionDone: 'Erfüllt',
    missionFail: 'Verloren',
    missionOpen: 'Offen',
    mustFollow: 'Angespielte Farbe bedienen, wenn möglich.',
    playCard: 'Spielen',
    suits: {
      amber: { name: 'Bernstein', glyph: '◆' },
      jade: { name: 'Jade', glyph: '♣' },
      cobalt: { name: 'Kobalt', glyph: '●' },
      crimson: { name: 'Karmin', glyph: '★' },
    },
  },
  vi: {
    title: 'Lanterns',
    trick: 'Lượt',
    trump: 'Chất chủ',
    lead: 'Chất dẫn',
    none: 'Tùy chọn',
    turn: 'Đang đi',
    waiting: 'Đang chờ người đến lượt…',
    spectator: 'Chế độ khán giả — bài trên tay được giữ kín.',
    missionsLabel: 'Nhiệm vụ đội',
    trickLabel: 'Lượt hiện tại',
    handLabel: 'Bài bí mật của bạn',
    standings: 'Thành viên',
    tricksWon: 'lượt thắng',
    cards: 'lá',
    win: 'Cả 3 đèn lồng đã sáng — Cả đội chiến thắng!',
    loss: 'Một nhiệm vụ thất bại — Cả đội thua.',
    playAgain: 'Chơi lại',
    missionDone: 'Xong',
    missionFail: 'Hỏng',
    missionOpen: 'Mở',
    mustFollow: 'Phải theo chất dẫn nếu còn trên tay.',
    playCard: 'Đánh',
    suits: {
      amber: { name: 'Hổ phách', glyph: '◆' },
      jade: { name: 'Ngọc bích', glyph: '♣' },
      cobalt: { name: 'Xanh lam', glyph: '●' },
      crimson: { name: 'Đỏ thẫm', glyph: '★' },
    },
  },
};
