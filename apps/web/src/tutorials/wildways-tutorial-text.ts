import type { Habitat, Route } from '@opentaverns/wildways';
import type { RulesLocale } from '../Rules';

type Copy={
 title:string; objective:string; exit:string; language:string; market:string; board:string; tile:string; habitat:Record<Habitat,string>; route:Record<Route,string>;
 compass:[string,string,string,string]; origin:string; empty:string; staged:string; rotateLeft:string; rotateRight:string; angle:string; ports:string;
 undo:string; confirm:string; skip:string; retry:string; hint:string; hintText:string; rule:string; ruleText:string;
 steps:[string,string,string]; feedback:Record<'choose-offer'|'invalid-offer'|'invalid-cell'|'choose-edge',string>;
 complete:string; completeText:string; skipped:string; skippedText:string;
};

export const wildwaysText:Record<RulesLocale,Copy>={
 en:{
  title:'Place your first Wildways tile',objective:'Extend the landscape by adding a tile along one of the starting meadow’s four edges. Nothing is placed until you confirm.',
  exit:'Back to the shelf',language:'Lesson language',market:'Choose a tile',board:'Your practice landscape',tile:'Tile',
  habitat:{Meadow:'Meadow',Forest:'Forest',Highland:'Highland'},route:{Trail:'Trail',Stream:'Stream'},
  compass:['North','East','South','West'],origin:'Starting tile',empty:'empty',staged:'preview',rotateLeft:'Rotate left',rotateRight:'Rotate right',angle:'Rotation',ports:'Route edges',
  undo:'Clear preview',confirm:'Confirm placement',skip:'Skip lesson',retry:'Try again',hint:'Show a hint',
  hintText:'Pick a Meadow tile. Rotate it to see the trail move, then choose any empty square directly beside the starting meadow.',
  rule:'How habitats connect',ruleText:'Matching habitats connect along a shared edge. A corner does not count. A trail or stream only connects across an edge when both tiles have the same route at that edge.',
  steps:['Choose any tile to begin.', 'Rotate your tile or choose an edge of the starting meadow.', 'Check the preview, then confirm. You can still rotate or move the tile.'],
  feedback:{'choose-offer':'Choose a tile first.','invalid-offer':'Choose one of the tiles in the market.','invalid-cell':'Choose a square sharing an edge with the starting tile.','choose-edge':'Choose an edge before confirming.'},
  complete:'Your landscape grew',completeText:'Your tile shares an edge with the starting meadow. No match result was saved.',
  skipped:'Lesson skipped',skippedText:'No tile was placed and nothing was saved.',
 },
 de:{
  title:'Lege dein erstes Wildways-Plättchen',objective:'Erweitere die Landschaft an einer der vier Kanten der Startwiese. Das Plättchen wird erst beim Bestätigen gelegt.',
  exit:'Zurück zum Spieleregal',language:'Sprache der Lektion',market:'Wähle ein Plättchen',board:'Deine Übungslandschaft',tile:'Plättchen',
  habitat:{Meadow:'Wiese',Forest:'Wald',Highland:'Hochland'},route:{Trail:'Pfad',Stream:'Bach'},
  compass:['Norden','Osten','Süden','Westen'],origin:'Startplättchen',empty:'leer',staged:'Vorschau',rotateLeft:'Nach links drehen',rotateRight:'Nach rechts drehen',angle:'Drehung',ports:'Wege an den Kanten',
  undo:'Vorschau zurücksetzen',confirm:'Platzierung bestätigen',skip:'Lektion überspringen',retry:'Erneut versuchen',hint:'Tipp anzeigen',
  hintText:'Wähle ein Wiesenplättchen. Drehe es und beobachte den Pfad. Wähle dann ein freies Feld direkt neben der Startwiese.',
  rule:'So verbinden sich Lebensräume',ruleText:'Gleiche Lebensräume verbinden sich über eine gemeinsame Kante. Eine Ecke genügt nicht. Pfade und Bäche verbinden sich nur, wenn beide Plättchen an der Kante dieselbe Wegart zeigen.',
  steps:['Wähle ein beliebiges Plättchen.','Drehe dein Plättchen oder wähle eine Kante der Startwiese.','Prüfe die Vorschau und bestätige sie. Du kannst dein Plättchen noch drehen oder versetzen.'],
  feedback:{'choose-offer':'Wähle zuerst ein Plättchen.','invalid-offer':'Wähle eines der angebotenen Plättchen.','invalid-cell':'Wähle ein Feld, das eine Kante mit dem Startplättchen teilt.','choose-edge':'Wähle vor dem Bestätigen eine Kante.'},
  complete:'Deine Landschaft ist gewachsen',completeText:'Dein Plättchen teilt eine Kante mit der Startwiese. Es wurde kein Spielergebnis gespeichert.',
  skipped:'Lektion übersprungen',skippedText:'Es wurde kein Plättchen gelegt und nichts gespeichert.',
 },
 vi:{
  title:'Đặt ô Wildways đầu tiên',objective:'Mở rộng cảnh quan bằng cách đặt một ô vào một trong bốn cạnh của đồng cỏ ban đầu. Ô chỉ được đặt sau khi bạn xác nhận.',
  exit:'Trở về kệ trò chơi',language:'Ngôn ngữ bài học',market:'Chọn một ô đất',board:'Cảnh quan thực hành',tile:'Ô đất',
  habitat:{Meadow:'Đồng cỏ',Forest:'Rừng',Highland:'Cao nguyên'},route:{Trail:'Đường mòn',Stream:'Suối'},
  compass:['Bắc','Đông','Nam','Tây'],origin:'Ô khởi đầu',empty:'trống',staged:'xem trước',rotateLeft:'Xoay trái',rotateRight:'Xoay phải',angle:'Góc xoay',ports:'Hướng nối tuyến',
  undo:'Xóa bản xem trước',confirm:'Xác nhận cách đặt',skip:'Bỏ qua bài học',retry:'Thử lại',hint:'Xem gợi ý',
  hintText:'Chọn một ô Đồng cỏ. Xoay ô để xem đường mòn đổi hướng. Sau đó, chọn một ô trống sát cạnh đồng cỏ ban đầu.',
  rule:'Cách kết nối sinh cảnh',ruleText:'Hai ô cùng sinh cảnh kết nối qua cạnh chung, không phải góc. Đường mòn hoặc suối chỉ nối được khi hai ô có cùng loại tuyến ở cạnh chung.',
  steps:['Chọn ô đất bất kỳ để bắt đầu.','Xoay ô hoặc chọn một cạnh của đồng cỏ ban đầu.','Kiểm tra rồi xác nhận. Bạn vẫn có thể xoay hoặc chuyển ô.'],
  feedback:{'choose-offer':'Hãy chọn một ô đất trước.','invalid-offer':'Hãy chọn một trong các ô đất đang bày.','invalid-cell':'Hãy chọn một ô chung cạnh với ô khởi đầu.','choose-edge':'Hãy chọn một cạnh trước khi xác nhận.'},
  complete:'Cảnh quan của bạn đã rộng hơn',completeText:'Ô đất mới chung một cạnh với đồng cỏ ban đầu. Không có kết quả trận nào được lưu.',
  skipped:'Đã bỏ qua bài học',skippedText:'Không có ô nào được đặt và không có dữ liệu nào được lưu.',
 },
};
