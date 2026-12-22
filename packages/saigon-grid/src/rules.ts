export const rules = {
  title: 'Saigon Grid city guide',
  summary: 'Travel the circuit, manage Holdings and Credits, and remain the last solvent player.',
  quick: [
    'Roll two dice and move around 28 city stops.',
    'Buy an unclaimed Holding or open an auction.',
    'Complete Districts, develop evenly, negotiate, and manage Secured Loans.',
    'Resolve debt before declaring Insolvency; the last solvent player wins.',
  ],
  sections: [
    { id: 'turns', title: 'Turns and the circuit', paragraphs: ['Each turn pays 20 Credits plus 2% of available Credits in city upkeep. Passing Central Exchange earns 100 Credits.', 'A third consecutive double sends you to Municipal Review.'] },
    { id: 'holdings', title: 'Holdings and auctions', paragraphs: ['Unclaimed streets, Transit Hubs, and Companies can be purchased at their reference price. Declining a Holding opens an untimed auction.', 'Bids must meet the minimum and fit available Credits. Players can withdraw; the auction ends when only the leader remains.'] },
    { id: 'districts', title: 'Districts and development', paragraphs: ['Owning every street in a District doubles its base Usage Fee and permits even development.', 'Build three Development levels, then convert to a Landmark. Shared pieces are limited; selling returns half the level cost.'] },
    { id: 'exchange', title: 'Hubs, Companies, and trades', paragraphs: ['Transit Hubs collect higher Usage Fees when you own both. Electricity and Water scale with the dice and how many Companies you own.', 'Trade Credits and undeveloped Holdings. Offers are checked again when accepted and settle atomically.'] },
    { id: 'debt', title: 'Loans, debt, and Review', paragraphs: ['A Secured Loan advances half a Holding’s price; repay it with a 10% fee. A loaned Holding collects no Usage Fee.', 'When short of Credits, sell Developments, borrow, or trade. Insolvency is explicit. Municipal Review can be left by doubles, a permit, or a fee.'] },
    { id: 'victory', title: 'Victory and reconnect', paragraphs: ['The last solvent player wins. The final ledger shows the city’s Holdings, Districts, auctions, trades, and Usage Fees.', 'A refresh reclaims your seat. The newest tab controls it; spectators see public Holdings and history.'] },
  ],
};

const de = {
  title: 'Saigon-Grid-Stadtführer',
  summary: 'Fahre den Rundkurs, verwalte Besitztümer und Credits und bleibe als letzte Person zahlungsfähig.',
  quick: [
    'Wirf zwei Würfel und ziehe über 28 Stationen der Stadt.',
    'Kaufe freien Besitz oder eröffne eine Auktion.',
    'Vervollständige Viertel, baue gleichmäßig aus, verhandle und steuere besicherte Darlehen.',
    'Begleiche Schulden vor der Insolvenz; die letzte zahlungsfähige Person gewinnt.',
  ],
  sections: [
    { id: 'turns', title: 'Züge und Rundkurs', paragraphs: ['Jeder Zug zahlt 20 Credits plus 2 % der verfügbaren Credits als Stadtabgabe. Beim Überqueren der Zentralbörse gibt es 100 Credits.', 'Der dritte Pasch in Folge führt in die Stadtprüfung.'] },
    { id: 'holdings', title: 'Besitz und Auktionen', paragraphs: ['Freie Straßen, Verkehrsknoten und Betriebe kosten ihren Richtpreis. Wer ablehnt, startet eine Auktion ohne Zeitdruck.', 'Gebote müssen das Minimum erfüllen und gedeckt sein. Rückzug ist möglich; die Auktion endet, sobald nur noch die führende Person bietet.'] },
    { id: 'districts', title: 'Viertel und Ausbau', paragraphs: ['Alle Straßen eines Viertels verdoppeln die Grundgebühr und erlauben gleichmäßigen Ausbau.', 'Errichte drei Ausbaustufen und baue dann zum Wahrzeichen um. Teile sind begrenzt; Verkauf erstattet die Hälfte der Stufenkosten.'] },
    { id: 'exchange', title: 'Knoten, Betriebe und Handel', paragraphs: ['Verkehrsknoten bringen höhere Gebühren, wenn dir beide gehören. Strom und Wasser skalieren mit Würfelwert und Betriebsanzahl.', 'Handele mit Credits und unbebautem Besitz. Angebote werden bei Annahme erneut geprüft und atomar abgewickelt.'] },
    { id: 'debt', title: 'Darlehen, Schulden und Prüfung', paragraphs: ['Ein besichertes Darlehen bringt den halben Richtpreis; die Tilgung kostet 10 % Gebühr. Beliehener Besitz nimmt keine Nutzungsgebühr ein.', 'Bei Geldmangel verkaufe Ausbauten, nimm Darlehen auf oder handle. Insolvenz wird ausdrücklich erklärt. Die Stadtprüfung verlässt man per Pasch, Genehmigung oder Gebühr.'] },
    { id: 'victory', title: 'Sieg und Wiederverbindung', paragraphs: ['Die letzte zahlungsfähige Person gewinnt. Das Abschlussbuch zeigt Besitz, Viertel, Auktionen, Handel und Gebühren.', 'Ein Neuladen stellt deinen Platz wieder her. Der neueste Tab steuert ihn; Zuschauende sehen nur öffentliche Daten.'] },
  ],
};

