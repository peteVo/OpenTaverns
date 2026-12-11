import type { RulesLocale } from '../Rules';
import type { Commission } from '@opentaverns/mosaic/client';

export type PracticeCopy = {
  title:string; objective:string; language:string; round:string; guide:string; you:string; projected:string;
  choose:string; place:string; hint:string; end:string; ended:string; retry:string; result:string;
  winner:string; shared:string; scoring:string; commissions:string; descriptions:Record<Commission,string>;
};
export const practiceText:Record<RulesLocale,PracticeCopy> = {
  en:{
    title:'Mosaic practice table',objective:'Play all ten rounds against one local bot. It takes the first available palette and places each tile in the first legal square. Nothing is saved.',
    language:'Practice language',round:'Round',guide:'Practice bot',you:'You',projected:'Your projected score',
    choose:'Choose any palette.',place:'Place the tile on a legal square.',hint:'Add each tile beside an existing tile. You can start anywhere on an empty board.',
    end:'End practice',ended:'Practice ended',retry:'Play again',result:'Final gallery',winner:'Winner',shared:'Shared victory',
    scoring:'Matching edges, straight runs, four-family squares and gallery commissions all score. Ties are settled by rainbow squares, then completed commissions; otherwise victory is shared.',
    commissions:'Gallery commissions',descriptions:{Ribbon:'8 points: a matching straight run of at least four.', 'Four Corners':'10 points: four corners in four different families.',Centerpiece:'8 points: fill the center cross with at least three families.',Bridge:'10 points: one matching group reaches left and right.',Cascade:'10 points: one matching group reaches top and bottom.',Spectrum:'8 points: at least three tiles in each of four families.'}},
  de:{
    title:'Mosaic am Übungstisch',objective:'Spiele zehn Runden gegen einen lokalen Bot. Er nimmt die erste verfügbare Palette und setzt jeden Stein auf das erste mögliche Feld. Nichts wird gespeichert.',
    language:'Sprache der Übung',round:'Runde',guide:'Übungsbot',you:'Du',projected:'Dein voraussichtlicher Punktestand',
    choose:'Wähle eine beliebige Palette.',place:'Lege den Stein auf ein erlaubtes Feld.',hint:'Lege jeden Stein neben einen vorhandenen Stein. Ist das Brett leer, darfst du überall anfangen.',
    end:'Übung beenden',ended:'Übung beendet',retry:'Noch einmal spielen',result:'Endstand',winner:'Sieg',shared:'Geteilter Sieg',
    scoring:'Gleiche Nachbarn, gerade Reihen, Quadrate aus vier Familien und Galerieaufträge geben Punkte. Bei Gleichstand entscheiden zuerst Regenbogenquadrate, dann erfüllte Aufträge. Bleibt es gleich, wird der Sieg geteilt.',
    commissions:'Galerieaufträge',descriptions:{Ribbon:'8 Punkte: eine gerade Reihe aus mindestens vier gleichen Steinen.', 'Four Corners':'10 Punkte: vier Ecken mit vier verschiedenen Familien.',Centerpiece:'8 Punkte: das mittlere Kreuz mit mindestens drei Familien füllen.',Bridge:'10 Punkte: eine Gruppe gleicher Steine verbindet den linken und rechten Rand.',Cascade:'10 Punkte: eine Gruppe gleicher Steine verbindet den oberen und unteren Rand.',Spectrum:'8 Punkte: je mindestens drei Steine aus vier Familien.'}},
  vi:{
    title:'Bàn tập Mosaic',objective:'Chơi đủ mười vòng với một máy chơi cục bộ. Máy chọn khay còn lại đầu tiên và đặt mỗi viên vào ô hợp lệ đầu tiên. Kết quả không được lưu.',
    language:'Ngôn ngữ luyện tập',round:'Vòng',guide:'Máy tập',you:'Bạn',projected:'Điểm dự kiến của bạn',
    choose:'Chọn một khay gạch bất kỳ.',place:'Đặt viên gạch vào một ô hợp lệ.',hint:'Đặt mỗi viên sát cạnh một viên đã có. Khi bàn trống, bạn có thể bắt đầu ở ô bất kỳ.',
    end:'Kết thúc luyện tập',ended:'Đã kết thúc luyện tập',retry:'Chơi lại',result:'Kết quả cuối cùng',winner:'Thắng',shared:'Đồng thắng',
    scoring:'Cặp cùng họ chung cạnh, dãy thẳng, hình vuông bốn họ và nhiệm vụ đều ghi điểm. Nếu hòa, so số hình vuông bốn họ rồi số nhiệm vụ hoàn thành. Nếu vẫn bằng nhau thì cùng thắng.',
    commissions:'Nhiệm vụ phòng tranh',descriptions:{Ribbon:'8 điểm: một dãy thẳng có ít nhất bốn viên cùng họ.', 'Four Corners':'10 điểm: bốn góc thuộc bốn họ khác nhau.',Centerpiece:'8 điểm: lấp hình chữ thập ở giữa với ít nhất ba họ.',Bridge:'10 điểm: một nhóm cùng họ nối cạnh trái và cạnh phải.',Cascade:'10 điểm: một nhóm cùng họ nối cạnh trên và cạnh dưới.',Spectrum:'8 điểm: mỗi họ trong bốn họ có ít nhất ba viên.'}},
};
