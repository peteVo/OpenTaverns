import { applyAction, createGame, generateContracts, getLegalMoves, project, same, timeoutAction, validateGame, waitProgram, type Game, type Program } from './index.js';
import { nextBotAction } from './simulate.js';

export const scenarioNames = ['PLANNING','THREE_COMMANDS','PROGRAM_LOCKED','PROGRAM_REVEAL','COLLISION','PRIORITY_WIN','PRIORITY_TIE','ROBOT_CHAIN','FOUR_ROBOT_CYCLE','PICKUP','DELIVERY','ROADWORKS','LATE_GAME','FINAL_SCORING','SHARED_VICTORY','RECONNECT','REMATCH'] as const;
export type ScenarioName = typeof scenarioNames[number];
function advance(g: Game) { return applyAction(g,'@system',timeoutAction(g)); }
function lock(g: Game, programs: Program[]) { return g.players.reduce((state,p,i) => applyAction(state,p.id,{type:'LOCK_PROGRAM',round:state.round,program:programs[i] || waitProgram()}),g); }
export function createScenario(name: ScenarioName, seats: {id:string;name:string}[], seed = 7301): Game {
  let game = createGame(seats,seed);
  if (['PLANNING','THREE_COMMANDS','ROADWORKS','REMATCH'].includes(name)) return game;
  if (['PROGRAM_LOCKED','RECONNECT'].includes(name)) return applyAction(game,seats[0]!.id,{type:'LOCK_PROGRAM',round:1,program:{commands:['EAST','SOUTH','WAIT'],priority:0}});
  if (name === 'PROGRAM_REVEAL') return lock(game,game.players.map(() => ({commands:['EAST','SOUTH','WAIT'],priority:null})));
  if (['COLLISION','PRIORITY_WIN','PRIORITY_TIE','ROBOT_CHAIN','FOUR_ROBOT_CYCLE'].includes(name)) {
    const open = (x: number,y: number,c: 'EAST'|'SOUTH') => getLegalMoves(game.city,{x,y},game.roadworks).includes(c);
    let programs: Program[] = [];
    if (name === 'FOUR_ROBOT_CYCLE') {
      let square: {x:number;y:number} | null = null;
      for (let y = 0; y < 6 && !square; y++) for (let x = 0; x < 6; x++) if (open(x,y,'EAST') && open(x,y,'SOUTH') && open(x+1,y,'SOUTH') && open(x,y+1,'EAST')) {square={x,y};break;}
      if (!square || game.players.length !== 4) throw Error('Cycle fixture requires four robots and an open square.');
      const {x,y} = square; const positions=[{x,y},{x:x+1,y},{x:x+1,y:y+1},{x,y:y+1}];
      game.players.forEach((p,i) => p.position = positions[i]!);
      programs = (['EAST','SOUTH','WEST','NORTH'] as const).map(c => ({commands:[c,'WAIT','WAIT'],priority:null}));
    } else {
      let line: {x:number;y:number} | null = null;
      const length = name === 'ROBOT_CHAIN' ? game.players.length : 2;
      for (let y=0;y<7&&!line;y++) for(let x=0;x+length<7;x++) if(Array.from({length},(_,i)=>open(x+i,y,'EAST')).every(Boolean)){line={x,y};break;}
      if(!line)throw Error('No open fixture street.');
      const {x,y}=line;
      const positions = name==='ROBOT_CHAIN'?game.players.map((_,i)=>({x:x+i,y})):[{x,y},{x:x+2,y}];
      game.players.forEach((p,i)=> { p.position=positions[i] || game.city.garages.find(g=>!positions.some(pos=>same(pos,g)))!; if(i>=positions.length)positions.push(p.position); });
      programs=game.players.map((_,i)=>({commands:[name==='ROBOT_CHAIN'?'EAST':i===0?'EAST':i===1?'WEST':'WAIT','WAIT','WAIT'],priority:name==='PRIORITY_WIN'&&i===0||name==='PRIORITY_TIE'&&i<2?0:null}));
    }
    game.contracts=[];game.serial=0;generateContracts(game);game=advance(lock(game,programs));validateGame(game);return game;
  }
  for(let step=0;step<200&&game.phase!=='MATCH_OVER';step++) {
    if(game.phase==='PLANNING') {
      const actions=game.players.map(p=>name==='SHARED_VICTORY'?{type:'LOCK_PROGRAM' as const,round:game.round,program:waitProgram()}:nextBotAction(project(game,p.id),p.id)!);
      game=game.players.reduce((g,p,i)=>applyAction(g,p.id,actions[i]!),game);
    } else game=advance(game);
    if(name==='PICKUP'&&game.history.at(-1)?.parcels.some(p=>p.type==='PICKUP'))break;
    if(name==='DELIVERY'&&game.history.at(-1)?.parcels.some(p=>p.type==='DELIVERY'))break;
    if(name==='LATE_GAME'&&game.round===7&&game.phase==='PLANNING')break;
  }
  validateGame(game);return game;
}
