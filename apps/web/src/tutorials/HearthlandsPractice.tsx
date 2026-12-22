import { useEffect, useReducer, useState } from 'react';
import { project } from '@opentaverns/hearthlands/browser';
import Hearthlands from '../Hearthlands';
import type { RulesLocale } from '../Rules';
import { botIds, hearthlandsPracticeReducer, learner, practiceBotActor, startHearthlandsPractice } from './hearthlands-practice-model';
import { PracticeDifficultyBar, type BotDifficulty } from './PracticeDifficultyBar';

const namesByLocale: Record<RulesLocale, readonly [string, string, string]> = {
  en: ['You', 'Wren', 'Alder'],
  de: ['Du', 'Wren', 'Alder'],
  vi: ['Bạn', 'Wren', 'Alder'],
};

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] || 1;

export default function HearthlandsPractice({ initialLocale = 'en' }: { initialLocale?: RulesLocale }) {
  const [locale, setLocale] = useState<RulesLocale>(initialLocale);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('standard');
  const [state, dispatch] = useReducer(
    hearthlandsPracticeReducer,
    initialLocale,
    loc => startHearthlandsPractice(randomSeed(), namesByLocale[loc]),
  );

  const botActor = practiceBotActor(state.game);
  useEffect(() => {
    if (!botActor) return;
    const timer = window.setTimeout(() => dispatch({ type: 'bot', step: state.step, difficulty }), 120);
    return () => window.clearTimeout(timer);
  }, [botActor, difficulty, state.step]);

  return (
    <>
      <div style={{ padding: '6px 12px' }}>
        <PracticeDifficultyBar difficulty={difficulty} onChange={setDifficulty} locale={locale} />
      </div>
      <Hearthlands
      key={state.match}
      connected={true}
      error={state.error}
      send={action => dispatch({ type: 'move', action, step: state.step })}
      start={() => {}}
      manageBot={async () => {}}
      practice={{
        locale,
        onLocaleChange: setLocale,
        onRestart: () => dispatch({ type: 'restart', seed: randomSeed(), names: namesByLocale[locale] }),
      }}
      room={{
        code: '',
        inviteUrl: '',
        host: learner,
        isHost: true,
        self: learner,
        spectator: false,
        seats: state.game.players.map(({ id, name }) => ({
          id,
          name,
          connected: true,
          bot: id === botIds[0] || id === botIds[1],
        })),
        game: project(state.game, learner),
      }}
    />
    </>
  );
}
