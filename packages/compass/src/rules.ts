export type RulesSection = { id: string; title: string; paragraphs: string[] };
export type RulesEntry = { title: string; summary: string; quick: string[]; sections: RulesSection[] };

export const rulesByLanguage: Record<'en' | 'de' | 'vi', RulesEntry> = {
  en: {
    title: 'Compass',
    summary: 'Escalating exact-bid trick-taking: predict your exact trick count over 5 rounds — the dealer hook keeps everyone honest.',
    quick: [
      'Five rounds deal 2, 3, 4, 5, and 6 cards with one revealed trump suit each round.',
      'Bid how many tricks you will win clockwise. The dealer cannot make total bids equal the hand size.',
      'Follow the lead suit if you can. Highest trump wins, else highest card of the lead suit.',
      'Exact bid scores +20 + 10×bid; missing scores −10 per trick off.',
    ],
    sections: [
      { id: 'hook', title: 'The dealer hook', paragraphs: ['Because total bids can never equal the tricks available, at least one player always misses their contract.'] },
      { id: 'hands', title: 'Private hands', paragraphs: ['Your hand is private to your seat and hidden from opponents and spectators.'] },
    ],
  },
  de: {
    title: 'Compass',
    summary: 'Stichspiel mit exakten Ansagen: Sage in 5 Runden genau deine Stiche voraus – die Dealer-Regel erzwingt Spannung.',
    quick: [
      'Fünf Runden mit 2, 3, 4, 5 und 6 Karten und einer aufgedeckten Trumpffarbe.',
      'Reihum die exakte Stichzahl ansagen. Der Geber darf die Summe nicht exakt treffen.',
      'Farbzwang gilt. Höchster Trumpf sticht, sonst höchste angespielte Farbe.',
      'Exakte Ansage: +20 + 10×Ansage; Abweichung: −10 pro Stich daneben.',
    ],
    sections: [
      { id: 'hook', title: 'Die Geber-Regel', paragraphs: ['Da die Summe der Ansagen nie der Handgröße entspricht, verfehlt mindestens ein Spieler sein Ziel.'] },
      { id: 'hands', title: 'Verdeckte Karten', paragraphs: ['Nur dein Platz sieht deine Handkarten; Gegner und Zuschauer sehen sie nie.'] },
    ],
  },
  vi: {
    title: 'Compass',
    summary: 'Đánh bài ăn lượt đoán đúng số vòng thắng qua 5 ván tăng dần — luật chặn nhà cái tạo kịch tính mỗi ván.',
    quick: [
      '5 vòng chia lần lượt 2, 3, 4, 5, 6 lá với 1 chất chủ (trump) công khai.',
      'Theo chiều kim đồng hồ, hô đúng số lượt sẽ thắng. Người cuối không được hô tổng bằng số lá.',
      'Phải theo chất dẫn đầu nếu có. Chất chủ cao nhất thắng, hoặc lá cao nhất cùng chất dẫn.',
      'Đoán đúng: +20 + 10×số hô; lệch: −10 cho mỗi lượt chênh.',
    ],
    sections: [
      { id: 'hook', title: 'Luật chặn người cuối', paragraphs: ['Tổng số lượt hô không bao giờ bằng số lượt có trong vòng nên luôn có ít nhất một người bị lệch.'] },
      { id: 'hands', title: 'Bài riêng kín', paragraphs: ['Chỉ ghế của bạn thấy bài trên tay; đối thủ và khán giả không bao giờ thấy.'] },
    ],
  },
};
