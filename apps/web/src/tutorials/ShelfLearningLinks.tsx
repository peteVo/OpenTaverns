import { gameCatalog, type GameId } from '@opentaverns/game-catalog';
import type { RulesLocale } from '../Rules';
import * as flags from './preview-flags';

const lessons: Record<GameId, boolean> = {
  mosaic: flags.mosaicTutorialEnabled, wildways: flags.wildwaysTutorialEnabled,
  'clockwork-couriers': flags.clockworkTutorialEnabled, starloom: flags.starloomTutorialEnabled,
  tidecall: flags.tidecallTutorialEnabled, 'night-transit': flags.nightTransitTutorialEnabled,
  hearthlands: flags.hearthlandsTutorialEnabled, 'saigon-grid': flags.saigonGridTutorialEnabled,
  werewolf: flags.werewolfTutorialEnabled, blackout: flags.blackoutTutorialEnabled,
  cipher: flags.cipherTutorialEnabled, guildforge: flags.guildforgeTutorialEnabled,
  collector: flags.collectorTutorialEnabled,
  labyrinth: flags.labyrinthTutorialEnabled,
  deepvault: flags.deepvaultTutorialEnabled,
  watchtower: flags.watchtowerTutorialEnabled,
  'ink-and-ridge': flags.inkAndRidgeTutorialEnabled,
  'gilded-bid': flags.gildedBidTutorialEnabled,
  crownlands: flags.crownlandsTutorialEnabled,
  telegraph: flags.telegraphTutorialEnabled,
  railwright: flags.railwrightTutorialEnabled,
  millbrook: flags.millbrookTutorialEnabled,
  marketbell: flags.marketbellTutorialEnabled,
  ironbridge: flags.ironbridgeTutorialEnabled,
  lanterns: flags.lanternsTutorialEnabled,
  chalice: flags.chaliceTutorialEnabled,
  scriptorium: flags.scriptoriumTutorialEnabled,
  courtyard: flags.courtyardTutorialEnabled,
  beacon: flags.beaconTutorialEnabled,
  compass: flags.compassTutorialEnabled,
};
const practice: Partial<Record<GameId, boolean>> = {
  mosaic: flags.mosaicPracticeEnabled, wildways: flags.wildwaysPracticeEnabled,
  'clockwork-couriers': flags.clockworkPracticeEnabled, starloom: flags.starloomPracticeEnabled,
  tidecall: flags.tidecallPracticeEnabled, guildforge: flags.guildforgePracticeEnabled, cipher: flags.cipherPracticeEnabled,
  'night-transit': flags.nightTransitPracticeEnabled, 'saigon-grid': flags.saigonGridPracticeEnabled, blackout: flags.blackoutPracticeEnabled,
  hearthlands: flags.hearthlandsPracticeEnabled,
  collector: flags.collectorPracticeEnabled,
  labyrinth: flags.labyrinthPracticeEnabled,
  deepvault: flags.deepvaultPracticeEnabled,
  watchtower: flags.watchtowerPracticeEnabled,
  'ink-and-ridge': flags.inkAndRidgePracticeEnabled,
  'gilded-bid': flags.gildedBidPracticeEnabled,
  crownlands: flags.crownlandsPracticeEnabled,
  telegraph: flags.telegraphPracticeEnabled,
  railwright: flags.railwrightPracticeEnabled,
  millbrook: flags.millbrookPracticeEnabled,
  marketbell: flags.marketbellPracticeEnabled,
  ironbridge: flags.ironbridgePracticeEnabled,
  lanterns: flags.lanternsPracticeEnabled,
  chalice: flags.chalicePracticeEnabled,
  scriptorium: flags.scriptoriumPracticeEnabled,
  courtyard: flags.courtyardPracticeEnabled,
  beacon: flags.beaconPracticeEnabled,
  compass: flags.compassPracticeEnabled,
};
const copy = {
  en: {
    learn: (name: string) => 'Learn ' + name, blackout: 'Blackout: Seal a response',
    play: (name: string) => 'Practice ' + name + ' solo', short: 'Short guided lesson',
    full: 'Full match against local bots', detective: 'Full pursuit as the Detectives', reader: 'Full match as the field reader',
    noSoloWerewolf: 'No solo practice — Werewolf relies on live discussion; use the guided lesson or host a live table.',
  },
  de: {
    learn: (name: string) => name + ' lernen', blackout: 'Blackout: Antwort versiegeln',
    play: (name: string) => name + ' allein üben', short: 'Kurze geführte Lektion',
    full: 'Ganze Partie gegen lokale Bots', detective: 'Ganze Verfolgung als Ermittlerteam', reader: 'Ganze Partie als Rateteam',
    noSoloWerewolf: 'Keine Soloübung — Werwolf lebt von echter Diskussion; nutze die Lektion oder einen Spieltisch.',
  },
  vi: {
    learn: (name: string) => 'Học chơi ' + name, blackout: 'Blackout: Niêm phong phản hồi',
    play: (name: string) => 'Tập chơi ' + name + ' một mình', short: 'Bài học ngắn có hướng dẫn',
    full: 'Chơi trọn ván với máy', detective: 'Chơi trọn ván với vai thám tử', reader: 'Chơi trọn ván với vai người đoán',
    noSoloWerewolf: 'Chưa có tập chơi một mình — Ma Sói cần thảo luận trực tiếp; hãy mở bài học hoặc tạo bàn chơi.',
  },
};

export function ShelfLearningLinks({ gameId, locale }: { gameId: GameId; locale: RulesLocale }) {
  if (!lessons[gameId] && !practice[gameId]) return null;
  const text = copy[locale], name = gameCatalog[gameId].name;
  function link(route: 'learn' | 'practice', label: string, description: string) {
    const id = 'shelf-' + route + '-' + gameId;
    return <a className="edition-lesson" href={'/' + route + '/' + gameId + '?lang=' + locale}
      aria-labelledby={id} aria-describedby={id + '-detail'}>
      <span id={id}>{label}</span><small id={id + '-detail'}>{description}</small>
    </a>;
  }
  return <>
    {lessons[gameId] && link('learn', gameId === 'blackout' ? text.blackout : text.learn(name), text.short)}
    {practice[gameId] && link('practice', text.play(name), gameId === 'night-transit' ? text.detective : gameId === 'cipher' ? text.reader : text.full)}
    {gameId === 'werewolf' && !practice.werewolf && lessons.werewolf && <p className="edition-learning-note">{text.noSoloWerewolf}</p>}
  </>;
}