const vi = {
  title: 'Cẩm nang phố Saigon Grid',
  summary: 'Di chuyển quanh vòng phố, quản lý Tài sản và Tín dụng để là người cuối cùng còn khả năng thanh toán.',
  quick: [
    'Đổ hai xúc xắc và đi quanh 28 điểm dừng của thành phố.',
    'Mua Tài sản chưa có chủ hoặc mở phiên đấu giá.',
    'Hoàn thành Quận, nâng cấp đồng đều, thương lượng và quản lý Khoản vay.',
    'Xử lý nợ trước khi tuyên bố Mất khả năng thanh toán; người trụ lại cuối cùng thắng.',
  ],
  sections: [
    { id: 'turns', title: 'Lượt đi và vòng phố', paragraphs: ['Mỗi lượt nhận 20 Tín dụng cộng 2% số Tín dụng hiện có làm chi phí đô thị. Đi qua Sở Giao Dịch Trung Tâm được thưởng 100 Tín dụng.', 'Đổ đôi ba lần liên tiếp sẽ đưa bạn vào Rà soát Đô thị.'] },
    { id: 'holdings', title: 'Tài sản và đấu giá', paragraphs: ['Đường phố, Đầu mối Giao thông và Công ty chưa có chủ được mua theo giá tham chiếu. Từ chối sẽ mở đấu giá không giới hạn thời gian.', 'Giá đặt phải đạt mức tối thiểu và nằm trong số dư. Người chơi có thể rút lui; đấu giá kết thúc khi chỉ còn một người dẫn đầu.'] },
    { id: 'districts', title: 'Quận và phát triển', paragraphs: ['Sở hữu đủ mọi tuyến phố trong một Quận sẽ nhân đôi Phí sử dụng gốc và cho phép nâng cấp đều.', 'Xây ba cấp Phát triển rồi nâng lên Công trình biểu tượng. Số mảnh dùng chung có hạn; bán lại thu về nửa chi phí.'] },
    { id: 'exchange', title: 'Đầu mối, Công ty và giao dịch', paragraphs: ['Đầu mối Giao thông thu phí cao hơn khi bạn giữ cả hai. Điện và Nước tính theo tổng xúc xắc và số Công ty đang sở hữu.', 'Trao đổi Tín dụng và Tài sản chưa xây dựng. Đề nghị được kiểm tra lại lúc chấp nhận và tất toán nguyên tử.'] },
    { id: 'debt', title: 'Khoản vay, nợ và Rà soát', paragraphs: ['Khoản vay thế chấp ứng trước nửa giá Tài sản; chuộc lại trả thêm phí 10%. Tài sản đang vay không thu Phí sử dụng.', 'Khi thiếu Tín dụng, hãy bán cấp Phát triển, vay thêm hoặc giao dịch. Mất khả năng thanh toán luôn cần xác nhận rõ ràng. Rời Rà soát Đô thị bằng đổ đôi, giấy phép hoặc nộp phí.'] },
    { id: 'victory', title: 'Chiến thắng và kết nối lại', paragraphs: ['Người cuối cùng còn khả năng thanh toán giành chiến thắng. Sổ tổng kết ghi lại toàn bộ Tài sản, Quận, đấu giá, giao dịch và Phí sử dụng.', 'Tải lại trang sẽ lấy lại ghế của bạn. Tab mới nhất nắm quyền; khán giả chỉ thấy thông tin công khai.'] },
  ],
};

export const rulesByLanguage = { en: rules, de, vi };
