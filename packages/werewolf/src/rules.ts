import { roleDefinitions, roles } from './index.js';

export const rules = {
  title: 'Werewolf',
  summary: 'A quiet village. Hidden characters. An automatic moderator that keeps every night and death chain in order.',
  quick: [
    'Classic plays with 8–18 people. Privately read your character, then hide it.',
    'The first night may include Thief and Cupid. Lovers learn each other’s identity, not character.',
    'The Seer investigates, the pack agrees on a victim, and the Witch may spend either or both potions.',
    'Dawn reveals deaths. Hunter shots, lover deaths and Sheriff succession finish before play continues.',
    'Discuss freely, then everyone locks a village vote. The Sheriff has two votes and breaks execution ties.',
    'The Village wins when every Werewolf is gone; Werewolves must eliminate every Villager. Parity alone is not victory.',
    'A mixed-team Lover pair wins only if the two survive alone. An empty village has no winner.',
  ],
  sections: [
    { id: 'overview', title: 'The village', paragraphs: ['This adaptation follows the publisher’s 2023 English Classic rules, with explicitly documented online timing, election and Little Girl adaptations. An automatic moderator schedules roles, collects decisions and processes consequences. No player host receives privileged character information.'] },
    { id: 'night', title: 'Night & privacy', paragraphs: ['Only an eligible character receives a private prompt. Other players see the same sleeping village. Every night uses the same timed windows, including empty ones, so response timing does not reveal whether a character exists. Decisions close at window boundaries, not when a hidden actor responds.', 'The first night orders Thief, Cupid, Lovers, the padded Defender window, Seer, Werewolves with Little Girl, then Witch. Classic Plus activates Defender. Later nights keep private first-night windows empty before recurring powers. Open your private action deliberately. The shared Rules sheet preserves local selections.'] },
    { id: 'day', title: 'Discussion & voting', paragraphs: ['Dawn announces deaths and public characters in Classic. Dead players observe without live-game secret information or living actions. The living discuss before voting; default discussion has no timer. All living players may mark Ready. The first living seat chairs early advancement.', 'Village votes lock privately and reveal together. The highest weighted count determines elimination. With no Sheriff, tied accusations eliminate nobody. With a Sheriff, a tied vote offers an explicit choice among tied players, excluding their Lover. Timeout abstention is an online safety rule, not a new strategic power.'] },
    { id: 'sheriff', title: 'Sheriff', paragraphs: ['Sheriff is a public office added to any character. Election occurs before the first night. A tie gets one runoff; another tie uses stable seat order as a documented online fallback. The elected Sheriff cannot decline.', 'A Sheriff’s village vote counts twice. When eliminated, they choose a living successor after the night’s immediate deaths have been processed. A missing response chooses the first living seat, avoiding an unresolved office.'] },
    { id: 'deaths', title: 'Deaths & reactions', paragraphs: ['Night attacks and poison become queued deaths; duplicate causes cannot eliminate someone twice. A Lover’s death immediately queues the partner. A dead Hunter receives a final shot and a dead Sheriff appoints a successor. The moderator resolves the whole chain before deciding victory.', 'Healing cancels only the wolf attack. It cannot cancel poison, an execution, a Hunter’s shot or grief. Hunter reaction includes poison under the dawn instruction for an eliminated Hunter; this edition interpretation is documented in the engine guide. A missing mandatory Hunter response uses the first living seat after its response/grace window; this explicit online fallback preserves the required shot without consulting hidden identities.'] },
    { id: 'victory', title: 'Who wins?', paragraphs: ['The Village needs every living Werewolf eliminated and a Villager survivor. The pack needs every living Villager eliminated and a Werewolf survivor. Dead faction members also win with their side. A mixed-team Lover pair cannot share faction victory: it must survive alone together.', 'No victory can interrupt a required shot or succession. If everyone dies, no side wins. The completed timeline exposes every character, relationship and private decision only after the match.'] },
    { id: 'setup', title: 'Recommended & custom setup', paragraphs: ['Basic follows the published count guide with Werewolves, Seer and Simple Villagers. Powers adds the other Classic characters. Classic Plus adds the verified New Moon Defender and Village Idiot characters. Custom chooses exactly one card per seat, then adds two Simple Villager cards if Thief is selected. Roles other than ordinary wolves and villagers are unique.', 'Composition guidance is qualitative. Seer plus Witch strengthens the Village; Cupid plus Hunter creates longer death chains. Custom role concealment is labelled a variant; Classic always reveals character on death.'] },
    ...roles.map(role => ({ id: role.toLowerCase().replaceAll(' ', '-'), title: role, paragraphs: [roleDefinitions[role].summary, ...(role === 'Cupid' ? ['Each Lover keeps their original character and powers. Cupid may be a Lover. A Lover may not vote to eliminate their partner. No partner character is revealed.'] : role === 'Little Girl' ? ['Physical peeking cannot be reproduced on a phone. This online adaptation offers an optional three-person glimpse including a possible pack member, without identifying which person is a wolf. A seeded one-in-three exposure chance redirects the wolf attack to you. The clue can shrink in a nearly empty village; it never labels a character.'] : role === 'Thief' ? ['The full enlarged pool is shuffled. The two undrawn cards may include any characters, including the Thief itself if no one received it. A swap changes both character and faction; remaining powers follow the new character. If both spares are wolves, one must be taken.'] : role === 'Witch' ? ['Both potions are independently single-use. Either may target yourself. The current wolf victim is shown privately before your combined decision, including a discovered Little Girl.'] : [])] })),
    { id: 'reconnect', title: 'Reconnect, deadlines & bots', paragraphs: ['Reconnect with the same browser cookie to restore the same seat, role, knowledge and pending prompt. Restart recovery preserves the complete private state. Night selections stay on this device until submission; locked actions cannot change.', 'Missing Seer input investigates nobody; Witch spends nothing; Little Girl stays asleep; pack disagreement chooses no victim. Cupid and forced Thief choices use documented stable fallbacks. Away bots inherit the same character, Lovers, office and powers, and use only their own projection.', 'After completion, Play Again preserves the Table and seat order but deals entirely new secret roles, clears knowledge and relationships and resets powers. Spectators remain spoiler-free until completion.'] },
  ],
};

