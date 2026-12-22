import { config, tides } from './index.js';

export const rules = {
  title: 'Tidecall',
  summary: 'Read the Tide. Call your number. Take exactly the tricks you predicted.',
  quick: [
    'Play ten rounds with 3–6 people. Each round deals a new hand and reveals a Tide.',
    'Privately choose how many tricks you will take, then lock your Forecast. All Forecasts reveal together.',
    'Once per match, Compass lets you adjust by one before the first trick. Decisions reveal together.',
    'Play one card clockwise. Follow the lead suit if you have it. The Tide decides which eligible card wins.',
    'The winner leads the next trick. Match your Forecast for 12 points plus 3 per predicted trick; miss for −4 per trick apart.',
    'Highest total wins. More exact rounds breaks a tie; a remaining tie is a shared victory.',
  ],
  sections: [
    { id: 'overview', title: 'The voyage', paragraphs: [`Ten rounds use ${config.handSizes.join(' → ')} cards per hand. Scores carry across the match; everyone plays until the end. The initial dealer is randomly chosen, then rotates clockwise. The player after the dealer leads each round’s first trick.`] },
    { id: 'cards', title: 'Cards & suits', paragraphs: ['The deck has 52 unique cards: Wave, Wind, Reef and Sun, each ranked 1–13. Each suit has its own color, symbol and printed pattern. Only your hand is sent to your device; played cards become public.'] },
    { id: 'tides', title: 'Reading the Tide', paragraphs: ['A public Tide changes trick ranking, never the obligation to follow the lead suit. A dominant suit wins over other suits when you are allowed to play it.'] },
    ...tides.map(t => ({ id: t.id.toLowerCase(), title: t.name, paragraphs: [t.description, ...(t.rule === 'SWITCH' ? ['The switch occurs after ceil(hand size ÷ 2) tricks. With five cards, Wave dominates tricks 1–3; Reef dominates 4–5.'] : [])] })),
    { id: 'forecast', title: 'Secret Forecast', paragraphs: ['Choose an integer from zero through your dealt hand size. Selection stays on this device until you press Lock Forecast. A lock cannot be changed. Other players see only whether you locked, until everyone locks or the timer expires.', 'Forecast Balance compares the sum of revealed predictions with the tricks available. It is a neutral count, not advice about what to play.'] },
    { id: 'compass', title: 'One Compass', paragraphs: ['After Forecasts reveal, privately Keep or adjust by −1 or +1. Stay within zero and the hand size. All decisions reveal together. An adjustment consumes your one match token; Keep saves it. A timeout always Keeps and never spends the token.'] },
    { id: 'tricks', title: 'Leading & following', paragraphs: ['The leader plays one card. Everyone follows clockwise and must play the lead suit if they hold it. If they have none, they may play any suit. A dominant-suit card beats all others; otherwise only cards of the lead suit can win.', 'Highest eligible rank wins, except Undertow, where lowest lead-suit rank wins. The winner leads next. Tap a card to select, then press Play card to commit. Illegal cards stay in your hand.'], example: 'With Wind led, you must play Wind even when Wave is dominant. Without Wind, you may play a Wave to compete or another suit that cannot win.' },
    { id: 'scoring', title: 'Scores & victory', paragraphs: ['Exact Forecast: +12 plus +3 for each predicted trick. Miss: −4 times the absolute difference between Forecast and tricks won. Exact zero earns +12. All calculations appear at round end.', 'Highest total after round ten wins. More exact rounds breaks a score tie. Equal score and exact count means shared victory.'], example: 'Forecast 2, win 2: +18. Forecast 3, win 2: −4. Forecast 0, win 3: −12.' },
    { id: 'reconnect', title: 'Reconnect & pace', paragraphs: ['Reload or reconnect with the same browser to reclaim your seat, hand and locked decision. Unlocked selections remain in this tab. A disconnect adds a 30-second grace once per decision window.', 'Relaxed allows 3 minutes for Forecast, 2 for Compass and 90 seconds for a card; Standard uses 90/60/45 seconds; Fast uses 45/30/20. Expired Forecast uses a private hand estimate, Compass Keeps, and card play uses the lowest-ranked legal card. The host may give an Away seat to a bot, preserving that seat’s hand, score and token.', 'After the match the host can Play Again when all human seats are connected or explicitly replaced by bots. The same Table and spectators remain; everything in the match resets.'] },
    { id: 'glossary', title: 'Table language', paragraphs: ['Tide: this round’s public ranking rule. Forecast: your prediction of tricks won. Trick: one card from every player. Lead suit: the first card’s suit. Dominant suit: the suit that beats other eligible suits. Compass: one private ±1 adjustment per match.'] },
  ],
};

