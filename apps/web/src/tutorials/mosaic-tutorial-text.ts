import type { Family } from '@opentaverns/mosaic/client';
import type { RulesLocale } from '../Rules';

type Copy = {
  title: string; objective: string; exit: string; language: string; market: string; board: string;
  steps: [string, string, string, string]; family: Record<Family,string>; palette: string;
  boardHelp: string; empty: string; undo: string; confirm: string; hint: string; hintText: string;
  skip: string; retry: string; rules: string; ruleText: string; guide: string; guideText: string;
  complete: string; skipped: string; skippedText: string; points: string;
  feedback: Record<'choose-palette'|'invalid-cell'|'place-two'|'match-families',string>;
};

export const lessonText: Record<RulesLocale,Copy> = {
  en: {
    title: 'Build your first Mosaic', objective: 'Earn two connection points by laying two Ochre tiles edge to edge. This practice board is yours alone.',
    exit: 'Back to the shelf', language: 'Lesson language', market: 'Choose a palette', board: 'Your mosaic',
    steps: ['Choose a matching pair.', 'Place the first tile anywhere.', 'Place the second tile beside the first.', 'Check your pattern and confirm.'],
    family: { Tide:'Tide', Fern:'Fern', Ember:'Ember', Ochre:'Ochre', Orchid:'Orchid' }, palette:'Palette',
    boardHelp:'Tap a square or use the arrow keys and Enter.', empty:'empty', undo:'Undo last tile', confirm:'Confirm placement',
    hint:'Show a hint', hintText:'Look for two sunbursts on the same palette. Try the middle square C3, then D3 to its right.',
    skip:'Skip lesson', retry:'Try again', rules:'How connections score', ruleText:'Two tiles of the same family sharing an edge earn two points. Touching only at a corner does not count. Nothing is placed until you confirm.',
    guide:'The guide’s move', guideText:'The guide then played these tiles on its own board:',
    complete:'You made a connection', skipped:'Lesson skipped', skippedText:'No result was recorded. You can start again with the same tiles.', points:'Connection points',
    feedback:{'choose-palette':'Choose a palette first.', 'invalid-cell':'Choose an empty square sharing an edge with a tile.', 'place-two':'Place both tiles before confirming.', 'match-families':'These tiles do not score a connection. Choose a palette with two matching tiles and try again.'},
  },
  de: {
    title:'Lege dein erstes Mosaik', objective:'Lege zwei ockerfarbene Steine Kante an Kante und erhalte zwei Verbindungspunkte. Dieses Übungsbrett gehört nur dir.',
    exit:'Zurück zum Spieleregal', language:'Sprache der Lektion', market:'Wähle eine Palette', board:'Dein Mosaik',
    steps:['Wähle ein passendes Paar.', 'Lege den ersten Stein auf ein beliebiges Feld.', 'Lege den zweiten Stein direkt neben den ersten.', 'Prüfe dein Muster und bestätige den Zug.'],
    family:{Tide:'Gezeiten',Fern:'Farn',Ember:'Glut',Ochre:'Ocker',Orchid:'Orchidee'}, palette:'Palette',
    boardHelp:'Tippe auf ein Feld oder nutze die Pfeiltasten und die Eingabetaste.', empty:'leer',undo:'Letzten Stein zurücknehmen',confirm:'Platzierung bestätigen',
    hint:'Tipp anzeigen', hintText:'Suche eine Palette mit zwei Sonnen. Probiere das mittlere Feld C3, dann D3 rechts daneben.',
    skip:'Lektion überspringen',retry:'Erneut versuchen',rules:'So zählen Verbindungen',ruleText:'Zwei Steine derselben Familie, die eine Kante teilen, ergeben zwei Punkte. Eine gemeinsame Ecke genügt nicht. Erst beim Bestätigen wird dein Zug ausgeführt.',
    guide:'Der Zug der Spielleitung',guideText:'Danach hat die Spielleitung diese Steine auf ihr eigenes Brett gelegt:',
    complete:'Du hast eine Verbindung gelegt',skipped:'Lektion übersprungen',skippedText:'Es wurde kein Ergebnis gespeichert. Du kannst mit denselben Steinen neu beginnen.',points:'Verbindungspunkte',
    feedback:{'choose-palette':'Wähle zuerst eine Palette.', 'invalid-cell':'Wähle ein freies Feld direkt neben einem Stein.', 'place-two':'Lege beide Steine, bevor du bestätigst.', 'match-families':'Dieses Paar ergibt keine Verbindung. Wähle eine Palette mit zwei Steinen derselben Familie und versuche es erneut.'},
  },
  vi: {
    title:'Ghép bức khảm Mosaic đầu tiên', objective:'Đặt hai viên gạch màu vàng đất chung một cạnh để được hai điểm kết nối. Bàn tập này chỉ dành cho bạn.',
    exit:'Trở về kệ trò chơi',language:'Ngôn ngữ bài học',market:'Chọn một khay gạch',board:'Bức khảm của bạn',
    steps:['Chọn một cặp gạch cùng họ.', 'Đặt viên thứ nhất vào ô bất kỳ.', 'Đặt viên thứ hai sát cạnh viên thứ nhất.', 'Kiểm tra hình vừa ghép rồi xác nhận.'],
    family:{Tide:'Thủy triều',Fern:'Dương xỉ',Ember:'Than hồng',Ochre:'Vàng đất',Orchid:'Phong lan'},palette:'Khay',
    boardHelp:'Chạm vào một ô hoặc dùng phím mũi tên và Enter.',empty:'trống',undo:'Gỡ viên vừa đặt',confirm:'Xác nhận cách đặt',
    hint:'Xem gợi ý',hintText:'Tìm khay có hai hình mặt trời. Thử đặt vào ô C3 ở giữa, rồi ô D3 ngay bên phải.',
    skip:'Bỏ qua bài học',retry:'Thử lại',rules:'Cách tính điểm kết nối',ruleText:'Hai viên gạch cùng họ chung một cạnh được hai điểm. Chạm nhau ở góc không được tính. Lượt đi chỉ có hiệu lực sau khi bạn xác nhận.',
    guide:'Lượt của người hướng dẫn',guideText:'Tiếp theo, người hướng dẫn đặt các viên sau lên bàn riêng:',
    complete:'Bạn đã tạo một kết nối',skipped:'Đã bỏ qua bài học',skippedText:'Không có kết quả nào được lưu. Bạn có thể bắt đầu lại với các viên gạch ban đầu.',points:'Điểm kết nối',
    feedback:{'choose-palette':'Hãy chọn một khay trước.', 'invalid-cell':'Hãy chọn một ô trống chung cạnh với một viên gạch.', 'place-two':'Hãy đặt cả hai viên trước khi xác nhận.', 'match-families':'Hai viên này không tạo điểm kết nối. Hãy chọn một khay có hai viên cùng họ rồi thử lại.'},
  },
};
