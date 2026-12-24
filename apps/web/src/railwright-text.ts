import type { CityId, RailColor } from '@opentaverns/railwright/client';
import type { RulesLocale } from './Rules';

export const railwrightText: Record<RulesLocale, {
  title: string; round: string; turn: string; deck: string; drawBtn: string;
  colors: Record<RailColor, string>;
  cities: Record<CityId, string>;
  routesLabel: string; contractsLabel: string; handLabel: string;
  claim: string; claimedBy: string; connected: string; pending: string;
  waiting: string; spectator: string; standings: string; pts: string;
  winner: string; shared: string; playAgain: string;
}> = {
  en: {
    title: 'Railwright', round: 'Round', turn: 'Turn', deck: 'Deck', drawBtn: 'Draw 2 carriages',
    colors: { red: 'Red', blue: 'Blue', gold: 'Gold', green: 'Green' },
    cities: { alder: 'Alder', bram: 'Bram', cove: 'Cove', dune: 'Dune', elm: 'Elm', firth: 'Firth', glen: 'Glen', haven: 'Haven', iron: 'Iron', jade: 'Jade' },
    routesLabel: 'Rail routes', contractsLabel: 'Your secret contracts', handLabel: 'Your carriage cards',
    claim: 'Claim', claimedBy: 'Owned by', connected: 'Connected', pending: 'Open',
    waiting: 'Waiting for rival engineer…', spectator: 'Observing the rail line.', standings: 'Engineers', pts: 'pts',
    winner: 'Winner', shared: 'Shared victory', playAgain: 'Play again',
  },
  de: {
    title: 'Railwright', round: 'Runde', turn: 'Am Zug', deck: 'Stapel', drawBtn: '2 Waggons ziehen',
    colors: { red: 'Rot', blue: 'Blau', gold: 'Gold', green: 'Grün' },
    cities: { alder: 'Alder', bram: 'Bram', cove: 'Bucht', dune: 'Düne', elm: 'Ulme', firth: 'Förde', glen: 'Tal', haven: 'Hafen', iron: 'Eisen', jade: 'Jade' },
    routesLabel: 'Bahnstrecken', contractsLabel: 'Deine geheimen Aufträge', handLabel: 'Deine Waggonkarten',
    claim: 'Bauen', claimedBy: 'Gehört', connected: 'Verbunden', pending: 'Offen',
    waiting: 'Warte auf anderen Zug…', spectator: 'Du beobachtest das Streckennetz.', standings: 'Bahnbau', pts: 'Pkt.',
    winner: 'Sieg', shared: 'Geteilter Sieg', playAgain: 'Nochmal spielen',
  },
  vi: {
    title: 'Railwright', round: 'Vòng', turn: 'Lượt', deck: 'Bộ bài', drawBtn: 'Rút 2 thẻ toa',
    colors: { red: 'Đỏ', blue: 'Xanh dương', gold: 'Vàng', green: 'Xanh lá' },
    cities: { alder: 'Alder', bram: 'Bram', cove: 'Cove', dune: 'Dune', elm: 'Elm', firth: 'Firth', glen: 'Glen', haven: 'Haven', iron: 'Iron', jade: 'Jade' },
    routesLabel: 'Tuyến đường sắt', contractsLabel: 'Hợp đồng bí mật của bạn', handLabel: 'Thẻ toa trên tay',
    claim: 'Xây', claimedBy: 'Của', connected: 'Đã nối', pending: 'Chưa nối',
    waiting: 'Chờ kỹ sư đối thủ…', spectator: 'Đang xem mạng đường sắt.', standings: 'Các kỹ sư', pts: 'điểm',
    winner: 'Chiến thắng', shared: 'Đồng chiến thắng', playAgain: 'Chơi lại',
  },
};
