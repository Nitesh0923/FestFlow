import fs from 'node:fs';
import path from 'node:path';
import Papa from 'papaparse';
import { SEED_EVENTS, SEED_REGISTRATIONS, SEED_USERS } from './seed.ts';
import type {
  CheckInResult,
  ClashFreeSuggestion,
  EventCategory,
  EventItem,
  EventWithStats,
  OrganiserOverview,
  Registration,
  RegistrationView,
  User,
} from '../src/types.ts';

interface StoreData {
  users: User[];
  events: EventItem[];
  registrations: Registration[];
  ticketSeq: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'festflow-store.json');

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function eventsOverlap(a: EventItem, b: EventItem): boolean {
  if (a.date !== b.date) return false;
  return toMinutes(a.startTime) < toMinutes(b.endTime) && toMinutes(b.startTime) < toMinutes(a.endTime);
}

function defaultStore(): StoreData {
  return {
    users: structuredClone(SEED_USERS),
    events: structuredClone(SEED_EVENTS),
    registrations: structuredClone(SEED_REGISTRATIONS),
    ticketSeq: 1010,
  };
}

let state: StoreData = loadStore();

function loadStore(): StoreData {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as StoreData;
      if (Array.isArray(parsed.users) && Array.isArray(parsed.events) && Array.isArray(parsed.registrations)) {
        return parsed;
      }
    }
  } catch {
    // Fall back to clean seed data if local store is missing or unreadable
  }
  const fresh = defaultStore();
  saveStore(fresh);
  return fresh;
}

function saveStore(next: StoreData): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function commit(): void {
  saveStore(state);
}

export class RuleError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getUsers(): User[] {
  return state.users;
}

export function getUserById(id: string): User | undefined {
  return state.users.find((u) => u.id.toUpperCase() === id.trim().toUpperCase());
}

export function getUserByIdentifier(identifier: string): User | undefined {
  const norm = identifier.trim().toLowerCase();
  if (!norm) return undefined;
  return state.users.find(
    (u) => u.id.toLowerCase() === norm || u.email.toLowerCase() === norm,
  );
}

function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function registerParticipant(input: {
  name: string;
  email: string;
  department: string;
  year: string;
}): User {
  const cleanName = input.name.trim().replace(/\s+/g, ' ');
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanDept = input.department.trim().replace(/\s+/g, ' ');
  const cleanYear = input.year.trim().replace(/\s+/g, ' ');

  const dupEmail = state.users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (dupEmail) {
    throw new RuleError(
      409,
      'duplicate_email',
      `An account with email "${cleanEmail}" already exists (${dupEmail.name} · ${dupEmail.id}). Sign in instead.`,
    );
  }

  const dupNameDept = state.users.find(
    (u) =>
      normalizeName(u.name) === normalizeName(cleanName) &&
      u.department.trim().toLowerCase() === cleanDept.toLowerCase(),
  );
  if (dupNameDept) {
    throw new RuleError(
      409,
      'duplicate_person',
      `${dupNameDept.name} in ${dupNameDept.department} is already registered (${dupNameDept.id}). Duplicate accounts are not allowed.`,
    );
  }

  const maxNum = state.users.reduce((max, u) => {
    const m = u.id.match(/^P(\d+)$/i);
    return m ? Math.max(max, Number(m[1])) : max;
  }, 0);
  const newUser: User = {
    id: `P${String(maxNum + 1).padStart(3, '0')}`,
    name: cleanName,
    email: cleanEmail,
    role: 'participant',
    department: cleanDept,
    year: cleanYear,
  };

  state.users.push(newUser);
  commit();
  return newUser;
}

