import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect,test } from 'vitest';
import { ClubModerationStore } from './club-moderation-store';
import { TableStore } from './storage';

const id=(value:number)=>value.toString(16).padStart(32,'0');
const reporter=id(1), subject=id(2), moderator=id(3), outsider=id(4), room=id(5);
const report=(n:number,targetRoom=room)=>({id:id(n),room:targetRoom,subject,category:'disruption'});
const day=86400, key=Buffer.alloc(32,13), admin='synthetic-writer-key-not-for-production';
function fixture(){
  const root=mkdtempSync(join(tmpdir(),'ot-moderation-'));
  let now=100, fail=false, granted=true;
  let lock=new TableStore(root,admin);
  const permissions={
    verify:(account:string, person:string, matchedRoom:string)=>account===reporter&&person===subject?
      {authenticatedAccount:account,subject:person,room:matchedRoom,sharedParticipation:true as const}:null,
    canModerate:(actor:string)=>granted&&actor===moderator,
  };
  const make=(keyInput=key)=>new ClubModerationStore(root,keyInput,permissions,{
    now:()=>now,beforeRename:()=>{if(fail)throw Error('interrupted');},
  });
  return {make, file:join(root,'club-moderation','reports.json'),
    clock:(t:number)=>{now=t;},fail:(on:boolean)=>{fail=on;},grant:(on:boolean)=>{granted=on;},
    restart:()=>{lock.close();lock=new TableStore(root,admin);return make();},
    close:()=>{lock.close();rmSync(root,{recursive:true,force:true});}};
}

test('restarts with scoped moderator access and no free text or outsider records',()=>{
  const f=fixture();
  try{
    const first=f.make();
    expect(first.submit(outsider,report(10))).toEqual({received:true});
    expect(first.submit(reporter,{...report(11),extra:'not stored'})).toEqual({received:true});
    expect(first.submit(reporter,report(12))).toEqual({received:true});
    const next=f.restart();
    expect(next.list(reporter)).toEqual([]);
    expect(next.list(subject)).toEqual([]);
    expect(next.moderate(subject,id(12),'revoke')).toBe(false);
    expect(next.list(moderator)).toEqual([{...report(12),reporter,at:100,status:'open'}]);
    expect(readFileSync(f.file,'utf8')).not.toContain('not stored');
    expect(next.moderate(moderator,id(12),'resolve')).toBe(true);
    f.grant(false);
    expect(next.list(moderator)).toEqual([]);
    expect(next.moderate(moderator,id(12),'revoke')).toBe(false);
    f.grant(true);
    expect(f.restart().list(moderator)[0]?.status).toBe('resolved');
  }finally{f.close();}
});

test('revocation survives restart without restoring quota; exact one- and seven-day expiry is enforced',()=>{
  const f=fixture();
  try{
    const first=f.make();
    for(const n of [10,11,12])first.submit(reporter,report(n,id(n)));
    expect(first.moderate(moderator,id(10),'revoke')).toBe(true);
    const next=f.restart();
    expect(next.list(moderator).map(r=>r.id)).toEqual([id(11),id(12)]);
    f.clock(100+day-1);
    expect(next.submit(reporter,report(13,id(13)))).toEqual({received:true});
    expect(next.list(moderator)).toHaveLength(2);
    f.clock(100+day);
    next.submit(reporter,report(13,id(13)));
    expect(next.list(moderator)).toHaveLength(3);
    f.clock(100+7*day);
    expect(next.list(moderator)).toHaveLength(1);
    expect(next.prune()).toEqual({reports:2,intake:1});
    expect(f.restart().list(moderator).map(r=>r.id)).toEqual([id(13)]);
    expect(readFileSync(f.file,'utf8')).not.toContain(id(11));
    f.clock(100+7*day-1);
    expect(()=>f.restart().list(moderator)).toThrow('Invalid moderation clock');
  }finally{f.close();}
});

test('interruption leaves the previous authenticated record; corrupt and mismatched stores fail closed',()=>{
  const f=fixture();
  try{
    const store=f.make();
    store.submit(reporter,report(10));
    const before=readFileSync(f.file,'utf8');
    f.fail(true);
    expect(()=>store.moderate(moderator,id(10),'revoke')).toThrow('interrupted');
    expect(readFileSync(f.file,'utf8')).toBe(before);
    expect(f.restart().list(moderator)).toHaveLength(1);
    expect(()=>f.make(Buffer.alloc(32,88)).list(moderator)).toThrow();
    writeFileSync(f.file,before.replace('disruption','harassment'));
    expect(()=>f.restart().list(moderator)).toThrow();
    expect(store.list(outsider)).toEqual([]);
  }finally{f.close();}
});