const tideDe: Record<string, { title: string; paragraphs: string[] }> = {
  CALM: { title: 'Stilles Wasser', paragraphs: ['Keine Trumpffarbe. Die höchste Karte der angespielten Farbe gewinnt.'] },
  HIGH: { title: 'Flut', paragraphs: ['Welle ist dominant. Die höchste zugelassene Karte gewinnt.'] },
  TAILWIND: { title: 'Rückenwind', paragraphs: ['Wind ist dominant. Die höchste zugelassene Karte gewinnt.'] },
  REEFLINE: { title: 'Riffkante', paragraphs: ['Riff ist dominant. Die höchste zugelassene Karte gewinnt.'] },
  SUNBREAK: { title: 'Sonnenbruch', paragraphs: ['Sonne ist dominant. Die höchste zugelassene Karte gewinnt.'] },
  UNDERTOW: { title: 'Sog', paragraphs: ['Keine Trumpffarbe. Die niedrigste Karte der angespielten Farbe gewinnt.'] },
  CROSSCURRENT: { title: 'Querströmung', paragraphs: ['Welle dominiert die erste Hälfte, Riff die zweite. Bedienpflicht bleibt bestehen.', 'Der Wechsel erfolgt nach aufgerundet der halben Handgröße. Bei fünf Karten dominiert Welle in Stich 1–3, Riff in 4–5.'] },
  SHIFTING: { title: 'Wechselströmung', paragraphs: ['Die Farbe der zuletzt siegreichen Karte dominiert den nächsten Stich. Im ersten Stich gibt es keine.'] },
};

const tideVi: Record<string, { title: string; paragraphs: string[] }> = {
  CALM: { title: 'Mặt nước lặng', paragraphs: ['Không có chất chủ. Lá cao nhất của chất dẫn thắng.'] },
  HIGH: { title: 'Triều cường', paragraphs: ['Sóng là chất chủ. Lá hợp lệ cao nhất thắng.'] },
  TAILWIND: { title: 'Gió thuận', paragraphs: ['Gió là chất chủ. Lá hợp lệ cao nhất thắng.'] },
  REEFLINE: { title: 'Viền san hô', paragraphs: ['San hô là chất chủ. Lá hợp lệ cao nhất thắng.'] },
  SUNBREAK: { title: 'Nắng rạng', paragraphs: ['Nắng là chất chủ. Lá hợp lệ cao nhất thắng.'] },
  UNDERTOW: { title: 'Dòng chảy ngầm', paragraphs: ['Không có chất chủ. Lá thấp nhất của chất dẫn thắng.'] },
  CROSSCURRENT: { title: 'Dòng giao thoa', paragraphs: ['Sóng thống trị nửa đầu; San hô thống trị nửa sau. Vẫn phải theo chất dẫn.', 'Sự chuyển đổi diễn ra sau ceil(số lá ÷ 2) lượt ăn bài. Với 5 lá, Sóng chủ lượt 1–3 và San hô chủ lượt 4–5.'] },
  SHIFTING: { title: 'Dòng đổi hướng', paragraphs: ['Chất của lá thắng gần nhất thành chất chủ lượt kế tiếp. Lượt đầu không có.'] },
};

