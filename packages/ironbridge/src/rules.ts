export const rules = {
  title: 'Ironbridge',
  summary: 'Two asymmetric factions — Vanguard vs Sappers — battle in a tug-of-war duel across five iron bridge spans.',
  quick: [
    'Strictly 2 players: Vanguard pushes toward +3; Sappers push toward −3.',
    'A span is controlled at ≥ +2 (Vanguard) or ≤ −2 (Sappers).',
    'Play 1 card from your private 4-card faction hand onto any span and draw a replacement.',
    'Control 3 spans immediately to win, or lead in controlled spans (then net push) after 8 clashes.',
  ],
  sections: [
    { id: 'factions', title: 'Asymmetric decks', paragraphs: ['Vanguard favors heavy direct pushes (Shieldwall, Charge, Banner, Siege, Rally). Sappers favor disruption and flanks (Mine, Flank, Smoke, Breach, Sabotage).'] },
    { id: 'victory', title: 'Winning the bridge', paragraphs: ['Taking 3 spans ends the duel on the spot. After 16 total plays, most controlled spans wins (tiebreak: net balance).'] },
  ],
} as const;

export const rulesByLanguage = {
  en: rules,
  de: {
    title: 'Ironbridge',
    summary: 'Zwei ungleiche Fraktionen – Vorhut gegen Pioniere – ringen im Tauziehen um fünf Brückenfelder.',
    quick: [
      'Reines Duell zu zweit: Vorhut drückt zu +3, Pioniere zu −3.',
      'Kontrolle ab ≥ +2 (Vorhut) bzw. ≤ −2 (Pioniere).',
      'Spiele 1 Karte aus deiner geheimen 4er-Hand auf ein Brückenfeld und ziehe nach.',
      '3 kontrollierte Felder gewinnen sofort, sonst nach 8 Runden.',
    ],
    sections: [
      { id: 'factions', title: 'Asymmetrische Decks', paragraphs: ['Vorhut setzt auf wuchtigen Druck; Pioniere auf Flanken und Störaktionen.'] },
      { id: 'victory', title: 'Sieg an der Brücke', paragraphs: ['Bei 3 Feldern endet das Duell sofort, sonst entscheidet die Mehrheit nach 16 Zügen.'] },
    ],
  },
  vi: {
    title: 'Ironbridge',
    summary: 'Hai phe bất đối xứng — Tiên phong đấu Công binh — giành quyền kiểm soát năm nhịp cầu sắt.',
    quick: [
      'Đấu tay đôi 2 người: Tiên phong đẩy về +3, Công binh đẩy về −3.',
      'Kiểm soát nhịp cầu khi đạt ≥ +2 (Tiên phong) hoặc ≤ −2 (Công binh).',
      'Đánh 1 thẻ từ tay 4 lá bí mật lên một nhịp cầu và rút bù.',
      'Kiểm soát 3 nhịp cầu thắng ngay, hoặc dẫn đầu sau 8 lượt đối đầu.',
    ],
    sections: [
      { id: 'factions', title: 'Bộ bài bất đối xứng', paragraphs: ['Tiên phong thiên về sức ép trực diện; Công binh thiên về đánh sườn và phá nhịp.'] },
      { id: 'victory', title: 'Giành chiến thắng', paragraphs: ['Đạt 3 nhịp cầu kết thúc ngay; sau 16 nước đi so số nhịp rồi tổng lực đẩy.'] },
    ],
  },
} as const;
