import { describe,it,expect } from 'vitest';
import request from 'supertest';
import app from './application.js';

async function login(role: 'owner' | 'moderator' = 'owner') {
  const email = role === 'moderator' ? 'moderator@nexus.demo' : 'owner@nexus.demo';
  const response = await request(app).post('/api/auth/login').send({ email, password: 'NexusDemo!2026' });
  return response.body.accessToken as string;
}

describe('API demo contract',()=>{
  it('health is live',async()=>{const r=await request(app).get('/health');expect(r.status).toBe(200);expect(r.body.status).toBe('ok')});
  it('login rejects bad credentials',async()=>{const r=await request(app).post('/api/auth/login').send({email:'owner@nexus.demo',password:'wrong'});expect(r.status).toBe(401)});
  it('verification requires authentication',async()=>{const r=await request(app).post('/api/verification/verify').send({answers:['wrong']});expect(r.status).toBe(401)});
  it('verification never reveals private answers',async()=>{const token=await login();const r=await request(app).post('/api/verification/verify').set('Authorization',`Bearer ${token}`).send({answers:['wrong']});expect(r.body).not.toHaveProperty('answers');expect(r.body.ownerOnly).toBe(true)});
  it('illegal transition returns 409',async()=>{const token=await login();const r=await request(app).post('/api/cases/case-1/transition').set('Authorization',`Bearer ${token}`).send({to:'closed'});expect(r.status).toBe(409);expect(r.body.code).toBe('ILLEGAL_TRANSITION')});
  it('item creation redacts private fields',async()=>{const token=await login();const r=await request(app).post('/api/items').set('Authorization',`Bearer ${token}`).send({type:'lost',category:'Laptop',title:'Test laptop',description:'A sufficiently detailed test description',location:{type:'Point',coordinates:[0,0]},eventAt:'2026-12-09T00:00:00Z',serial:'PRIVATE-SERIAL',challengeAnswers:['PRIVATE ANSWER']});expect(r.status).toBe(201);expect(r.body).not.toHaveProperty('serial');expect(r.body).not.toHaveProperty('challengeAnswers');expect(r.body).not.toHaveProperty('ownerId')});
  it('invalid coordinates are rejected',async()=>{const token=await login();const r=await request(app).post('/api/items').set('Authorization',`Bearer ${token}`).send({type:'lost',category:'Laptop',title:'Test laptop',description:'A sufficiently detailed test description',location:{type:'Point',coordinates:[181,91]},eventAt:'2026-12-09T00:00:00Z'});expect(r.status).toBe(400);expect(r.body.code).toBe('VALIDATION_ERROR')});
  it('chat masks PII',async()=>{const token=await login();const r=await request(app).post('/api/chat/case-1/message').set('Authorization',`Bearer ${token}`).send({text:'owner@example.com 415-555-0199'});expect(r.status).toBe(200);expect(r.body.text).not.toContain('@');expect(r.body.text).not.toContain('415')});
  it('chat rejects unauthorized rooms',async()=>{const token=await login();const r=await request(app).post('/api/chat/public/message').set('Authorization',`Bearer ${token}`).send({text:'hello'});expect(r.status).toBe(403);expect(r.body.code).toBe('UNAUTHORIZED_CHAT_ROOM')});
});