const roleLabelsDe: Record<string, { title: string; summary: string }> = {
  'Simple Villager': { title: 'Einfache Dorfbewohner', summary: 'Höre zu, vergleiche Aussagen und hilf dem Dorf, das Rudel zu entlarven. Keine Nachtkraft.' },
  Werewolf: { title: 'Werwolf', summary: 'Kenne dein Rudel. Einigt euch nachts auf ein Opfer außerhalb des Rudels und tarnt euch am Tag.' },
  Seer: { title: 'Seherin', summary: 'Erfahre jede Nacht verdeckt die genaue Rolle einer lebenden Person.' },
  Witch: { title: 'Hexe', summary: 'Ein Heiltrank rettet das Wolfsopfer, ein Gifttrank eliminiert eine lebende Person. Beide sind einmalig und auch auf dich selbst anwendbar.' },
  Hunter: { title: 'Jäger', summary: 'Feuere beim Ausscheiden einen letzten Schuss ab, bevor ein Sieg gewertet wird.' },
  Cupid: { title: 'Amor', summary: 'Bestimme in der ersten Nacht zwei Liebende – auch dich selbst. Ihre Leben sind verbunden.' },
  'Little Girl': { title: 'Kleines Mädchen', summary: 'Wage während des Wolfsfensters einen teilweisen Blick auf drei Personen. Bei Entdeckung trifft dich der Angriff.' },
  Defender: { title: 'Beschützer', summary: 'Schütze jede Nacht eine lebende Person vor Wölfen, nie zweimal in Folge dieselbe.' },
  'Village Idiot': { title: 'Dorftrottel', summary: 'Die erste Hinrichtung wird dir verziehen; du bleibst offen am Leben, verlierst aber dein Stimmrecht.' },
  Thief: { title: 'Dieb', summary: 'Zwei zusätzliche Dorfbewohner kommen in den Stapel. Sieh dir die zwei übrigen Karten an und tausche optional; bei zwei Wölfen musst du tauschen.' },
};

const roleLabelsVi: Record<string, { title: string; summary: string }> = {
  'Simple Villager': { title: 'Dân làng', summary: 'Lắng nghe, đối chiếu lời khai và giúp làng tìm ra đàn sói. Không có chức năng đêm.' },
  Werewolf: { title: 'Ma Sói', summary: 'Biết đồng bọn. Thống nhất chọn một nạn nhân ngoài đàn mỗi đêm và che giấu thân phận ban ngày.' },
  Seer: { title: 'Tiên tri', summary: 'Mỗi đêm bí mật soi chính xác vai trò của một người còn sống.' },
  Witch: { title: 'Phù thủy', summary: 'Một bình cứu nạn nhân của sói, một bình độc loại một người còn sống. Cả hai đều dùng một lần và có thể tự nhắm bản thân.' },
  Hunter: { title: 'Thợ săn', summary: 'Khi bị loại, bắn một phát súng cuối cùng trước khi trò chơi được phép xét thắng thua.' },
  Cupid: { title: 'Thần tình yêu', summary: 'Đêm đầu ghép đôi hai người yêu nhau (có thể gồm bạn). Sinh mạng của họ gắn liền nhau.' },
  'Little Girl': { title: 'Cô bé', summary: 'Có thể mạo hiểm nhìn lén nhóm 3 người lúc sói thức. Bị phát hiện sẽ gánh đòn tấn công.' },
  Defender: { title: 'Bảo vệ', summary: 'Mỗi đêm bảo vệ một người khỏi sói; không được bảo vệ cùng một người hai đêm liên tiếp.' },
  'Village Idiot': { title: 'Gã khờ', summary: 'Lần bị làng treo cổ đầu tiên sẽ được tha và lộ thân phận, nhưng mất quyền bỏ phiếu.' },
  Thief: { title: 'Kẻ trộm', summary: 'Thêm hai lá Dân làng vào bộ trước khi chia. Xem hai lá thừa và tùy chọn đổi; nếu cả hai là sói thì bắt buộc đổi.' },
};

