export const rules = {
  title: 'Ink & Ridge',
  summary: 'Simultaneously sketch a 4×4 highland survey map over 8 rounds of terrain flips.',
  quick: [
    'Play solo (1 player) or simultaneously with 2–8 cartographers.',
    'Each round reveals one public terrain card: Forest, River, Ridge, or Village.',
    'Secretly mark one empty cell on your own 4×4 sheet. Marks lock together once everyone chooses.',
    'Contiguous groups of 2+ matching tiles score 2 points per tile. Any row or column with all 4 terrains earns +3.',
    'Complete the two public Charters (+4 each). Highest score after Round 8 wins.',
  ],
  sections: [
    { id: 'overview', title: 'Simultaneous sketching', paragraphs: ['Every player marks at the same time; rival pending choices remain hidden until everyone locks for the round.'] },
    { id: 'scoring', title: 'Regions, diversity & charters', paragraphs: ['Connected orthogonal regions of size 2 or larger score 2 per tile. Rows or columns holding all 4 terrains score +3. Each of the two public Charters awards +4 when satisfied.'] },
  ],
};

const de = {
  title: 'Ink & Ridge',
  summary: 'Zeichnet gleichzeitig über 8 Runden eine 4×4-Höhenkarte nach gezogenen Geländekarten.',
  quick: [
    'Solo (1 Person) oder gleichzeitig mit 2–8 Kartografierenden.',
    'Jede Runde zeigt ein offenes Gelände: Wald, Fluss, Grat oder Dorf.',
    'Markiere verdeckt ein freies Feld auf deinem 4×4-Blatt. Alle werden gleichzeitig aufgedeckt.',
    'Zusammenhängende Gruppen ab 2 gleichen Feldern bringen 2 Punkte je Feld. Zeilen/Spalten mit allen 4 Geländen geben +3.',
    'Erfülle die zwei offenen Urkunden (je +4). Höchste Punktzahl nach Runde 8 gewinnt.',
  ],
  sections: [
    { id: 'overview', title: 'Gleichzeitiges Zeichnen', paragraphs: ['Alle planen parallel; die geplante Wahl anderer bleibt bis zum gemeinsamen Aufdecken verborgen.'] },
    { id: 'scoring', title: 'Gebiete, Vielfalt & Urkunden', paragraphs: ['Orthogonale Gruppen ab 2 Feldern zählen 2 je Feld. Volle Vielfalt in einer Reihe bringt +3. Jede erfüllte Urkunde gibt +4.'] },
  ],
};

const vi = {
  title: 'Ink & Ridge',
  summary: 'Cùng vẽ đồng thời bản đồ khảo sát 4×4 qua 8 vòng lật thẻ địa hình.',
  quick: [
    'Chơi một mình (1 người) hoặc đồng thời cùng 2–8 nhà vẽ bản đồ.',
    'Mỗi vòng lật một thẻ địa hình công khai: Rừng, Sông, Sống núi hoặc Làng.',
    'Chọn kín một ô trống trên bảng 4×4 của bạn. Mọi ô lộ diện cùng lúc khi tất cả đã khóa.',
    'Cụm liền kề từ 2 ô cùng loại tính 2 điểm mỗi ô. Hàng hoặc cột đủ 4 loại cộng +3.',
    'Hoàn thành hai Hiến chương công khai (+4 mỗi thẻ). Điểm cao nhất sau vòng 8 thắng.',
  ],
  sections: [
    { id: 'overview', title: 'Phác thảo đồng thời', paragraphs: ['Mọi người cùng chọn lượt; ô đang chờ của đối thủ luôn ẩn kín cho tới khi cả bàn khóa xong.'] },
    { id: 'scoring', title: 'Cụm vùng, đa dạng & hiến chương', paragraphs: ['Cụm kề cạnh từ 2 ô trở lên được 2 điểm/ô. Hàng hoặc cột đủ cả 4 loại cộng 3 điểm. Mỗi Hiến chương hoàn thành cộng 4 điểm.'] },
  ],
};

export const rulesByLanguage = { en: rules, de, vi };
