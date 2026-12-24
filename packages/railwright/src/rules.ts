export const rules = {
  title: 'Railwright',
  summary: 'Draft colored carriage cards, claim key railway routes across 10 cities, and connect your two secret destination contracts.',
  quick: [
    'Start with 4 carriage cards and 2 secret destination contracts hidden from rivals.',
    'On your turn, either Draw 2 carriage cards or Claim 1 open route matching its color and length.',
    'Routes earn 1/2/4 pts (length 1/2/3). Endgame triggers at 10 claimed routes or after Round 16.',
    'Completed contracts award their bonus; incomplete ones cost −2 pts. Most routes earns +3 pts.',
  ],
  sections: [
    { id: 'routes', title: 'Claiming routes', paragraphs: ['Each route has one color (Red, Blue, Gold, Green) and length (1–3). Spend matching carriage cards from your private hand to claim it.'] },
    { id: 'contracts', title: 'Secret contracts & scoring', paragraphs: ['Contracts are checked by continuous connected paths of your own claimed routes. Most routes claimed grants a +3 bonus.'] },
  ],
} as const;

export const rulesByLanguage = {
  en: rules,
  de: {
    title: 'Railwright',
    summary: 'Ziehe farbige Waggonkarten, sichere Bahnstrecken zwischen 10 Städten und erfülle deine zwei geheimen Zielaufträge.',
    quick: [
      'Starte mit 4 Waggonkarten und 2 geheimen Zielaufträgen.',
      'Im Zug: 2 Waggonkarten ziehen ODER 1 freie Strecke in passender Farbe und Länge bauen.',
      'Strecken bringen 1/2/4 Pkt. (Länge 1/2/3). Spielende ab 10 gebauten Strecken oder nach Runde 16.',
      'Erfüllte Aufträge geben ihren Bonus; unerfüllte kosten −2 Pkt. Die meisten Strecken geben +3 Pkt.',
    ],
    sections: [
      { id: 'routes', title: 'Strecken bauen', paragraphs: ['Jede Strecke hat eine Farbe (Rot, Blau, Gold, Grün) und Länge (1–3). Zahle passende Karten aus deiner Hand.'] },
      { id: 'contracts', title: 'Aufträge & Wertung', paragraphs: ['Aufträge zählen nur bei durchgehender Verbindung eigener Strecken. Die meisten Strecken bringen +3 Pkt.'] },
    ],
  },
  vi: {
    title: 'Railwright',
    summary: 'Rút thẻ toa tàu theo màu, chiếm các tuyến đường sắt nối 10 thành phố và hoàn thành 2 hợp đồng bí mật.',
    quick: [
      'Bắt đầu với 4 thẻ toa tàu và 2 hợp đồng đích bí mật.',
      'Đến lượt: Rút 2 thẻ toa HOẶC chiếm 1 tuyến đường trống đúng màu và độ dài.',
      'Tuyến dài 1/2/3 cho 1/2/4 điểm. Kết thúc khi có 10 tuyến được xây hoặc hết vòng 16.',
      'Hoàn thành hợp đồng được cộng thưởng; chưa xong bị −2 điểm. Nhiều tuyến nhất được +3 điểm.',
    ],
    sections: [
      { id: 'routes', title: 'Chiếm tuyến đường', paragraphs: ['Mỗi tuyến có một màu (Đỏ, Xanh dương, Vàng, Xanh lá) và độ dài 1–3. Dùng thẻ cùng màu trên tay để xây.'] },
      { id: 'contracts', title: 'Hợp đồng & tính điểm', paragraphs: ['Hợp đồng được tính khi có đường nối liên tục bằng các tuyến của riêng bạn. Nhiều tuyến nhất cộng +3 điểm.'] },
    ],
  },
} as const;