const de = {
  title: 'Werwolf',
  summary: 'Ein stilles Dorf. Geheime Rollen. Ein automatischer Moderator steuert jede Nacht und jede Reaktionskette.',
  quick: [
    'Klassik spielt mit 8–18 Personen. Lies deine Rolle verdeckt und verbirg sie wieder.',
    'Die erste Nacht kann Dieb und Amor enthalten. Liebende kennen einander, aber nicht ihre Rolle.',
    'Seherin prüft, Wölfe einigen sich auf ein Opfer, Hexe darf Tränke nutzen.',
    'Der Morgen zeigt Verluste. Jägerschuss, Liebestod und Hauptmannsnachfolge laufen zuerst ab.',
    'Diskutiert frei und stimmt verdeckt ab. Der Hauptmann zählt doppelt und bricht Gleichstände.',
    'Das Dorf gewinnt ohne lebende Wölfe; Wölfe müssen alle Dorfbewohner ausschalten.',
    'Ein gemischtes Liebespaar gewinnt nur, wenn beide allein überleben. Ein leeres Dorf hat keine Siegerseite.',
  ],
  sections: [
    { id: 'overview', title: 'Das Dorf', paragraphs: ['Diese Umsetzung folgt den klassischen Regeln mit klar dokumentierten Online-Anpassungen für Zeiten, Wahl und Kleines Mädchen. Ein automatischer Moderator bewahrt die volle Fairness.'] },
    { id: 'night', title: 'Nacht & Privatsphäre', paragraphs: ['Nur berechtigte Rollen erhalten verdeckte Aktionen. Alle Nachtfenster laufen gleich lang, auch leere, damit Zeitverhalten keine Rollen verrät.', 'Erste Nacht: Dieb, Amor, Liebende, Beschützer, Seherin, Wölfe/Kleines Mädchen, Hexe.'] },
    { id: 'day', title: 'Diskussion & Abstimmung', paragraphs: ['Am Morgen erscheinen die Toten. Lebende diskutieren und sperren dann verdeckt ihre Dorfstimme. Alle Stimmen öffnen gleichzeitig.', 'Ohne Hauptmann scheidet bei Gleichstand niemand aus; mit Hauptmann entscheidet diese Person unter den Gleichstandsplätzen (ohne Partner).'] },
    { id: 'sheriff', title: 'Hauptmann', paragraphs: ['Der Hauptmann ist ein öffentliches Amt vor der ersten Nacht. Seine Stimme zählt doppelt. Beim Tod wählt er eine lebende Nachfolge.'] },
    { id: 'deaths', title: 'Tode & Reaktionen', paragraphs: ['Doppelte Todesursachen eliminieren niemanden zweimal. Ein Liebestod zieht den Partner nach; Jägerschuss und Nachfolge werden vor der Siegesprüfung abgearbeitet.', 'Heilung wirkt nur gegen den Wolfsangriff, nicht gegen Gift, Abstimmung, Schuss oder Kummer.'] },
    { id: 'victory', title: 'Wer gewinnt?', paragraphs: ['Das Dorf braucht null lebende Wölfe und mindestens eine lebende Dorfperson; Wölfe brauchen das Gegenteil. Ein gemischtes Liebespaar gewinnt nur zu zweit allein.', 'Nach Spielende enthüllt die Zeitleiste alle Rollen und Entscheidungen.'] },
    { id: 'setup', title: 'Empfohlene & eigene Aufstellung', paragraphs: ['Basis nutzt Wölfe, Seherin und Dorfbewohner. Kräfte ergänzt die weiteren Klassikrollen; Classic Plus ergänzt Beschützer und Dorftrottel. Eigene Aufstellung erlaubt eine Karte je Platz.'] },
    ...roles.map(role => ({ id: role.toLowerCase().replaceAll(' ', '-'), title: roleLabelsDe[role]!.title, paragraphs: [roleLabelsDe[role]!.summary] })),
    { id: 'reconnect', title: 'Verbindung, Fristen & Bots', paragraphs: ['Lade mit demselben Browser-Cookie neu, um Platz und Rolle wiederzubekommen. Abwesende Bots nutzen ausschließlich ihre eigene Rollenansicht.'] },
  ],
};

