import { useEffect, useReducer, useState } from 'react';
import { applyAction, createGame, project, timeoutAction, type Action, type Game } from '@opentaverns/clockwork-couriers';
import { nextBotAction } from '@opentaverns/clockwork-couriers/simulate';
import type { RulesLocale } from '../Rules';
import ClockworkCouriers from '../ClockworkCouriers';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const learner = 'practice-player';
const bot = 'practice-bot';
const names = { en: ['You', 'Practice bot'], de: ['Du', 'Übungsbot'], vi: ['Bạn', 'Máy tập'] } as const;
const pause = { PLANNING: 140, PROGRAM_REVEAL: 650, TICK_RESOLUTION: 450, ROUND_RESULTS: 900 };
type State = { game: Game; match: number; error: string };
type Command = { type: 'play'; action: Action } | { type: 'advance'; revision: number; difficulty?: BotDifficulty } | { type: 'restart'; seed: number };

function randomSeed() { return crypto.getRandomValues(new Uint32Array(1))[0]!; }

function makePractice(locale: RulesLocale): State {
  return {
    game: createGame([{ id: learner, name: names[locale][0] }, { id: bot, name: names[locale][1] }], randomSeed()),
    match: 1,
    error: '',
  };
}

function update(state: State, command: Command): State {
  const { game } = state;
  if (command.type === 'restart') {
    return { game: createGame(game.players.map(({ id, name }) => ({ id, name })), command.seed), match: state.match + 1, error: '' };
  }
  if (game.phase === 'MATCH_OVER') return state;
  try {
    if (command.type === 'play') return { ...state, game: applyAction(game, learner, command.action), error: '' };
    if (command.revision !== game.revision) return state;
    if (game.phase !== 'PLANNING') return { ...state, game: applyAction(game, '@system', timeoutAction(game)), error: '' };
    const action = nextBotAction(project(game), bot);
    if (!action) return state;
    const tuned = command.difficulty === 'casual' && action.type === 'LOCK_PROGRAM'
      ? { ...action, prioritySlot: null }
      : action;
    return { ...state, game: applyAction(game, bot, tuned), error: '' };
  } catch (error) {
    return { ...state, error: error instanceof Error ? error.message : 'Could not play this program.' };
  }
}

export default function ClockworkPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [{ game, match, error }, dispatch] = useReducer(update, initialLocale, makePractice);
  useEffect(() => {
    if (game.phase === 'MATCH_OVER' || (game.phase === 'PLANNING' && game.programs[bot])) return;
    const timer = window.setTimeout(() => dispatch({ type: 'advance', revision: game.revision, difficulty }), pause[game.phase]);
    return () => window.clearTimeout(timer);
  }, [difficulty, game]);

  return <>
    <div style={{ padding: '6px 12px' }}>
      <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={initialLocale} />
    </div>
    <ClockworkCouriers practiceLocale={initialLocale} error={error} send={action => dispatch({ type: 'play', action })}
    rematch={() => dispatch({ type: 'restart', seed: randomSeed() })} room={{
      matchId: `practice-${match}`, code: '', inviteUrl: '', host: learner, isHost: true, self: learner, spectator: false,
      seats: game.players.map(({ id, name }) => ({ id, name, connected: true, bot: id === bot })),
      game: project(game, learner), deadlineAt: null,
    }}/>
  </>;
}
