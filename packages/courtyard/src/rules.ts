export type RulesSection = { id: string; title: string; paragraphs: string[] };
export type RulesEntry = { title: string; summary: string; quick: string[]; sections: RulesSection[] };
export const rulesByLanguage: Record<'en' | 'de' | 'vi', RulesEntry> = {
  en: {
    title: 'Courtyard',
    summary: 'Draft polyomino garden tiles from a circular ring, rotate them, and pack your 6×6 courtyard for blossoms, fountains, and full lines.',
    quick: [
      'Choose 1 of the next 3 tiles ahead of the Gardener pawn, rotate it 0°–270°, and place it on empty squares in your 6×6 grid.',
      'Or tap any empty cell with Pebble Fill to place a single stone square if nothing fits.',
      'After 6 rounds, score +4 per full row/column, +2 per cell in your largest Blossom cluster, +3 per Fountain beside a Blossom, and −1 per empty cell.',
    ],
    sections: [
      { id: 'solo', title: '1–5 players', paragraphs: ['Play solo to chase a high score or compete with up to 5 gardeners over the same shared tile ring.'] },
    ],
  },
  de: {
    title: 'Courtyard',
    summary: 'Wähle Polyomino-Gartenplättchen aus einem Ring, drehe sie und fülle deinen 6×6-Innenhof mit Blüten, Brunnen und vollen Reihen.',
    quick: [
      'Wähle 1 der nächsten 3 Plättchen vor der Gärtnerfigur, drehe es 0°–270° und lege es auf freie Felder.',
      'Oder nutze den Kieselstein, um ein einzelnes freies Feld zu füllen.',
      'Nach 6 Runden zählen volle Reihen/Spalten (+4), größte Blütenfläche (+2/Feld), Brunnen neben Blüten (+3) und freie Felder (−1).',
    ],
    sections: [
      { id: 'solo', title: '1–5 Personen', paragraphs: ['Spiele allein auf Rekordjagd oder zu fünft am selben Plättchenring.'] },
    ],
  },
  vi: {
    title: 'Courtyard',
    summary: 'Chọn gạch vườn đa hình từ vòng tròn, xoay và xếp khít sân 6×6 để nối hoa, đài phun nước và hàng đầy.',
    quick: [
      'Chọn 1 trong 3 viên gạch phía trước Người làm vườn, xoay 0°–270° rồi đặt vào ô trống trên sân 6×6.',
      'Hoặc chọn Đá cuội để lấp một ô trống đơn lẻ khi không vừa.',
      'Sau 6 vòng: +4 mỗi hàng/cột đầy, +2 mỗi ô cụm Hoa lớn nhất, +3 mỗi Đài phun cạnh Hoa, −1 mỗi ô trống.',
    ],
    sections: [
      { id: 'solo', title: '1–5 người chơi', paragraphs: ['Chơi một mình săn điểm cao hoặc cùng tối đa 5 người chia sẻ vòng gạch.'] },
    ],
  },
};
