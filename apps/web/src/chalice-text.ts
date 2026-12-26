import type { SupportedLocale } from './i18n/registry';

type Text = {
  title: string; round: string; turn: string; bid: string; stacked: string;
  phaseOpening: string; phaseStack: string; phaseBid: string; phaseReveal: string;
  handLabel: string; rose: string; skull: string; hidden: string;
  placeHint: string; bidBtn: string; passBtn: string; flipBtn: (name: string) => string;
  mustSelf: string; waiting: string; spectator: string; players: string;
  points: string; out: string; passed: string; winner: string; playAgain: string;
};

export const chaliceText: Record<SupportedLocale, Text> = {
  en: {
    title: 'Chalice', round: 'Round', turn: 'Active', bid: 'Bid', stacked: 'Stacked',
    phaseOpening: 'Opening', phaseStack: 'Stack or bid', phaseBid: 'Bidding', phaseReveal: 'Reveal',
    handLabel: 'Your secret coasters', rose: 'Rose', skull: 'Skull', hidden: 'Hidden',
    placeHint: 'Tap a coaster to place it face-down, or open the bidding.',
    bidBtn: 'Bid Roses', passBtn: 'Pass', flipBtn: n => `Flip ${n}`,
    mustSelf: 'Flip all of your own coasters first.', waiting: 'Waiting for active player…',
    spectator: 'Spectator view — unflipped coasters stay hidden.', players: 'Table stacks',
    points: 'pts', out: 'Out', passed: 'Passed', winner: 'Winner', playAgain: 'Play again',
  },
  de: {
    title: 'Chalice', round: 'Runde', turn: 'Am Zug', bid: 'Gebot', stacked: 'Stapel',
    phaseOpening: 'Eröffnung', phaseStack: 'Legen oder bieten', phaseBid: 'Bietrunde', phaseReveal: 'Aufdecken',
    handLabel: 'Deine geheimen Untersetzer', rose: 'Rose', skull: 'Schädel', hidden: 'Verdeckt',
    placeHint: 'Lege einen Untersetzer verdeckt oder starte das Bieten.',
    bidBtn: 'Rosen bieten', passBtn: 'Passen', flipBtn: n => `${n} aufdecken`,
    mustSelf: 'Zuerst alle eigenen Untersetzer aufdecken.', waiting: 'Warten auf aktiven Zug…',
    spectator: 'Zuschaueransicht – verdeckte Untersetzer bleiben geheim.', players: 'Tischstapel',
    points: 'Pkt.', out: 'Raus', passed: 'Gepasst', winner: 'Sieg', playAgain: 'Nochmal spielen',
  },
  vi: {
    title: 'Chalice', round: 'Vòng', turn: 'Lượt', bid: 'Cược', stacked: 'Đang úp',
    phaseOpening: 'Mở vòng', phaseStack: 'Úp hoặc hô', phaseBid: 'Đấu giá', phaseReveal: 'Lật bài',
    handLabel: 'Đế lót ly bí mật của bạn', rose: 'Hoa hồng', skull: 'Đầu lâu', hidden: 'Úp',
    placeHint: 'Chọn một đế để úp xuống, hoặc bắt đầu hô giá.',
    bidBtn: 'Hô Hoa hồng', passBtn: 'Bỏ qua', flipBtn: n => `Lật ${n}`,
    mustSelf: 'Phải lật hết chồng của mình trước.', waiting: 'Đang chờ người đến lượt…',
    spectator: 'Chế độ khán giả — các đế úp luôn bí mật.', players: 'Các chồng trên bàn',
    points: 'điểm', out: 'Loại', passed: 'Bỏ qua', winner: 'Chiến thắng', playAgain: 'Chơi lại',
  },
  fr: {
    title: 'Chalice', round: 'Manche', turn: 'Actif', bid: 'Enchère', stacked: 'Empilés',
    phaseOpening: 'Ouverture', phaseStack: 'Poser ou parier', phaseBid: 'Enchères', phaseReveal: 'Révélation',
    handLabel: 'Vos sous-verres secrets', rose: 'Rose', skull: 'Crâne', hidden: 'Caché',
    placeHint: 'Posez un sous-verre face cachée ou lancez les enchères.',
    bidBtn: 'Parier Roses', passBtn: 'Passer', flipBtn: n => `Retourner ${n}`,
    mustSelf: 'Retournez d’abord tous vos propres sous-verres.', waiting: 'En attente du joueur actif…',
    spectator: 'Vue spectateur — sous-verres cachés.', players: 'Piles de la table',
    points: 'pts', out: 'Éliminé', passed: 'Passé', winner: 'Vainqueur', playAgain: 'Rejouer',
  },
  es: {
    title: 'Chalice', round: 'Ronda', turn: 'Activo', bid: 'Puja', stacked: 'Apilados',
    phaseOpening: 'Apertura', phaseStack: 'Poner o pujar', phaseBid: 'Pujas', phaseReveal: 'Revelar',
    handLabel: 'Tus posavasos secretos', rose: 'Rosa', skull: 'Calavera', hidden: 'Oculto',
    placeHint: 'Coloca un posavasos boca abajo o abre la puja.',
    bidBtn: 'Pujar Rosas', passBtn: 'Pasar', flipBtn: n => `Voltear ${n}`,
    mustSelf: 'Voltea primero todos tus propios posavasos.', waiting: 'Esperando al jugador activo…',
    spectator: 'Vista espectador — posavasos ocultos.', players: 'Pilas en mesa',
    points: 'pts', out: 'Fuera', passed: 'Pasó', winner: 'Ganador', playAgain: 'Jugar de nuevo',
  },
};
