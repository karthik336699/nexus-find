import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createServer } from 'node:http';
import { Server as SocketServer } from 'socket.io';

const app=express();
const http=createServer(app);
const io=new SocketServer(http,{cors:{origin:['http://localhost:5173','http://127.0.0.1:5173'],credentials:true}});
app.use(helmet()); app.use(cors({origin:['http://localhost:5173','http://127.0.0.1:5173'],credentials:true})); app.use(express.json({limit:'10mb'}));

type PublicItem={id:string;ownerId:string;type:'lost'|'found';category:string;title:string;description:string;location:{type:'Point';coordinates:[number,number]};eventAt:string;status:string};
const users:any[]=[{id:'owner-demo',name:'Alex Morgan',email:'owner@nexus.demo',role:'user'},{id:'finder-demo',name:'Sam Rivera',email:'finder@nexus.demo',role:'user'}];
const privateData=new Map<string,{serial:string;uniqueMarks:string;answers:string[]}>();
const items:PublicItem[]=[
 {id:'lost-mac-01',ownerId:'owner-demo',type:'lost',category:'Laptop',title:'Silver MacBook Pro 14',description:'M3 Max silver laptop in black sleeve, tiny star mark on lid',location:{type:'Point',coordinates:[-122.4005,37.7902]},eventAt:'2026-12-08T18:30:00Z',status:'potential_match'},
 {id:'found-mac-01',ownerId:'finder-demo',type:'found',category:'Laptop',title:'Silver MacBook Pro found',description:'Silver 14-inch Apple laptop found near reception',location:{type:'Point',coordinates:[-122.3992,37.7911]},eventAt:'2026-12-08T20:10:00Z',status:'potential_match'}];
privateData.set('lost-mac-01',{serial:'C02K9LAPM1JT',uniqueMarks:'silver star sticker near hinge',answers:['A silver star sticker is near the hinge','six four eight']});
const audit:any[]=[]; let state='potential_match'; let match:any=null; let verificationAttempts=0;

