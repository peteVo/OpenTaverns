export type RulesSection = { id: string; title: string; paragraphs: string[] };
export type RulesEntry = { title: string; summary: string; quick: string[]; sections: RulesSection[] };
export const rulesByLanguage: Record<'en' | 'de' | 'vi', RulesEntry> = {
  en: {
    title: 'Scriptorium',
    summary: 'Build a personal deck of ink, ledgers, and guild engines to acquire Gilded Folios and Masterworks before the supply runs dry.',
    quick: [
      'Play cards from your 5-card hand (or tap Play All Coin) to generate coin, extra buys, and card draws.',
      'Buy Guild cards, Gilded Folios (+3 VP), or Masterworks (+6 VP) into your discard pile.',
      'End your turn to discard your hand and draw 5 fresh cards. Highest VP wins when Masterworks run out or 3 supply piles empty.',
    ],
    sections: [
      { id: 'decks', title: 'Private decks & end condition', paragraphs: ['Your hand and draw order stay private. Empty draw piles automatically reshuffle your discard pile.'] },
    ],
  },
  de: {
    title: 'Scriptorium',
    summary: 'Baue dein eigenes Deck aus Tinte, Kontobüchern und Gildenkarten, um Folianten und Meisterwerke zu erwerben.',
    quick: [
      'Spiele Karten aus deiner 5er-Hand (oder Alles Geld spielen), um Münzen, Käufe und Ziehungen zu sammeln.',
      'Kaufe Gildenkarten, Goldfolianten (+3 Pkt.) oder Meisterwerke (+6 Pkt.) auf deinen Ablagestapel.',
      'Beende deinen Zug und ziehe 5 neue Karten. Der höchste Punktestand gewinnt bei leeren Meisterwerken oder 3 leeren Stapeln.',
    ],
    sections: [
      { id: 'decks', title: 'Geheimes Deck & Spielende', paragraphs: ['Deine Hand und Nachziehreihenfolge bleiben geheim. Leere Nachziehstapel mischen den Ablagestapel neu.'] },
    ],
  },
  vi: {
    title: 'Scriptorium',
    summary: 'Xây dựng bộ bài mực, sổ cái và công xưởng để mua Sách Mạ Vàng và Kiệt Tác trước khi kho cạn.',
    quick: [
      'Đánh bài trên tay 5 lá (hoặc bấm Đánh hết tiền) để tạo xu, thêm lượt mua và rút bài.',
      'Mua bài Hội, Sách Mạ Vàng (+3 điểm) hoặc Kiệt Tác (+6 điểm) vào chồng bỏ.',
      'Kết thúc lượt để bỏ bài và rút 5 lá mới. Nhiều điểm nhất thắng khi hết Kiệt Tác hoặc cạn 3 chồng bài.',
    ],
    sections: [
      { id: 'decks', title: 'Bộ bài riêng & kết thúc', paragraphs: ['Bài trên tay và thứ tự chồng rút luôn được giữ kín. Chồng rút hết sẽ tự xào lại chồng bỏ.'] },
    ],
  },
};
