export const rules = {
  title: 'Hearthlands field notes',
  summary: 'Build a connected frontier network and reach 9 Renown on your turn.',
  quick: [
    'Place two Lodges and their Trails in forward, then reverse seat order.',
    'Draw a production mark on your turn; nearby Lodges and Halls collect Materials.',
    'Build connected Trails, spaced Lodges, and upgraded Halls.',
    'Use Exchanges and Chronicle Cards; reach 9 Renown to win.',
  ],
  sections: [
    { id: 'setup', title: 'Opening placement', paragraphs: ['Each player places one Lodge at an empty Site and a Trail on an adjacent Link. The order reverses for the second placement. Lodges cannot sit beside another occupied Site.', 'Your second Lodge grants one Material from each neighboring productive Region, up to the shared supply.'] },
    { id: 'production', title: 'Production and Rover', paragraphs: ['A turn begins with a mark from 1–10. Matching Regions produce one Material per Lodge or two per Hall unless the Rover blocks them.', 'A 10 wakes the Rover. Large hands discard half; the active player relocates the Rover and may take one random Material from a neighboring rival.'] },
    { id: 'build', title: 'Construction and exchange', paragraphs: ['Trails extend your network. Lodges connect to a Trail and must respect spacing. Halls upgrade your own Lodges.', 'Exchange with players or supply. A generic Exchange improves supply trades to 3:1; a matching specialized Exchange makes them 2:1.'] },
    { id: 'chronicles', title: 'Chronicles', paragraphs: ['Scout moves the Rover, Survey lays Trails, Harvest grants Materials, Levy collects a category, and hidden Legacy adds Renown.', 'A card bought this turn cannot be played until a later turn.'] },
    { id: 'victory', title: 'Renown and victory', paragraphs: ['Lodges, Halls, hidden Legacies, Great Route, and Vanguard award Renown. Reach 9 Renown on your own turn to win.', 'At five or six seats, Wayfare gives each player one construction choice after every full round.'] },
    { id: 'reconnect', title: 'Reconnect and privacy', paragraphs: ['Refresh or reopen the invitation to reclaim your seat with its browser session. The latest tab controls it.', 'Your exact Materials and unrevealed Chronicle Cards stay private until the match ends.'] },
  ],
};

const de = {
  title: 'Hearthlands-Feldnotizen',
  summary: 'Errichte ein verbundenes Grenznetz und erreiche in deinem Zug 9 Ruhm.',
  quick: [
    'Platziere zwei Hütten samt Pfaden erst vorwärts, dann in umgekehrter Reihenfolge.',
    'Ziehe zu Zugbeginn eine Produktionszahl; angrenzende Hütten und Hallen sammeln Material.',
    'Baue verbundene Pfade, Hütten mit Abstand und ausgebaute Hallen.',
    'Nutze Handelsposten und Chronikkarten; 9 Ruhm gewinnen.',
  ],
  sections: [
    { id: 'setup', title: 'Startaufstellung', paragraphs: ['Jede Person setzt eine Hütte auf einen freien Platz und einen Pfad auf eine angrenzende Verbindung. Die zweite Runde läuft rückwärts. Hütten dürfen nicht neben einem anderen belegten Platz stehen.', 'Deine zweite Hütte bringt je ein Material aus jeder benachbarten Produktionsregion, solange der Vorrat reicht.'] },
    { id: 'production', title: 'Produktion und Streuner', paragraphs: ['Ein Zug beginnt mit einer Zahl von 1–10. Passende Regionen liefern ein Material je Hütte oder zwei je Halle, sofern der Streuner sie nicht blockiert.', 'Eine 10 weckt den Streuner. Große Hände legen die Hälfte ab; die aktive Person versetzt den Streuner und darf ein zufälliges Material von einer angrenzenden Konkurrenz nehmen.'] },
    { id: 'build', title: 'Bau und Handel', paragraphs: ['Pfade erweitern dein Netz. Hütten brauchen einen Pfadanschluss und Abstand. Hallen werten eigene Hütten auf.', 'Tausche mit Mitspielenden oder dem Vorrat. Ein allgemeiner Handelsposten verbessert den Vorratstausch auf 3:1, ein passender Spezialposten auf 2:1.'] },
    { id: 'chronicles', title: 'Chroniken', paragraphs: ['Kundschafter versetzt den Streuner, Vermessung baut Pfade, Ernte gibt Material, Abgabe sammelt eine Sorte und verdecktes Erbe schenkt Ruhm.', 'Eine frisch gekaufte Karte darf erst in einem späteren Zug gespielt werden.'] },
    { id: 'victory', title: 'Ruhm und Sieg', paragraphs: ['Hütten, Hallen, verdecktes Erbe, Große Route und Vorhut vergeben Ruhm. Wer im eigenen Zug 9 Ruhm erreicht, gewinnt.', 'Bei fünf oder sechs Personen erlaubt die Reisebauphase nach jeder vollen Runde eine Bauaktion für alle.'] },
    { id: 'reconnect', title: 'Verbindung und Datenschutz', paragraphs: ['Lade die Einladung neu, um deinen Platz über die Browsersitzung zurückzuholen. Der neueste Tab steuert ihn.', 'Deine genauen Materialien und verdeckten Chronikkarten bleiben bis zum Spielende geheim.'] },
  ],
};

