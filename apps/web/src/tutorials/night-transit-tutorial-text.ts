import type { Transport } from '@opentaverns/night-transit';
import type { RulesLocale } from '../Rules';

type Copy={
 title:string; objective:string; exit:string; language:string; choose:string; diagram:string;
 available:string; pending:string; from:string; to:string; route:(mode:string,n:number)=>string;
 clear:string; confirm:string; skip:string; retry:string; hint:string; example:(mode:string,n:number)=>string;
 hintText:string; clueRules:string; clueText:string; feedback:Record<'invalid-route'|'choose-route',string>;
 complete:string; privateTitle:string; publicTitle:string; publicStep:(step:number)=>string;
 noSighting:string; sighting:(station:number)=>string; skipped:string; skippedText:string; station:string;
 modes:Record<Transport|'Unknown',string>;
};

export const nightTransitText:Record<RulesLocale,Copy>={
 en:{
  title:'Make your first Night Transit move',objective:'Play as the Shadow. Preview one route, then confirm to see what the detectives can learn from the move.',
  exit:'Back to the shelf',language:'Lesson language',choose:'Choose a route',diagram:'Your route preview',
  available:'All listed routes are legal. Choose one to preview it.',pending:'Your route is staged. Confirm it to move.',
  from:'Your starting station',to:'Preview destination',route:(mode,n)=>`${mode} to station ${n}`,
  clear:'Clear route',confirm:'Confirm route',skip:'Skip lesson',retry:'Try again',hint:'Show a hint',
  example:(mode,n)=>`Try ${mode} to station ${n}, or choose any other listed route.`,
  hintText:'The Shadow can take an ordinary route without spending a ticket. This lesson uses no Veil or Double Move.',
  clueRules:'What the detectives see',clueText:'An ordinary move reveals the transport mode. The station is shown publicly only on a scheduled sighting.',
  feedback:{'invalid-route':'Choose a route from the list.','choose-route':'Preview a route before confirming.'},
  complete:'Your move is complete',privateTitle:'Your private position',publicTitle:'Detectives’ public clue',publicStep:step=>`Step ${step}`,
  noSighting:'No sighting this step. This clue does not identify your station.',sighting:station=>`Public sighting: station ${station}.`,
  skipped:'Lesson skipped',skippedText:'No move was made and no clue was sent.',station:'Station',
  modes:{Street:'Street',Tram:'Tram',Metro:'Metro',Unknown:'Unknown'},
 },
 de:{
  title:'Dein erster Zug in Night Transit',objective:'Spiele den Schatten. Sieh dir eine Route an und bestätige sie, um zu erfahren, was das Ermittlerteam aus deinem Zug ableiten kann.',
  exit:'Zurück zum Spieleregal',language:'Sprache der Lektion',choose:'Wähle eine Route',diagram:'Deine Routenvorschau',
  available:'Alle angezeigten Routen sind erlaubt. Wähle eine für die Vorschau.',pending:'Die Route ist vorgemerkt. Bestätige sie, um zu fahren.',
  from:'Deine Startstation',to:'Vorgemerktes Ziel',route:(mode,n)=>`${mode} bis Station ${n}`,
  clear:'Route entfernen',confirm:'Route bestätigen',skip:'Lektion überspringen',retry:'Erneut versuchen',hint:'Tipp anzeigen',
  example:(mode,n)=>`Probiere ${mode} bis Station ${n} oder wähle eine andere angezeigte Route.`,
  hintText:'Der Schatten braucht für eine normale Route kein Ticket. In dieser Lektion nutzt du weder Tarnung noch einen Doppelzug.',
  clueRules:'Was das Ermittlerteam sieht',clueText:'Ein normaler Zug verrät das Verkehrsmittel. Die Station wird nur bei einer geplanten Sichtung öffentlich.',
  feedback:{'invalid-route':'Wähle eine Route aus der Liste.','choose-route':'Wähle eine Route für die Vorschau, bevor du bestätigst.'},
  complete:'Dein Zug ist beendet',privateTitle:'Dein geheimer Standort',publicTitle:'Öffentlicher Hinweis für das Ermittlerteam',publicStep:step=>`Schritt ${step}`,
  noSighting:'Keine Sichtung in diesem Schritt. Der Hinweis verrät deine Station nicht.',sighting:station=>`Öffentliche Sichtung: Station ${station}.`,
  skipped:'Lektion übersprungen',skippedText:'Es gab keinen Zug und keinen Hinweis.',station:'Station',
  modes:{Street:'Straße',Tram:'Straßenbahn',Metro:'U-Bahn',Unknown:'Unbekannt'},
 },
 vi:{
  title:'Đi nước Night Transit đầu tiên',objective:'Vào vai Bóng Đêm. Xem trước một tuyến, rồi xác nhận để biết nhóm thám tử có thể biết gì về nước đi.',
  exit:'Trở về kệ trò chơi',language:'Ngôn ngữ bài học',choose:'Chọn một tuyến',diagram:'Xem trước tuyến đường',
  available:'Các tuyến trong danh sách đều hợp lệ. Hãy chọn một tuyến để xem trước.',pending:'Đã chọn tuyến để xem trước. Hãy xác nhận để di chuyển.',
  from:'Ga xuất phát của bạn',to:'Ga đến dự kiến',route:(mode,n)=>`${mode} đến ga ${n}`,
  clear:'Bỏ tuyến đã chọn',confirm:'Xác nhận tuyến',skip:'Bỏ qua bài học',retry:'Thử lại',hint:'Xem gợi ý',
  example:(mode,n)=>`Thử ${mode.toLowerCase()} đến ga ${n} hoặc chọn bất kỳ tuyến nào khác trong danh sách.`,
  hintText:'Bóng Đêm có thể đi tuyến thông thường mà không cần dùng vé. Bài học này không dùng Màn Che hay Nước Đôi.',
  clueRules:'Nhóm thám tử nhìn thấy gì',clueText:'Một nước đi thông thường để lộ phương tiện di chuyển. Ga chỉ được công khai ở các mốc lộ diện đã định.',
  feedback:{'invalid-route':'Hãy chọn một tuyến trong danh sách.','choose-route':'Hãy xem trước một tuyến trước khi xác nhận.'},
  complete:'Bạn đã hoàn thành nước đi',privateTitle:'Vị trí bí mật của bạn',publicTitle:'Manh mối công khai cho thám tử',publicStep:step=>`Bước ${step}`,
  noSighting:'Bạn chưa lộ diện ở bước này. Manh mối không cho biết bạn đang ở ga nào.',sighting:station=>`Vị trí công khai: ga ${station}.`,
  skipped:'Đã bỏ qua bài học',skippedText:'Không có nước đi hay manh mối nào.',station:'Ga',
  modes:{Street:'Đường phố',Tram:'Xe điện',Metro:'Tàu điện ngầm',Unknown:'Không rõ'},
 },
};
