import {spec,type Card} from '@opentaverns/guildforge/client';

export type Locale='en'|'de'|'vi';
const en={
  table:'Guild table', round:'Round', workshop:'Workshop', market:'Market', choice:'Card choice', results:'Final standings',
  yourTurn:'Your turn', waiting:'Waiting for', spectator:'Spectating', cards:'Cards', actions:'Actions', buys:'Purchases', coins:'Coins',
  hand:'Your hand', drawPile:'Draw pile', discardPile:'Discard pile', played:'Played this turn', nonePlayed:'No cards played yet.',
  handEmpty:'No cards in hand.', enterMarket:'Go to market', end:'End turn', play:'Play', buy:'Buy', gain:'Take for free',
  barter:'Discard for 2 coins', skip:'Skip choice', pass:'No purchase required.', choiceBarter:'You may discard one card from your hand to gain 2 coins.',
  choiceGrant:'You may take one stocked card that costs 3 coins or less for free.', cost:'Cost', stock:'In stock', sold:'Sold out',
  currency:'Currency', commission:'Commission', guild:'Guild card', renown:'Renown', cardDraw:'Draw', again:'Play again', winner:'Winner',
  shared:'Shared victory', rules:'How to play', away:'Away', noGame:'The match has not started yet.', sent:'Move sent. Waiting for the table.',
  changed:'The table changed or the move is unavailable. Review the current options.',
  workshopHelp:'Play a guild card if you have an action, or go to market. Going to market plays all currency in your hand.',
  marketHelp:'Spend coins and purchase opportunities on cards for your discard pile, then end your turn.',
  rulesDeck:'Bought and freely gained cards go to your discard pile. At turn end, discard your hand and played cards, then draw five. If the draw pile runs out, shuffle your discard pile to draw again.',
  rulesWin:'Everyone has one turn per round. After 12 rounds, the most renown in all card piles wins; ties share the victory.',
} as const;
type Key=keyof typeof en;
const de:Record<Key,string>={
  table:'Gildentisch',round:'Runde',workshop:'Werkstatt',market:'Markt',choice:'Kartenauswahl',results:'Endstand',
  yourTurn:'Du bist dran',waiting:'Warten auf',spectator:'Du schaust zu',cards:'Karten',actions:'Aktionen',buys:'Käufe',coins:'Münzen',
  hand:'Deine Hand',drawPile:'Nachziehstapel',discardPile:'Ablagestapel',played:'In diesem Zug gespielt',nonePlayed:'Noch keine Karten gespielt.',
  handEmpty:'Keine Karten auf der Hand.',enterMarket:'Zum Markt',end:'Zug beenden',play:'Spielen',buy:'Kaufen',gain:'Gratis nehmen',
  barter:'Für 2 Münzen ablegen',skip:'Auswahl überspringen',pass:'Du musst nichts kaufen.',choiceBarter:'Du darfst eine Handkarte ablegen, um 2 Münzen zu erhalten.',
  choiceGrant:'Du darfst eine verfügbare Karte für höchstens 3 Münzen gratis nehmen.',cost:'Preis',stock:'Vorrätig',sold:'Ausverkauft',
  currency:'Geldkarte',commission:'Auftrag',guild:'Gildenkarte',renown:'Ansehen',cardDraw:'Karten ziehen',again:'Erneut spielen',winner:'Sieg',
  shared:'Geteilter Sieg',rules:'Spielanleitung',away:'Abwesend',noGame:'Die Partie hat noch nicht begonnen.',sent:'Zug gesendet. Warten auf den Tisch.',
  changed:'Der Spielstand hat sich geändert oder der Zug ist nicht verfügbar. Prüfe die aktuellen Möglichkeiten.',
  workshopHelp:'Spiele eine Gildenkarte, wenn du noch eine Aktion hast, oder geh zum Markt. Dort werden alle Geldkarten deiner Hand gespielt.',
  marketHelp:'Gib Münzen aus und nutze freie Käufe für Karten, die auf deiner Ablage landen. Beende danach den Zug.',
  rulesDeck:'Gekaufte und gratis erhaltene Karten kommen auf den Ablagestapel. Lege am Zugende alle Handkarten und gespielten Karten ab und ziehe fünf Karten. Ist der Nachziehstapel leer, mische deine Ablage und ziehe weiter.',
  rulesWin:'Alle haben einen Zug pro Runde. Nach 12 Runden gewinnt, wer über alle Kartenstapel hinweg das meiste Ansehen hat. Bei Gleichstand wird der Sieg geteilt.',
};
const vi:Record<Key,string>={
  table:'Bàn phường hội',round:'Vòng',workshop:'Xưởng',market:'Chợ',choice:'Chọn thẻ',results:'Kết quả cuối',
  yourTurn:'Đến lượt bạn',waiting:'Đang chờ',spectator:'Đang xem',cards:'Thẻ',actions:'Hành động',buys:'Lượt mua',coins:'Xu',
  hand:'Bài trên tay bạn',drawPile:'Chồng bài rút',discardPile:'Chồng bài bỏ',played:'Đã đánh trong lượt',nonePlayed:'Chưa đánh thẻ nào.',
  handEmpty:'Không còn thẻ trên tay.',enterMarket:'Đến chợ',end:'Kết thúc lượt',play:'Đánh',buy:'Mua',gain:'Lấy miễn phí',
  barter:'Bỏ để nhận 2 xu',skip:'Bỏ qua lựa chọn',pass:'Không bắt buộc phải mua.',choiceBarter:'Bạn có thể bỏ một thẻ trên tay để nhận 2 xu.',
  choiceGrant:'Bạn có thể lấy miễn phí một thẻ còn hàng có giá tối đa 3 xu.',cost:'Giá',stock:'Còn hàng',sold:'Hết hàng',
  currency:'Thẻ tiền',commission:'Đơn đặt hàng',guild:'Thẻ phường hội',renown:'Danh tiếng',cardDraw:'Rút thẻ',again:'Chơi lại',winner:'Người thắng',
  shared:'Cùng chiến thắng',rules:'Cách chơi',away:'Vắng mặt',noGame:'Ván chơi chưa bắt đầu.',sent:'Đã gửi nước đi. Đang chờ bàn chơi.',
  changed:'Bàn chơi đã thay đổi hoặc không thể đi nước này. Hãy xem lại các lựa chọn hiện tại.',
  workshopHelp:'Đánh thẻ phường hội nếu còn hành động, hoặc đến chợ. Khi đến chợ, mọi thẻ tiền trên tay được đánh.',
  marketHelp:'Dùng xu và lượt mua để thêm thẻ vào chồng bài bỏ, rồi kết thúc lượt.',
  rulesDeck:'Thẻ mua hoặc lấy miễn phí đều vào chồng bài bỏ. Cuối lượt, bỏ bài trên tay và bài đã đánh rồi rút năm thẻ. Nếu chồng bài rút hết, xáo chồng bài bỏ để rút tiếp.',
  rulesWin:'Mỗi người có một lượt mỗi vòng. Sau 12 vòng, người có tổng danh tiếng cao nhất trong mọi chồng bài thắng. Nếu bằng điểm, họ cùng thắng.',
};
export const text={en,de,vi};
const names:Record<'de'|'vi',Record<Card,string>>={
 de:{rivet:'Niete',ribbon:'Handelsband',prism:'Münzprisma',seal:'Werksiegel',charter:'Kaicharta',beacon:'Leuchtfeuerauftrag',shuttle:'Laternenschiffchen',kiln:'Wolkenofen',ledger:'Safranbuch',pulley:'Perlenrolle',tray:'Kurierablage',bobbin:'Glanzspule',stencil:'Paketschablone',arch:'Börsenbogen',clasp:'Kupferschließe',vat:'Veilchenbottich',sail:'Faltsegel',dial:'Hafenmesswerk'},
 vi:{rivet:'Đinh tán',ribbon:'Dải lụa giao thương',prism:'Lăng kính đúc tiền',seal:'Ấn bàn thợ',charter:'Hiến chương bến cảng',beacon:'Đơn hàng hải đăng',shuttle:'Thoi đèn lồng',kiln:'Lò mây',ledger:'Sổ nghệ tây',pulley:'Ròng rọc ngọc trai',tray:'Khay chuyển phát',bobbin:'Suốt chỉ ánh kim',stencil:'Khuôn đánh dấu bưu kiện',arch:'Cổng vòm thương hội',clasp:'Khóa cài đồng',vat:'Thùng nhuộm tím',sail:'Buồm gấp',dial:'Mặt số bến cảng'},
};
export const cardName=(card:Card,locale:Locale)=>locale==='en'?spec(card).name:names[locale][card];