const vi = {
  title: 'Ma Sói',
  summary: 'Ngôi làng yên ắng. Vai trò ẩn kín. Quản trò tự động điều phối trọn vẹn từng đêm và chuỗi phản ứng.',
  quick: [
    'Bản cổ điển chơi 8–18 người. Xem kín vai trò rồi ẩn đi.',
    'Đêm đầu có thể gồm Kẻ trộm và Thần tình yêu. Cặp đôi biết tên nhau nhưng không biết vai.',
    'Tiên tri soi bài, đàn sói chọn nạn nhân, Phù thủy có thể dùng bình cứu hoặc độc.',
    'Bình minh báo tử vong. Phát súng Thợ săn, cái chết theo tình và truyền ghế Cảnh sát trưởng hoàn tất trước khi đi tiếp.',
    'Thảo luận tự do rồi khóa phiếu kín. Cảnh sát trưởng có 2 phiếu và phân xử khi hòa.',
    'Dân thắng khi hết Ma Sói; Ma Sói phải loại hết Dân làng.',
    'Cặp đôi khác phe chỉ thắng nếu chỉ còn hai người sống sót. Làng trống thì không ai thắng.',
  ],
  sections: [
    { id: 'overview', title: 'Ngôi làng', paragraphs: ['Bản chơi bám sát luật Cổ điển với thời lượng, bầu cử và Cô bé được điều chỉnh minh bạch cho trực tuyến. Quản trò tự động không thiên vị bất kỳ ai.'] },
    { id: 'night', title: 'Ban đêm & quyền riêng tư', paragraphs: ['Chỉ vai đang hoạt động mới nhận hộp thao tác mật. Mọi khung giờ đêm đều chạy cố định kể cả khi trống để không lộ thông tin vai.', 'Thứ tự đêm đầu: Kẻ trộm, Thần tình yêu, Cặp đôi, Bảo vệ, Tiên tri, Ma Sói/Cô bé, Phù thủy.'] },
    { id: 'day', title: 'Thảo luận & bỏ phiếu', paragraphs: ['Bình minh công bố người bị loại. Người sống thảo luận rồi khóa phiếu kín mở cùng lúc.', 'Không có Cảnh sát trưởng thì hòa không ai chết; có thì người đó chọn trong nhóm hòa (trừ người yêu).'] },
    { id: 'sheriff', title: 'Cảnh sát trưởng', paragraphs: ['Chức vụ công khai được bầu trước đêm đầu tiên. Phiếu ban ngày tính gấp đôi và khi bị loại sẽ trao ghế lại cho người còn sống.'] },
    { id: 'deaths', title: 'Tử vong & phản ứng', paragraphs: ['Cái chết dây chuyền được xử lý trọn vẹn trước khi xét thắng thua. Bình cứu chỉ chặn được vết cắn của sói, không chặn độc hay treo cổ.'] },
    { id: 'victory', title: 'Ai giành chiến thắng?', paragraphs: ['Dân thắng khi hết sói và còn dân; Sói thắng khi hết dân và còn sói. Cặp đôi khác phe chỉ thắng khi sống sót cùng nhau đến cuối.', 'Dòng thời gian chỉ công khai toàn bộ sau khi trận kết thúc.'] },
    { id: 'setup', title: 'Thiết lập gợi ý & tùy chỉnh', paragraphs: ['Cơ bản gồm Sói, Tiên tri và Dân làng. Mở rộng thêm vai cổ điển; Classic Plus thêm Bảo vệ và Gã khờ. Tùy chỉnh cho chọn đúng một thẻ mỗi ghế.'] },
    ...roles.map(role => ({ id: role.toLowerCase().replaceAll(' ', '-'), title: roleLabelsVi[role]!.title, paragraphs: [roleLabelsVi[role]!.summary] })),
    { id: 'reconnect', title: 'Kết nối lại, thời hạn & máy', paragraphs: ['Tải lại cùng trình duyệt để lấy lại ghế và vai trò. Máy chơi thay người vắng chỉ thấy đúng thông tin của vai đó.'] },
  ],
};

export const rulesByLanguage = { en: rules, de, vi };
