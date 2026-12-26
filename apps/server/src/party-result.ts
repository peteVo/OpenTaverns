import type {GameId} from '@opentaverns/game-catalog';
import {z} from 'zod';

const teams={
  blackout:['OPERATOR','DISRUPTOR'],
  'night-transit':['DETECTIVES','SHADOW'],
  werewolf:['VILLAGE','WEREWOLVES','LOVERS'],
  cipher:['amber','indigo'],
} as const;
const teamNames=[...teams.blackout,...teams['night-transit'],...teams.werewolf,...teams.cipher] as const;

export const partyResultSchema=z.discriminatedUnion('type',[
  z.object({type:z.literal('players'),winners:z.array(z.string().min(1).max(24)).min(1).max(18)}).strict(),
  z.object({type:z.literal('team'),winner:z.enum(teamNames)}).strict(),
  z.object({type:z.literal('no-winner')}).strict(),
]);
export type PartyResult=z.infer<typeof partyResultSchema>;

type FinishedGame={
  phase:string;
  players:readonly {id:string;name:string}[];
  winner?:string|null;
  winners?:readonly string[];
  outcome?:{team:string}|null;
  result?:'win'|'loss'|null;
};

export function validPartyResult(gameId:GameId,result:PartyResult) {
  const gameTeams:readonly string[]|undefined=Object.hasOwn(teams,gameId)?teams[gameId as keyof typeof teams]:undefined;
  if(result.type==='team')return gameTeams?.includes(result.winner)??false;
  return result.type==='no-winner'?gameId==='werewolf'||gameId==='cipher'||gameId==='watchtower'||gameId==='lanterns'||gameId==='beacon':!gameTeams;
}

export function getPartyResult(gameId:GameId,game:FinishedGame):PartyResult|null {
  if(game.phase!=='GAME_OVER'&&game.phase!=='MATCH_OVER')return null;
  if(gameId==='beacon'){
    return game.result==='win'?partyResultSchema.parse({type:'players',winners:game.players.map(p=>p.name)}):{type:'no-winner'};
  }
  if(gameId==='werewolf'&&game.outcome?.team==='NO_WINNER')return {type:'no-winner'};
  if(gameId==='cipher'&&!game.winner)return {type:'no-winner'};
  if(Object.hasOwn(teams,gameId)) {
    const result=partyResultSchema.parse({type:'team',winner:gameId==='werewolf'?game.outcome?.team:game.winner});
    if(!validPartyResult(gameId,result))throw Error('Invalid winning side for the game.');
    return result;
  }
  const winnerIds=game.winners??(game.winner?[game.winner]:[]);
  if((gameId==='watchtower'||gameId==='lanterns')&&winnerIds.length===0)return {type:'no-winner'};
  return partyResultSchema.parse({type:'players',winners:winnerIds.map(id=>game.players.find(player=>player.id===id)?.name)});
}
