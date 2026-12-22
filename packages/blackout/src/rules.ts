export const rules = {
  title: 'Blackout operations manual',
  summary: 'Keep a fictional city running through eight shifts while hidden Disruptors try to collapse it.',
  quick: [
    'Most players are Operators; a minority are secret Disruptors. Professions are public and independent of faction.',
    'Each Incident opens two Work Orders. The Shift Lead assigns responders.',
    'Assigned players privately lock Stabilize or Diagnose. Disruptors may also Interfere.',
    'Failure weakens a system and raises Crisis. Diagnose creates Insight for Audits.',
    'An Audit reveals the number of Interfere actions, never the actors.',
    'Operators survive eight rounds; Disruptors win at Crisis 5 or two Offline systems.',
  ],
  sections: [
    { id: 'overview', title: 'Objective and factions', paragraphs: ['Operators keep four city systems functioning through Round 8. Disruptors quietly push Crisis to 5 or leave two systems Offline after a resolution.', 'Disruptors know the other Disruptors. Operators know only their own faction. Everyone keeps playing until the match ends.'] },
    { id: 'systems', title: 'The city systems', paragraphs: ['Power, Water, Transit, and Comms each have public Stability from 0 to 5. At 0, a system is Offline.', 'A successful Work Order raises its system by one. A failed order lowers it by one and raises public Crisis by one. Values stop at their track limits.'] },
    { id: 'round', title: 'A shift in four moves', paragraphs: ['An Incident names two simultaneous Work Orders. The rotating Shift Lead opens discussion and assigns each responder to at most one order.', 'Responders lock private actions; both orders resolve together. The team can then vote on an Audit and close the round.'] },
    { id: 'assignment', title: 'Shift Lead and assignments', paragraphs: ['The Shift Lead fills both teams to their displayed size and locks the roster. No player appears twice. Not every player works an order each round.', 'The roster and professions are public; factions are not. A Disruptor can be Shift Lead.'], example: 'A failed Transit response is evidence about its team, not proof about any one member.' },
    { id: 'responses', title: 'Secret responses', paragraphs: ['Stabilize adds one progress. Diagnose adds no progress and creates one shared Insight. Interfere removes one progress and is available only to Disruptors.', 'Both orders compare total progress, including public profession modifiers, with their required progress. A selected response stays local until you press Lock response; a lock cannot be changed.'], example: 'A team can fail because an Operator chose Diagnose. Failure alone does not prove Interference.' },
    { id: 'insight', title: 'Insight', paragraphs: ['Every Diagnose creates one public Insight at resolution. The team keeps Insight between rounds.', 'Two Insight normally fund an Audit. An Auditor ability can reduce that cost by one for a round.'] },
    { id: 'audits', title: 'Audits and private votes', paragraphs: ['After resolution, each player privately votes for an unaudited resolved Work Order or to save Insight. Votes reveal together when everyone responds or the window expires.', 'One order needs a strict majority of all seats. A tie saves Insight. A funded Audit reveals exactly how many Interfere actions that order received; it never identifies who chose them.'], example: '“One Interference detected” narrows the possibilities to the assigned team, but no name is exposed.' },
    { id: 'professions', title: 'Public professions', paragraphs: ['Each profession has one public use per match, whether its holder is Operator or Disruptor. Specialists add one progress to their matching system; Dispatcher and Logistics Lead add one to either order.', 'Systems Architect prevents one Stability loss; Crisis Liaison prevents one Crisis increase; Auditor reduces Audit cost for the round. Forecast Analyst privately previews the next Incident while their ability use is public.'] },
    { id: 'privacy', title: 'What stays private', paragraphs: ['You see your own faction and locked action. A Disruptor also knows their allies. Other players and live spectators see only public professions, assignments, and who has locked a response.', 'After the match, all factions and actions become visible in the round-by-round truth timeline. Your suspicion notebook stays in this browser only.'] },
    { id: 'victory', title: 'How the shift ends', paragraphs: ['Disruptors win when Crisis reaches 5 or two systems are Offline after both orders resolve. If neither happens by the end of Round 8, Operators win.', 'There is no ordinary player elimination. Everyone can still speak, vote, and use an available profession ability.'] },
    { id: 'reconnect', title: 'Reconnect and timeouts', paragraphs: ['Refresh or reopen the invitation in the same browser to reclaim your private role and prompt. The newest tab controls the seat. An Away player can be replaced by a bot without losing their role.', 'A timed-out response safely defaults to Stabilize for either faction. A disconnected seat receives a grace extension. Discussion is generous in Relaxed pacing.'] },
  ],
};

