import {expect,test} from 'vitest';
import {newClub,updateClub,clubView,mayInviteClubFriend,deleteClubOwner,type ClubParty} from './club-profile';
const a='internal-A',b='internal-B',c='internal-C';
const party:ClubParty={id:'party',members:[{account:a,handle:'a'},{account:b,handle:'b'},{account:c,handle:'c'}]};
const other={...party,id:'other'};
const profile={name:'Linh',avatar:'leaf',locale:'vi',allowRequests:true,allowFriendInvites:false};
const ticket='ab'.repeat(16), second='cd'.repeat(16);
function setup(){let s=newClub();for(const id of [a,b,c])s=updateClub(s,party,id,{type:'settings',profile},0);return s;}
test('guest play is independent, and only the current authenticated member may edit their own profile',()=>{
  expect(clubView(newClub(),party,a,1)).toEqual({self:null,contacts:[]});
  expect(()=>updateClub(newClub(),party,'unknown',{type:'settings',profile},1)).toThrow();
  expect(()=>updateClub(newClub(),party,a,{type:'settings',profile,actor:b},1)).toThrow();
  expect(()=>updateClub(newClub(),party,a,{type:'settings',profile:{...profile,email:'not part of the schema'}},1)).toThrow();
  expect(()=>clubView(newClub(),{...party,members:[party.members[0]!,party.members[0]!]},a,1)).toThrow();
});
test('requests use scoped handles, exact tickets and recipient consent; invites additionally require permission',()=>{
  let s=setup();
  s=updateClub(s,party,a,{type:'request',target:'b'},1,ticket);
  expect(clubView(s,party,b,1).contacts).toEqual([{name:'Linh',avatar:'leaf',handle:'a',status:'request',ticket}]);
  for(const [scope,id] of [[party,a],[party,c],[other,b]] as const)expect(clubView(s,scope,id,1).contacts).toEqual([]);
  expect(()=>updateClub(s,party,a,{type:'accept',target:'b',ticket},1)).toThrow();
  expect(()=>updateClub(s,other,b,{type:'accept',target:'a',ticket},1)).toThrow();
  s=updateClub(s,party,b,{type:'remove',target:'a'},2);
  s=updateClub(s,party,a,{type:'request',target:'b'},3,second);
  expect(()=>updateClub(s,party,b,{type:'accept',target:'a',ticket},3)).toThrow();
  s=updateClub(s,party,b,{type:'accept',target:'a',ticket:second},3);
  expect(clubView(s,party,b,3).contacts[0]).toMatchObject({status:'friend',ticket:null,handle:'a'});
  expect(JSON.stringify(clubView(s,party,b,3))).not.toContain('internal-');
  expect(mayInviteClubFriend(s,party,a,'b',3)).toBe(false);
  s=updateClub(s,party,b,{type:'settings',profile:{...profile,allowFriendInvites:true}},4);
  expect(mayInviteClubFriend(s,party,a,'b',4)).toBe(true);
  expect(mayInviteClubFriend(s,other,a,'b',4)).toBe(false);
  s=updateClub(s,other,b,{type:'block',target:'a'},5);
  expect(mayInviteClubFriend(s,party,a,'b',5)).toBe(false);
  expect(clubView(s,party,a,5).contacts).toEqual([]);
  s=updateClub(s,party,a,{type:'request',target:'b'},6,'ef'.repeat(16));
  expect(clubView(s,party,b,6).contacts).toEqual([]);
});
test('request expiry is exact; opt-out discards pending requests and attempts are bounded across parties',()=>{
  let s=updateClub(setup(),party,a,{type:'request',target:'b'},0,ticket);
  expect(clubView(s,party,b,86399).contacts).toHaveLength(1);
  expect(clubView(s,party,b,86400).contacts).toEqual([]);
  expect(()=>updateClub(s,party,b,{type:'accept',target:'a',ticket},86400)).toThrow();
  s=updateClub(s,party,b,{type:'settings',profile:{...profile,allowRequests:false}},1);
  expect(clubView(s,party,b,1).contacts).toEqual([]);
  for(let n=0;n<7;n++)s=updateClub(s,other,a,{type:'request',target:'b'},2,String(n).padStart(32,'0'));
  expect(()=>updateClub(s,party,a,{type:'request',target:'b'},2,second)).toThrow();
  expect(()=>updateClub(s,party,a,{type:'request',target:'b'},3602,second)).not.toThrow();
});
test('deleting the verified owner removes their profile, requests, ties and block references without modifying the input',()=>{
  let s=updateClub(setup(),party,a,{type:'request',target:'b'},1,ticket);
  s=updateClub(s,party,c,{type:'block',target:'a'},2);
  const cleaned=deleteClubOwner(s,a);
  expect(JSON.stringify(cleaned)).not.toContain(a);
  expect(JSON.stringify(s)).toContain(a);
  expect(clubView(cleaned,party,b,2).contacts).toEqual([]);
});
