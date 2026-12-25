import { useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Search, X } from 'lucide-react';
import { formatDay, formatFee, formatTeamRange, formatTimeRange } from '../lib/format.ts';
import { getCategoryImage } from '../lib/images.ts';
import type { EventWithStats, RegistrationView, User } from '../types.ts';

interface EventDetailViewProps {
  event: EventWithStats;
  currentUser: User;
  participants: User[];
  myRegistrations: RegistrationView[];
  onBack: () => void;
  onRegister: (eventId: string, memberIds: string[]) => Promise<RegistrationView>;
  onGoToTickets: () => void;
}

function toMins(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function EventDetailView({
  event,
  currentUser,
  participants,
  myRegistrations,
  onBack,
  onRegister,
  onGoToTickets,
}: EventDetailViewProps) {
  const isTeamEvent = event.maxTeamSize > 1;
  const [selectedIds, setSelectedIds] = useState<string[]>([currentUser.id]);
  const [memberSearch, setMemberSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<RegistrationView | null>(null);

  const alreadyRegistered = useMemo(
    () => myRegistrations.find((r) => r.status === 'confirmed' && r.eventId === event.id),
    [myRegistrations, event.id],
  );

  const scheduleClash = useMemo(() => {
    const startA = toMins(event.startTime);
    const endA = toMins(event.endTime);
    return myRegistrations.find((r) => {
      if (r.status !== 'confirmed' || r.eventId === event.id) return false;
      if (r.eventDate !== event.date) return false;
      return toMins(r.startTime) < endA && startA < toMins(r.endTime);
    });
  }, [myRegistrations, event]);

  const availablePeers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return participants
      .filter((p) => p.id !== currentUser.id && !selectedIds.includes(p.id))
      .filter((p) => {
        if (!q) return true;
        return `${p.id} ${p.name} ${p.department}`.toLowerCase().includes(q);
      });
  }, [participants, currentUser.id, selectedIds, memberSearch]);

  const pct = event.capacity > 0 ? Math.min(100, Math.round((event.seatsBooked / event.capacity) * 100)) : 0;

  function addMember(id: string) {
    if (selectedIds.includes(id)) return;
    setSelectedIds((prev) => [...prev, id]);
    setError(null);
  }

  function removeMember(id: string) {
    if (id === currentUser.id) return;
    setSelectedIds((prev) => prev.filter((item) => item !== id));
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const reg = await onRegister(event.id, selectedIds);
      setConfirmed(reg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration could not be completed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Catalogue
      </button>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left: Event details */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="relative aspect-[16/9] bg-slate-100">
            <img
              src={getCategoryImage(event.category)}
              alt={`${event.category} photography for ${event.title}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="p-6 lg:p-8 space-y-6">
            <div>
              <div className="text-xs text-slate-500 mb-2">
                <span className="font-mono font-medium text-slate-700">{event.id}</span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span>{event.category}</span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span>{formatFee(event.fee)}</span>
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
                {event.title}
              </h1>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-slate-100 text-sm">
              <div>
                <div className="text-xs text-slate-500">Date</div>
                <div className="font-medium text-slate-900 mt-0.5 tabular-nums">{formatDay(event.date)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Time</div>
                <div className="font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                  {formatTimeRange(event.startTime, event.endTime)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Venue</div>
                <div className="font-medium text-slate-900 mt-0.5">{event.venue}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Entry</div>
                <div className="font-medium text-slate-900 mt-0.5">{formatTeamRange(event.minTeamSize, event.maxTeamSize)}</div>
              </div>
            </div>

            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 mb-2">About this event</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{event.description}</p>
            </div>

            {event.socialPost && (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs font-medium text-slate-500 mb-1">Fest Announcement</div>
                <p className="text-sm text-slate-700 leading-relaxed">{event.socialPost}</p>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5 tabular-nums">
                <span className="font-medium text-slate-700">Live seat occupancy</span>
                <span className="font-mono text-slate-600">
                  {event.seatsBooked} booked / {event.capacity} capacity ({event.seatsLeft} left)
                </span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${event.isFull ? 'bg-red-600' : 'bg-blue-700'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Registration form / confirmation */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 lg:p-8">
          {confirmed ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">Registration confirmed</h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Present your Ticket ID at the FestFlow check-in desk on {formatDay(event.date)}.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Ticket ID</span>
                  <span className="font-mono text-lg font-semibold text-slate-900">{confirmed.ticketId}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Event</span>
                  <span className="font-medium text-slate-900">{confirmed.eventTitle}</span>
                </div>
                <div className="flex items-center justify-between text-sm tabular-nums">
                  <span className="text-slate-500">Seats reserved</span>
                  <span className="font-mono font-medium text-slate-900">{confirmed.memberIds.length}</span>
                </div>
                <div className="pt-2 border-t border-slate-200">
                  <div className="text-xs text-slate-500 mb-1.5">Registered participants</div>
                  <ul className="space-y-1 text-sm text-slate-700">
                    {confirmed.members.map((m) => (
                      <li key={m.id} className="flex items-center justify-between">
                        <span>{m.name}</span>
                        <span className="font-mono text-xs text-slate-500">{m.id}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={onGoToTickets}
                  className="flex-1 py-2.5 px-4 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                >
                  View My Tickets
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="flex-1 py-2.5 px-4 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  Browse More
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  {isTeamEvent ? 'Register your team' : 'Register for this event'}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  {isTeamEvent
                    ? `Select between ${event.minTeamSize} and ${event.maxTeamSize} valid participants (including you).`
                    : 'Solo entry. One seat will be reserved under your account.'}
                </p>
              </div>

              {/* Pre-flight rule notices (never disables button so demo can test server enforcement clearly) */}
              {event.isFull && (
                <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 flex items-start gap-2.5 text-sm text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>
                    This event is full ({event.seatsBooked}/{event.capacity} seats taken). New registrations are blocked by capacity rules.
                  </span>
                </div>
              )}

              {alreadyRegistered && (
                <div className="p-3.5 rounded-lg border border-blue-200 bg-blue-50 flex items-start gap-2.5 text-sm text-blue-900">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-blue-700" />
                  <span>
                    You already hold confirmed ticket <strong className="font-mono">{alreadyRegistered.ticketId}</strong> for this event.
                  </span>
                </div>
              )}

              {!alreadyRegistered && scheduleClash && (
                <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50 flex items-start gap-2.5 text-sm text-amber-900">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>
                    Time clash detected with <strong className="font-mono">{scheduleClash.eventId}</strong> ({scheduleClash.eventTitle}, {scheduleClash.startTime}–{scheduleClash.endTime}).
                  </span>
                </div>
              )}

              {error && (
                <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800 font-medium" role="alert">
                  {error}
                </div>
              )}

              {/* Selected members */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">
                    {isTeamEvent ? 'Team members' : 'Participant'}
                  </span>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {selectedIds.length} / {event.maxTeamSize} selected (min {event.minTeamSize})
                  </span>
                </div>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                  {selectedIds.map((id) => {
                    const person = participants.find((p) => p.id === id) ?? (id === currentUser.id ? currentUser : undefined);
                    return (
                      <div key={id} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                        <div>
                          <span className="font-medium text-slate-900">{person?.name ?? id}</span>
                          <span className="ml-2 font-mono text-xs text-slate-500">{id}</span>
                          {id === currentUser.id && (
                            <span className="ml-2 text-xs text-slate-500">· Leader</span>
                          )}
                        </div>
                        {id !== currentUser.id && (
                          <button
                            type="button"
                            onClick={() => removeMember(id)}
                            aria-label={`Remove ${person?.name ?? id}`}
                            className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Team member picker */}
              {isTeamEvent && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700">Add teammates from roster</label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="Search valid participant by name or ID…"
                      className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-lg focus:border-blue-600"
                    />
                  </div>
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-44 overflow-y-auto">
                    {availablePeers.length === 0 ? (
                      <div className="p-3 text-xs text-slate-500 text-center">No matching participants available.</div>
                    ) : (
                      availablePeers.slice(0, 10).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => addMember(p.id)}
                          className="w-full flex items-center justify-between px-3.5 py-2 text-left text-sm hover:bg-slate-50 transition-colors"
                        >
                          <span className="truncate">
                            <span className="font-medium text-slate-900">{p.name}</span>
                            <span className="ml-2 font-mono text-xs text-slate-500">{p.id}</span>
                          </span>
                          <span className="text-xs font-medium text-blue-700 shrink-0">Add</span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-sm">
                <span className="text-slate-600">Registration fee</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">{formatFee(event.fee)}</span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-2.5 px-4 text-sm font-medium rounded-lg transition-colors text-white ${
                  event.isFull
                    ? 'bg-slate-700 hover:bg-slate-800'
                    : 'bg-blue-700 hover:bg-blue-800'
                } disabled:opacity-60`}
              >
                {submitting
                  ? 'Checking rules…'
                  : event.isFull
                    ? 'Try Registering (Event Full)'
                    : isTeamEvent
                      ? `Confirm Team (${selectedIds.length} seats)`
                      : 'Confirm Registration (1 seat)'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
