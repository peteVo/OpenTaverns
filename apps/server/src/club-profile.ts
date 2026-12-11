import {z} from 'zod';

// Internal account IDs are assigned by the trusted identity adapter, never
// accepted from a command body or returned in another member's projection.
const opaque=z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const name=z.string().trim().min(1).max(32).refine(s=>!/[\p{Cc}\p{Cf}]/u.test(s));
const preferences=z.object({
  name, avatar:z.enum(['lantern','leaf','comet','cup']),
  locale:z.enum(['en','de','vi']), allowRequests:z.boolean(), allowFriendInvites:z.boolean(),
}).strict();
type Profile=z.infer<typeof preferences>;
type Person={id:string;profile:Profile;blocked:string[];attempts:number[]};
type Tie={party:string;from:string;to:string;ticket:string;accepted:boolean;expiresAt:number};
export type ClubState={people:Person[];ties:Tie[]};
export type ClubParty={id:string;members:{handle:string;account:string}[]};
export const newClub=():ClubState=>({people:[],ties:[]});
const ticket=z.string().regex(/^[a-f0-9]{32}$/);
const target={target:opaque};
export const clubCommand=z.discriminatedUnion('type',[
  z.object({type:z.literal('settings'),profile:preferences}).strict(),
  z.object({type:z.literal('request'),...target}).strict(),
  z.object({type:z.literal('accept'),...target,ticket}).strict(),
  z.object({type:z.literal('remove'),...target}).strict(),z.object({type:z.literal('block'),...target}).strict(),
  z.object({type:z.literal('unblock'),...target}).strict(),
]);
function deny():never {throw Error('This club action is unavailable.');}
function context(party:ClubParty,actor:string) {
  if(!opaque.safeParse(actor).success||!opaque.safeParse(party.id).success||!Array.isArray(party.members)||
     party.members.length>26||!party.members.every(m=>opaque.safeParse(m.handle).success&&opaque.safeParse(m.account).success)||
     new Set(party.members.map(m=>m.handle)).size!==party.members.length||new Set(party.members.map(m=>m.account)).size!==party.members.length||
     !party.members.some(m=>m.account===actor))deny();
}
const pair=(tie:Tie,a:string,b:string)=>(tie.from===a&&tie.to===b)||(tie.from===b&&tie.to===a);
const live=(tie:Tie,now:number)=>tie.accepted||tie.expiresAt>now;
function clock(now:number){if(!Number.isSafeInteger(now)||now<0||now>Number.MAX_SAFE_INTEGER-86400)deny();}
// Adapter must supply trusted monotonic UTC seconds, current party membership
// and verified actor; serialize/commit updates atomically before responding.
export function updateClub(input:ClubState,party:ClubParty,actor:string,raw:unknown,now:number,freshTicket?:string):ClubState {
  context(party,actor);clock(now);const c=clubCommand.parse(raw);
  const state=structuredClone(input);
  let owner=state.people.find(p=>p.id===actor);
  if(c.type==='settings'){
    if(owner)owner.profile=c.profile;
    else {
      if(state.people.length>=1024)deny();
      owner={id:actor,profile:c.profile,blocked:[],attempts:[]};state.people.push(owner);
    }
    if(!c.profile.allowRequests)state.ties=state.ties.filter(t=>t.to!==actor||t.accepted);
    return state;
  }
  if(!owner)deny();
  const other=party.members.find(m=>m.handle===c.target)?.account;
  if(!other||other===actor)deny();
  state.ties=state.ties.filter(t=>live(t,now));
  const otherOwner=state.people.find(p=>p.id===other);
  const tie=state.ties.find(t=>t.party===party.id&&pair(t,actor,other));
  if(c.type==='block'){
    if(!owner.blocked.includes(other)){
      if(owner.blocked.length>=128)deny();
      owner.blocked.push(other);
    }
    state.ties=state.ties.filter(t=>!pair(t,actor,other));return state;
  }
  if(c.type==='unblock'){owner.blocked=owner.blocked.filter(id=>id!==other);return state;}
  if(c.type==='remove'){state.ties=state.ties.filter(t=>t!==tie);return state;}
  if(c.type==='accept'){
    if(!tie||tie.to!==actor||tie.ticket!==c.ticket||owner.blocked.includes(other)||otherOwner?.blocked.includes(actor))deny();
    tie.accepted=true;return state;
  }
  // An attempted request returns the same projection regardless of the other
  // account's privacy/block settings. No outgoing status or receipt leaks them.
  if(!ticket.safeParse(freshTicket).success||state.ties.some(t=>t.ticket===freshTicket))deny();
  owner.attempts=owner.attempts.filter(t=>t>now-3600);
  if(owner.attempts.length>=8)deny();
  owner.attempts.push(now);
  if(tie||!otherOwner?.profile.allowRequests||owner.blocked.includes(other)||otherOwner.blocked.includes(actor))return state;
  if(state.ties.filter(t=>t.from===actor||t.to===actor).length>=128||
     state.ties.filter(t=>t.from===other||t.to===other).length>=128)return state;
  state.ties.push({party:party.id,from:actor,to:other,ticket:freshTicket!,accepted:false,expiresAt:now+86400});return state;
}
export function clubView(state:ClubState,party:ClubParty,actor:string,now:number){
  context(party,actor);clock(now);
  const owner=state.people.find(p=>p.id===actor);
  type Contact={handle:string;name:string;avatar:Profile['avatar'];status:'friend'|'request';ticket:string|null};
  const contacts=party.members.flatMap<Contact>(({handle,account})=>{
    if(account===actor)return [];
    const other=state.people.find(p=>p.id===account);
    const tie=state.ties.find(t=>t.party===party.id&&pair(t,actor,account)&&live(t,now));
    if(!other||!tie||owner?.blocked.includes(account)||other.blocked.includes(actor))return [];
    if(tie.accepted)return [{handle,name:other.profile.name,avatar:other.profile.avatar,status:'friend' as const,ticket:null}];
    if(tie.to!==actor)return [];
    return [{handle,name:other.profile.name,avatar:other.profile.avatar,status:'request' as const,ticket:tie.ticket}];
  });
  return {self:owner?{...owner.profile}:null,contacts};
}
export function mayInviteClubFriend(state:ClubState,party:ClubParty,actor:string,handle:string,now:number){
  const view=clubView(state,party,actor,now);
  const target=party.members.find(m=>m.handle===handle)?.account;
  return !!state.people.find(p=>p.id===target)?.profile.allowFriendInvites&&view.contacts.some(c=>c.handle===handle&&c.status==='friend');
}
export function deleteClubOwner(input:ClubState,verifiedOwner:string):ClubState {
  opaque.parse(verifiedOwner);
  return {people:input.people.filter(p=>p.id!==verifiedOwner).map(p=>({...structuredClone(p),blocked:p.blocked.filter(id=>id!==verifiedOwner)})),
    ties:structuredClone(input.ties.filter(t=>t.from!==verifiedOwner&&t.to!==verifiedOwner))};
}
