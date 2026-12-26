export type RulesSection = { id: string; title: string; paragraphs: string[] };
export type RulesEntry = { title: string; summary: string; quick: string[]; sections: RulesSection[] };
export const rulesByLanguage: Record<'en' | 'de' | 'vi', RulesEntry> = {
  en: {
    title: 'Beacon',
    summary: 'Cooperative party word game: submit secret one-word clues so the rotating Guesser identifies the hidden word — duplicate clues cancel!',
    quick: [
      'Each round, one player is the Guesser and does not see the secret word.',
      'Everyone else secretly submits one-word clues. Identical clues cancel out before the Guesser sees them.',
      'The Guesser makes one guess or passes. Reach 6 of 8 rounds together for a Crew victory.',
    ],
    sections: [
      { id: 'secrecy', title: 'Hidden clues & duplicates', paragraphs: ['Clues remain sealed until every clue-giver locks in. Matching stems or folded words cancel automatically.'] },
    ],
  },
  de: {
    title: 'Beacon',
    summary: 'Kooperatives Wortspiel: Gib geheime Ein-Wort-Hinweise für die ratende Person – doppelte Hinweise entfallen!',
    quick: [
      'Jede Runde sieht eine Person das geheime Wort nicht.',
      'Alle anderen senden verdeckt je einen Hinweis. Gleiche Hinweise streichen sich gegenseitig.',
      'Rate einmal oder passe. Schafft gemeinsam 6 von 8 Runden für den Crew-Sieg.',
    ],
    sections: [
      { id: 'secrecy', title: 'Geheime Hinweise', paragraphs: ['Hinweise bleiben bis zum Lock aller versiegelt. Identische Wörter entfallen automatisch.'] },
    ],
  },
  vi: {
    title: 'Beacon',
    summary: 'Trò chơi đoán từ phối hợp: mọi người gửi gợi ý 1 từ bí mật — gợi ý trùng nhau sẽ bị hủy trước khi người đoán thấy!',
    quick: [
      'Mỗi vòng, một người đoán sẽ không nhìn thấy từ bí mật.',
      'Những người còn lại gửi bí mật 1 từ gợi ý. Các từ trùng nhau bị loại bỏ tự động.',
      'Người đoán trả lời một lần hoặc bỏ qua. Đạt 6/8 vòng để cả đội chiến thắng.',
    ],
    sections: [
      { id: 'secrecy', title: 'Gợi ý kín & lọc trùng', paragraphs: ['Gợi ý được giữ kín trên máy chủ cho đến khi tất cả khóa xong.'] },
    ],
  },
};
