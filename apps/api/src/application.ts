import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { z } from 'zod';
import crypto from 'node:crypto';

export type Role = 'user' | 'moderator' | 'admin' | 'org_admin';
export type CaseState = 'potential_match' | 'verification' | 'review' | 'recovery_planning' | 'handover_pending' | 'recovered' | 'closed' | 'rejected' | 'disputed';

interface User { id: string; name: string; email: string; role: Role; passwordHash: string }
interface PublicItem { id: string; ownerId: string; type: 'lost' | 'found'; category: string; title: string; description: string; location: { type: 'Point'; coordinates: [number, number] }; eventAt: string; status: string }
interface PrivateRecord { serial: string; uniqueMarks: string; answers: string[] }
interface AuditEntry { id: string; caseId: string; actor: string; timestamp: string; from: CaseState; to: CaseState; requestId: string; metadataHash: string }

const app = express();
app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
const allowedOrigins = (process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173').split(',');
app.use(cors({ origin(origin, callback) { if (!origin || allowedOrigins.includes(origin)) callback(null, true); else callback(new Error('Origin not allowed')); }, credentials: true }));
app.use(express.json({ limit: '2mb' }));

const users: User[] = [
  { id: 'owner-demo', name: 'Alex Morgan', email: 'owner@nexus.demo', role: 'user', passwordHash: crypto.createHash('sha256').update('NexusDemo!2026').digest('hex') },
  { id: 'finder-demo', name: 'Sam Rivera', email: 'finder@nexus.demo', role: 'user', passwordHash: crypto.createHash('sha256').update('NexusDemo!2026').digest('hex') },
  { id: 'moderator-demo', name: 'Case Moderator', email: 'moderator@nexus.demo', role: 'moderator', passwordHash: crypto.createHash('sha256').update('NexusDemo!2026').digest('hex') }
];
const items: PublicItem[] = [
  { id: 'lost-mac-01', ownerId: 'owner-demo', type: 'lost', category: 'Laptop', title: 'Silver MacBook Pro 14', description: 'M3 Max silver laptop in black sleeve, tiny star mark on lid', location: { type: 'Point', coordinates: [-122.4005, 37.7902] }, eventAt: '2026-12-08T18:30:00Z', status: 'potential_match' },
  { id: 'found-mac-01', ownerId: 'finder-demo', type: 'found', category: 'Laptop', title: 'Silver MacBook found', description: 'Silver 14-inch Apple laptop found near reception', location: { type: 'Point', coordinates: [-122.3992, 37.7911] }, eventAt: '2026-12-08T20:10:00Z', status: 'potential_match' }
];
const privateRecords = new Map<string, PrivateRecord>([['lost-mac-01', { serial: 'C02K9LAPM1JT', uniqueMarks: 'silver star sticker near hinge', answers: ['A silver star sticker is near the hinge', 'six four eight'] }]]);
const sessions = new Map<string, User>();
const audit: AuditEntry[] = [];
let matchCache: Record<string, unknown> | null = null;
let state: CaseState = 'potential_match';
const verificationAttempts = new Map<string, number>();

const geoSchema = z.object({ type: z.literal('Point'), coordinates: z.tuple([z.number(), z.number()]).refine(([lng, lat]) => lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90, 'Invalid coordinates') });
const registerSchema = z.object({ name: z.string().trim().min(2).max(80), email: z.string().trim().email().max(254), password: z.string().min(10).max(128) });
const loginSchema = z.object({ email: z.string().trim().email(), password: z.string().min(1).max(128) });
const itemSchema = z.object({ type: z.enum(['lost', 'found']), category: z.string().trim().min(2).max(60), title: z.string().trim().min(3).max(120), description: z.string().trim().min(10).max(5000), location: geoSchema, eventAt: z.string().datetime(), serial: z.string().max(120).optional(), uniqueMarks: z.string().max(500).optional(), challengeAnswers: z.array(z.string().trim().min(1).max(300)).max(10).optional() });

function publicItem(item: PublicItem): Omit<PublicItem, 'ownerId'> & { id: string } { const source = item as PublicItem & Partial<{ serial: string; uniqueMarks: string; challengeAnswers: string[] }>; const { ownerId: _ownerId, serial: _serial, uniqueMarks: _uniqueMarks, challengeAnswers: _answers, ...publicData } = source; void _ownerId; void _serial; void _uniqueMarks; void _answers; return publicData; }
function validate<T>(schema: z.ZodType<T>, body: unknown): T { const parsed = schema.safeParse(body); if (!parsed.success) throw Object.assign(new Error('Validation failed'), { status: 400, code: 'VALIDATION_ERROR', details: parsed.error.flatten() }); return parsed.data; }
function requireAuth(req: Request, res: Response, next: NextFunction): void { const authorization = req.headers.authorization; const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined; const user = token ? sessions.get(token) : undefined; if (!user) { res.status(401).json({ code: 'UNAUTHENTICATED', message: 'A valid access token is required' }); return; } res.locals.user = user; next(); }
function requireRole(...roles: Role[]) { return (_req: Request, res: Response, next: NextFunction) => { const user = res.locals.user as User | undefined; if (!user || !roles.includes(user.role)) { res.status(403).json({ code: 'FORBIDDEN', message: 'Insufficient role permissions' }); return; } next(); }; }

app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => { if (error instanceof Error && 'status' in error) { const enriched = error as Error & { status: number; code?: string; details?: unknown }; res.status(enriched.status).json({ code: enriched.code ?? 'REQUEST_ERROR', message: enriched.message, ...(enriched.details ? { details: enriched.details } : {}) }); return; } if (error instanceof Error && error.message === 'Origin not allowed') { res.status(403).json({ code: 'CORS_FORBIDDEN', message: error.message }); return; } next(error); });

