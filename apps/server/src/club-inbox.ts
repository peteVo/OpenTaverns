import {z} from 'zod';

const kind=z.enum(['invitation','turn','deadline','match']);
const member=z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const id=z.string().regex(/^[a-f0-9]{32}$/);
const minute=z.number().int().min(0).max(1439);
const quiet=z.object({start:minute,end:minute}).strict().refine(q=>q.start!==q.end);
const prefs=z.object({enabled:z.array(kind).max(4).refine(a=>new Set(a).size===a.length),quiet:quiet.nullable()}).strict();
export const INBOX_TTL=7*86400, INBOX_CAP=128;
const time=z.number().int().min(0).max(Number.MAX_SAFE_INTEGER-INBOX_TTL);
const event=z.object({id,kind,created:time}).strict();
const row=event.extend({status:z.enum(['new','read','cleared'])}).strict();
export const inboxSnapshot=z.object({version:z.literal(1),owner:member,prefs,rows:z.array(row).max(INBOX_CAP)
  .refine(rows=>new Set(rows.map(r=>r.id)).size===rows.length)}).strict();
type Inbox=z.infer<typeof inboxSnapshot>;
export const newInbox=(owner:string):Inbox=>inboxSnapshot.parse({version:1,owner,prefs:{enabled:[],quiet:null},rows:[]});

// Adapter contract: authenticate owner and resolve recipient server-side; serialize
// each recipient's snapshots. now is nondecreasing UTC epoch seconds. localMinute
// is the recipient's wall-clock minute at enqueue (timezone/DST resolved by caller).
// Quiet intervals are start-inclusive/end-exclusive and suppress new entries.
function read(input:unknown,actor:string,now:number) {
  const box=inboxSnapshot.parse(input);time.parse(now);
  if(box.owner!==actor||box.rows.some(r=>r.created>now))throw Error('Inbox unavailable');
  box.rows=box.rows.filter(r=>r.created+INBOX_TTL>now);
  return box;
}
export function configureInbox(input:unknown,actor:string,preferences:unknown,now:number){
  const box=read(input,actor,now);box.prefs=prefs.parse(preferences);return box;
}
// Only trusted producers generate random notification IDs stable across retries;
// IDs are not party invites, credentials, or user content. No custom payload.
export function enqueueInbox(input:unknown,recipient:string,raw:unknown,now:number,localMinute:number){
  const box=read(input,recipient,now),e=event.parse(raw);minute.parse(localMinute);
  if(e.created>now)throw Error('Future notification');
  if(e.created+INBOX_TTL<=now||box.rows.some(r=>r.id===e.id))return box;
  const q=box.prefs.quiet;
  if(!box.prefs.enabled.includes(e.kind)||(q&&(q.start<q.end?localMinute>=q.start&&localMinute<q.end:localMinute>=q.start||localMinute<q.end)))return box;
  // Do not evict live dedup records, including cleared items.
  if(box.rows.length<INBOX_CAP)box.rows.push({...e,status:'new'});
  return box;
}
export function markInboxRead(input:unknown,actor:string,item:string,now:number){
  const box=read(input,actor,now);id.parse(item);
  const r=box.rows.find(r=>r.id===item);if(r?.status==='new')r.status='read';return box;
}
export function clearInbox(input:unknown,actor:string,now:number){
  const box=read(input,actor,now);for(const r of box.rows)r.status='cleared';return box;
}
export function viewInbox(input:unknown,actor:string,now:number){
  const box=read(input,actor,now);
  return {prefs:box.prefs,items:box.rows.filter(r=>r.status!=='cleared').map(({id,kind,created,status})=>({id,kind,created,read:status==='read'}))};
}
