import {expect,test} from 'vitest';
import {clearInbox,configureInbox,enqueueInbox,INBOX_CAP,INBOX_TTL,markInboxRead,newInbox,viewInbox} from './club-inbox';
const owner='alice',e={id:'ab'.repeat(16),kind:'turn',created:1};
const base=newInbox(owner);
const configure=(quiet:{start:number;end:number}|null)=>configureInbox(base,owner,{enabled:['turn'],quiet},1);
test('default deny; only explicitly enabled, eligible events enter',()=>{
  expect(enqueueInbox(base,owner,e,1,1).rows).toEqual([]);
  const box=configure({start:1320,end:420});
  for(const m of [1320,1439,0,419])expect(enqueueInbox(box,owner,e,1,m).rows).toEqual([]);
  for(const m of [420,1319])expect(enqueueInbox(box,owner,e,1,m).rows).toHaveLength(1);
  expect(enqueueInbox(configure({start:12,end:14}),owner,e,1,13).rows).toEqual([]);
  expect(enqueueInbox(box,owner,{...e,kind:'match'},1,600).rows).toEqual([]);
  expect(()=>configure({start:20,end:20})).toThrow();
  expect(()=>enqueueInbox(box,owner,e,1,1440)).toThrow();
});
test('private projection, immutable updates, strict metadata only',()=>{
  const box=configure(null),added=enqueueInbox(box,owner,e,1,0);
  expect(box.rows).toEqual([]);
  expect(viewInbox(added,owner,1).items).toEqual([{...e,read:false}]);
  for(const op of [()=>viewInbox(added,'bob',1),()=>clearInbox(added,'bob',1),()=>markInboxRead(added,'bob',e.id,1),()=>enqueueInbox(box,'bob',e,1,0)])expect(op).toThrow();
  for(const invalid of [{...e,text:'secret'},{...e,kind:'chat'},{...e,created:3}])expect(()=>enqueueInbox(box,owner,invalid,1,0)).toThrow();
});
test('read and cleared events cannot reappear on duplicate or persisted reload; expires exactly',()=>{
  const added=enqueueInbox(configure(null),owner,e,1,0),read=markInboxRead(added,owner,e.id,2);
  expect(viewInbox(enqueueInbox(read,owner,e,3,0),owner,3).items).toEqual([{...e,read:true}]);
  const cleared=JSON.parse(JSON.stringify(clearInbox(read,owner,3)));
  expect(viewInbox(enqueueInbox(cleared,owner,e,4,0),owner,4).items).toEqual([]);
  expect(viewInbox(added,owner,INBOX_TTL).items).toHaveLength(1);
  expect(enqueueInbox(cleared,owner,e,1+INBOX_TTL,0).rows).toEqual([]);
});
test('capacity never evicts live dedup records; space reclaimed after expiry',()=>{
  let box=configure(null);
  for(let n=0;n<INBOX_CAP+1;n++)box=enqueueInbox(box,owner,{...e,id:n.toString(16).padStart(32,'0')},1,0);
  expect(box.rows).toHaveLength(INBOX_CAP);
  expect(box.rows[0]?.id).toBe('0'.repeat(32));
  expect(enqueueInbox(clearInbox(box,owner,2),owner,e,2,0).rows).toHaveLength(INBOX_CAP);
  expect(enqueueInbox(box,owner,{...e,created:1+INBOX_TTL},1+INBOX_TTL,0).rows).toHaveLength(1);
});
