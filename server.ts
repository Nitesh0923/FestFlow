import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { askFestBot, generateEventCopy } from './server/gemini.ts';
import {
  RuleError,
  cancelRegistration,
  checkInTicket,
  createEvent,
  createRegistration,
  exportRegistrationsCsv,
  getClashFreeSuggestions,
  getEventById,
  getOrganiserOverview,
  getUserById,
  getUserByIdentifier,
  getUsers,
  importDataPackCsv,
  listEvents,
  listRegistrationsForParticipant,
  registerParticipant,
  resetDemoData,
  updateEvent,
} from './server/store.ts';
import type { User } from './src/types.ts';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));

// In-memory session map: bearer token -> userId (no passwords per FestFlow spec)
const sessions = new Map<string, string>();

interface AuthedRequest extends Request {
  user?: User;
  token?: string;
}

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Please select a user account first.' });
    return;
  }
  const userId = sessions.get(token);
  const user = userId ? getUserById(userId) : undefined;
  if (!user) {
    res.status(401).json({ error: 'Session expired. Please select your account again.' });
    return;
  }
  req.user = user;
  req.token = token;
  next();
}

function requireRole(role: 'participant' | 'organiser') {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Please select a user account first.' });
      return;
    }
    if (req.user.role !== role) {
      res.status(403).json({ error: `This screen is restricted to ${role} accounts.` });
      return;
    }
    next();
  };
}

const eventSchema = z.object({
  title: z.string().trim().min(2).max(120),
  category: z.enum(['Technical', 'Cultural', 'Workshop', 'Sports', 'Gaming']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format.'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format.'),
  venue: z.string().trim().min(2).max(120),
  capacity: z.coerce.number().int().min(1).max(2000),
  minTeamSize: z.coerce.number().int().min(1).max(20),
  maxTeamSize: z.coerce.number().int().min(1).max(20),
  fee: z.coerce.number().min(0).max(50000),
  description: z.string().trim().min(5).max(1000),
  socialPost: z.string().trim().max(400).optional(),
});

// Public roster for passwordless role selection
app.get('/api/users/public', (_req, res) => {
  res.json({ users: getUsers() });
});

app.post('/api/auth/login', (req, res) => {
  const parsed = z
    .object({
      userId: z.string().trim().min(1).optional(),
      identifier: z.string().trim().min(1).optional(),
    })
    .refine((d) => Boolean(d.userId || d.identifier), 'Enter your email or user ID.')
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Enter your email or user ID to sign in.' });
    return;
  }
  const key = parsed.data.userId ?? parsed.data.identifier ?? '';
  const user = getUserByIdentifier(key);
  if (!user) {
    res.status(404).json({ error: `No account found for "${key}". Check your email/ID or create a new account.` });
    return;
  }
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, user.id);
  res.json({ token, user });
});

app.post('/api/auth/register', (req, res) => {
  const parsed = z
    .object({
      name: z.string().trim().min(2, 'Enter your full name (at least 2 characters).').max(80),
      email: z.string().trim().email('Enter a valid email address.').max(120),
      department: z.string().trim().min(2, 'Enter your department.').max(60),
      year: z.string().trim().min(2, 'Select your year.').max(30),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Check your registration details.' });
    return;
  }

  try {
    const user = registerParticipant(parsed.data);
    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, user.id);
    res.status(201).json({ token, user });
  } catch (err) {
    if (err instanceof RuleError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'Could not create account.' });
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractToken(req);
  if (token) sessions.delete(token);
  res.json({ ok: true });
});

// Events (authenticated users — live computed seat counts)
app.get('/api/events', requireAuth, (req, res) => {
  const day = typeof req.query.day === 'string' ? req.query.day : undefined;
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const availableOnly = req.query.availableOnly === 'true';
  res.json({ events: listEvents({ day, category, search, availableOnly }) });
});

app.get('/api/events/:id', requireAuth, (req, res) => {
  const event = getEventById(req.params.id);
  if (!event) {
    res.status(404).json({ error: 'Event not found.' });
    return;
  }
  res.json({ event });
});

// Participant roster lookup for team selection
app.get('/api/participants', requireAuth, requireRole('participant'), (_req, res) => {
  const participants = getUsers().filter((u) => u.role === 'participant');
  res.json({ participants });
});

// Participant registrations
app.get('/api/registrations/mine', requireAuth, requireRole('participant'), (req: AuthedRequest, res) => {
  res.json({ registrations: listRegistrationsForParticipant(req.user!.id) });
});

