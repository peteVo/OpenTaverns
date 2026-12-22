import type { GameId } from '@opentaverns/game-catalog';
import type { RulesLocale } from './Rules';

const en = {
  skip: 'Skip to host or join a table', navigation: 'Main navigation', language: 'Language', theme: 'After Hours', sound: 'Sound',
  shelf: 'Game shelf', players: 'Players', playerRange: 'players', anyGroup: 'Any group', minutes: 'minutes (target)',
  entry: 'Table entry', host: 'Host', join: 'Join', hostHeading: 'Host a table', joinHeading: 'Join a table',
  invitationHeading: 'Join your table', name: 'Your name', nameHint: 'What should friends call you?',
  choose: 'Choose a game', chooseBox: 'Choose', pace: 'Table pace', relaxed: 'Relaxed', standard: 'Standard', fast: 'Fast',
  hostOnly: 'Host only', hostHelp: 'Manage the table from the spectator view.', create: 'Create a table', opening: 'Opening your table…',
  rules: 'How to play', tableCode: 'Table code', placeholderCode: 'TABLE CODE', watch: 'Watch as spectator',
  joinAction: 'Join table', joining: 'Joining…', register: 'Host register', archive: 'Archive', couch: 'Pass & play',
};
type Text = Record<keyof typeof en, string>;

export const catalogueText: Record<RulesLocale, Text> = {
  en,
  de: {
    skip: 'Zum Erstellen oder Beitreten springen', navigation: 'Hauptnavigation', language: 'Sprache', theme: 'After Hours', sound: 'Ton',
    shelf: 'Spieleregal', players: 'Gruppengröße', playerRange: 'Personen', anyGroup: 'Alle Größen', minutes: 'Minuten (Richtwert)',
    entry: 'Tischzugang', host: 'Erstellen', join: 'Beitreten', hostHeading: 'Tisch erstellen', joinHeading: 'Tisch beitreten',
    invitationHeading: 'Deinem Tisch beitreten', name: 'Dein Name', nameHint: 'Wie sollen dich deine Freunde nennen?',
    choose: 'Spiel auswählen', chooseBox: 'Auswählen:', pace: 'Spieltempo', relaxed: 'Gemütlich', standard: 'Normal', fast: 'Schnell',
    hostOnly: 'Nur leiten', hostHelp: 'Verwalte den Tisch aus der Zuschaueransicht.', create: 'Tisch erstellen', opening: 'Tisch wird geöffnet…',
    rules: 'Spielregeln', tableCode: 'Tischcode', placeholderCode: 'TISCHCODE', watch: 'Als Zuschauer beitreten',
    joinAction: 'Beitreten', joining: 'Verbindung wird aufgebaut…', register: 'Tischverwaltung', archive: 'Archiv', couch: 'Am Gerät spielen',
  },
  vi: {
    skip: 'Đến phần tạo hoặc tham gia bàn', navigation: 'Điều hướng chính', language: 'Ngôn ngữ', theme: 'After Hours', sound: 'Âm thanh',
    shelf: 'Kệ trò chơi', players: 'Số người', playerRange: 'người chơi', anyGroup: 'Mọi nhóm', minutes: 'phút (dự kiến)',
    entry: 'Vào bàn chơi', host: 'Tạo bàn', join: 'Tham gia', hostHeading: 'Tạo bàn chơi', joinHeading: 'Tham gia bàn',
    invitationHeading: 'Vào bàn được mời', name: 'Tên của bạn', nameHint: 'Bạn muốn bạn bè gọi mình là gì?',
    choose: 'Chọn trò chơi', chooseBox: 'Chọn', pace: 'Nhịp chơi', relaxed: 'Thong thả', standard: 'Bình thường', fast: 'Nhanh',
    hostOnly: 'Chỉ quản lý bàn', hostHelp: 'Quản lý bàn từ góc nhìn khán giả.', create: 'Tạo bàn chơi', opening: 'Đang mở bàn…',
    rules: 'Cách chơi', tableCode: 'Mã bàn', placeholderCode: 'MÃ BÀN', watch: 'Tham gia với vai trò khán giả',
    joinAction: 'Vào bàn', joining: 'Đang vào bàn…', register: 'Quản lý bàn chơi', archive: 'Kho lưu trữ', couch: 'Chơi chung một máy',
  },
};

export const catalogueGenres: Record<GameId, Record<RulesLocale, string>> = {
  cipher: {en:'Team word deduction',de:'Worträtsel im Team',vi:'Suy luận từ ngữ theo đội'},
  guildforge: {en:'Workshop deck building',de:'Deckbau in der Werkstatt',vi:'Xây bộ bài xưởng nghề'},
  collector: {en:'Set-collection drafting',de:'Sammlung & Auswahl',vi:'Sưu tập & chọn mẫu vật'},
  labyrinth: {en:'Sliding-tile navigation',de:'Schiebelabyrinth',vi:'Mê cung trượt gạch'},
  deepvault: {en:'Push-your-luck delving',de:'Risiko-Expedition',vi:'Thám hiểm mạo hiểm'},
  hearthlands: { en: 'Frontier strategy', de: 'Siedlungsstrategie', vi: 'Chiến thuật khai phá' },
  'saigon-grid': { en: 'City & negotiation', de: 'Stadt und Verhandlung', vi: 'Đô thị và thương lượng' },
  blackout: { en: 'Hidden-role crisis', de: 'Krise mit geheimen Rollen', vi: 'Khủng hoảng ẩn vai' },
  tidecall: { en: 'Trick-taking', de: 'Stichspiel', vi: 'Đánh bài ăn lượt' },
  werewolf: { en: 'Social deduction', de: 'Soziale Deduktion', vi: 'Suy luận xã hội' },
  mosaic: { en: 'Tile drafting', de: 'Plättchenwahl', vi: 'Chọn gạch lát' },
  'clockwork-couriers': { en: 'Simultaneous programming', de: 'Gleichzeitige Programmierung', vi: 'Lập trình đồng thời' },
  'night-transit': { en: 'Hidden movement', de: 'Verdeckte Bewegung', vi: 'Di chuyển bí mật' },
  starloom: { en: 'Dice drafting', de: 'Würfelwahl', vi: 'Chọn xúc xắc' },
  wildways: { en: 'Landscape building', de: 'Landschaftsbau', vi: 'Xây dựng cảnh quan' },
};