const de = {
  title: 'Blackout-Betriebshandbuch',
  summary: 'Halte eine fiktive Stadt acht Schichten lang stabil, während verdeckte Sabotierende ihren Ausfall betreiben.',
  quick: [
    'Die meisten sind Fachkräfte, eine Minderheit geheime Sabotierende. Berufe sind öffentlich und unabhängig von der Fraktion.',
    'Jeder Vorfall öffnet zwei Arbeitsaufträge. Die Schichtleitung teilt Teams zu.',
    'Eingeteilte sichern verdeckt Stabilisieren oder Diagnose. Sabotierende können zusätzlich Stören.',
    'Scheitern schwächt ein System und erhöht die Krise. Diagnose schafft Einsicht für Prüfungen.',
    'Eine Prüfung nennt die Zahl der Störungen, niemals Namen.',
    'Fachkräfte überstehen acht Runden; Sabotierende gewinnen bei Krise 5 oder zwei Offline-Systemen.',
  ],
  sections: [
    { id: 'overview', title: 'Ziel und Fraktionen', paragraphs: ['Fachkräfte halten vier Stadtsysteme bis Runde 8 am Laufen. Sabotierende treiben die Krise unauffällig auf 5 oder setzen zwei Systeme außer Betrieb.', 'Sabotierende kennen einander. Fachkräfte kennen nur ihre eigene Seite. Alle spielen bis zum Ende mit.'] },
    { id: 'systems', title: 'Die Stadtsysteme', paragraphs: ['Strom, Wasser, Verkehr und Funk besitzen eine öffentliche Stabilität von 0 bis 5. Bei 0 ist ein System Offline.', 'Erfolgreiche Aufträge heben ihr System um 1. Gescheiterte senken es um 1 und erhöhen die Krise um 1.'] },
    { id: 'round', title: 'Eine Schicht in vier Schritten', paragraphs: ['Ein Vorfall eröffnet zwei gleichzeitige Aufträge. Die wechselnde Schichtleitung eröffnet die Diskussion und teilt jedes Mitglied höchstens einem Auftrag zu.', 'Teams sichern verdeckte Aktionen; beide Aufträge werten zusammen aus. Danach wird über eine Prüfung abgestimmt.'] },
    { id: 'assignment', title: 'Schichtleitung und Einteilung', paragraphs: ['Die Schichtleitung besetzt beide Teams auf die geforderte Größe und sperrt den Plan. Niemand wird doppelt eingesetzt.', 'Einteilung und Berufe sind öffentlich, Fraktionen nicht. Auch eine sabotierende Person kann Schichtleitung sein.'], example: 'Ein gescheiterter Verkehrsauftrag belastet das Team, beweist aber keine einzelne Person.' },
    { id: 'responses', title: 'Verdeckte Aktionen', paragraphs: ['Stabilisieren gibt +1 Fortschritt. Diagnose gibt 0 Fortschritt und 1 geteilte Einsicht. Stören nimmt 1 Fortschritt und steht nur Sabotierenden offen.', 'Beide Aufträge vergleichen den Gesamtfortschritt samt Berufsbonus mit dem Zielwert. Deine Auswahl bleibt lokal, bis du sperrst.'], example: 'Ein Team kann scheitern, weil eine Fachkraft Diagnose wählte. Fehlschlag allein beweist keine Störung.' },
    { id: 'insight', title: 'Einsicht', paragraphs: ['Jede Diagnose erzeugt eine öffentliche Einsicht bei der Auswertung. Sie bleibt über Runden hinweg erhalten.', 'Zwei Einsicht finanzieren regulär eine Prüfung. Die Prüfungsleitung kann die Kosten einmal senken.'] },
    { id: 'audits', title: 'Prüfungen und geheime Stimmen', paragraphs: ['Nach der Auswertung stimmen alle verdeckt für einen ungeprüften Auftrag oder fürs Sparen. Die Stimmen öffnen gleichzeitig.', 'Ein Auftrag braucht die absolute Mehrheit aller Plätze. Gleichstand spart Einsicht. Eine Prüfung nennt nur die exakte Anzahl der Störungen.'], example: '„Eine Störung erkannt“ grenzt den Verdacht aufs Team ein, nennt aber keinen Namen.' },
    { id: 'professions', title: 'Öffentliche Berufe', paragraphs: ['Jeder Beruf lässt sich einmal pro Partie nutzen, egal auf welcher Seite. Fachleute stärken ihr passendes System; Disposition und Logistik stärken einen beliebigen Auftrag.', 'Architektur verhindert einen Stabilitätsverlust, Krisenverbindung einen Krisenanstieg, Revision senkt Prüfungskosten. Prognose sieht den nächsten Vorfall verdeckt.'] },
    { id: 'privacy', title: 'Was geheim bleibt', paragraphs: ['Du siehst nur deine eigene Fraktion und gesperrte Aktion. Sabotierende kennen ihre Verbündeten. Zuschauende sehen nur Öffentliches.', 'Nach Spielende zeigt die Zeitleiste alle Fraktionen und Aktionen. Dein Notizblock bleibt rein lokal im Browser.'] },
    { id: 'victory', title: 'Wie die Schicht endet', paragraphs: ['Sabotierende gewinnen bei Krise 5 oder zwei Offline-Systemen nach einer Auswertung. Hält die Stadt bis Ende Runde 8, gewinnen Fachkräfte.', 'Es gibt keinen regulären Ausschluss. Alle bleiben bis zum Ende aktiv.'] },
    { id: 'reconnect', title: 'Verbindung und Zeitlimits', paragraphs: ['Lade im selben Browser neu, um Rolle und Aufgabe wiederzubekommen. Der neueste Tab steuert. Abwesende können per Bot vertreten werden.', 'Bei Zeitablauf wird sicher Stabilisieren gewählt. Getrennte Plätze erhalten eine Gnadenfrist.'] },
  ],
};

