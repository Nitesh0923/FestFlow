import { useCallback, useEffect, useMemo, useState } from 'react';
import { LayoutDashboard, LogOut, Plus, ScanLine } from 'lucide-react';
import { CatalogueView } from './components/CatalogueView.tsx';
import { CheckInDeskView } from './components/CheckInDeskView.tsx';
import { EventDetailView } from './components/EventDetailView.tsx';
import { EventFormModal } from './components/EventFormModal.tsx';
import { FestBotView } from './components/FestBotView.tsx';
import { MyRegistrationsView } from './components/MyRegistrationsView.tsx';
import { OrganiserDashboardView } from './components/OrganiserDashboardView.tsx';
import { RoleSelectView } from './components/RoleSelectView.tsx';
import { apiFetch, setAuthToken } from './lib/api.ts';
import type {
  AuthSession,
  EventWithStats,
  OrganiserOverview,
  RegistrationView,
  User,
} from './types.ts';

type ParticipantTab = 'catalogue' | 'detail' | 'tickets' | 'festbot';
type OrganiserTab = 'dashboard' | 'checkin';

export default function App() {
  const [roster, setRoster] = useState<User[]>([]);
  const [rosterLoading, setRosterLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);

  // Participant state
  const [pTab, setPTab] = useState<ParticipantTab>('catalogue');
  const [events, setEvents] = useState<EventWithStats[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [myRegistrations, setMyRegistrations] = useState<RegistrationView[]>([]);
  const [participants, setParticipants] = useState<User[]>([]);

  // Organiser state
  const [oTab, setOTab] = useState<OrganiserTab>('dashboard');
  const [overview, setOverview] = useState<OrganiserOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [modalEvent, setModalEvent] = useState<EventWithStats | null | 'new'>(null);

  // Load public roster for passwordless role selection
  useEffect(() => {
    let active = true;
    apiFetch<{ users: User[] }>('/api/users/public')
      .then((res) => {
        if (active) setRoster(res.users);
      })
      .catch((err) => {
        if (active) setAuthError(err instanceof Error ? err.message : 'Failed to load user roster.');
      })
      .finally(() => {
        if (active) setRosterLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadParticipantData = useCallback(async () => {
    setEventsLoading(true);
    try {
      const [evRes, regRes, partRes] = await Promise.all([
        apiFetch<{ events: EventWithStats[] }>('/api/events'),
        apiFetch<{ registrations: RegistrationView[] }>('/api/registrations/mine'),
        apiFetch<{ participants: User[] }>('/api/participants'),
      ]);
      setEvents(evRes.events);
      setMyRegistrations(regRes.registrations);
      setParticipants(partRes.participants);
    } finally {
      setEventsLoading(false);
    }
  }, []);

  const loadOrganiserData = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const data = await apiFetch<OrganiserOverview>('/api/organiser/overview');
      setOverview(data);
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  async function enterSession(session: AuthSession) {
    setAuthToken(session.token);
    setUser(session.user);
    setSelectedEventId(null);
    setModalEvent(null);

    if (session.user.role === 'participant') {
      setPTab('catalogue');
      await loadParticipantData();
    } else {
      setOTab('dashboard');
      await loadOrganiserData();
    }
  }

  async function handleLogin(identifier: string) {
    setAuthError(null);
    try {
      const session = await apiFetch<AuthSession>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier }),
      });
      await enterSession(session);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not sign in.');
    }
  }

  async function handleRegisterAccount(input: {
    name: string;
    email: string;
    department: string;
    year: string;
  }) {
    setAuthError(null);
    try {
      const session = await apiFetch<AuthSession>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      setRoster((prev) => [...prev, session.user]);
      await enterSession(session);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not create account.');
    }
  }

  async function handleLogout() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network hiccup
    }
    setAuthToken(null);
    setUser(null);
    setEvents([]);
    setMyRegistrations([]);
    setOverview(null);
    setSelectedEventId(null);
    setModalEvent(null);
  }

  async function handleRegister(eventId: string, memberIds: string[]): Promise<RegistrationView> {
    const res = await apiFetch<{ registration: RegistrationView }>('/api/registrations', {
      method: 'POST',
      body: JSON.stringify({ eventId, memberIds }),
    });
    await loadParticipantData();
    return res.registration;
  }

  async function handleCancelTicket(ticketId: string) {
    await apiFetch(`/api/registrations/${ticketId}/cancel`, { method: 'POST' });
    await loadParticipantData();
  }

  const registeredEventIds = useMemo(
    () =>
      new Set(
        myRegistrations.filter((r) => r.status === 'confirmed').map((r) => r.eventId),
      ),
    [myRegistrations],
  );

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) ?? null,
    [events, selectedEventId],
  );

  // Screen 1a: Logged out → Login / Create Account
  if (!user) {
    return (
      <RoleSelectView
        users={roster}
        loading={rosterLoading}
        onLogin={handleLogin}
        onRegister={handleRegisterAccount}
        error={authError}
        onClearError={() => setAuthError(null)}
      />
    );
  }

  // Participant Workspace (strictly separated from organiser screens)
  if (user.role === 'participant') {
    const openEvent = (eventId: string) => {
      setSelectedEventId(eventId);
      setPTab('detail');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return (
      <div className="min-h-screen bg-[#FAFAFA] flex flex-col">
        {/* Clean 3-zone Top Bar Contract */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200/80">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8 h-14 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => setPTab('catalogue')}
              className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              FestFlow
            </button>

            <nav className="flex items-center gap-6 text-sm font-medium" aria-label="Participant navigation">
              <button
                type="button"
                onClick={() => setPTab('catalogue')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-[1.5px] transition-colors ${
                  pTab === 'catalogue' || pTab === 'detail'
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                Catalogue
              </button>
              <button
                type="button"
                onClick={() => setPTab('tickets')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-[1.5px] transition-colors ${
                  pTab === 'tickets'
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                My Tickets
              </button>
              <button
                type="button"
                onClick={() => setPTab('festbot')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-[1.5px] transition-colors ${
                  pTab === 'festbot'
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                FestBot
              </button>
            </nav>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Sign out
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-[1160px] w-full mx-auto px-5 sm:px-8 py-8">
          {pTab === 'catalogue' && (
            <CatalogueView
              events={events}
              loading={eventsLoading}
              registeredEventIds={registeredEventIds}
              onOpenEvent={openEvent}
            />
          )}

          {pTab === 'detail' && selectedEvent && (
            <EventDetailView
              event={selectedEvent}
              currentUser={user}
              participants={participants}
              myRegistrations={myRegistrations}
              onBack={() => setPTab('catalogue')}
              onRegister={handleRegister}
              onGoToTickets={() => setPTab('tickets')}
            />
          )}

          {pTab === 'tickets' && (
            <MyRegistrationsView
              registrations={myRegistrations}
              onCancel={handleCancelTicket}
              onBrowseCatalogue={() => setPTab('catalogue')}
              onOpenEvent={openEvent}
            />
          )}

          {pTab === 'festbot' && (
            <FestBotView currentUser={user} onOpenEvent={openEvent} />
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Signed in as <strong className="font-medium text-slate-700">{user.name}</strong> ({user.id} · Participant)
            </span>
            <span>FestFlow · 12–14 Feb 2027</span>
          </div>
        </footer>
      </div>
    );
  }

  // Organiser Workspace (sidebar console, strictly separated from participant screens)
  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col lg:flex-row">
      {/* Desktop sidebar */}
      <aside className="lg:w-60 lg:shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200/80 flex flex-col">
        <div className="px-5 h-14 flex items-center justify-between border-b border-slate-200/80">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            FestFlow
          </span>
          <span className="text-xs text-slate-500 lg:hidden">{user.name}</span>
        </div>

        <nav className="p-4 flex lg:flex-col gap-1.5 overflow-x-auto" aria-label="Organiser navigation">
          <button
            type="button"
            onClick={() => setOTab('dashboard')}
            className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              oTab === 'dashboard'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            Dashboard
          </button>
          <button
            type="button"
            onClick={() => setOTab('checkin')}
            className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              oTab === 'checkin'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <ScanLine className="w-4 h-4 shrink-0" />
            Check-in Desk
          </button>
          <button
            type="button"
            onClick={() => setModalEvent('new')}
            className="flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg text-blue-700 hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" />
            New Event
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="lg:hidden flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium rounded-lg text-slate-600 hover:bg-slate-100 whitespace-nowrap shrink-0 ml-auto"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            Switch User
          </button>
        </nav>

        <div className="hidden lg:block mt-auto p-4 border-t border-slate-200 space-y-3">
          <div>
            <div className="text-sm font-medium text-slate-900 truncate">{user.name}</div>
            <div className="text-xs text-slate-500 mt-0.5">
              <span className="font-mono">{user.id}</span> · Organiser
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Switch User
          </button>
        </div>
      </aside>

      {/* Main console viewport */}
      <main className="flex-1 min-w-0 p-6 lg:p-10 max-w-[1280px]">
        {oTab === 'dashboard' && (
          <OrganiserDashboardView
            overview={overview}
            loading={overviewLoading}
            onRefresh={loadOrganiserData}
            onCreateEvent={() => setModalEvent('new')}
            onEditEvent={(ev) => setModalEvent(ev)}
          />
        )}

        {oTab === 'checkin' && (
          <CheckInDeskView overview={overview} onRefresh={loadOrganiserData} />
        )}
      </main>

      {modalEvent !== null && (
        <EventFormModal
          initialEvent={modalEvent === 'new' ? null : modalEvent}
          onClose={() => setModalEvent(null)}
          onSaved={async () => {
            setModalEvent(null);
            await loadOrganiserData();
          }}
        />
      )}
    </div>
  );
}
