export const rules = {
  title: 'Marketbell',
  summary: 'Trade four commodities using simultaneous sealed orders while market news and player demand shift prices each round.',
  quick: [
    'Start with 20g cash and 1 unit of a commodity. Prices start at 6g.',
    'Each round reveals Market News (+1 rising, −1 falling) for two goods.',
    'Submit one sealed order: Buy 1–2, Sell 1–2, or Hold. Orders stay hidden until all lock.',
    'After execution, prices shift by net demand + news (2g–14g). Highest net worth after Round 6 wins.',
  ],
  sections: [
    { id: 'orders', title: 'Sealed orders', paragraphs: ['Orders execute simultaneously at the round’s opening price, so rivals cannot front-run your trade.'] },
    { id: 'prices', title: 'Price shifts & valuation', paragraphs: ['Each net unit bought raises price by +1g; net sold lowers by −1g, plus Market News. Final score equals cash plus closing holdings value.'] },
  ],
} as const;

export const rulesByLanguage = {
  en: rules,
  de: {
    title: 'Marketbell',
    summary: 'Handle vier Waren mit verdeckten gleichzeitigen Aufträgen, während Marktnachrichten und Nachfrage die Kurse bewegen.',
    quick: [
      'Starte mit 20G und 1 Ware. Alle Startkurse liegen bei 6G.',
      'Jede Runde zeigt Marktnachrichten (+1 steigend, −1 fallend).',
      'Gib einen verdeckten Auftrag ab: Kaufen 1–2, Verkaufen 1–2 oder Halten.',
      'Kurse ändern sich durch Nachfrage + Nachrichten (2G–14G). Höchstes Vermögen nach Runde 6 gewinnt.',
    ],
    sections: [
      { id: 'orders', title: 'Verdeckte Aufträge', paragraphs: ['Alle Aufträge werden gleichzeitig zum Eröffnungskurs ausgeführt.'] },
      { id: 'prices', title: 'Kurse & Bewertung', paragraphs: ['Netto-Käufe heben den Kurs, Netto-Verkäufe senken ihn. Endwert = Bargeld + Bestandswert.'] },
    ],
  },
  vi: {
    title: 'Marketbell',
    summary: 'Giao dịch bốn loại hàng hóa bằng lệnh kín đồng thời khi tin tức thị trường và cung cầu làm biến động giá.',
    quick: [
      'Khởi đầu với 20v tiền mặt và 1 hàng hóa. Giá mở cửa đều là 6v.',
      'Mỗi vòng công bố Tin thị trường (+1 tăng, −1 giảm).',
      'Đặt một lệnh kín: Mua 1–2, Bán 1–2 hoặc Giữ.',
      'Giá đổi theo cung cầu + tin tức (2v–14v). Tài sản ròng cao nhất sau vòng 6 thắng.',
    ],
    sections: [
      { id: 'orders', title: 'Lệnh kín', paragraphs: ['Mọi lệnh được khớp đồng thời ở giá mở cửa vòng đó.'] },
      { id: 'prices', title: 'Giá & định giá', paragraphs: ['Lượng mua ròng tăng giá, bán ròng giảm giá. Tổng điểm = tiền mặt + giá trị hàng tồn.'] },
    ],
  },
} as const;