app.post('/api/registrations', requireAuth, requireRole('participant'), (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      eventId: z.string().trim().min(1),
      memberIds: z.array(z.string()).default([]),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid registration payload.' });
    return;
  }

  try {
    const registration = createRegistration(req.user!, parsed.data.eventId, parsed.data.memberIds);
    res.status(201).json({ registration });
  } catch (err) {
    if (err instanceof RuleError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'Could not complete registration.' });
  }
});

app.post('/api/registrations/:ticketId/cancel', requireAuth, (req: AuthedRequest, res) => {
  try {
    const registration = cancelRegistration(req.user!, req.params.ticketId);
    res.json({ registration });
  } catch (err) {
    if (err instanceof RuleError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'Could not cancel registration.' });
  }
});

// Organiser routes (strictly restricted to organiser role)
app.get('/api/organiser/overview', requireAuth, requireRole('organiser'), (_req, res) => {
  res.json(getOrganiserOverview());
});

app.post('/api/events', requireAuth, requireRole('organiser'), (req, res) => {
  const parsed = eventSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid event details.' });
    return;
  }
  try {
    const event = createEvent(parsed.data);
    res.status(201).json({ event });
  } catch (err) {
    if (err instanceof RuleError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'Could not create event.' });
  }
});

app.put('/api/events/:id', requireAuth, requireRole('organiser'), (req, res) => {
  const parsed = eventSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid event details.' });
    return;
  }
  try {
    const event = updateEvent(req.params.id, parsed.data);
    res.status(200).json({ event });
  } catch (err) {
    if (err instanceof RuleError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'Could not update event.' });
  }
});

app.get('/api/organiser/export-csv', requireAuth, requireRole('organiser'), (_req, res) => {
  const csv = exportRegistrationsCsv();
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="festflow-registrations.csv"');
  res.send(csv);
});

app.post('/api/organiser/import-csv', requireAuth, requireRole('organiser'), (req, res) => {
  const parsed = z
    .object({
      eventsCsv: z.string().optional(),
      usersCsv: z.string().optional(),
      registrationsCsv: z.string().optional(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid CSV import payload.' });
    return;
  }
  try {
    const summary = importDataPackCsv(parsed.data);
    res.json({ ok: true, summary, overview: getOrganiserOverview() });
  } catch {
    res.status(400).json({ error: 'Could not parse one or more CSV files. Check column headers and retry.' });
  }
});

app.post('/api/organiser/reset-demo', requireAuth, requireRole('organiser'), (_req, res) => {
  res.json({ ok: true, overview: resetDemoData() });
});

app.post('/api/checkin', requireAuth, requireRole('organiser'), (req: AuthedRequest, res) => {
  const parsed = z.object({ ticketId: z.string().trim().min(1) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a Ticket ID to check in.' });
    return;
  }
  const result = checkInTicket(req.user!, parsed.data.ticketId);
  res.status(result.ok ? 200 : result.code === 'not_found' ? 404 : 409).json(result);
});

// Gemini AI Event Content Writer (Organiser only)
app.post('/api/ai/event-writer', requireAuth, requireRole('organiser'), async (req, res) => {
  const parsed = z
    .object({
      title: z.string().trim().max(120).default(''),
      category: z.string().trim().max(40).default('Technical'),
      date: z.string().trim().max(30).optional(),
      venue: z.string().trim().max(120).optional(),
      bullets: z.string().trim().min(10, 'Add 3–4 short bullet points so the AI writer has details to work with.').max(1500),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid prompt input.' });
    return;
  }

  try {
    const result = await generateEventCopy(parsed.data);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate event copy right now.';
    res.status(502).json({ error: message });
  }
});

// Gemini FestBot live data assistant + clash-free suggestions (Participant only)
app.post('/api/ai/festbot', requireAuth, requireRole('participant'), async (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      question: z.string().trim().min(2).max(500),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: 'Type a question for FestBot.' });
    return;
  }

  try {
    const events = listEvents();
    const userRegistrations = listRegistrationsForParticipant(req.user!.id);
    const clashFreeSuggestions = getClashFreeSuggestions(req.user!.id, 3);
    const reply = await askFestBot({
      question: parsed.data.question,
      user: req.user!,
      events,
      userRegistrations,
      clashFreeSuggestions,
    });
    res.json(reply);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'FestBot could not respond right now.';
    res.status(502).json({ error: message });
  }
});

// Serve frontend (Vite dev middleware in dev, dist static files in prod)
async function start() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FestFlow server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start FestFlow server:', err);
  process.exit(1);
});