const vi = {
  title: 'Sổ tay vận hành Blackout',
  summary: 'Giữ thành phố giả tưởng hoạt động qua tám ca trực trong khi Kẻ phá hoại ẩn mình tìm cách làm sụp đổ hệ thống.',
  quick: [
    'Đa số là Kỹ thuật viên; số ít là Kẻ phá hoại ẩn danh. Nghề nghiệp công khai và độc lập với phe.',
    'Mỗi Sự cố mở hai Lệnh công việc. Trưởng ca phân công người xử lý.',
    'Người được giao kín đáo khóa Ổn định hoặc Chẩn đoán. Kẻ phá hoại có thể chọn Phá rối.',
    'Thất bại làm yếu hệ thống và tăng Khủng hoảng. Chẩn đoán tạo Dữ kiện cho Kiểm toán.',
    'Kiểm toán chỉ công bố số hành động Phá rối, không bao giờ chỉ đích danh.',
    'Kỹ thuật viên trụ qua tám vòng; Kẻ phá hoại thắng khi Khủng hoảng đạt 5 hoặc hai hệ thống Sập.',
  ],
  sections: [
    { id: 'overview', title: 'Mục tiêu và phe phái', paragraphs: ['Kỹ thuật viên giữ bốn hệ thống chạy đến hết Vòng 8. Kẻ phá hoại âm thầm đẩy Khủng hoảng lên 5 hoặc khiến hai hệ thống Sập.', 'Kẻ phá hoại biết đồng đội của mình. Kỹ thuật viên chỉ biết phe mình. Mọi người đều chơi tới cuối ván.'] },
    { id: 'systems', title: 'Bốn hệ thống thành phố', paragraphs: ['Điện, Nước, Giao thông và Liên lạc đều có Độ ổn định công khai từ 0 đến 5. Chạm 0 là Sập.', 'Lệnh thành công tăng 1 độ ổn định. Thất bại giảm 1 và tăng 1 Khủng hoảng.'] },
    { id: 'round', title: 'Một ca trực gồm bốn bước', paragraphs: ['Sự cố đưa ra hai Lệnh song song. Trưởng ca luân phiên mở thảo luận và phân mỗi người vào tối đa một Lệnh.', 'Người tham gia khóa lựa chọn riêng; cả hai Lệnh được xử lý cùng lúc rồi cả đội biểu quyết Kiểm toán.'] },
    { id: 'assignment', title: 'Trưởng ca và phân công', paragraphs: ['Trưởng ca điền đủ số người cho hai đội và khóa danh sách. Không ai xuất hiện hai lần.', 'Danh sách và nghề nghiệp công khai, còn phe thì không. Kẻ phá hoại vẫn có thể làm Trưởng ca.'], example: 'Một lệnh Giao thông thất bại là dấu hiệu về nhóm đó, không phải bằng chứng buộc tội cá nhân.' },
    { id: 'responses', title: 'Hành động mật', paragraphs: ['Ổn định cộng 1 tiến độ. Chẩn đoán không cộng tiến độ nhưng tạo 1 Dữ kiện chung. Phá rối trừ 1 tiến độ và chỉ Kẻ phá hoại dùng được.', 'Cả hai Lệnh so tổng tiến độ (gồm hỗ trợ nghề) với mức yêu cầu. Lựa chọn chỉ gửi đi khi bạn bấm Khóa.'], example: 'Đội vẫn có thể thất bại vì một Kỹ thuật viên chọn Chẩn đoán.' },
    { id: 'insight', title: 'Dữ kiện', paragraphs: ['Mỗi Chẩn đoán sinh 1 Dữ kiện công khai khi tổng kết và được giữ sang các vòng sau.', 'Hai Dữ kiện mở được một Kiểm toán. Kỹ năng Kiểm toán viên có thể giảm chi phí này một lần.'] },
    { id: 'audits', title: 'Kiểm toán và bỏ phiếu kín', paragraphs: ['Sau xử lý, mọi người bỏ phiếu kín chọn một Lệnh chưa kiểm toán hoặc giữ Dữ kiện. Phiếu mở cùng lúc.', 'Một Lệnh cần quá bán tổng số ghế để được kiểm toán; hòa phiếu thì giữ lại Dữ kiện. Kiểm toán chỉ tiết lộ đúng số lần Phá rối.'], example: '“Phát hiện 1 lần Phá rối” thu hẹp nghi vấn vào nhóm được giao nhưng không lộ tên.' },
    { id: 'professions', title: 'Nghề nghiệp công khai', paragraphs: ['Mỗi nghề có một lần dùng công khai trong trận bất kể phe nào. Chuyên viên cộng tiến độ cho hệ thống tương ứng; Điều phối và Hậu cần cộng cho Lệnh bất kỳ.', 'Kiến trúc ngăn 1 mất ổn định; Liên lạc khủng hoảng ngăn 1 tăng khủng hoảng; Kiểm toán viên giảm phí kiểm toán; Dự báo viên xem trước Sự cố tiếp theo.'] },
    { id: 'privacy', title: 'Thông tin giữ kín', paragraphs: ['Bạn chỉ thấy phe mình và hành động đã khóa. Kẻ phá hoại biết đồng minh. Khán giả chỉ thấy thông tin công khai.', 'Cuối ván, dòng thời gian sự thật công khai toàn bộ phe và hành động. Sổ ghi chú cá nhân chỉ lưu trong trình duyệt.'] },
    { id: 'victory', title: 'Cách ca trực kết thúc', paragraphs: ['Kẻ phá hoại thắng khi Khủng hoảng đạt 5 hoặc hai hệ thống Sập sau khi xử lý xong hai Lệnh. Nếu không xảy ra đến hết Vòng 8, Kỹ thuật viên thắng.', 'Không có loại người chơi sớm; tất cả đều tham gia tới hết trận.'] },
    { id: 'reconnect', title: 'Kết nối lại và hết giờ', paragraphs: ['Tải lại trong cùng trình duyệt để lấy lại vai và thao tác. Tab mới nhất nắm ghế. Người vắng mặt có thể giao máy giữ hộ.', 'Hết giờ mặc định chọn Ổn định an toàn cho cả hai phe. Ghế mất mạng có thêm thời gian chờ.'] },
  ],
};

export const rulesByLanguage = { en: rules, de, vi };
