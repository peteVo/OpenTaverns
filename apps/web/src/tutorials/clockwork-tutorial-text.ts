import type { Command } from '@opentaverns/clockwork-couriers';
import type { RulesLocale } from '../Rules';

type Copy = {
  title:string; objective:string; exit:string; language:string; city:string; courier:string; depot:string; closure:string;
  plan:string; slot:string; unset:string; commands:Record<Command,string>; clear:string; run:string; hint:string; hintText:string;
  progress:[string,string,string,string]; result:string; success:string; successText:string; failure:string; failureText:string;
  skipped:string; skippedText:string; skip:string; retry:string; tick:string; blocked:string; moved:string; pickup:string; held:string;
};
export const clockworkText:Record<RulesLocale,Copy> = {
  en:{
    title:'Plan your first delivery route', objective:'Program three steps to pick up a parcel. Roadworks block the first street to your east.',
    exit:'Back to the shelf', language:'Lesson language', city:'Practice city', courier:'Your courier', depot:'Pickup depot', closure:'Roadworks',
    plan:'Program three steps', slot:'Step',unset:'unset',commands:{NORTH:'North',EAST:'East',SOUTH:'South',WEST:'West',WAIT:'Wait'},clear:'Clear step',run:'Run program',
    hint:'Show a hint',hintText:'Take two steps north to reach the depot. For the third step, you can wait or keep moving north.',
    progress:['Choose a command for step 1.', 'One command is set. Fill the next empty step.', 'Two commands are set. Fill the last empty step.', 'Review all three commands, then run them.'],
    result:'What happened on the road',success:'Parcel picked up',successText:'Your courier reached the depot and collected a parcel. No delivery or match score was recorded.',
    failure:'No pickup this round',failureText:'The round ended without a pickup. Try another route to reach the depot.',
    skipped:'Lesson skipped',skippedText:'No result was recorded.',skip:'Skip lesson',retry:'Try again',tick:'Step',blocked:'Blocked',moved:'Arrived at',pickup:'Parcel picked up',held:'Stayed at',
  },
  de:{
    title:'Plane deine erste Lieferroute', objective:'Programmiere drei Schritte, um ein Paket abzuholen. Die erste Straße östlich von dir ist wegen Bauarbeiten gesperrt.',
    exit:'Zurück zum Spieleregal',language:'Sprache der Lektion',city:'Übungsstadt',courier:'Dein Kurier',depot:'Abholdepot',closure:'Baustelle',
    plan:'Programmiere drei Schritte',slot:'Schritt',unset:'nicht gesetzt',commands:{NORTH:'Norden',EAST:'Osten',SOUTH:'Süden',WEST:'Westen',WAIT:'Warten'},clear:'Schritt löschen',run:'Programm ausführen',
    hint:'Tipp anzeigen',hintText:'Geh zwei Schritte nach Norden bis zum Depot. Im dritten Schritt kannst du warten oder weiter nach Norden fahren.',
    progress:['Wähle einen Befehl für Schritt 1.', 'Ein Befehl ist gesetzt. Fülle den nächsten freien Schritt.', 'Zwei Befehle sind gesetzt. Fülle den letzten freien Schritt.', 'Prüfe alle drei Befehle und führe sie dann aus.'],
    result:'Was unterwegs geschah',success:'Paket abgeholt',successText:'Dein Kurier hat das Depot erreicht und ein Paket abgeholt. Es wurde keine Lieferung und kein Spielergebnis gespeichert.',
    failure:'Kein Paket in dieser Runde',failureText:'Diese Runde endete ohne Abholung. Probiere einen anderen Weg zum Depot.',
    skipped:'Lektion übersprungen',skippedText:'Es wurde kein Ergebnis gespeichert.',skip:'Lektion überspringen',retry:'Erneut versuchen',tick:'Schritt',blocked:'Blockiert',moved:'Ankunft bei',pickup:'Paket abgeholt',held:'Blieb bei',
  },
  vi:{
    title:'Lập tuyến giao hàng đầu tiên',objective:'Lập trình ba bước để lấy một bưu kiện. Đường đầu tiên về phía đông đang sửa.',
    exit:'Trở về kệ trò chơi',language:'Ngôn ngữ bài học',city:'Thành phố thực hành',courier:'Xe giao hàng của bạn',depot:'Kho lấy hàng',closure:'Đường đang sửa',
    plan:'Lập trình ba bước',slot:'Bước',unset:'chưa đặt',commands:{NORTH:'Bắc',EAST:'Đông',SOUTH:'Nam',WEST:'Tây',WAIT:'Chờ'},clear:'Xóa bước',run:'Chạy chương trình',
    hint:'Xem gợi ý',hintText:'Đi hai bước về phía bắc để tới kho. Ở bước thứ ba, bạn có thể chờ hoặc tiếp tục đi về phía bắc.',
    progress:['Chọn lệnh cho bước 1.', 'Đã đặt một lệnh. Hãy điền bước còn trống tiếp theo.', 'Đã đặt hai lệnh. Hãy điền bước cuối còn trống.', 'Kiểm tra cả ba lệnh rồi chạy chương trình.'],
    result:'Diễn biến trên đường',success:'Đã lấy bưu kiện',successText:'Xe đã tới kho và lấy một bưu kiện. Không có lượt giao hàng hay điểm trận đấu nào được lưu.',
    failure:'Chưa lấy được bưu kiện',failureText:'Vòng này kết thúc mà chưa lấy được bưu kiện. Hãy thử một tuyến khác để tới kho.',
    skipped:'Đã bỏ qua bài học',skippedText:'Không có kết quả nào được lưu.',skip:'Bỏ qua bài học',retry:'Thử lại',tick:'Bước',blocked:'Bị chặn',moved:'Đến',pickup:'Đã lấy bưu kiện',held:'Ở lại',
  },
};
