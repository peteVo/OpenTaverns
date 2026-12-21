import { useEffect, useReducer, useState } from 'react';
import { applyAction, createGame, getLegalPlacements, project, type Action, type Game } from '@opentaverns/wildways';
import { nextBotAction } from '@opentaverns/wildways/simulate';
import type { RulesLocale } from '../Rules';
import Wildways from '../Wildways';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const learner = 'practice-player';
const bot = 'practice-bot';
const names = { en: ['You', 'Practice bot'], de: ['Du', 'Übungsbot'], vi: ['Bạn', 'Máy tập'] } as const;
type State = { game: Game; match: number; error: string };
type Command = { type: 'play'; action: Action } | { type: 'bot'; revision: number; difficulty: BotDifficulty } | { type: 'restart'; seed: number };

function makePractice(locale: RulesLocale): State {
  return {
    game: createGame([{ id: learner, name: names[locale][0] }, { id: bot, name: names[locale][1] }], randomSeed()),
    match: 1,
    error: '',
  };
}

function randomSeed() { return crypto.getRandomValues(new Uint32Array(1))[0]!; }

function casualBotAction(game: Game): Action | null {
  const view = project(game);
  const offer = view.market.find(item => item !== null);
  const cell = getLegalPlacements(view.board)[0];
  if (!offer || !cell) return null;
  return {
    type: 'PLACE_LANDSCAPE_TILE',
    round: view.round,
    turn: view.turn,
    revision: view.revision,
    offer: offer.id,
    tile: offer.tile.id,
    x: cell.x,
    y: cell.y,
    orientation: 0,
    marker: null,
  };
}

function update(state: State, command: Command): State {
  if (command.type === 'restart') {
    return { game: createGame(state.game.players.map(({ id, name }) => ({ id, name })), command.seed), match: state.match + 1, error: '' };
  }
  if (state.game.phase !== 'PLACING') return state;
  const actor = command.type === 'play' ? learner : bot;
  if (state.game.active !== actor || (command.type === 'bot' && command.revision !== state.game.revision)) return state;
  try {
    const action = command.type === 'play'
      ? command.action
      : command.difficulty === 'casual'
        ? casualBotAction(state.game) ?? nextBotAction(project(state.game), bot)
        : nextBotAction(project(state.game), bot);
    if (!action) throw Error('There is no legal practice placement.');
    return { ...state, game: applyAction(state.game, actor, action), error: '' };
  } catch (error) {
    return { ...state, error: error instanceof Error ? error.message : 'Could not play this turn.' };
  }
}

export default function WildwaysPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [{ game, match, error }, dispatch] = useReducer(update, initialLocale, makePractice);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  useEffect(() => {
    if (game.phase !== 'PLACING' || game.active !== bot) return;
    const timer = window.setTimeout(() => dispatch({ type: 'bot', revision: game.revision, difficulty }), 140);
    return () => window.clearTimeout(timer);
  }, [game, difficulty]);

  return <>
    <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={initialLocale}/>
    <Wildways practiceLocale={initialLocale} error={error} send={action => dispatch({ type: 'play', action })}
      rematch={() => dispatch({ type: 'restart', seed: randomSeed() })} room={{
        matchId: `practice-${match}`, code: '', inviteUrl: '', gameId: 'wildways', host: learner,
        hostName: game.players[0]!.name, hostOnly: false, isHost: true, self: learner, spectator: false,
        seats: game.players.map(({ id, name }) => ({ id, name, connected: true, bot: id === bot })),
        game: project(game), deadlineAt: null,
      }}/>
  </>;
}
