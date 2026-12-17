import {describe,expect,it} from 'vitest';
import {applyPartyCommand,compatiblePartyGames,createParty,partyLimits,projectParty,validateParty,type Party,type PartyRole} from './party-model';

const create=(role:PartyRole='player')=>createParty('party-1',{id:'h',name:' Host ',role});
const join=(p:Party,actor:string,role:PartyRole='player')=>applyPartyCommand(p,actor,{type:'join',epoch:p.epoch,name:actor,role});
const vote=(p:Party,actor:string,gameId:'mosaic'|'saigon-grid'|'werewolf'|null)=>applyPartyCommand(p,actor,{type:'vote',epoch:p.epoch,version:p.members.find(m=>m.id===actor)?.voteVersion??0,gameId});
const ready=(p:Party,actor:string)=>applyPartyCommand(p,actor,{type:'ready',epoch:p.epoch,version:p.members.find(m=>m.id===actor)?.readyVersion??0,ready:true});
const launch=(p:Party,actor='h',requestId='launch-1')=>applyPartyCommand(p,actor,{type:'launch',epoch:p.epoch,revision:p.revision,requestId});

describe('Game Night party domain',()=>{
  it('authorizes through membership and permits only the active host to transfer or launch',()=>{
    const party=join(create(),'g');
    const before=structuredClone(party);
    expect(()=>ready(party,'outsider')).toThrow('No party member');
    expect(()=>projectParty(party,'outsider')).toThrow('No party member');
    expect(()=>launch(party,'g')).toThrow('Only the party host');
    expect(()=>applyPartyCommand(party,'g',{type:'transfer-host',epoch:party.epoch,memberId:'g'})).toThrow('Only the party host');
    expect(()=>applyPartyCommand(party,'h',{type:'transfer-host',epoch:party.epoch,memberId:'outsider'})).toThrow('current party member');
    expect(()=>applyPartyCommand(party,'h',{type:'leave',epoch:party.epoch})).toThrow('Transfer');
    expect(party).toEqual(before);
    const entered=vote(ready(party,'h'),'g','mosaic');
    const transferred=applyPartyCommand(entered,'h',{type:'transfer-host',epoch:party.epoch,memberId:'g'});
    expect(transferred.hostId).toBe('g');
    expect(transferred.epoch).toBe(entered.epoch+1);
    expect(transferred.members.every(member=>!member.ready&&member.vote===null)).toBe(true);
    expect(()=>launch(transferred,'h')).toThrow('Only the party host');
    const left=applyPartyCommand(transferred,'h',{type:'leave',epoch:transferred.epoch});
    expect(left.members.map(member=>member.id)).toEqual(['g']);
  });

  it('gates capacity by playing members and resets ready/vote on joins and role changes',()=>{
    const p0=create('spectator');
    const p1=join(p0,'p1');
    expect(compatiblePartyGames(p1)).toEqual([]);
    const p2=join(p1,'p2');
    expect(compatiblePartyGames(p2)).toContain('mosaic');
    expect(compatiblePartyGames(p2)).not.toContain('werewolf');
    expect(()=>vote(p2,'p1','werewolf')).toThrow('does not fit');
    expect(()=>ready(p2,'h')).toThrow('Only playing');
    expect(join(p2,'p1','spectator')).toBe(p2);
    const voted=vote(ready(p2,'p1'),'p1','mosaic');
    const added=join(voted,'p3','spectator');
    expect(added.members.every(member=>!member.ready&&member.vote===null)).toBe(true);
    const changed=applyPartyCommand(added,'p2',{type:'role',epoch:added.epoch,role:'spectator'});
    expect(compatiblePartyGames(changed)).toEqual([]);
    expect(()=>applyPartyCommand(changed,'p1',{type:'vote',epoch:added.epoch,version:0,gameId:'mosaic'})).toThrow('lineup changed');
    let full=create();
    for(let i=1;i<partyLimits.players;i++) full=join(full,`p${i}`);
    for(let i=0;i<partyLimits.spectators;i++) full=join(full,`s${i}`,'spectator');
    expect(compatiblePartyGames(full)).toEqual(['werewolf']);
    expect(()=>join(full,'extra-player')).toThrow('role is full');
    expect(()=>join(full,'extra-spectator','spectator')).toThrow('role is full');
    expect(()=>applyPartyCommand(full,'s0',{type:'role',epoch:full.epoch,role:'player'})).toThrow('role is full');
  });

  it('admits Cipher and Guildforge into compatible Game Night lineups and ballots by seat count',()=>{
    const three=join(join(create(),'a'),'b');
    expect(compatiblePartyGames(three)).toContain('guildforge');
    expect(compatiblePartyGames(three)).not.toContain('cipher');
    expect(()=>applyPartyCommand(three,'h',{type:'vote',epoch:three.epoch,version:0,gameId:'cipher'})).toThrow('does not fit');
    const four=join(three,'c');
    expect(compatiblePartyGames(four)).toContain('mosaic');
    for(const gameId of ['cipher','guildforge'] as const){
      expect(compatiblePartyGames(four)).toContain(gameId);
      const voted=applyPartyCommand(four,'h',{type:'vote',epoch:four.epoch,version:0,gameId});
      expect(projectParty(voted,'h').self.vote).toBe(gameId);
    }
  });

  it('counts one vote for each member in the same epoch and resolves ties in catalogue order',()=>{
    const original=join(join(create(),'g'),'observer','spectator');
    expect(projectParty(original,'h').winner).toBeNull();
    expect(()=>launch(original)).toThrow('Choose a compatible game');
    const a=vote(original,'h','mosaic');
    const b=applyPartyCommand(a,'g',{type:'vote',epoch:original.epoch,version:0,gameId:'saigon-grid'});
    expect(projectParty(b,'h').winner).toBe('saigon-grid');
    expect(projectParty(b,'h').self.vote).toBe('mosaic');
    expect(projectParty(b,'h').members.every(member=>!Object.hasOwn(member,'vote'))).toBe(true);
    expect(vote(b,'h','mosaic')).toBe(b);
    expect(()=>applyPartyCommand(b,'h',{type:'vote',epoch:b.epoch,version:0,gameId:null})).toThrow('vote is stale');
    const c=vote(b,'h','saigon-grid');
    expect(projectParty(c,'observer').tally.filter(result=>result.votes>0)).toEqual([{gameId:'saigon-grid',votes:2}]);
    const d=vote(vote(c,'observer','mosaic'),'g',null);
    expect(projectParty(d,'observer').self.vote).toBe('mosaic');
    expect(projectParty(d,'observer').winner).toBe('saigon-grid');
  });

  it('freezes one exact launch only after all players ready and returns it on replay',()=>{
    const open=join(join(create('spectator'),'p1'),'p2');
    const voted=vote(open,'h','mosaic');
    expect(()=>launch(voted)).toThrow('ready up');
    const prepared=ready(ready(voted,'p1'),'p2');
    expect(()=>applyPartyCommand(prepared,'p1',{type:'ready',epoch:prepared.epoch,version:0,ready:false})).toThrow('readiness update is stale');
    const request={type:'launch',epoch:prepared.epoch,revision:prepared.revision,requestId:'one'} as const;
    const intended=applyPartyCommand(prepared,'h',request);
    expect(intended.phase).toBe('launched');
    expect(intended.launch).toEqual({epoch:prepared.epoch,requestId:'one',gameId:'mosaic',hostId:'h',lineup:[{id:'h',name:'Host',role:'spectator'},{id:'p1',name:'p1',role:'player'},{id:'p2',name:'p2',role:'player'}]});
    expect(applyPartyCommand(intended,'h',request)).toBe(intended);
    expect(launch(intended,'h','two')).toBe(intended);
    expect(()=>launch(intended,'p1')).toThrow('Only the party host');
    expect(()=>applyPartyCommand(intended,'h',{...request,epoch:request.epoch-1})).toThrow('stale');
    expect(()=>applyPartyCommand(prepared,'h',{...request,revision:request.revision-1})).toThrow('stale');
    expect(()=>vote(intended,'h',null)).toThrow('not accepting changes');
    expect(projectParty(intended,'p1').launch).toEqual({epoch:prepared.epoch,gameId:'mosaic'});
    expect(JSON.stringify(projectParty(intended,'p1'))).not.toContain('requestId');
    const damaged=structuredClone(intended); damaged.launch!.lineup[0]!.role='player';
    expect(()=>validateParty(damaged)).toThrow('Invalid frozen lineup');
  });

  it('dissolves explicitly and rejects malformed domain input without changing the prior snapshot',()=>{
    const start=vote(ready(join(create(),'g'),'h'),'g','mosaic');
    expect(()=>join(start,'$bad')).toThrow('No party member');
    expect(()=>join(start,'a'.repeat(25))).toThrow('display name');
    expect(()=>applyPartyCommand(start,'g',{type:'dissolve',epoch:start.epoch})).toThrow('Only the party host');
    const dissolved=applyPartyCommand(start,'h',{type:'dissolve',epoch:start.epoch});
    expect(dissolved.phase).toBe('dissolved');
    expect(dissolved.members.every(member=>!member.ready&&member.vote===null)).toBe(true);
    expect(()=>join(dissolved,'new')).toThrow('not accepting changes');
    expect(projectParty(start,'g').self.vote).toBe('mosaic');
  });
});
