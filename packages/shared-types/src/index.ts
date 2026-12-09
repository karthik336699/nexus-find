export type Role='user'|'moderator'|'admin'|'org_admin';
export type CaseState='potential_match'|'verification'|'review'|'recovery_planning'|'handover_pending'|'recovered'|'closed'|'rejected'|'disputed';
export interface GeoPoint { type:'Point'; coordinates:[number,number] }
export interface MatchDimension { id:string; label:string; weight:number; score:number; contribution:number; evidence:string[] }
export interface MatchPenalty { code:string; reason:string; points:number }
export interface MatchBreakdown { candidateId:string; overallScore:number; confidence:'high'|'medium'|'low'; providerMode:'local_dev_fallback'|'vision_api'|'embedding_api'; dimensions:MatchDimension[]; penalties:MatchPenalty[]; capped:boolean }
export interface ItemRecord { id:string; ownerId:string; type:'lost'|'found'; category:string; title:string; description:string; location:GeoPoint; eventAt:string; status:string }
