import {transports,type City,type Edge,type Transport} from './types.js';
export function need(value:unknown,message:string):asserts value{if(!value)throw new Error(message);}
const adjacencyCache=new WeakMap<City,Map<number,{to:number;transport:Transport}[]>>();
const distanceCache=new WeakMap<City,Map<number,Map<number,number>>>();
const districts=['North Gardens','University Heights','Old Quarter','Lantern District','Riverside','Central Exchange','Foundry Quarter','South Arcade'];
export function createCity():City{
 const stations=Array.from({length:100},(_,i)=>{const row=Math.floor(i/10),col=i%10;return{id:i+1,x:70+col*104+(row%2?7:-7),y:65+row*77, district:districts[(row<3?0:row<5?2:row<8?4:6)+(col>=5?1:0)]!,name:[12,18,34,46,57,73,89,96].includes(i+1)?['Garden Gate','North Observatory','Old Clock','Exchange Hall','River Steps','Foundry Arch','Lantern Pier','South Arcade'][[12,18,34,46,57,73,89,96].indexOf(i+1)]!:`${districts[(row<3?0:row<5?2:row<8?4:6)+(col>=5?1:0)]} ${i+1}`};});
 const edges:Edge[]=[];const add=(a:number,b:number,transport:Transport)=>{const [x,y]=[a,b].sort((x,y)=>x-y),id=`${transport}:${x}-${y}`;if(!edges.some(e=>e.id===id))edges.push({id,a:x!,b:y!,transport});};
 for(let row=0;row<10;row++)for(let col=0;col<10;col++){const n=row*10+col+1;if(col<9&&(col!==4||[1,4,7].includes(row)))add(n,n+1,'Street');if(row<9)add(n,n+10,'Street');}
 for(const row of [1,4,7]){const cols=[0,2,4,6,8,9];for(let i=1;i<cols.length;i++)add(row*10+cols[i-1]!+1,row*10+cols[i]!+1,'Tram');}
 for(const col of [1,5,8]){const rows=[0,2,4,6,8,9];for(let i=1;i<rows.length;i++)add(rows[i-1]!*10+col+1,rows[i]!*10+col+1,'Tram');}
 for(const [a,b] of [[12,18],[18,39],[39,57],[57,78],[78,97],[97,92],[92,72],[72,51],[51,33],[33,12],[33,46],[46,57],[46,72],[18,46]])add(a!,b!,'Metro');
 const city={stations,edges};validateCity(city);return city;
}
export const city=createCity();
export function connections(station:number,network:City=city){let graph=adjacencyCache.get(network);if(!graph){graph=new Map(network.stations.map(s=>[s.id,[]]));for(const e of network.edges){graph.get(e.a)?.push({to:e.b,transport:e.transport});graph.get(e.b)?.push({to:e.a,transport:e.transport});}adjacencyCache.set(network,graph);}return graph.get(station)??[];}
export function distance(from:number,to:number,network:City=city){let cache=distanceCache.get(network);if(!cache){cache=new Map();distanceCache.set(network,cache);}let distances=cache.get(from);if(!distances){distances=new Map([[from,0]]);const queue=[from];for(let i=0;i<queue.length;i++)for(const e of connections(queue[i]!,network)){if(!distances.has(e.to)){distances.set(e.to,distances.get(queue[i]!)!+1);queue.push(e.to);}}cache.set(from,distances);}return distances.get(to)??Infinity;}
export function validateCity(network:City){const ids=new Set(network.stations.map(s=>s.id));need(ids.size===network.stations.length&&network.stations.length>=90&&network.stations.length<=110,'Invalid city stations.');need(new Set(network.edges.map(e=>e.id)).size===network.edges.length&&network.edges.every(e=>e.a!==e.b&&ids.has(e.a)&&ids.has(e.b)&&transports.includes(e.transport)),'Invalid transit edge.');const seen=new Set<number>(),queue=[network.stations[0]!.id];while(queue.length){const n=queue.pop()!;if(seen.has(n))continue;seen.add(n);connections(n,network).forEach(e=>queue.push(e.to));}need(seen.size===ids.size,'Disconnected city.');return true;}
export function initialLocations(occupied:number[]){return city.stations.filter(s=>connections(s.id).length>=2&&occupied.every(p=>distance(p,s.id)>=3)).map(s=>s.id);}