const de = {
  title: 'Tidecall',
  summary: 'Lies die Gezeiten. Sage deine Zahl an. Gewinne genau so viele Stiche wie vorhergesagt.',
  quick: [
    'Spielt zehn Runden mit 3–6 Personen. Jede Runde gibt neue Karten und zeigt eine Gezeit.',
    'Wähle verdeckt deine Stichzahl und sperre die Vorhersage. Alle decken gleichzeitig auf.',
    'Einmal pro Partie erlaubt der Kompass eine Anpassung um ±1 vor dem ersten Stich.',
    'Spiele eine Karte im Uhrzeigersinn. Bediene die angespielte Farbe, wenn möglich.',
    'Der Stichsieger führt neu an. Treffer geben 12 + 3 je Stich; Abweichung kostet −4 je Stich Differenz.',
    'Höchste Summe gewinnt; mehr exakte Runden brechen Gleichstand, sonst geteilter Sieg.',
  ],
  sections: [
    { id: 'overview', title: 'Die Reise', paragraphs: [`Zehn Runden nutzen ${config.handSizes.join(' → ')} Handkarten. Punkte laufen über die gesamte Partie; der Startgeber rotiert im Uhrzeigersinn.`] },
    { id: 'cards', title: 'Karten & Farben', paragraphs: ['Das Deck umfasst 52 Karten: Welle, Wind, Riff und Sonne je von 1–13 mit eigener Farbe, Symbol und Struktur. Nur deine Hand bleibt privat.'] },
    { id: 'tides', title: 'Die Gezeit lesen', paragraphs: ['Die offene Gezeit verändert die Stichwertung, niemals aber die Pflicht, die angespielte Farbe zu bedienen.'] },
    ...tides.map(t => ({ id: t.id.toLowerCase(), ...tideDe[t.id]! })),
    { id: 'forecast', title: 'Geheime Vorhersage', paragraphs: ['Wähle eine Zahl von 0 bis Handgröße und sperre sie endgültig. Andere sehen nur deinen Sperrstatus, bis alle fertig sind.', 'Die Bilanz vergleicht die Summe der Ansagen neutral mit den verfügbaren Stichen.'] },
    { id: 'compass', title: 'Ein Kompass', paragraphs: ['Nach dem Aufdecken kannst du einmal pro Partie um −1 oder +1 anpassen oder behalten. Zeitablauf behält immer ohne Tokenverbrauch.'] },
    { id: 'tricks', title: 'Anspielen & Bedienen', paragraphs: ['Wer die angespielte Farbe hat, muss sie spielen. Eine Trumpffarbe schlägt alle anderen; sonst gewinnt nur die angespielte Farbe.', 'Außer bei Sog gewinnt die höchste zugelassene Zahl.'], example: 'Wird Wind angespielt, musst du Wind spielen – selbst wenn Welle dominant ist.' },
    { id: 'scoring', title: 'Wertung & Sieg', paragraphs: ['Treffer: +12 plus +3 je angesagtem Stich. Verfehlt: −4 mal Differenz. Exakte Null bringt +12.', 'Höchste Summe nach Runde 10 gewinnt; mehr Treffer lösen Gleichstand.'], example: 'Ansage 2, gewonnen 2: +18. Ansage 3, gewonnen 2: −4. Ansage 0, gewonnen 3: −12.' },
    { id: 'reconnect', title: 'Verbindung & Tempo', paragraphs: ['Lade im selben Browser neu, um Hand und Entscheidung wiederzubekommen. Getrennte Plätze erhalten einmalig 30 Sekunden Gnadenfrist.', 'Locker: 180/120/90s, Standard: 90/60/45s, Schnell: 45/30/20s. Abwesende können per Bot vertreten werden.'] },
    { id: 'glossary', title: 'Tischbegriffe', paragraphs: ['Gezeit: Stichregel der Runde. Vorhersage: deine angesagte Stichzahl. Stich: je eine Karte aller Personen. Kompass: einmalige ±1-Anpassung pro Partie.'] },
  ],
};

