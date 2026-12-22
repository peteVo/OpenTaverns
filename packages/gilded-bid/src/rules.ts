export const rules = {
  title: 'Gilded Bid',
  summary: 'Outwit rival collectors in 6 rounds of simultaneous sealed blind auctions where tied top bids cancel.',
  quick: [
    '3–5 bidders start with 30 guilders each.',
    'Each round reveals a lot of 2 or 3 Heirloom cards across four suits: Crown, Chalice, Folio, and Gem.',
    'Simultaneously submit one sealed bid (0 to your remaining guilders). Bids remain private until everyone locks.',
    'The highest UNIQUE positive bid wins the lot and pays their bid. Tied highest bids cancel out and pass to the next highest unique bid.',
    'After 6 rounds, total score = remaining guilders + heirloom values + 4 points per matching pair of suits.',
  ],
  sections: [
    { id: 'auction', title: 'Unique-bid rule', paragraphs: ['When two or more players submit the same top bid, those tied bids cancel each other for that lot. The highest remaining unique bid takes the lot and pays only their own bid.'] },
    { id: 'scoring', title: 'Valuation & pairs', paragraphs: ['Every heirloom adds its printed value (2–6). Every complete pair of matching suits adds a +4 curator bonus. Unspent guilders count 1:1.'] },
  ],
};

const de = {
  title: 'Gilded Bid',
  summary: 'Überliste die Konkurrenz in 6 Runden verdeckter Auktionen, bei denen gleiche Höchstgebote verfallen.',
  quick: [
    '3–5 Bieter starten mit je 30 Gulden.',
    'Jede Runde zeigt ein Los aus 2–3 Erbstücken in vier Kategorien: Krone, Kelch, Foliant und Edelstein.',
    'Gib gleichzeitig ein verdecktes Gebot ab (0 bis Restgeld). Alle Gebote bleiben bis zum Ende geheim.',
    'Das höchste EINDEUTIGE Gebot gewinnt das Los und zahlt den Betrag. Gleiche Höchstgebote heben sich auf.',
    'Nach 6 Runden zählt: Restgeld + Erbstückwerte + 4 Punkte je passendem Paar.',
  ],
  sections: [
    { id: 'auction', title: 'Regel des eindeutigen Gebots', paragraphs: ['Geben zwei oder mehr Personen denselben Höchstbetrag ab, fallen diese Gebote aus. Das nächste höchste Einzelgebot gewinnt das Los.'] },
    { id: 'scoring', title: 'Bewertung & Paare', paragraphs: ['Jedes Erbstück zählt seinen Wert (2–6). Jedes Paar gleicher Kategorie bringt +4 Bonus. Restgeld zählt 1:1.'] },
  ],
};

const vi = {
  title: 'Gilded Bid',
  summary: 'Đấu trí trong 6 vòng đấu giá kín đồng thời — nơi các mức giá cao nhất trùng nhau sẽ tự hủy.',
  quick: [
    '3–5 người chơi khởi đầu với 30 đồng vàng mỗi người.',
    'Mỗi vòng mở một lô gồm 2 hoặc 3 Cổ vật thuộc 4 loại: Vương miện, Chén thánh, Sách cổ và Đá quý.',
    'Đặt kín một mức giá (0 đến số vàng còn lại). Mọi mức giá được giữ kín tới khi tất cả khóa xong.',
    'Mức giá DUY NHẤT cao nhất sẽ thắng lô hàng và trả đúng số vàng đó. Các mức giá cao trùng nhau bị loại.',
    'Sau 6 vòng: tổng điểm = vàng còn lại + giá trị cổ vật + 4 điểm cho mỗi cặp cùng loại.',
  ],
  sections: [
    { id: 'auction', title: 'Luật giá duy nhất', paragraphs: ['Nếu hai người trở lên cùng đặt mức giá cao nhất, cả hai bị hủy cho lô đó và mức giá duy nhất cao kế tiếp sẽ thắng.'] },
    { id: 'scoring', title: 'Định giá & bộ đôi', paragraphs: ['Mỗi cổ vật cộng đúng giá trị ghi trên thẻ (2–6). Mỗi cặp cùng loại cộng thêm 4 điểm. Vàng chưa tiêu tính 1:1.'] },
  ],
};

export const rulesByLanguage = { en: rules, de, vi };