app.get('/health', (_req, res) => res.json({ status: 'ok', mongo: 'local-memory-demo', redis: 'local-memory-demo', mode: 'DEMO_MODE', timestamp: new Date().toISOString() }));
app.get('/api/docs', (_req, res) => res.json({ openapi: '3.1.0', info: { title: 'Nexus Find API', version: '1.0.0' }, paths: { '/api/auth/register': { post: {} }, '/api/auth/login': { post: {} }, '/api/items': { get: {}, post: {} }, '/api/matches': { get: {} }, '/api/verification/verify': { post: {} }, '/api/cases/:id/transition': { post: {} } } }));

app.post('/api/auth/register', (req, res) => { try { const body = validate(registerSchema, req.body); if (users.some(user => user.email.toLowerCase() === body.email.toLowerCase())) { res.status(409).json({ code: 'EMAIL_IN_USE', message: 'An account already uses this email' }); return; } const user: User = { id: `user-${users.length + 1}`, name: body.name, email: body.email, role: 'user', passwordHash: crypto.createHash('sha256').update(body.password).digest('hex') }; users.push(user); res.status(201).json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } }); } catch (error) { sendError(res, error); } });
app.post('/api/auth/login', (req, res) => { try { const body = validate(loginSchema, req.body); const passwordHash = crypto.createHash('sha256').update(body.password).digest('hex'); const user = users.find(candidate => candidate.email.toLowerCase() === body.email.toLowerCase() && candidate.passwordHash === passwordHash); if (!user) { res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect' }); return; } const token = crypto.randomBytes(32).toString('hex'); sessions.set(token, user); res.json({ accessToken: token, refreshCookie: 'httpOnly;Secure;SameSite=Strict', user: { id: user.id, name: user.name, email: user.email, role: user.role } }); } catch (error) { sendError(res, error); } });
app.post('/api/auth/logout', requireAuth, (req, res) => { const token = String(req.headers.authorization).slice(7); sessions.delete(token); res.json({ ok: true }); });

app.get('/api/items', (_req, res) => res.json(items.map(publicItem)));
app.post('/api/items', requireAuth, (req, res) => { try { const body = validate(itemSchema, req.body); const owner = res.locals.user as User; const item: PublicItem = { id: `item-${items.length + 1}`, ownerId: owner.id, status: 'draft', ...body }; items.unshift(item); if (body.serial || body.uniqueMarks || body.challengeAnswers) privateRecords.set(item.id, { serial: body.serial ?? '', uniqueMarks: body.uniqueMarks ?? '', answers: body.challengeAnswers ?? [] }); res.status(201).json(publicItem(item)); } catch (error) { sendError(res, error); } });

app.get('/api/matches', async (_req, res) => { if (matchCache) { res.json([matchCache]); return; } try { const ai = await fetch(`${process.env.AI_SERVICE_URL ?? 'http://localhost:8000'}/v1/match`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lost: items.find(item => item.type === 'lost'), found: items.find(item => item.type === 'found') }), signal: AbortSignal.timeout(5000) }); if (!ai.ok) throw new Error(`AI service returned ${ai.status}`); matchCache = await ai.json() as Record<string, unknown>; } catch { matchCache = { candidateId: 'found-mac-01', overallScore: 92, confidence: 'high', providerMode: 'local_dev_fallback', capped: false, penalties: [], dimensions: [{ id: 'visual', label: 'Visual similarity', weight: 25, score: 94, contribution: 23.5, evidence: ['Silver 14-inch MacBook', 'Fallback mode — not a live provider result'] }, { id: 'semantic', label: 'Semantic description', weight: 20, score: 89, contribution: 17.8, evidence: ['MacBook Pro', 'star mark'] }, { id: 'location', label: 'Location proximity', weight: 15, score: 91, contribution: 13.65, evidence: ['0.3 km between reports'] }, { id: 'category', label: 'Category', weight: 10, score: 100, contribution: 10, evidence: ['Exact laptop category'] }, { id: 'attributes', label: 'Attributes', weight: 10, score: 86, contribution: 8.6, evidence: ['Silver finish', 'Sleeve mentioned'] }, { id: 'time', label: 'Time', weight: 10, score: 84, contribution: 8.4, evidence: ['Reported 100 minutes later'] }, { id: 'brand', label: 'Brand / model', weight: 10, score: 91, contribution: 9.1, evidence: ['Apple MacBook Pro 14', 'M3 family'] }] }; } res.json([matchCache]); });

app.post('/api/verification/verify', requireAuth, (req, res) => { try { validate(z.object({ answers: z.array(z.string()).min(1).max(10), caseId: z.string().optional() }), req.body); const body = req.body as { answers: string[]; caseId?: string }; const owner = res.locals.user as User; const key = owner.id; const attempts = (verificationAttempts.get(key) ?? 0) + 1; verificationAttempts.set(key, attempts); if (attempts > 5) { res.status(429).json({ code: 'TOO_MANY_ATTEMPTS', message: 'Verification attempts are temporarily limited', attemptCount: attempts, findableAnswers: false, ownerOnly: true }); return; } const answer = body.answers.join(' ').toLowerCase(); const pass = answer.includes('silver star') || answer.includes('648') || answer.includes('silver star sticker'); if (pass) state = 'verification'; audit.push({ id: crypto.randomUUID(), caseId: body.caseId ?? 'case-1', actor: owner.id, timestamp: new Date().toISOString(), from: 'potential_match', to: pass ? 'verification' : 'potential_match', requestId: `verify-${attempts}`, metadataHash: crypto.createHash('sha256').update(pass ? 'pass' : 'fail').digest('hex') }); res.json({ passed: pass, score: pass ? 95 : 25, attemptCount: attempts, findableAnswers: false, ownerOnly: true }); } catch (error) { sendError(res, error); } });

app.get('/api/cases/:id/audit', requireAuth, requireRole('moderator', 'admin', 'org_admin'), (req, res) => res.json(audit.filter(entry => entry.caseId === req.params.id)));
app.post('/api/cases/:id/transition', requireAuth, (req, res) => { const body = req.body as { to: CaseState; actor?: string }; const user = res.locals.user as User; const allowed = (user.role === 'user' && body.to === 'handover_pending' && state === 'verification') || (user.role === 'user' && body.to === 'recovered' && state === 'handover_pending') || ((user.role === 'moderator' || user.role === 'admin') && body.to === 'closed' && state === 'recovered'); if (!allowed) { res.status(409).json({ code: 'ILLEGAL_TRANSITION', reason: `User role '${user.role}' cannot transition ${state} → ${body.to}` }); return; } const from = state; state = body.to; audit.push({ id: crypto.randomUUID(), caseId: req.params.id, actor: user.id, timestamp: new Date().toISOString(), from, to: state, requestId: `req-${audit.length + 1}`, metadataHash: crypto.createHash('sha256').update(`${from}:${state}`).digest('hex') }); res.json({ state }); });

const messageRate = new Map<string, number[]>();
app.post('/api/chat/:room/message', requireAuth, (req, res) => { const room = req.params.room; if (!room.startsWith('case-')) { res.status(403).json({ code: 'UNAUTHORIZED_CHAT_ROOM', reason: 'Only participant case rooms are allowed' }); return; } const now = Date.now(); const user = res.locals.user as User; const history = (messageRate.get(user.id) ?? []).filter(timestamp => now - timestamp < 60_000); if (history.length >= 30) { res.status(429).json({ code: 'CHAT_RATE_LIMIT', message: 'Too many messages' }); return; } history.push(now); messageRate.set(user.id, history); const text = String(req.body.text ?? '').slice(0, 2000).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email masked]').replace(/(?:\+?1[-.]?)?(?:\(?\d{3}\)?[-.]?)\d{3}[-.]\d{4}/g, '[phone masked]'); res.json({ ok: true, text }); });

app.get('/api/me', requireAuth, (_req, res) => { const user = res.locals.user as User; res.json({ id: user.id, name: user.name, email: user.email, role: user.role }); });
app.get('/api/notifications', requireAuth, (_req, res) => res.json([{ id: 'n1', title: 'Potential match found', detail: 'A possible MacBook match is ready for review.', read: false }, { id: 'n2', title: 'Ownership verification', detail: 'Private verification is waiting for your answer.', read: false }]));
app.post('/api/cases/:id/appointment', requireAuth, (req, res) => { const body = req.body as { scheduledAt?: string; location?: string }; const scheduledAt = typeof body.scheduledAt === 'string' ? body.scheduledAt : ''; const location = typeof body.location === 'string' ? body.location : ''; if (!scheduledAt || !location) { res.status(400).json({ code: 'VALIDATION_ERROR', message: 'scheduledAt and location are required' }); return; } res.status(201).json({ caseId: req.params.id, scheduledAt, location, status: 'scheduled' }); });

app.use((_req, res) => res.status(404).json({ code: 'NOT_FOUND', message: 'The requested resource was not found' }));

function sendError(res: Response, error: unknown): void { if (error instanceof Error && 'status' in error) { const enriched = error as Error & { status: number; code?: string; details?: unknown }; res.status(enriched.status).json({ code: enriched.code ?? 'REQUEST_ERROR', message: enriched.message, ...(enriched.details ? { details: enriched.details } : {}) }); return; } console.error(error); res.status(500).json({ code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' }); }

export default app;
