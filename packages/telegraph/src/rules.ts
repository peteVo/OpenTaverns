export const rules = {
  title: 'Telegraph',
  summary: 'Swap adjacent signal tiles or rotate 2×2 relays on a shared 4×4 board to complete secret transmission patterns before rivals.',
  quick: [
    'Everyone shares a 4×4 relay board of four signal symbols: Dot, Dash, Pulse, and Relay.',
    'Each operator holds 2 secret target patterns hidden from rivals and spectators.',
    'On your turn, either swap two orthogonally adjacent tiles or rotate any 2×2 block clockwise.',
    'Matched patterns auto-claim for +1 point and draw a replacement. First to 4 points or highest after 12 rounds wins.',
  ],
  sections: [
    {
      id: 'patterns',
      title: 'Target patterns',
      paragraphs: [
        'Line 3 requires three matching symbols in a row or column. Square 2×2 requires a full 2×2 block of one symbol.',
        'L-shape requires any three matching symbols inside a 2×2 block. Diag 3 requires three matching symbols on a diagonal.',
      ],
    },
    {
      id: 'endgame',
      title: 'Claiming & victory',
      paragraphs: [
        'If your move completes both secret patterns at once, you claim both immediately for +2 points.',
        'The game ends immediately when someone reaches 4 points, or after Round 12 completes.',
      ],
    },
  ],
} as const;

export const rulesByLanguage = {
  en: rules,
  de: {
    title: 'Telegraph',
    summary: 'Tausche benachbarte Signalplättchen oder drehe 2×2-Blöcke auf einem gemeinsamen 4×4-Feld, um geheime Muster zu erfüllen.',
    quick: [
      'Alle teilen ein 4×4-Relaisfeld aus vier Symbolen: Punkt, Strich, Puls und Relais.',
      'Alle halten 2 geheime Zielmuster, verborgen vor anderen und Zuschauenden.',
      'Tausche im Zug zwei orthogonal benachbarte Felder oder drehe einen 2×2-Block im Uhrzeigersinn.',
      'Erfüllte Muster zählen sofort +1 Punkt und ziehen nach. 4 Punkte oder die Führung nach 12 Runden gewinnen.',
    ],
    sections: [
      {
        id: 'patterns',
        title: 'Zielmuster',
        paragraphs: [
          'Linie 3 verlangt drei gleiche Symbole waagerecht oder senkrecht. Quadrat 2×2 verlangt einen vollen 2×2-Block.',
          'L-Form verlangt drei gleiche Symbole in einem 2×2-Block. Diagonale 3 verlangt drei gleiche Symbole diagonal.',
        ],
      },
      {
        id: 'endgame',
        title: 'Wertung & Spielende',
        paragraphs: [
          'Erfüllt ein Zug beide Muster gleichzeitig, erhältst du sofort +2 Punkte.',
          'Die Partie endet sofort bei 4 Punkten oder nach Ende von Runde 12.',
        ],
      },
    ],
  },
  vi: {
    title: 'Telegraph',
    summary: 'Hoán đổi ô tín hiệu kề nhau hoặc xoay khối 2×2 trên bảng chung 4×4 để hoàn thành mẫu bí mật trước đối thủ.',
    quick: [
      'Cả bàn dùng chung bảng 4×4 gồm bốn ký hiệu: Chấm, Gạch, Xung và Rơ-le.',
      'Mỗi người giữ 2 thẻ mẫu bí mật, ẩn hoàn toàn với đối thủ và khán giả.',
      'Đến lượt, chọn đổi chỗ hai ô kề nhau hoặc xoay một khối 2×2 theo chiều kim đồng hồ.',
      'Mẫu khớp tự động ghi +1 điểm và rút thẻ mới. Ai đạt 4 điểm trước hoặc cao nhất sau 12 vòng thắng.',
    ],
    sections: [
      {
        id: 'patterns',
        title: 'Các mẫu mục tiêu',
        paragraphs: [
          'Đường 3 cần ba ký hiệu giống nhau thẳng hàng ngang hoặc dọc. Vuông 2×2 cần cả khối 2×2 cùng ký hiệu.',
          'Chữ L cần ba ký hiệu giống nhau trong một khối 2×2. Chéo 3 cần ba ký hiệu giống nhau trên đường chéo.',
        ],
      },
      {
        id: 'endgame',
        title: 'Ghi điểm & kết thúc',
        paragraphs: [
          'Nếu một nước đi khớp cả hai mẫu cùng lúc, bạn nhận ngay +2 điểm.',
          'Trò chơi kết thúc ngay khi có người đạt 4 điểm hoặc hết vòng 12.',
        ],
      },
    ],
  },
} as const;
