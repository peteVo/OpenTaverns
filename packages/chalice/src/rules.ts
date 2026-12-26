export type RulesSection = { id: string; title: string; paragraphs: string[] };
export type RulesEntry = { title: string; summary: string; quick: string[]; sections: RulesSection[] };
export const rulesByLanguage: Record<'en' | 'de' | 'vi', RulesEntry> = {
  en: {
    title: 'Chalice',
    summary: 'Bluff with secret Rose and Skull coasters: stack hidden tiles, outbid rivals, and flip safe Roses to earn 2 points.',
    quick: [
      'Each player holds 3 Roses and 1 Skull. Everyone places 1 hidden coaster to open the round.',
      'On your turn, place another hidden coaster or bid how many Roses you can safely reveal (raising or passing during bidding).',
      'The highest bidder flips all of their own coasters first, then rivals’ top unflipped coasters. Hitting a Skull costs you 1 random coaster.',
    ],
    sections: [
      { id: 'victory', title: 'Winning & hidden coasters', paragraphs: ['Reach 2 points or be the last player with coasters to win. Unflipped coasters stay masked to opponents; only you see your hand and stack.'] },
    ],
  },
  de: {
    title: 'Chalice',
    summary: 'Bluffe mit geheimen Rosen- und Totenkopf-Untersetzern: verdeckt stapeln, überbieten und sichere Rosen aufdecken.',
    quick: [
      'Alle starten mit 3 Rosen und 1 Schädel und legen zunächst 1 verdeckten Untersetzer.',
      'Lege einen weiteren Untersetzer oder biete, wie viele Rosen du aufdecken kannst (erhöhen oder passen).',
      'Das höchste Gebot deckt zuerst alle eigenen, dann fremde oberste Untersetzer auf. Ein Schädel kostet 1 zufälligen Untersetzer.',
    ],
    sections: [
      { id: 'victory', title: 'Sieg & Geheimhaltung', paragraphs: ['2 Punkte oder als letzte Person übrig bleiben gewinnt. Verdeckte Untersetzer bleiben vor Gegnern verborgen.'] },
    ],
  },
  vi: {
    title: 'Chalice',
    summary: 'Đánh lừa bằng đế lót ly Hoa hồng và Đầu lâu: xếp úp, đấu giá số lượng và lật đủ Hoa hồng để ghi 2 điểm.',
    quick: [
      'Mỗi người có 3 Hoa hồng và 1 Đầu lâu, mở vòng bằng cách úp 1 đế lót ly bí mật.',
      'Đến lượt, úp thêm 1 đế hoặc hô số Hoa hồng có thể lật an toàn (nâng giá hoặc bỏ qua khi đấu giá).',
      'Người thắng thầu phải lật hết chồng mình trước, rồi chọn chồng người khác. Lật trúng Đầu lâu mất 1 đế ngẫu nhiên.',
    ],
    sections: [
      { id: 'victory', title: 'Thắng & thông tin kín', paragraphs: ['Đạt 2 điểm hoặc là người cuối cùng còn đế sẽ thắng. Các đế úp luôn ẩn với đối thủ.'] },
    ],
  },
};
