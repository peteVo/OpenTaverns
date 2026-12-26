import type { CommandCard, ProvinceId } from '@opentaverns/crownlands/client';
import type { SupportedLocale } from './i18n/registry';

export const crownlandsText: Record<SupportedLocale, {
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
  fr: {
    title: 'Crownlands',
    round: 'Manche',
    turn: 'Tour',
    yourTurn: 'À vous — choisissez un ordre & une province',
    waiting: 'En attente de l’ordre rival…',
    spectator: 'Observation du royaume.',
    provincesLabel: 'Six provinces',
    provinces: {
      northmarch: 'Marche-Nord', highvale: 'Haut-Val', ironford: 'Gué-de-Fer',
      sunreach: 'Sol-Étendu', westmere: 'Lac-Ouest', crownkeep: 'Donjon-Royal',
    },
    cardsLabel: 'Votre main secrète d’ordres',
    cards: {
      deploy: { name: 'Déployer', desc: '+2 influence' },
      march: { name: 'Marche', desc: '+1 ici & adjacent' },
      tax: { name: 'Impôt', desc: '+2 pts immédiats' },
      reinforce: { name: 'Renfort', desc: '+3 si présent, sinon +1' },
      decree: { name: 'Décret', desc: '+2 pts & bris d’égalité' },
    },
    playBtn: 'Donner l’ordre',
    decreeTag: 'Décret',
    standings: 'Seigneurs',
    score: 'pts',
    handLeft: 'cartes',
    played: 'jouées',
    lastScored: 'Dernier décompte',
    winner: 'Vainqueur',
    shared: 'Victoire partagée',
    playAgain: 'Rejouer',
  },
  es: {
    title: 'Crownlands',
    round: 'Ronda',
    turn: 'Turno',
    yourTurn: 'Tu turno — elige orden y provincia',
    waiting: 'Esperando orden rival…',
    spectator: 'Observando el reino.',
    provincesLabel: 'Seis provincias',
    provinces: {
      northmarch: 'Marca Norte', highvale: 'Valle Alto', ironford: 'Vado Hierro',
      sunreach: 'Sol Alto', westmere: 'Lago Oeste', crownkeep: 'Torre Real',
    },
    cardsLabel: 'Tu mano secreta de órdenes',
    cards: {
      deploy: { name: 'Desplegar', desc: '+2 influencia' },
      march: { name: 'Marcha', desc: '+1 aquí y adyacente' },
      tax: { name: 'Tributo', desc: '+2 pts ahora' },
      reinforce: { name: 'Refuerzo', desc: '+3 si hay tropas, si no +1' },
      decree: { name: 'Decreto', desc: '+2 pts y desempate' },
    },
    playBtn: 'Emitir orden',
    decreeTag: 'Decreto',
    standings: 'Gobernantes',
    score: 'pts',
    handLeft: 'cartas',
    played: 'jugadas',
    lastScored: 'Última provincia puntuada',
    winner: 'Ganador',
    shared: 'Victoria compartida',
    playAgain: 'Jugar de nuevo',
  },
};
