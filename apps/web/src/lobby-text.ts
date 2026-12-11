import type { RulesLocale } from './Rules';

const en = {
  table: 'Table', players: 'Seats', you: 'You', host: 'Host', connected: 'Here', away: 'Away', bot: 'Bot',
  invite: 'Invite players', copy: 'Copy link', scanned: 'Scan to join the table', settings: 'Game setup', rules: 'Rules',
  add: 'Add a bot', start: (game: string) => `Begin ${game}`, opening: 'Starting…',
  waiting: 'Waiting for the host to start.', empty: 'The first seat is open.', enough: 'Ready to start.',
  awayHint: 'Wait for everyone to reconnect or use a bot for an away seat.',
  partyAwayHint: 'Wait for the players to connect.',
  minimum: (count: number) => `This game needs at least ${count} occupied seats.`,
  spectator: 'You’re watching this table.', hostOnly: 'Hosting only', unsaved: 'Save a valid game setup before starting.',
  replaceSeat: (name: string) => `Replace ${name} with bot`,
  reconnecting: 'Reconnecting to the table…', retry: 'Try again', openingTable: 'Opening the table…',
  closed: 'This table has closed.', removed: 'The server host deleted this table and its saved game.', back: 'Back to games',
  copied: 'Copied', copySuccess: 'Invitation link copied.', copyFailure: 'Copy unavailable. The link is selected and you can copy it manually.',
  selectedLink: 'Invitation link, selected for copying',
};

type Text = typeof en;
export const lobbyText: Record<RulesLocale, Text> = {
  en,
  de: {
    table: 'Tisch', players: 'Plätze', you: 'Du', host: 'Gastgeber', connected: 'Da', away: 'Abwesend', bot: 'Bot',
    invite: 'Mitspielende einladen', copy: 'Link kopieren', scanned: 'Scannen und beitreten', settings: 'Spieleinstellungen', rules: 'Spielregeln',
    add: 'Bot hinzufügen', start: game => `${game} starten`, opening: 'Startet …',
    waiting: 'Der Gastgeber startet das Spiel.', empty: 'Der erste Platz ist frei.', enough: 'Alles bereit.',
    awayHint: 'Warte auf die Rückkehr oder ersetze eine abwesende Person durch einen Bot.',
    partyAwayHint: 'Warte, bis alle Mitspielenden verbunden sind.',
    minimum: count => `Mindestens ${count} Plätze müssen besetzt sein.`,
    spectator: 'Du schaust an diesem Tisch zu.', hostOnly: 'Leitung ohne Spielplatz', unsaved: 'Speichere gültige Spieleinstellungen, bevor du startest.',
    replaceSeat: name => `${name} durch Bot ersetzen`,
    reconnecting: 'Verbindung zum Tisch wird wiederhergestellt …', retry: 'Erneut versuchen', openingTable: 'Tisch wird geöffnet …',
    closed: 'Dieser Tisch wurde geschlossen.', removed: 'Die Serverleitung hat den Tisch und das gespeicherte Spiel gelöscht.', back: 'Zurück zu den Spielen',
    copied: 'Kopiert', copySuccess: 'Einladungslink kopiert.', copyFailure: 'Der Link ist markiert und kann manuell kopiert werden.',
    selectedLink: 'Markierter Einladungslink zum Kopieren',
  },
  vi: {
    table: 'Bàn', players: 'Chỗ chơi', you: 'Bạn', host: 'Chủ bàn', connected: 'Có mặt', away: 'Vắng mặt', bot: 'Máy',
    invite: 'Mời người chơi', copy: 'Sao chép liên kết', scanned: 'Quét mã để vào bàn', settings: 'Thiết lập trò chơi', rules: 'Luật chơi',
    add: 'Thêm người chơi máy', start: game => `Bắt đầu ${game}`, opening: 'Đang bắt đầu…',
    waiting: 'Đang chờ chủ bàn bắt đầu.', empty: 'Chỗ đầu tiên còn trống.', enough: 'Sẵn sàng bắt đầu.',
    awayHint: 'Chờ người chơi kết nối lại hoặc dùng máy thay cho người đang vắng mặt.',
    partyAwayHint: 'Chờ tất cả người chơi kết nối.',
    minimum: count => `Trò chơi cần ít nhất ${count} chỗ có người chơi.`,
    spectator: 'Bạn đang xem bàn này.', hostOnly: 'Chỉ quản lý bàn', unsaved: 'Lưu thiết lập hợp lệ trước khi bắt đầu.',
    replaceSeat: name => `Thay ${name} bằng máy`,
    reconnecting: 'Đang kết nối lại với bàn…', retry: 'Thử lại', openingTable: 'Đang mở bàn…',
    closed: 'Bàn này đã đóng.', removed: 'Người quản lý máy chủ đã xóa bàn và ván đã lưu.', back: 'Về danh sách trò chơi',
    copied: 'Đã sao chép', copySuccess: 'Đã sao chép liên kết mời.', copyFailure: 'Liên kết đã được chọn để bạn sao chép thủ công.',
    selectedLink: 'Liên kết mời đã được chọn để sao chép',
  },
};
