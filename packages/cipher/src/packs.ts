export type Locale='en'|'de'|'vi';
type Group={clue:string;words:string[]};
const group=(clue:string,words:string):Group=>({clue,words:words.split('|')});
// Authored associative groups for literal local bots, not translations of a commercial pack.
export const packs:Record<Locale,Group[]>={
 en:[
 group('harbor','bollard|ferry|anchor|quay|tugboat|mooring'),
 group('pantry','lentil|millet|cinnamon|saffron|sesame|vinegar'),
 group('stitch','thimble|spool|needle|hem|bobbin|patch'),
 group('orchard','quince|plum|apricot|pear|branch|basket'),
 group('weather','drizzle|thunder|frost|gust|hail|mist'),
 group('studio','easel|charcoal|palette|canvas|pigment|bristle'),
 group('concert','cello|flute|drum|harp|baton|viola'),
 group('summit','ridge|cairn|scree|ledge|granite|ravine')],
 de:[
 group('Hafen','Anker|Fähre|Kai|Schlepper|Boje|Poller'),
 group('Vorrat','Linse|Hirse|Zimt|Essig|Sesam|Safran'),
 group('Nähen','Nadel|Faden|Saum|Knopf|Spule|Flicken'),
 group('Obst','Birne|Quitte|Pflaume|Kirsche|Apfel|Aprikose'),
 group('Wetter','Nebel|Hagel|Donner|Böe|Frost|Schauer'),
 group('Atelier','Staffelei|Pinsel|Leinwand|Kreide|Tusche|Farbe'),
 group('Konzert','Flöte|Harfe|Bratsche|Pauke|Cello|Taktstock'),
 group('Gipfel','Grat|Geröll|Fels|Schlucht|Klippe|Hang')],
 vi:[
 group('cảng','mỏ neo|phao|bến tàu|thuyền buồm|cọc gỗ|dây chão'),
 group('bếp','quế|giấm|gạo|mè|đậu xanh|gừng'),
 group('may','kim|chỉ|khuy áo|ống suốt|vải|gấu quần'),
 group('quả','ổi|mận|lê|mít|nhãn|xoài'),
 group('trời','sương|mưa phùn|sấm|chớp|gió|mây'),
 group('vẽ','cọ|mực|bút chì|khung tranh|phấn|giấy'),
 group('nhạc','sáo|trống|đàn bầu|chiêng|đàn nguyệt|phách'),
 group('núi','đỉnh|vách đá|sườn dốc|thung lũng|hang|đèo')]
};
export const fold=(s:string)=>s.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/ß/g,'ss').replace(/đ/g,'d');
export const wordsFor=(locale:Locale)=>packs[locale].flatMap(g=>g.words);
