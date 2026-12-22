export const rules = {
  title: 'Watchtower',
  summary: 'Defend a hilltop bastion together through 8 night watches before two sections collapse.',
  quick: [
    'Play solo (1 player) or cooperatively with 2–4 defenders sharing four integrity tracks: Gate, Wall, Beacon, and Stores.',
    'Each night watch reveals one public Threat card targeting a section.',
    'On your turn, play a Duty card to reinforce a section, rally all sections, or scout down the incoming threat — or Rest to draw two cards.',
    'After every defender acts, the Threat deals its damage. Two collapsed sections (0 integrity) loses the watch.',
    'Survive all 8 night watches with at least three standing sections to win together.',
  ],
  sections: [
    { id: 'overview', title: 'Holding the ridge', paragraphs: ['All defenders win or lose as one team. Every track begins at 4 of 6 integrity. Cards in another defender’s hand remain private until played.'] },
    { id: 'duties', title: 'Duty cards & rest', paragraphs: ['Fortify and Mend add integrity (+2 on a matching section). Rally adds +1 to every section. Scout softens the active Threat by 1 damage and reinforces a chosen section. Resting draws up to two cards (max hand 4).'] },
    { id: 'threats', title: 'Night watch resolution', paragraphs: ['Once every seated player has acted in a watch, the active Threat strikes its target section. Survive Watch 8 without two sections hitting 0 to win at dawn.'] },
  ],
};

const de = {
  title: 'Watchtower',
  summary: 'Verteidigt gemeinsam acht Nachtwachen lang eine Höhenfestung, bevor zwei Abschnitte fallen.',
  quick: [
    'Solo (1 Person) oder kooperativ mit 2–4 Personen auf vier gemeinsamen Leisten: Tor, Mauer, Leuchtfeuer und Vorräte.',
    'Jede Nachtwache deckt eine offene Bedrohung für einen Abschnitt auf.',
    'Spiele eine Pflichtkarte zum Verstärken, Sammeln oder Kundschaften – oder raste, um zwei Karten zu ziehen.',
    'Sobald alle gezogen haben, schlägt die Bedrohung zu. Zwei eingestürzte Abschnitte (0) bedeuten die Niederlage.',
    'Übersteht alle 8 Nachtwachen mit mindestens drei intakten Abschnitten für den gemeinsamen Sieg.',
  ],
  sections: [
    { id: 'overview', title: 'Die Festung halten', paragraphs: ['Alle gewinnen oder verlieren gemeinsam. Jede Leiste startet bei 4 von 6. Die Handkarten anderer bleiben bis zum Ausspielen verdeckt.'] },
    { id: 'duties', title: 'Pflichtkarten & Rast', paragraphs: ['Verstärken und Flicken erhöhen einen Abschnitt (+2 bei passendem Symbol). Sammeln gibt allen Abschnitten +1. Kundschaften senkt den Bedrohungsschaden um 1 und stärkt einen Abschnitt.'] },
    { id: 'threats', title: 'Ende der Nachtwache', paragraphs: ['Nach dem Zug aller Verteidigenden trifft die Bedrohung ihren Abschnitt. Nach Wache 8 endet die Nacht siegreich im Morgengrauen.'] },
  ],
};

const vi = {
  title: 'Watchtower',
  summary: 'Cùng nhau bảo vệ pháo đài qua 8 canh đêm trước khi hai khu vực sụp đổ.',
  quick: [
    'Chơi một mình (1 người) hoặc phối hợp 2–4 người giữ bốn chỉ số chung: Cổng, Tường, Hải đăng và Kho lương.',
    'Mỗi canh đêm lật một Mối đe dọa công khai nhắm vào một khu vực.',
    'Đến lượt, đánh một lá Nhiệm vụ để gia cố, hiệu triệu toàn bộ, hoặc trinh sát giảm sát thương — hoặc Nghỉ để rút hai lá.',
    'Khi mọi người đi xong, Mối đe dọa gây sát thương. Hai khu vực về 0 là thất bại.',
    'Trụ vững hết 8 canh đêm với ít nhất ba khu vực còn nguyên vẹn để cùng thắng.',
  ],
  sections: [
    { id: 'overview', title: 'Giữ vững đỉnh đồi', paragraphs: ['Cả đội cùng thắng hoặc cùng thua. Mỗi khu vực khởi đầu ở mức 4/6. Bài trên tay đồng đội được giữ kín cho tới khi đánh ra.'] },
    { id: 'duties', title: 'Thẻ nhiệm vụ & nghỉ ngơi', paragraphs: ['Gia cố và Vá cộng độ bền (+2 nếu đúng khu vực). Hiệu triệu cộng +1 cho cả bốn khu vực. Trinh sát giảm 1 sát thương mối đe dọa hiện tại và cộng 1 độ bền.'] },
    { id: 'threats', title: 'Tổng kết canh đêm', paragraphs: ['Sau khi tất cả hoàn tất lượt, Mối đe dọa tấn công khu vực mục tiêu. Vượt qua canh thứ 8 là đón bình minh chiến thắng.'] },
  ],
};

export const rulesByLanguage = { en: rules, de, vi };