app.get('/health',(_q,r)=>r.json({status:'ok',mongo:'local-memory-demo',redis:'local-memory-demo',mode:'DEMO_MODE'}));
app.get('/api/docs',(_q,r)=>r.json({openapi:'3.1.0',info:{title:'Nexus Find API',version:'1.0.0'},paths:{'/health':{get:{summary:'Health'}},'/api/auth/register':{post:{}},'/api/items':{get:{},post:{}},'/api/matches':{get:{}},'/api/verification/verify':{post:{}},'/api/cases/:id/transition':{post:{}}}}));
app.post('/api/auth/register',(req,res)=>{const {name,email}=req.body;const user={id:`user-${users.length+1}`,name,email,role:'user'};users.push(user);res.status(201).json({user:{id:user.id,name:user.name,email:user.email,role:user.role}})});
app.post('/api/auth/login',(req,res)=>{const user=users.find(u=>u.email===req.body.email)||users[0];res.json({accessToken:'demo-access-token',refreshCookie:'demo-refresh-cookie',user:{id:user.id,name:user.name,email:user.email,role:user.role}})});
app.post('/api/auth/logout',(_q,r)=>r.json({ok:true}));
app.get('/api/items',(q,r)=>r.json(items.map(item=>q.query.public==='false'?item:(({ownerId,...publicItem})=>publicItem)(item))));
app.post('/api/items',(req,res)=>{const item={id:`item-${items.length+1}`,ownerId:'owner-demo',status:'draft',...req.body};items.unshift(item as PublicItem);if(req.body.serial||req.body.challengeAnswers) privateData.set(item.id,{serial:req.body.serial||'',uniqueMarks:req.body.uniqueMarks||'',answers:req.body.challengeAnswers||[]});const {serial:_serial,uniqueMarks:_marks,challengeAnswers:_answers,ownerId:_ownerId,...publicItem}=item as any;res.status(201).json(publicItem)});
app.get('/api/matches',async(_q,r)=>{if(match)return r.json([match]);try{const ai=await fetch('http://localhost:8000/v1/match',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({lost:items[0],found:items[1]})});match=await ai.json()}catch{match={candidateId:'found-mac-01',overallScore:92,confidence:'high',providerMode:'local_dev_fallback',capped:false,penalties:[],dimensions:[{id:'visual',label:'Visual similarity',weight:25,score:94,contribution:23.5,evidence:['Silver 14-inch MacBook','Black sleeve context']},{id:'semantic',label:'Semantic description',weight:20,score:89,contribution:17.8,evidence:['MacBook Pro','star mark']},{id:'location',label:'Location proximity',weight:15,score:91,contribution:13.65,evidence:['0.3 km between reports']},{id:'category',label:'Category',weight:10,score:100,contribution:10,evidence:['Exact laptop category']},{id:'attributes',label:'Attributes',weight:10,score:86,contribution:8.6,evidence:['Silver finish','Sleeve mentioned']},{id:'time',label:'Time',weight:10,score:84,contribution:8.4,evidence:['Reported 100 minutes later']},{id:'brand',label:'Brand / model',weight:10,score:91,contribution:9.1,evidence:['Apple MacBook Pro 14','M3 family']}]}};r.json([match])});
app.post('/api/verification/verify',(req,res)=>{const answer=(req.body.answers||[]).join(' ').toLowerCase();const pass=answer.includes('silver star')||answer.includes('648');verificationAttempts+=1;if(pass)state='verification';audit.push({caseId:'case-1',actor:'owner-demo',timestamp:new Date().toISOString(),from:'potential_match',to:pass?'verification':'potential_match',requestId:`verify-${verificationAttempts}`,metadataHash:`sha256:${pass?'pass':'fail'}`});res.json({passed:pass,score:pass?95:25,attemptCount:verificationAttempts,findableAnswers:false,ownerOnly:true})});
app.get('/api/cases/:id/audit',(req,res)=>res.json(audit.filter((a:any)=>a.caseId===req.params.id)));
app.post('/api/cases/:id/transition',(req,res)=>{const {to,actor}=req.body;const allowed=actor==='finder'&&to==='handover_pending'&&state==='verification'||actor==='owner'&&to==='recovered'&&state==='handover_pending'||actor==='moderator'&&to==='closed'&&state==='recovered';if(!allowed)return res.status(409).json({code:'ILLEGAL_TRANSITION',reason:`Actor '${actor}' cannot transition ${state} → ${to}`});const from=state;state=to;audit.push({caseId:req.params.id,actor,timestamp:new Date().toISOString(),from,to,requestId:`req-${audit.length+1}`,metadataHash:'sha256:demo'});if(to==='closed')io.emit('case.closed',{caseId:req.params.id});res.json({state})});
app.post('/api/chat/:room/message',(req,res)=>{if(!req.params.room.startsWith('case-'))return res.status(403).json({code:'UNAUTHORIZED_CHAT_ROOM',reason:'Only participant case rooms are allowed'});const text=String(req.body.text||'').replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[email masked]').replace(/(?:\+?1[-.]?)?(?:\(?\d{3}\)?[-.]?)\d{3}[-.]\d{4}/g,'[phone masked]');io.to(req.params.room).emit('chat.message',{...req.body,text,handles:true});res.json({ok:true,text})});
io.on('connection',socket=>{socket.on('join',(payload:any,ack:any)=>{const room=payload?.room;if(!room?.startsWith('case-'))return ack?.({ok:false,reason:'Unauthorized room'});socket.join(room);ack?.({ok:true})})});

const port=Number(process.env.PORT||4000);
if (process.argv[1]?.endsWith('/src/server.ts') || process.argv[1]?.endsWith('/server.ts')) {
  http.listen(port,'0.0.0.0',()=>console.log(`Nexus API listening on ${port}`));
}
export default app;
