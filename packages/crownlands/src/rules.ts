export const rules = {
  title: 'Crownlands',
  summary: 'Play two secret command cards each round from an identical five-card hand to seize majorities across six connected provinces.',
  quick: [
    'Every round each ruler starts with the same 5 commands: Deploy, March, Tax, Reinforce, and Decree.',
    'Play 2 commands per round on your turn. After everyone plays 2 commands, unplayed hands recycle in full.',
    'Provinces score after Rounds 2 and 4: +4 sole majority, +2 tied majority, and +1 for second place in 3–5 player games.',
    'Decree awards +2 points and breaks province ties for the rest of that round.',
  ],
  sections: [
    {
      id: 'commands',
      title: 'The five commands',
      paragraphs: [
        'Deploy adds +2 influence in one province. March adds +1 in a province and +1 in each adjacent province.',
        'Tax grants +2 points immediately. Reinforce adds +3 in a province where you already have influence, or +1 otherwise. Decree grants +2 points and claims the round tiebreaker.',
      ],
    },
    {
      id: 'scoring',
      title: 'Majority scoring & endgame',
      paragraphs: [
        'Only Rounds 2 and 4 score all six provinces. A province with zero influence awards nothing.',
        'If the Decree holder is tied for first in a province, they win the sole +4 majority. Highest total score after Round 4 wins.',
      ],
    },
  ],
} as const;

export const rulesByLanguage = {
  en: rules,
  de: {
    title: 'Crownlands',
    summary: 'Spiele pro Runde zwei verdeckte Befehlskarten aus einer identischen Fünferhand, um Mehrheiten in sechs Provinzen zu sichern.',
    quick: [
      'Jede Runde erhalten alle die gleichen 5 Befehle: Entsenden, Marsch, Steuer, Verstärken und Erlass.',
      'Spiele pro Runde 2 Befehle. Danach kehren alle ungespielten Karten komplett auf die Hand zurück.',
      'Provinzen werden nach Runde 2 und 4 gewertet: +4 alleinige Mehrheit, +2 geteilte Mehrheit, +1 für Platz 2 ab 3 Personen.',
      'Erlass bringt +2 Punkte und entscheidet Gleichstände für den Rest der Runde.',
    ],
    sections: [
      {
        id: 'commands',
        title: 'Die fünf Befehle',
        paragraphs: [
          'Entsenden legt +2 Einfluss in eine Provinz. Marsch legt +1 in eine Provinz und +1 in jede angrenzende Provinz.',
          'Steuer bringt sofort +2 Punkte. Verstärken legt +3 in eine bereits besetzte Provinz (sonst +1). Erlass bringt +2 Punkte und den Tiebreaker.',
        ],
      },
      {
        id: 'scoring',
        title: 'Mehrheitswertung & Spielende',
        paragraphs: [
          'Nur nach Runde 2 und 4 werden alle sechs Provinzen gewertet. Leere Provinzen geben keine Punkte.',
          'Ist die Person mit Erlass Teil eines Gleichstands um Platz 1, erhält sie allein +4. Höchste Punktzahl nach Runde 4 gewinnt.',
        ],
      },
    ],
  },
  vi: {
    title: 'Crownlands',
    summary: 'Đánh 2 thẻ lệnh bí mật mỗi vòng từ bộ 5 thẻ giống hệt nhau để giành đa số ở sáu tỉnh liên thông.',
    quick: [
      'Mỗi vòng mỗi người đều có đủ 5 thẻ: Điều quân, Hành quân, Thu thuế, Tiếp viện và Sắc lệnh.',
      'Đánh 2 thẻ mỗi vòng theo lượt. Hết vòng, cả bộ 5 thẻ được thu hồi nguyên vẹn.',
      'Chấm điểm các tỉnh sau vòng 2 và 4: +4 dẫn đầu tuyệt đối, +2 đồng hạng nhất, +1 hạng nhì (3–5 người).',
      'Sắc lệnh cho +2 điểm và phá thế hòa ở các tỉnh trong suốt vòng đó.',
    ],
    sections: [
      {
        id: 'commands',
        title: 'Năm thẻ lệnh',
        paragraphs: [
          'Điều quân đặt +2 ảnh hưởng vào một tỉnh. Hành quân đặt +1 vào tỉnh chọn và +1 vào mọi tỉnh kề.',
          'Thu thuế cộng ngay +2 điểm. Tiếp viện đặt +3 vào tỉnh đã có quân (hoặc +1 nếu chưa có). Sắc lệnh cộng +2 điểm và giữ quyền phá hòa.',
        ],
      },
      {
        id: 'scoring',
        title: 'Chấm điểm & kết thúc',
        paragraphs: [
          'Chỉ vòng 2 và vòng 4 mới chấm điểm toàn bộ 6 tỉnh. Tỉnh không có quân không cho điểm.',
          'Nếu người giữ Sắc lệnh đồng hạng nhất, họ thắng độc lập +4. Tổng điểm cao nhất sau vòng 4 chiến thắng.',
        ],
      },
    ],
  },
} as const;
