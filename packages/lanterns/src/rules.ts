export const rules = {
  title: 'Lanterns',
  summary: 'Cooperative trick-taking across 28 lantern cards — work together so the right keeper wins each of the 3 public mission cards.',
  quick: [
    'Four suits ranked 1–7: Amber, Jade, Cobalt, and Crimson (trump).',
    'You must follow the lead suit if you hold one.',
    'The highest Crimson trump (or highest card of the lead suit) wins the trick.',
    'Complete all 3 public missions together to win; if the wrong keeper wins a mission card, the crew loses.',
  ],
  sections: [
    { id: 'tricks', title: 'Following suit and trump', paragraphs: ['The trick leader plays any card to set the lead suit. Every other keeper must match that suit if able. Crimson always beats other suits, and the winner leads the next trick.'] },
    { id: 'missions', title: 'Crew missions', paragraphs: ['Three high cards (6 or 7) are assigned publicly to seats at the start. Help each designated keeper win the trick containing their card. Once all 3 are completed, the crew wins immediately.'] },
  ],
} as const;

export const rulesByLanguage = {
  en: rules,
  de: {
    title: 'Lanterns',
    summary: 'Kooperatives Stichspiel mit 28 Laternenkarten – sorgt gemeinsam dafür, dass die richtige Person jede der 3 Missionskarten gewinnt.',
    quick: [
      'Vier Farben mit Werten 1–7: Bernstein, Jade, Kobalt und Karminrot (Trumpf).',
      'Bedienpflicht: Die angespielte Farbe muss bedient werden.',
      'Der höchste Karminrot-Trumpf oder die höchste Karte der angespielten Farbe sticht.',
      'Alle 3 Missionen gemeinsam erfüllen; nimmt jemand Falsches eine Missionskarte, verliert die Crew.',
    ],
    sections: [
      { id: 'tricks', title: 'Bedienpflicht und Trumpf', paragraphs: ['Wer anspielt, gibt die Farbe vor. Alle anderen müssen bedienen, wenn möglich. Karminrot sticht jede andere Farbe.'] },
      { id: 'missions', title: 'Crew-Missionen', paragraphs: ['Drei hohe Karten (6 oder 7) sind öffentlich zugewiesen. Gewinnt die richtige Person den Stich mit der Karte, ist die Mission erfüllt.'] },
    ],
  },
  vi: {
    title: 'Lanterns',
    summary: 'Đánh bài ăn lượt phối hợp 28 lá đèn lồng — cùng nhau giúp đúng người thắng cả 3 lá nhiệm vụ công khai.',
    quick: [
      'Bốn chất từ 1–7: Hổ phách, Ngọc bích, Xanh lam và Đỏ thẫm (chất chủ).',
      'Bắt buộc theo chất dẫn đầu nếu trên tay còn lá cùng chất.',
      'Lá Đỏ thẫm cao nhất (hoặc lá cao nhất của chất dẫn) thắng lượt.',
      'Hoàn thành cả 3 nhiệm vụ để cả đội thắng; nếu sai người lấy lá nhiệm vụ, đội thua ngay.',
    ],
    sections: [
      { id: 'tricks', title: 'Theo chất và chất chủ', paragraphs: ['Người dẫn đầu chọn chất. Các thành viên sau phải đánh cùng chất nếu có. Đỏ thẫm luôn thắng các chất khác.'] },
      { id: 'missions', title: 'Nhiệm vụ đồng đội', paragraphs: ['Ba lá cao (6 hoặc 7) được giao công khai cho các ghế. Giúp đúng người thắng lượt chứa lá đó để hoàn tất cả 3 nhiệm vụ.'] },
    ],
  },
} as const;
