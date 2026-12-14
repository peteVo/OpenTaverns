import { applyAction, project, type Game } from '@opentaverns/werewolf';
import { createScenario } from '@opentaverns/werewolf/scenarios';

const learner = 'learner';
// Two scripted guide votes use public seat positions, never the Seer's notebook.
const candidates = ['guide-2','guide-3'];
const seats = ['Ari', 'Bela', 'Cato', 'Dara', 'Emil', 'Fia', 'Gio', 'Hana'].map((name, i) => ({ id: i ? 'guide-' + (i + 1) : learner, name }));
type State = { game: Game; attempt: number; version: number; target: string | null; vote: string | null | undefined; phase: 'playing' | 'discovery' | 'complete' | 'voting' | 'ballot' | 'tally' | 'skipped' };
type Command = { type: 'stage'; target: string } | { type: 'stageVote'; target: string | null } | { type: 'confirm' | 'dawn' | 'openVote' | 'sealVote' | 'tally'; attempt: number; version: number } | { type: 'skip' | 'retry' };
export function createWerewolfTutorial(attempt = 0): State {
  const game = createScenario('SEER_DISCOVERY', seats, 42);
  if (project(game, learner).self?.prompt?.kind !== 'SEER') throw new Error('Expected Seer fixture');
  return { game, attempt, version: 0, target: null, vote: undefined, phase: 'playing' };
}
export function werewolfTutorialView(s: State) {
  const local = project(s.game, learner).self;
  const village = project(s.game, null);
  const note = s.phase !== 'playing' && s.phase !== 'skipped' ? local?.knowledge.find(k => k.player === s.target) : null;
  const round = s.phase === 'tally' ? village.voteResults.at(-1) : undefined;
  const voting = s.phase === 'voting' || s.phase === 'ballot' || s.phase === 'tally';
  return { ballot: voting ? {
    options: village.players.filter(p=>candidates.includes(p.id)).map(({id,name})=>({id,name})),
    selected: s.vote,
    results: round ? village.players.filter(p=>candidates.includes(p.id)).map(p=>({name:p.name, votes:round.counts[p.id]??0})) : null,
    winner: round?.result ? village.players.find(p=>p.id===round.result)?.name??null : null,
  } : null, phase: s.phase, attempt: s.attempt, version: s.version, selected: s.target,
    publicNight: village.phase === 'NIGHT', day: village.day,
    survivors: village.phase === 'DAWN' ? village.players.filter(p => p.alive).length : null,
    targets: s.phase !== 'playing' ? [] : village.players.filter(p => local?.prompt?.targets.includes(p.id)).map(({ id, name }) => ({ id, name })),
    note: note ? { day: note.day, name: village.players.find(p => p.id === note.player)!.name, role: note.role } : null };
}
export function werewolfTutorialReducer(s: State, cmd: Command): State {
  if (cmd.type === 'retry') return createWerewolfTutorial(s.attempt + 1);
  if (cmd.type === 'dawn') {
    if (s.phase !== 'discovery' || cmd.attempt !== s.attempt || cmd.version !== s.version) return s;
    let game = s.game;
    // The local guide submits no hidden-role choices. Let the actual windows expire.
    for (let i = 0; i < 3 && project(game, null).phase === 'NIGHT'; i++) {
      game = applyAction(game, '@system', { type: 'TIMEOUT' });
    }
    if (project(game, null).phase !== 'DAWN') throw new Error('Expected the lesson to reach dawn');
    return { ...s, phase: 'complete', game };
  }
  if (cmd.type === 'openVote' || cmd.type === 'sealVote' || cmd.type === 'tally') {
    if(cmd.attempt!==s.attempt||cmd.version!==s.version)return s;
    let game=s.game;
    if(cmd.type==='openVote'&&s.phase==='complete'){
      for(let i=0;i<2;i++)game=applyAction(game,learner,{type:'ADVANCE',window:game.window});
      if(project(game,learner).self?.prompt?.kind!=='VILLAGE_VOTE')throw new Error('Expected the practice ballot');
      return {...s,game,phase:'voting'};
    }
    if(cmd.type==='sealVote'&&s.phase==='voting'&&s.vote!==undefined){
      game=applyAction(game,learner,{type:'VOTE',window:game.window,target:s.vote});
      return {...s,game,phase:'ballot'};
    }
    if(cmd.type==='tally'&&s.phase==='ballot'){
      for(const [index,actor] of ['guide-4','guide-5'].entries())
        game=applyAction(game,actor,{type:'VOTE',window:game.window,target:candidates[index]!});
      game=applyAction(game,'@system',{type:'TIMEOUT'});
      if(project(game,null).phase!=='VOTE_RESULT')throw new Error('Expected the practice tally');
      return {...s,game,phase:'tally'};
    }
    return s;
  }
  if(cmd.type==='stageVote'){
    if(s.phase!=='voting'||(cmd.target!==null&&!candidates.includes(cmd.target)))return s;
    return {...s,vote:s.vote===cmd.target?undefined:cmd.target,version:s.version+1};
  }
  if (s.phase !== 'playing') return s;
  if (cmd.type === 'skip') return { ...s, phase: 'skipped', target: null };
  const prompt = project(s.game, learner).self?.prompt;
  if (prompt?.kind !== 'SEER' || prompt.locked) return s;
  if (cmd.type === 'stage') return prompt.targets.includes(cmd.target) ? { ...s, target: s.target === cmd.target ? null : cmd.target, version: s.version + 1 } : s;
  if (cmd.type !== 'confirm' || cmd.attempt !== s.attempt || cmd.version !== s.version || !s.target || !prompt.targets.includes(s.target)) return s;
  const locked = applyAction(s.game, learner, { type: 'SEER_CHOICE', window: prompt.window, target: s.target });
  const game = applyAction(locked, '@system', { type: 'TIMEOUT' });
  if (!project(game, learner).self?.knowledge.some(k => k.player === s.target)) throw new Error('Expected learner discovery');
  return { ...s, phase: 'discovery', game };
}