const vi = {
  title: 'Tidecall',
  summary: 'Đọc con triều. Chốt dự đoán. Ăn đúng số lượt bạn đã tuyên bố.',
  quick: [
    'Chơi mười vòng với 3–6 người. Mỗi vòng chia bài mới và lật một Con triều.',
    'Chọn kín số lượt sẽ ăn rồi khóa Dự đoán. Tất cả cùng mở một lúc.',
    'Mỗi trận một lần, La bàn cho chỉnh ±1 trước lượt đánh đầu tiên.',
    'Đánh một lá theo chiều kim đồng hồ. Bắt buộc theo chất dẫn nếu có.',
    'Người thắng lượt sẽ đi trước lượt sau. Đoán đúng được 12 + 3 mỗi lượt dự đoán; lệch trừ 4 mỗi lượt lệch.',
    'Tổng cao nhất thắng. Hòa thì so số vòng đoán đúng, còn hòa thì chia sẻ chiến thắng.',
  ],
  sections: [
    { id: 'overview', title: 'Hải trình', paragraphs: [`Mười vòng lần lượt chia ${config.handSizes.join(' → ')} lá mỗi người. Điểm cộng dồn suốt trận và người chia xoay theo chiều kim đồng hồ.`] },
    { id: 'cards', title: 'Bộ bài và chất', paragraphs: ['Bộ bài có 52 lá: Sóng, Gió, San hô và Nắng từ 1–13 với màu, biểu tượng và hoa văn riêng. Chỉ tay bài của bạn là giữ kín.'] },
    { id: 'tides', title: 'Đọc Con triều', paragraphs: ['Con triều công khai chỉ đổi quy tắc thắng lượt, không bao giờ xóa nghĩa vụ theo chất dẫn.'] },
    ...tides.map(t => ({ id: t.id.toLowerCase(), ...tideVi[t.id]! })),
    { id: 'forecast', title: 'Dự đoán bí mật', paragraphs: ['Chọn số nguyên từ 0 đến số lá trên tay rồi khóa cố định. Người khác chỉ thấy bạn đã khóa hay chưa.', 'Cán cân dự đoán chỉ so sánh trung lập tổng dự đoán với số lượt có trong vòng.'] },
    { id: 'compass', title: 'Một lần La bàn', paragraphs: ['Sau khi mở Dự đoán, chọn Giữ nguyên hoặc chỉnh −1/+1. Hết giờ mặc định Giữ nguyên và không tốn thẻ La bàn.'] },
    { id: 'tricks', title: 'Dẫn bài và theo chất', paragraphs: ['Có chất dẫn phải đánh đúng chất dẫn. Lá chất chủ thắng mọi chất khác; nếu không thì chỉ chất dẫn được xét thắng.', 'Ngoại trừ Dòng chảy ngầm lấy lá thấp nhất, các trường hợp còn lại lấy lá cao nhất.'], example: 'Người đầu đánh Gió thì bạn bắt buộc đánh Gió kể cả khi Sóng là chất chủ.' },
    { id: 'scoring', title: 'Tính điểm & chiến thắng', paragraphs: ['Đúng Dự đoán: +12 cộng +3 cho mỗi lượt dự đoán. Lệch: −4 nhân độ chênh lệch. Đoán đúng 0 được +12.', 'Tổng điểm cao nhất sau vòng 10 thắng; nhiều vòng đúng hơn thắng khi hòa.'], example: 'Đoán 2, ăn 2: +18. Đoán 3, ăn 2: −4. Đoán 0, ăn 3: −12.' },
    { id: 'reconnect', title: 'Kết nối lại & tốc độ', paragraphs: ['Tải lại cùng trình duyệt để lấy lại tay bài và quyết định. Mất mạng được cộng 30 giây chờ một lần.', 'Chậm rãi: 180/120/90s, Tiêu chuẩn: 90/60/45s, Nhanh: 45/30/20s. Chủ bàn có thể giao ghế vắng cho máy.'] },
    { id: 'glossary', title: 'Thuật ngữ bàn chơi', paragraphs: ['Con triều: luật thắng lượt của vòng. Dự đoán: số lượt bạn đặt mục tiêu ăn. Lượt bài: mỗi người đánh một lá. La bàn: quyền chỉnh ±1 dùng một lần mỗi trận.'] },
  ],
};

export const rulesByLanguage = { en: rules, de, vi };
