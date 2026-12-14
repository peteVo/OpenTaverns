import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { moderateReport, moderationIntakeLimit, moderationReportLimit, moderatorReports, newModeration,
  participantReportResponse, pruneModeration, reportCategories, submitReport, type ModerationState } from './club-moderation';
import { PrivateSignedSnapshot } from './private-signed-snapshot';

const id=z.string().regex(/^[a-f0-9]{32}$/);
const instant=z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const request=z.strictObject({id, subject:id, room:id, category:z.enum(reportCategories)});
const snapshotSchema=z.strictObject({version:z.literal(1),clock:instant,
  reports:z.array(request.extend({reporter:id,at:instant,status:z.enum(['open','resolved'])})).max(moderationReportLimit),
  intake:z.array(z.strictObject({reporter:id,at:instant})).max(moderationIntakeLimit),
}).refine(value=>
  value.reports.every(report=>report.reporter!==report.subject&&report.at<=value.clock)&&
  value.intake.every(attempt=>attempt.at<=value.clock)&&
  new Set(value.reports.map(report=>report.id)).size===value.reports.length&&
  new Set(value.reports.map(r=>[r.reporter,r.subject,r.room,r.category].join(':'))).size===value.reports.length);
type Snapshot=z.infer<typeof snapshotSchema>;
type CanModerate=Parameters<typeof moderatorReports>[3];
type Verify=Parameters<typeof submitReport>[4];

/** Unmounted local persistence. No access endpoint, user sanctions, alerts,
 * free text, or staff permissions are created here. Caller holds the enclosing
 * writer lock and supplies verified identities, permissions and UTC seconds. */
export class ClubModerationStore {
  readonly directory:string;
  private readonly snap:PrivateSignedSnapshot<Snapshot>;
  private highestClock=0;
  constructor(root:string,key:Uint8Array,private authority:{verify:Verify;canModerate:CanModerate},
      private hooks:{now?:()=>number;beforeRename?:()=>void}={}){
    this.snap=new PrivateSignedSnapshot(root,key,{
      directory:'club-moderation',file:'reports',domain:'OpenTaverns/ClubModeration/v1',limit:512*1024,
      schema:snapshotSchema,empty:()=>({version:1,...newModeration()}),
    },hooks.beforeRename);
    this.directory=this.snap.directory;
  }
  private read(){
    const snapshot=this.snap.read();
    const now=this.hooks.now?.()??Math.floor(Date.now()/1000);
    if(!Number.isSafeInteger(now)||now<Math.max(snapshot.clock,this.highestClock))throw Error('Invalid moderation clock');
    this.highestClock=now;
    return {snapshot,now};
  }
  private moderator(actor:string){
    try{return id.safeParse(actor).success&&this.authority.canModerate(actor)===true;}
    catch{return false;}
  }
  private commit(previous:ModerationState,next:ModerationState){
    if(isDeepStrictEqual(previous.reports,next.reports)&&isDeepStrictEqual(previous.intake,next.intake))return false;
    this.snap.write({version:1,...next});
    return true;
  }
  submit(reporter:string,raw:unknown){
    const parsed=request.safeParse(raw);
    if(!id.safeParse(reporter).success||!parsed.success)return participantReportResponse();
    const {snapshot,now}=this.read();
    this.commit(snapshot,submitReport(snapshot,reporter,parsed.data,now,this.authority.verify));
    return participantReportResponse();
  }
  list(actor:string){
    if(!this.moderator(actor))return [];
    const {snapshot,now}=this.read();
    return moderatorReports(snapshot,actor,now,()=>true);
  }
  moderate(actor:string,reportId:string,action:'resolve'|'revoke'){
    if(!this.moderator(actor)||!id.safeParse(reportId).success||(action!=='resolve'&&action!=='revoke'))return false;
    const {snapshot,now}=this.read();
    return this.commit(snapshot,moderateReport(snapshot,actor,reportId,action,now,()=>true));
  }
  prune(){
    const {snapshot,now}=this.read();
    const pruned=pruneModeration(snapshot,now);
    this.commit(snapshot,pruned);
    return {reports:snapshot.reports.length-pruned.reports.length,intake:snapshot.intake.length-pruned.intake.length};
  }
}