const vi = {
  title: 'Sổ tay Hearthlands',
  summary: 'Xây dựng mạng lưới vùng biên liền mạch và đạt 9 Danh vọng trong lượt của bạn.',
  quick: [
    'Đặt hai Chòi và Đường mòn theo thứ tự xuôi rồi ngược.',
    'Rút dấu sản xuất vào đầu lượt; Chòi và Sảnh kề vùng khớp số sẽ thu Nguyên liệu.',
    'Xây Đường mòn nối tiếp, Chòi giữ khoảng cách và nâng cấp lên Sảnh.',
    'Dùng Trạm trao đổi và Thẻ Biên niên; đạt 9 Danh vọng để thắng.',
  ],
  sections: [
    { id: 'setup', title: 'Bố trí mở đầu', paragraphs: ['Mỗi người đặt một Chòi vào Điểm trống và một Đường mòn trên Đoạn nối kề. Lượt đặt thứ hai đi ngược thứ tự. Chòi không được nằm sát Điểm đã có người chiếm.', 'Chòi thứ hai cho một Nguyên liệu từ mỗi Vùng sản xuất kề bên, tùy vào nguồn cung chung.'] },
    { id: 'production', title: 'Sản xuất và Kẻ lang thang', paragraphs: ['Mỗi lượt mở bằng một số từ 1–10. Vùng khớp số tạo 1 Nguyên liệu cho mỗi Chòi hoặc 2 cho mỗi Sảnh nếu không bị Kẻ lang thang chặn.', 'Số 10 đánh thức Kẻ lang thang. Người giữ nhiều bài phải bỏ một nửa; người đang đi chuyển Kẻ lang thang và có thể rút ngẫu nhiên một Nguyên liệu từ đối thủ kề bên.'] },
    { id: 'build', title: 'Xây dựng và trao đổi', paragraphs: ['Đường mòn mở rộng mạng lưới. Chòi phải nối vào Đường mòn và giữ khoảng cách. Sảnh nâng cấp từ Chòi của chính bạn.', 'Trao đổi với người chơi khác hoặc kho chung. Trạm chung đổi 3:1; trạm chuyên biệt đúng loại đổi 2:1.'] },
    { id: 'chronicles', title: 'Biên niên', paragraphs: ['Trinh sát dời Kẻ lang thang, Khảo sát đặt Đường mòn, Thu hoạch nhận Nguyên liệu, Trưng thu gom một loại và Di sản ẩn cộng Danh vọng.', 'Thẻ vừa mua không được dùng ngay trong cùng lượt đó.'] },
    { id: 'victory', title: 'Danh vọng và chiến thắng', paragraphs: ['Chòi, Sảnh, Di sản ẩn, Tuyến lớn và Tiên phong đều tính Danh vọng. Đạt 9 Danh vọng trong lượt của mình là thắng.', 'Với năm hoặc sáu người, pha Hành trình cho mỗi người một lựa chọn xây dựng sau mỗi vòng đủ.'] },
    { id: 'reconnect', title: 'Kết nối lại và riêng tư', paragraphs: ['Tải lại hoặc mở lại lời mời để lấy lại ghế bằng phiên trình duyệt. Tab mới nhất nắm quyền điều khiển.', 'Số Nguyên liệu chính xác và Thẻ Biên niên úp luôn riêng tư cho tới khi ván kết thúc.'] },
  ],
};

export const rulesByLanguage = { en: rules, de, vi };