export function getEventStats(event: EventItem): EventWithStats {
  const active = state.registrations.filter((r) => r.eventId === event.id && r.status === 'confirmed');
  const seatsBooked = active.reduce((sum, r) => sum + r.memberIds.length, 0);
  const checkedInSeats = active
    .filter((r) => r.checkedInAt !== null)
    .reduce((sum, r) => sum + r.memberIds.length, 0);
  const seatsLeft = Math.max(0, event.capacity - seatsBooked);
  return {
    ...event,
    seatsBooked,
    seatsLeft,
    activeRegistrations: active.length,
    checkedInSeats,
    isFull: seatsLeft === 0,
  };
}

export function listEvents(filters?: {
  day?: string;
  category?: string;
  search?: string;
  availableOnly?: boolean;
}): EventWithStats[] {
  const search = filters?.search?.trim().toLowerCase() ?? '';
  return state.events
    .map(getEventStats)
    .filter((ev) => {
      if (filters?.day && filters.day !== 'all' && ev.date !== filters.day) return false;
      if (filters?.category && filters.category !== 'all' && ev.category !== filters.category) return false;
      if (filters?.availableOnly && ev.seatsLeft <= 0) return false;
      if (search) {
        const hay = `${ev.id} ${ev.title} ${ev.venue} ${ev.category} ${ev.description}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    })
    .sort((a, b) => (a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date)));
}

export function getEventById(id: string): EventWithStats | undefined {
  const found = state.events.find((e) => e.id.toUpperCase() === id.toUpperCase());
  return found ? getEventStats(found) : undefined;
}

export function toRegistrationView(reg: Registration): RegistrationView {
  const ev = state.events.find((e) => e.id === reg.eventId);
  return {
    ...reg,
    eventTitle: ev?.title ?? reg.eventId,
    eventDate: ev?.date ?? '',
    startTime: ev?.startTime ?? '',
    endTime: ev?.endTime ?? '',
    venue: ev?.venue ?? '',
    category: ev?.category ?? 'Technical',
    fee: ev?.fee ?? 0,
    members: reg.memberIds.map((id) => {
      const u = getUserById(id);
      return {
        id,
        name: u?.name ?? id,
        email: u?.email ?? '',
        department: u?.department ?? '',
      };
    }),
  };
}

export function listRegistrationsForParticipant(userId: string): RegistrationView[] {
  return state.registrations
    .filter((r) => r.memberIds.includes(userId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(toRegistrationView);
}

export function findClashingEventsForUser(userId: string, targetEvent: EventItem): EventItem[] {
  const userRegs = state.registrations.filter(
    (r) => r.status === 'confirmed' && r.memberIds.includes(userId) && r.eventId !== targetEvent.id,
  );
  const clashes: EventItem[] = [];
  for (const reg of userRegs) {
    const other = state.events.find((e) => e.id === reg.eventId);
    if (other && eventsOverlap(other, targetEvent)) {
      clashes.push(other);
    }
  }
  return clashes;
}

export function getClashFreeSuggestions(userId: string, limit = 3): ClashFreeSuggestion[] {
  const confirmedEventIds = new Set(
    state.registrations
      .filter((r) => r.status === 'confirmed' && r.memberIds.includes(userId))
      .map((r) => r.eventId),
  );
  return listEvents({ availableOnly: true })
    .filter((ev) => !confirmedEventIds.has(ev.id))
    .filter((ev) => findClashingEventsForUser(userId, ev).length === 0)
    .slice(0, limit)
    .map((ev) => ({
      eventId: ev.id,
      title: ev.title,
      category: ev.category,
      date: ev.date,
      startTime: ev.startTime,
      endTime: ev.endTime,
      venue: ev.venue,
      seatsLeft: ev.seatsLeft,
      reason: `No schedule clash with your active tickets; ${ev.seatsLeft} seat${ev.seatsLeft === 1 ? '' : 's'} remaining.`,
    }));
}

export function createRegistration(actor: User, eventId: string, rawMemberIds: string[]): RegistrationView {
  if (actor.role !== 'participant') {
    throw new RuleError(403, 'role_forbidden', 'Only participants can register for events.');
  }

  const event = state.events.find((e) => e.id.toUpperCase() === eventId.toUpperCase());
  if (!event) {
    throw new RuleError(404, 'event_not_found', `Event ${eventId} was not found.`);
  }

  // Deduplicate & always include the logged-in participant
  const uniqueMembers = Array.from(new Set([actor.id, ...rawMemberIds.map((m) => m.trim().toUpperCase()).filter(Boolean)]));

  // Rule 3: Every member must be a valid participant
  for (const memberId of uniqueMembers) {
    const member = getUserById(memberId);
    if (!member) {
      throw new RuleError(400, 'invalid_member', `Participant ID "${memberId}" does not exist in the fest roster.`);
    }
    if (member.role !== 'participant') {
      throw new RuleError(400, 'invalid_member_role', `${member.name} (${memberId}) is an organiser and cannot register as a participant.`);
    }
  }

  // Rule 1: Event capacity check (checked early so full events clearly announce capacity rule)
  const stats = getEventStats(event);
  if (stats.seatsLeft <= 0) {
    throw new RuleError(409, 'event_full', `${event.id} (${event.title}) is already at full capacity (${stats.seatsBooked}/${event.capacity} seats filled).`);
  }

  // Rule 3: Min / Max team size enforcement
  if (uniqueMembers.length < event.minTeamSize) {
    throw new RuleError(
      400,
      'team_too_small',
      `${event.title} requires at least ${event.minTeamSize} participant${event.minTeamSize > 1 ? 's' : ''}. You selected ${uniqueMembers.length}.`,
    );
  }
  if (uniqueMembers.length > event.maxTeamSize) {
    throw new RuleError(
      400,
      'team_too_large',
      `${event.title} allows at most ${event.maxTeamSize} participant${event.maxTeamSize > 1 ? 's' : ''}. You selected ${uniqueMembers.length}.`,
    );
  }

  // Rule 1 (remaining seats vs team size)
  if (uniqueMembers.length > stats.seatsLeft) {
    throw new RuleError(
      409,
      'insufficient_seats',
      `Only ${stats.seatsLeft} seat${stats.seatsLeft === 1 ? '' : 's'} left for ${event.title}, which is not enough for a team of ${uniqueMembers.length}.`,
    );
  }

  // Already registered check
  for (const memberId of uniqueMembers) {
    const existing = state.registrations.find(
      (r) => r.status === 'confirmed' && r.eventId === event.id && r.memberIds.includes(memberId),
    );
    if (existing) {
      const m = getUserById(memberId);
      throw new RuleError(
        409,
        'already_registered',
        `${m?.name ?? memberId} is already registered for ${event.title} (Ticket ${existing.ticketId}).`,
      );
    }
  }

  // Rule 2: Time overlap clash check for EVERY member in the registration
  for (const memberId of uniqueMembers) {
    const clashes = findClashingEventsForUser(memberId, event);
    if (clashes.length > 0) {
      const clash = clashes[0];
      const m = getUserById(memberId);
      const who = memberId === actor.id ? 'You already have' : `${m?.name ?? memberId} already has`;
      throw new RuleError(
        409,
        'time_clash',
        `Schedule clash: ${who} a confirmed ticket for ${clash.id} (${clash.title}, ${clash.date} ${clash.startTime}–${clash.endTime}), which overlaps with ${event.id} (${event.startTime}–${event.endTime}).`,
      );
    }
  }

  const ticketId = `TKT-${state.ticketSeq++}`;
  const registration: Registration = {
    ticketId,
    eventId: event.id,
    registeredBy: actor.id,
    memberIds: uniqueMembers,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
    checkedInAt: null,
    checkedInBy: null,
  };

  state.registrations.push(registration);
  commit();
  return toRegistrationView(registration);
}

export function cancelRegistration(actor: User, ticketId: string): RegistrationView {
  const reg = state.registrations.find((r) => r.ticketId.toUpperCase() === ticketId.toUpperCase());
  if (!reg) {
    throw new RuleError(404, 'ticket_not_found', `Ticket ${ticketId} was not found.`);
  }
  if (actor.role !== 'organiser' && !reg.memberIds.includes(actor.id)) {
    throw new RuleError(403, 'not_owner', 'You can only cancel your own registrations.');
  }
  if (reg.status === 'cancelled') {
    throw new RuleError(409, 'already_cancelled', `Ticket ${reg.ticketId} is already cancelled.`);
  }
  if (reg.checkedInAt) {
    throw new RuleError(409, 'already_checked_in', `Ticket ${reg.ticketId} has already been checked in and cannot be cancelled.`);
  }

  reg.status = 'cancelled';
  commit();
  return toRegistrationView(reg);
}

export function createEvent(input: Omit<EventItem, 'id'>): EventWithStats {
  if (toMinutes(input.startTime) >= toMinutes(input.endTime)) {
    throw new RuleError(400, 'invalid_time', 'End time must be later than start time.');
  }
  if (input.minTeamSize > input.maxTeamSize) {
    throw new RuleError(400, 'invalid_team_size', 'Minimum team size cannot exceed maximum team size.');
  }
  if (input.maxTeamSize > input.capacity) {
    throw new RuleError(400, 'invalid_capacity', 'Event capacity must be at least the maximum team size.');
  }

  const maxNum = state.events.reduce((max, ev) => {
    const match = ev.id.match(/^EV(\d+)$/i);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  const id = `EV${String(maxNum + 1).padStart(2, '0')}`;
  const item: EventItem = { id, ...input };
  state.events.push(item);
  commit();
  return getEventStats(item);
}

export function updateEvent(id: string, input: Omit<EventItem, 'id'>): EventWithStats {
  const idx = state.events.findIndex((e) => e.id.toUpperCase() === id.toUpperCase());
  if (idx === -1) {
    throw new RuleError(404, 'event_not_found', `Event ${id} was not found.`);
  }
  if (toMinutes(input.startTime) >= toMinutes(input.endTime)) {
    throw new RuleError(400, 'invalid_time', 'End time must be later than start time.');
  }
  if (input.minTeamSize > input.maxTeamSize) {
    throw new RuleError(400, 'invalid_team_size', 'Minimum team size cannot exceed maximum team size.');
  }

  const currentStats = getEventStats(state.events[idx]);
  if (input.capacity < currentStats.seatsBooked) {
    throw new RuleError(
      409,
      'capacity_below_booked',
      `Capacity cannot be reduced below ${currentStats.seatsBooked} already booked seat${currentStats.seatsBooked === 1 ? '' : 's'}.`,
    );
  }

  state.events[idx] = { id: state.events[idx].id, ...input };
  commit();
  return getEventStats(state.events[idx]);
}

function getAttendanceSummary() {
  const active = state.registrations.filter((r) => r.status === 'confirmed');
  const checked = active.filter((r) => r.checkedInAt !== null);
  return {
    checkedInTickets: checked.length,
    activeTickets: active.length,
    checkedInSeats: checked.reduce((sum, r) => sum + r.memberIds.length, 0),
    totalBookedSeats: active.reduce((sum, r) => sum + r.memberIds.length, 0),
  };
}

export function checkInTicket(organiser: User, rawTicketId: string): CheckInResult {
  const ticketId = rawTicketId.trim().toUpperCase();
  const reg = state.registrations.find((r) => r.ticketId.toUpperCase() === ticketId);

  if (!reg) {
    return {
      ok: false,
      code: 'not_found',
      message: `No ticket found matching "${ticketId}". Verify the Ticket ID and try again.`,
      attendance: getAttendanceSummary(),
    };
  }

  if (reg.status === 'cancelled') {
    return {
      ok: false,
      code: 'cancelled',
      message: `Ticket ${reg.ticketId} was cancelled and is no longer valid for entry.`,
      registration: toRegistrationView(reg),
      attendance: getAttendanceSummary(),
    };
  }

  // Rule 5: A ticket can be checked in only once
  if (reg.checkedInAt) {
    const formatted = new Date(reg.checkedInAt).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
    const byUser = getUserById(reg.checkedInBy ?? '');
    return {
      ok: false,
      code: 'already_checked_in',
      message: `Blocked: Ticket ${reg.ticketId} was already checked in on ${formatted}${byUser ? ` by ${byUser.name}` : ''}. Second check-in is not allowed.`,
      registration: toRegistrationView(reg),
      attendance: getAttendanceSummary(),
    };
  }

  reg.checkedInAt = new Date().toISOString();
  reg.checkedInBy = organiser.id;
  commit();

  return {
    ok: true,
    code: 'checked_in',
    message: `Checked in ${reg.ticketId} (${reg.memberIds.length} seat${reg.memberIds.length > 1 ? 's' : ''}) successfully.`,
    registration: toRegistrationView(reg),
    attendance: getAttendanceSummary(),
  };
}

export function getOrganiserOverview(): OrganiserOverview {
  const events = listEvents();
  const registrations = state.registrations
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(toRegistrationView);

  const attendance = getAttendanceSummary();
  const totalCapacity = events.reduce((sum, e) => sum + e.capacity, 0);
  const totalRevenue = state.registrations
    .filter((r) => r.status === 'confirmed')
    .reduce((sum, r) => {
      const ev = state.events.find((e) => e.id === r.eventId);
      return sum + (ev ? ev.fee : 0);
    }, 0);

  return {
    totals: {
      totalEvents: events.length,
      totalCapacity,
      totalBookedSeats: attendance.totalBookedSeats,
      totalActiveRegistrations: attendance.activeTickets,
      totalCheckedInTickets: attendance.checkedInTickets,
      totalCheckedInSeats: attendance.checkedInSeats,
      totalRevenue,
    },
    events,
    registrations,
  };
}

function csvSafeCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportRegistrationsCsv(): string {
  const header = [
    'ticket_id',
    'event_id',
    'event_title',
    'date',
    'start_time',
    'end_time',
    'registered_by',
    'team_members',
    'seat_count',
    'status',
    'checked_in_at',
    'created_at',
  ];
  const rows = state.registrations.map((r) => {
    const ev = state.events.find((e) => e.id === r.eventId);
    return [
      r.ticketId,
      r.eventId,
      ev?.title ?? '',
      ev?.date ?? '',
      ev?.startTime ?? '',
      ev?.endTime ?? '',
      r.registeredBy,
      r.memberIds.join(';'),
      r.memberIds.length,
      r.status,
      r.checkedInAt ?? '',
      r.createdAt,
    ]
      .map(csvSafeCell)
      .join(',');
  });
  return [header.join(','), ...rows].join('\r\n');
}

function normalizeCategory(raw: string): EventCategory {
  const lower = raw.trim().toLowerCase();
  if (lower.includes('tech') || lower.includes('code') || lower.includes('hack')) return 'Technical';
  if (lower.includes('cult') || lower.includes('music') || lower.includes('dance')) return 'Cultural';
  if (lower.includes('work')) return 'Workshop';
  if (lower.includes('sport')) return 'Sports';
  if (lower.includes('game') || lower.includes('esport')) return 'Gaming';
  return 'Technical';
}

export function importDataPackCsv(payload: {
  eventsCsv?: string;
  usersCsv?: string;
  registrationsCsv?: string;
}): { events: number; users: number; registrations: number } {
  const next: StoreData = structuredClone(state);

  if (payload.usersCsv?.trim()) {
    const parsed = Papa.parse<Record<string, string>>(payload.usersCsv.trim(), { header: true, skipEmptyLines: true });
    const seenIds = new Set<string>();
    const seenEmails = new Set<string>();
    const users: User[] = [];
    for (const row of parsed.data) {
      const id = (row.user_id || row.id || '').trim().toUpperCase();
      const name = (row.name || '').trim().replace(/\s+/g, ' ');
      const email = (row.email || `${id.toLowerCase()}@campusfest.edu`).trim().toLowerCase();
      const roleRaw = (row.role || 'participant').trim().toLowerCase();
      if (!id || !name) continue;
      if (seenIds.has(id) || seenEmails.has(email)) continue;
      seenIds.add(id);
      seenEmails.add(email);
      users.push({
        id,
        name,
        email,
        role: roleRaw.includes('org') ? 'organiser' : 'participant',
        department: (row.department || 'General').trim(),
        year: (row.year || (roleRaw.includes('org') ? 'Organiser' : 'Student')).trim(),
      });
    }
    if (users.length > 0) next.users = users;
  }

  if (payload.eventsCsv?.trim()) {
    const parsed = Papa.parse<Record<string, string>>(payload.eventsCsv.trim(), { header: true, skipEmptyLines: true });
    const events: EventItem[] = parsed.data
      .map((row) => {
        const id = (row.event_id || row.id || '').trim().toUpperCase();
        const title = (row.title || row.name || '').trim();
        if (!id || !title) return null;
        const capacity = Math.max(1, Number(row.capacity || 20) || 20);
        const minTeamSize = Math.max(1, Number(row.min_team_size || row.team_min || 1) || 1);
        const maxTeamSize = Math.max(minTeamSize, Number(row.max_team_size || row.team_max || 1) || 1);
        return {
          id,
          title,
          category: normalizeCategory(row.category || 'Technical'),
          date: (row.date || '2027-02-12').trim(),
          startTime: (row.start_time || row.start || '10:00').trim().slice(0, 5),
          endTime: (row.end_time || row.end || '12:00').trim().slice(0, 5),
          venue: (row.venue || 'Main Hall').trim(),
          capacity,
          minTeamSize,
          maxTeamSize,
          fee: Math.max(0, Number(row.fee || 0) || 0),
          description: (row.description || `${title} at FestFlow 2027.`).trim(),
        } as EventItem;
      })
      .filter((e): e is EventItem => e !== null);
    if (events.length > 0) next.events = events;
  }

  if (payload.registrationsCsv?.trim()) {
    const parsed = Papa.parse<Record<string, string>>(payload.registrationsCsv.trim(), { header: true, skipEmptyLines: true });
    const regs: Registration[] = parsed.data
      .map((row, idx) => {
        const ticketId = (row.ticket_id || row.registration_id || row.id || `TKT-${2001 + idx}`).trim().toUpperCase();
        const eventId = (row.event_id || '').trim().toUpperCase();
        const membersRaw = (row.team_members || row.members || row.participant_ids || row.user_id || '').trim();
        const memberIds = Array.from(
          new Set(
            membersRaw
              .split(';')
              .map((m) => m.trim().toUpperCase())
              .filter(Boolean),
          ),
        );
        if (!eventId || memberIds.length === 0) return null;
        return {
          ticketId,
          eventId,
          registeredBy: (row.registered_by || memberIds[0]).trim().toUpperCase(),
          memberIds,
          status: (row.status || 'confirmed').toLowerCase().includes('cancel') ? 'cancelled' : 'confirmed',
          createdAt: row.created_at || new Date().toISOString(),
          checkedInAt: row.checked_in_at?.trim() ? row.checked_in_at.trim() : null,
          checkedInBy: row.checked_in_by?.trim() ? row.checked_in_by.trim() : null,
        } as Registration;
      })
      .filter((r): r is Registration => r !== null);
    if (regs.length > 0) next.registrations = regs;
  }

  state = next;
  commit();
  return { events: state.events.length, users: state.users.length, registrations: state.registrations.length };
}

export function resetDemoData(): OrganiserOverview {
  state = defaultStore();
  commit();
  return getOrganiserOverview();
}
