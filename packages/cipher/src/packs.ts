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
 group('summit','ridge|cairn|scree|ledge|granite|ravine'),
 group('bakery','sourdough|brioche|baguette|pretzel|pastry|crust'),
 group('railway','locomotive|depot|caboose|viaduct|signal|sleeper'),
 group('cosmos','nebula|comet|eclipse|zenith|orbit|pulsar'),
 group('forest','fern|acorn|moss|pinecone|thicket|canopy'),
 group('theatre','curtain|balcony|encore|prompt|costume|script'),
 group('library','almanac|folio|index|margin|volume|shelf'),
 group('garden','trowel|trellis|mulch|compost|sprout|turnip'),
 group('forge','anvil|bellows|tongs|ingot|furnace|ember')],
 de:[
 group('Hafen','Anker|Fähre|Kai|Schlepper|Boje|Poller'),
 group('Vorrat','Linse|Hirse|Zimt|Essig|Sesam|Safran'),
 group('Nähen','Nadel|Faden|Saum|Knopf|Spule|Flicken'),
 group('Obst','Birne|Quitte|Pflaume|Kirsche|Apfel|Aprikose'),
 group('Wetter','Nebel|Hagel|Donner|Böe|Frost|Schauer'),
 group('Atelier','Staffelei|Pinsel|Leinwand|Kreide|Tusche|Farbe'),
 group('Konzert','Flöte|Harfe|Bratsche|Pauke|Cello|Taktstock'),
 group('Gipfel','Grat|Geröll|Fels|Schlucht|Klippe|Hang'),
 group('Backstube','Brezel|Kruste|Teig|Semmel|Zopf|Kuchen'),
 group('Bahn','Lok|Gleis|Signal|Weiche|Waggon|Tunnel'),
 group('Weltall','Komet|Stern|Orbit|Finsternis|Planet|Mond'),
 group('Wald','Farn|Eichel|Moos|Zapfen|Dickicht|Lichtung'),
 group('Bühne','Vorhang|Balkon|Zugabe|Kostüm|Kulisse|Probe'),
 group('Archiv','Band|Register|Rand|Akte|Regal|Lexikon'),
 group('Garten','Spaten|Ranke|Beet|Kompost|Spross|Rübe'),
 group('Schmiede','Amboss|Zange|Balgen|Barren|Ofen|Glut')],
 vi:[
 group('cảng','mỏ neo|phao|bến tàu|thuyền buồm|cọc gỗ|dây chão'),
 group('bếp','quế|giấm|gạo|mè|đậu xanh|gừng'),
 group('may','kim|chỉ|khuy áo|ống suốt|vải|gấu quần'),
 group('quả','ổi|mận|lê|mít|nhãn|xoài'),
 group('trời','sương|mưa phùn|sấm|chớp|gió|mây'),
 group('vẽ','cọ|mực|bút chì|khung tranh|phấn|giấy'),
 group('nhạc','sáo|trống|đàn bầu|chiêng|đàn nguyệt|phách'),
 group('núi','đỉnh|vách đá|sườn dốc|thung lũng|hang|đèo'),
 group('tiệm','bánh mì|bánh quy|bánh bao|xôi|men|bột'),
 group('hỏa','toa xe|ray sắt|đầu máy|sân ga|còi tàu|đường hầm'),
 group('trăng','sao chổi|thiên hà|tinh vân|nhật thực|quỹ đạo|vũ trụ'),
 group('rừng','dương xỉ|rêu|cây thông|bụi rậm|suối|lá khô'),
 group('kịch','màn nhung|khán đài|lời thoại|ánh đèn|trang phục|sân khấu'),
 group('sách','mục lục|từ điển|tập thơ|tạp chí|tủ gỗ|bìa cứng'),
 group('vườn','xẻng|cuốc|luống|mầm cây|giàn leo|củ cải'),
 group('rèn','đe sắt|kẹp sắt|lò than|phôi thép|búa|tia lửa')]
};
export const fold=(s:string)=>s.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/ß/g,'ss').replace(/đ/g,'d');
export const wordsFor=(locale:Locale)=>packs[locale].flatMap(g=>g.words);
