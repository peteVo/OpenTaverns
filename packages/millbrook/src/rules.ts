export const rules = {
  title: 'Millbrook',
  summary: 'Place two workers each season across shared village slots, gather resources, fulfill building contracts, and pay winter grain upkeep.',
  quick: [
    'Play 4 seasons (Spring to Winter) with 2 workers per player each season.',
    'Choose 1 open village slot per turn; occupied slots are blocked until next season.',
    'Optionally fulfill 1 affordable building contract on your turn for 3–6 pts.',
    'Each season ends with 1 grain upkeep (or −1 pt). Highest score after Winter wins.',
  ],
  sections: [
    { id: 'slots', title: 'Village slots', paragraphs: ['Forest (+2 wood), Quarry (+2 stone), Granary (+2 grain), Market (+2 coin, +1 grain), Guildhall (+1 wood/stone/coin), Chapel (+2 pts & start player), Sawmill (+1 wood, +1 coin), and Farm (+1 grain, +1 coin).'] },
    { id: 'upkeep', title: 'Contracts & upkeep', paragraphs: ['Building contracts replace from the deck when claimed. Always keep at least 1 grain per season to avoid a −1 pt penalty.'] },
  ],
} as const;

export const rulesByLanguage = {
  en: rules,
  de: {
    title: 'Millbrook',
    summary: 'Setze pro Jahreszeit zwei Arbeiter auf freie Dorffelder, sammle Rohstoffe, baue Verträge und zahle die Korn-Versorgung.',
    quick: [
      '4 Jahreszeiten (Frühling bis Winter), je 2 Arbeiter pro Person.',
      'Wähle ein freies Dorffeld; besetzte Felder bleiben bis zur nächsten Jahreszeit gesperrt.',
      'Optional kannst du im selben Zug 1 bezahlbaren Bauvertrag erfüllen (3–6 Pkt.).',
      'Pro Jahreszeit 1 Korn abgeben (sonst −1 Pkt.). Höchster Stand nach dem Winter gewinnt.',
    ],
    sections: [
      { id: 'slots', title: 'Dorffelder', paragraphs: ['Wald (+2 Holz), Steinbruch (+2 Stein), Speicher (+2 Korn), Markt (+2 Münzen, +1 Korn), Gildenhalle (+1 Holz/Stein/Münze), Kapelle (+2 Pkt. & Startrecht), Sägewerk (+1 Holz, +1 Münze), Hof (+1 Korn, +1 Münze).'] },
      { id: 'upkeep', title: 'Verträge & Versorgung', paragraphs: ['Erfüllte Verträge werden sofort ersetzt. Halte mindestens 1 Korn für den Saisonwechsel bereit.'] },
    ],
  },
  vi: {
    title: 'Millbrook',
    summary: 'Đặt 2 nhân công mỗi mùa vào các ô làng chung, gom tài nguyên, xây hợp đồng và nộp lúa cuối mùa.',
    quick: [
      '4 mùa (Xuân đến Đông), mỗi mùa có 2 nhân công mỗi người.',
      'Chọn 1 ô làng trống; ô đã đặt sẽ bị khóa đến mùa sau.',
      'Có thể hoàn thành thêm 1 hợp đồng xây dựng đủ tài nguyên (3–6 điểm) ngay trong lượt.',
      'Cuối mỗi mùa nộp 1 lúa (thiếu bị −1 điểm). Cao điểm nhất sau mùa Đông thắng.',
    ],
    sections: [
      { id: 'slots', title: 'Các ô làng', paragraphs: ['Rừng (+2 gỗ), Mỏ đá (+2 đá), Kho lúa (+2 lúa), Chợ (+2 xu, +1 lúa), Hội quán (+1 gỗ/đá/xu), Nhà nguyện (+2 điểm & đi trước), Xưởng cưa (+1 gỗ, +1 xu), Trang trại (+1 lúa, +1 xu).'] },
      { id: 'upkeep', title: 'Hợp đồng & duy trì', paragraphs: ['Hợp đồng đã xây sẽ rút mới thay thế. Hãy giữ ít nhất 1 lúa mỗi mùa để không bị trừ điểm.'] },
    ],
  },
} as const;
