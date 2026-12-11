const en = {
  exit: 'Back to Game Shelf', language: 'Language', edition: 'TIDECALL / PRACTICE',
  title: 'Follow the lead', objective: 'Play a card of the same suit as the lead card.',
  local: 'A short solo lesson. It doesn’t create a table or save a score.',
  trick: 'Public trick', lead: 'Lead card', played: 'Your play', hand: 'Your practice hand',
  choose: 'Select a card, then confirm to play it.', confirm: 'Play selected card',
  retry: 'Try again', skip: 'Skip lesson', complete: 'Card played',
  success: (suit: string) => `You followed ${suit}.`,
  skipped: 'Lesson skipped', skippedBody: 'No card was played.',
  hint: 'What does following suit mean?', hintBody: (suit: string) =>
    `The first card sets the lead suit. When you have a ${suit} card, play it instead of another suit. Rank doesn’t change this rule.`,
  'choose-card': 'Select a card from your hand first.',
  'invalid-card': 'Select a card still in your hand.',
  'follow-suit': (suit: string) => `Follow ${suit} while you still have a ${suit} card. No card was played.`,
  suits: { WAVE: 'Wave', WIND: 'Wind', REEF: 'Reef', SUN: 'Sun' },
};

export const tidecallLessonText: Record<'en' | 'de' | 'vi', typeof en> = {
  en,
  de: {
    exit: 'Zurück zum Spielregal', language: 'Sprache', edition: 'TIDECALL / ÜBUNG',
    title: 'Bediene die angespielte Farbe', objective: 'Spiele eine Karte in der Farbe der zuerst gespielten Karte.',
    local: 'Eine kurze Solo-Übung. Sie erstellt keinen Tisch und speichert keine Punkte.',
    trick: 'Offener Stich', lead: 'Zuerst gespielt', played: 'Deine Karte', hand: 'Deine Übungshand',
    choose: 'Wähle eine Karte und bestätige, um sie zu spielen.', confirm: 'Gewählte Karte spielen',
    retry: 'Erneut versuchen', skip: 'Übung überspringen', complete: 'Karte gespielt',
    success: suit => `Du hast die Farbe ${suit} bedient.`,
    skipped: 'Übung übersprungen', skippedBody: 'Es wurde keine Karte gespielt.',
    hint: 'Was heißt Farbe bedienen?', hintBody: suit =>
      `Die erste Karte bestimmt die Farbe. Wenn du eine Karte der Farbe ${suit} hast, musst du sie spielen. Ihr Wert spielt dabei keine Rolle.`,
    'choose-card': 'Wähle zuerst eine Karte aus deiner Hand.',
    'invalid-card': 'Wähle eine Karte, die du noch auf der Hand hast.',
    'follow-suit': suit => `Bediene die Farbe ${suit}, solange du eine passende Karte hast. Es wurde keine Karte gespielt.`,
    suits: { WAVE: 'Welle', WIND: 'Wind', REEF: 'Riff', SUN: 'Sonne' },
  },
  vi: {
    exit: 'Về kệ trò chơi', language: 'Ngôn ngữ', edition: 'TIDECALL / LUYỆN TẬP',
    title: 'Đánh theo chất dẫn', objective: 'Đánh một lá bài cùng chất với lá mở đầu lượt.',
    local: 'Bài luyện tập một mình. Không tạo bàn chơi hay lưu điểm.',
    trick: 'Lượt bài công khai', lead: 'Lá mở đầu', played: 'Lá bạn đã đánh', hand: 'Bài luyện tập trên tay',
    choose: 'Chọn một lá, rồi xác nhận để đánh.', confirm: 'Đánh lá đã chọn',
    retry: 'Thử lại', skip: 'Bỏ qua bài', complete: 'Đã đánh bài',
    success: suit => `Bạn đã đánh theo chất ${suit}.`,
    skipped: 'Đã bỏ qua bài', skippedBody: 'Chưa có lá nào được đánh.',
    hint: 'Đánh theo chất nghĩa là gì?', hintBody: suit =>
      `Lá đầu tiên xác định chất dẫn. Nếu còn lá chất ${suit}, hãy đánh lá đó thay vì chất khác. Số trên lá không thay đổi quy tắc này.`,
    'choose-card': 'Trước tiên hãy chọn một lá trên tay.',
    'invalid-card': 'Hãy chọn một lá vẫn còn trên tay.',
    'follow-suit': suit => `Hãy đánh theo chất ${suit} khi bạn còn lá cùng chất. Chưa có lá nào được đánh.`,
    suits: { WAVE: 'Sóng', WIND: 'Gió', REEF: 'Rạn', SUN: 'Mặt trời' },
  },
};
