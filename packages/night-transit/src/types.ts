export const transports=['Street','Tram','Metro'] as const;
export type Transport=typeof transports[number];
export type Station={id:number;x:number;y:number;district:string;name:string};
export type Edge={id:string;a:number;b:number;transport:Transport};
export type City={stations:Station[];edges:Edge[]};
export type Settings={shadowSeat:number;assistance:boolean};
export type Player={id:string;name:string;seat:number;connected:boolean;role:'SHADOW'|'DETECTIVE'};
export type Agent={id:string;owner:string;station:number;tickets:Record<Transport,number>};
export type Phase='SHADOW'|'DETECTIVES'|'GAME_OVER';
export type Move={to:number;transport:Transport;veil:boolean};
export type PublicEvent={id:number;step:number;actor:string} & (
 {type:'SHADOW';clue:Transport|'Unknown';veil:boolean;double:boolean;sighting:number|null;occupied:number[]} |
 {type:'DETECTIVE';agent:string;from:number;to:number;transport:Transport|'Wait';capture:boolean}
);
export type TruthMove={event:number;from:number;to:number;transport:Transport};
export const pingKinds=['SUSPECT','SEARCH','COVER'] as const;
export type Ping={player:string;station:number;kind:typeof pingKinds[number]};
export type Action={revision:number} & (
 {type:'SHADOW_MOVE';move:Move} |
 {type:'SHADOW_DOUBLE_MOVE';moves:[Move,Move]} |
 {type:'DETECTIVE_MOVE';agent:string;to:number;transport:Transport} |
 {type:'DETECTIVE_WAIT';agent:string} |
 {type:'TEAM_PING';station:number|null;kind:Ping['kind']} |
 {type:'UPDATE_NOTES';text:string} |
 {type:'TEAM_NOTE';text:string} |
 {type:'TIMEOUT';phase:Phase;step:number;agentIndex:number}
);
export type Game={gameVersion:1;seed:number;rng:number;revision:number;teamRevision:number;phase:Phase;step:number;response:number;agentIndex:number;active:string|null;settings:Settings;players:Player[];agents:Agent[];initialAgents:Agent[];initialCandidates:number[];shadow:{owner:string;start:number;station:number;veil:number;double:number};events:PublicEvent[];truth:TruthMove[];pings:Ping[];notes:Record<string,string>;teamNotes:Record<string,string>;winner:'DETECTIVES'|'SHADOW'|null;reason:'CAPTURE'|'TRAPPED'|'ESCAPE'|null;capturingAgent:string|null;winners:string[];actionLog:{actor:string;action:Action}[]};
export type View=Pick<Game,'gameVersion'|'revision'|'phase'|'step'|'response'|'agentIndex'|'active'|'settings'|'players'|'agents'|'initialAgents'|'initialCandidates'|'events'|'winner'|'reason'|'capturingAgent'|'winners'> & {
 maxSteps:number;revealSteps:number[];shadowLocation:number|null;resources:{veil:number;double:number};
 self:{role:Player['role'];station:number|null;notes:string}|null;
 team:{revision:number;pings:Ping[];notes:Record<string,string>}|null;
 truth:{start:number;moves:TruthMove[]}|null;
};
