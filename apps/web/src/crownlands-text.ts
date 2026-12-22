import type { CommandCard, ProvinceId } from '@opentaverns/crownlands/client';
import type { RulesLocale } from './Rules';

export const crownlandsText: Record<RulesLocale, {
  title: string;
  round: string;
  turn: string;
  yourTurn: string;
  waiting: string;
  spectator: string;
  provincesLabel: string;
  provinces: Record<ProvinceId, string>;
  cardsLabel: string;
  cards: Record<CommandCard, { name: string; desc: string }>;
  playBtn: string;
  decreeTag: string;
  standings: string;
  score: string;
  handLeft: string;
  played: string;
  lastScored: string;
  winner: string;
  shared: string;
  playAgain: string;
}> = {
  en: {
    title: 'Crownlands',
    round: 'Round',
    turn: 'Turn',
    yourTurn: 'Your turn — pick a command & province',
    waiting: 'Waiting for rival command…',
    spectator: 'Observing the realm.',
    provincesLabel: 'Six provinces',
    provinces: {
      northmarch: 'Northmarch', highvale: 'Highvale', ironford: 'Ironford',
      sunreach: 'Sunreach', westmere: 'Westmere', crownkeep: 'Crownkeep',
    },
    cardsLabel: 'Your secret command hand',
    cards: {
      deploy: { name: 'Deploy', desc: '+2 influence' },
      march: { name: 'March', desc: '+1 here & adjacent' },
      tax: { name: 'Tax', desc: '+2 pts now' },
      reinforce: { name: 'Reinforce', desc: '+3 if present, else +1' },
      decree: { name: 'Decree', desc: '+2 pts & tiebreaker' },
    },
    playBtn: 'Issue command',
    decreeTag: 'Decree',
    standings: 'Rulers',
    score: 'pts',
    handLeft: 'cards',
    played: 'played',
    lastScored: 'Last province scoring',
    winner: 'Winner',
    shared: 'Shared victory',
    playAgain: 'Play again',
  },
  de: {
    title: 'Crownlands',
    round: 'Runde',
    turn: 'Am Zug',
    yourTurn: 'Du bist dran – wähle Befehl & Provinz',
    waiting: 'Warte auf gegnerischen Befehl…',
    spectator: 'Du beobachtest das Reich.',
    provincesLabel: 'Sechs Provinzen',
    provinces: {
      northmarch: 'Nordmark', highvale: 'Hochtal', ironford: 'Eisenfurt',
      sunreach: 'Sonnenwehr', westmere: 'Westsee', crownkeep: 'Kronfeste',
    },
    cardsLabel: 'Deine geheimen Befehlskarten',
    cards: {
      deploy: { name: 'Entsenden', desc: '+2 Einfluss' },
      march: { name: 'Marsch', desc: '+1 hier & angrenzend' },
      tax: { name: 'Steuer', desc: '+2 Pkt. sofort' },
      reinforce: { name: 'Verstärken', desc: '+3 wenn besetzt, sonst +1' },
      decree: { name: 'Erlass', desc: '+2 Pkt. & Tiebreaker' },
    },
    playBtn: 'Befehl erteilen',
    decreeTag: 'Erlass',
    standings: 'Herrschende',
    score: 'Pkt.',
    handLeft: 'Karten',
    played: 'gespielt',
    lastScored: 'Letzte Provinzwertung',
    winner: 'Sieg',
    shared: 'Geteilter Sieg',
    playAgain: 'Nochmal spielen',
  },
  vi: {
    title: 'Crownlands',
    round: 'Vòng',
    turn: 'Lượt',
    yourTurn: 'Đến lượt bạn — chọn thẻ lệnh & tỉnh',
    waiting: 'Chờ đối thủ ra lệnh…',
    spectator: 'Đang quan sát vương quốc.',
    provincesLabel: 'Sáu tỉnh',
    provinces: {
      northmarch: 'Bắc Biên', highvale: 'Cao Cốc', ironford: 'Thiết Độ',
      sunreach: 'Nhật Cương', westmere: 'Tây Hồ', crownkeep: 'Vương Thành',
    },
    cardsLabel: 'Bộ thẻ lệnh bí mật của bạn',
    cards: {
      deploy: { name: 'Điều quân', desc: '+2 ảnh hưởng' },
      march: { name: 'Hành quân', desc: '+1 tại chỗ & tỉnh kề' },
      tax: { name: 'Thu thuế', desc: '+2 điểm ngay' },
      reinforce: { name: 'Tiếp viện', desc: '+3 nếu có quân, +1 nếu chưa' },
      decree: { name: 'Sắc lệnh', desc: '+2 điểm & phá hòa' },
    },
    playBtn: 'Ban lệnh',
    decreeTag: 'Sắc lệnh',
    standings: 'Các lãnh chúa',
    score: 'điểm',
    handLeft: 'thẻ',
    played: 'đã đánh',
    lastScored: 'Kết quả chấm tỉnh gần nhất',
    winner: 'Chiến thắng',
    shared: 'Đồng chiến thắng',
    playAgain: 'Chơi lại',
  },
};
