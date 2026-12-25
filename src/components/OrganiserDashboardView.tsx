import { useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Pencil, Plus, RotateCcw, Upload } from 'lucide-react';
import { apiFetch, downloadCsv } from '../lib/api.ts';
import { formatDateTime, formatFee, formatShortDay, formatTeamRange, formatTimeRange } from '../lib/format.ts';
import type { EventWithStats, OrganiserOverview } from '../types.ts';

interface OrganiserDashboardViewProps {
  overview: OrganiserOverview | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onCreateEvent: () => void;
  onEditEvent: (event: EventWithStats) => void;
}

export function OrganiserDashboardView({
  overview,
  loading,
  onRefresh,
  onCreateEvent,
  onEditEvent,
}: OrganiserDashboardViewProps) {
  const [tab, setTab] = useState<'events' | 'registrations'>('events');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [busy, setBusy] = useState(false);
  const eventsRef = useRef<HTMLInputElement>(null);
  const usersRef = useRef<HTMLInputElement>(null);
  const regsRef = useRef<HTMLInputElement>(null);

  async function handleExport() {
    setNotice(null);
    try {
      await downloadCsv('/api/organiser/export-csv', 'festflow-registrations.csv');
      setNotice({ type: 'ok', text: 'Exported registrations to festflow-registrations.csv.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Export failed.' });
    }
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    setBusy(true);
    try {
      const readOpt = async (ref: React.RefObject<HTMLInputElement | null>) => {
        const file = ref.current?.files?.[0];
        return file ? await file.text() : undefined;
      };
      const [eventsCsv, usersCsv, registrationsCsv] = await Promise.all([
        readOpt(eventsRef),
        readOpt(usersRef),
        readOpt(regsRef),
      ]);
      if (!eventsCsv && !usersCsv && !registrationsCsv) {
        setNotice({ type: 'err', text: 'Choose at least one CSV file to import.' });
        return;
      }
      const res = await apiFetch<{ summary: { events: number; users: number; registrations: number } }>(
        '/api/organiser/import-csv',
        {
          method: 'POST',
          body: JSON.stringify({ eventsCsv, usersCsv, registrationsCsv }),
        },
      );
      await onRefresh();
      setShowImport(false);
      setNotice({
        type: 'ok',
        text: `Imported data pack: ${res.summary.events} events, ${res.summary.users} users, ${res.summary.registrations} registrations.`,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'CSV import failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleResetDemo() {
    setBusy(true);
    setNotice(null);
    try {
      await apiFetch('/api/organiser/reset-demo', { method: 'POST' });
      await onRefresh();
      setNotice({ type: 'ok', text: 'Reset store back to the 15-event demo dataset (EV11 full 5/5).' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Reset failed.' });
    } finally {
      setBusy(false);
    }
  }

  if (loading && !overview) {
    return <div className="p-8 text-sm text-slate-500">Loading organiser dashboard…</div>;
  }

  if (!overview) return null;

  const { totals, events, registrations } = overview;
  const chartData = events.map((e) => ({
    id: e.id,
    name: e.title,
    Booked: e.seatsBooked,
    Remaining: e.seatsLeft,
  }));

  const occupancyPct = totals.totalCapacity > 0
    ? Math.round((totals.totalBookedSeats / totals.totalCapacity) * 100)
    : 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Live capacity, registrations, and event controls
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowImport((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onCreateEvent}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Event
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-lg border text-sm ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
          role="status"
        >
          {notice.text}
        </div>
      )}

      {/* Optional CSV Data Pack Importer */}
      {showImport && (
        <form onSubmit={handleImport} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Load P2_FestFlow_Data.zip CSV files
              </h2>
              <p className="text-xs text-slate-500">
                Upload any combination of events.csv, users.csv, or registrations.csv (team members separated by `;`).
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleResetDemo()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default Data
            </button>
          </div>
          <div className="grid sm:grid-cols-3 gap-4 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-700 block">events.csv</span>
              <input ref={eventsRef} type="file" accept=".csv,text/csv" className="w-full text-xs text-slate-600" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700 block">users.csv</span>
              <input ref={usersRef} type="file" accept=".csv,text/csv" className="w-full text-xs text-slate-600" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700 block">registrations.csv</span>
              <input ref={regsRef} type="file" accept=".csv,text/csv" className="w-full text-xs text-slate-600" />
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {busy ? 'Importing…' : 'Apply CSV Data'}
            </button>
            <button
              type="button"
              onClick={() => setShowImport(false)}
              className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Close
            </button>
          </div>
        </form>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Booked Seats</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
            {totals.totalBookedSeats}
            <span className="text-sm font-normal text-slate-400"> / {totals.totalCapacity}</span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">{occupancyPct}% capacity filled</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Active Tickets</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
            {totals.totalActiveRegistrations}
          </div>
          <div className="text-xs text-slate-500 mt-1">Across {totals.totalEvents} events</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Checked In</div>
          <div className="font-mono text-2xl font-semibold text-emerald-700 mt-1 tabular-nums">
            {totals.totalCheckedInTickets}
            <span className="text-sm font-normal text-slate-400"> / {totals.totalActiveRegistrations}</span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">{totals.totalCheckedInSeats} seats arrived</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Collected Fees</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
            ₹{totals.totalRevenue.toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-slate-500 mt-1">From confirmed tickets</div>
        </div>
      </div>

      {/* Capacity Chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">Capacity vs Booked Seats</h2>
            <p className="text-xs text-slate-500">Live seat occupancy across all fest events</p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-blue-700" aria-hidden="true" /> Booked
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-200" aria-hidden="true" /> Remaining
            </span>
          </div>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
              <XAxis
                dataKey="id"
                tick={{ fontSize: 11, fill: '#475569', fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#475569', fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: '#F1F5F9' }}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E2E8F0',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                labelFormatter={(label) => {
                  const found = chartData.find((c) => c.id === label);
                  return found ? `${found.id} · ${found.name}` : String(label);
                }}
              />
              <Bar dataKey="Booked" stackId="a" fill="#1D4ED8" radius={[0, 0, 0, 0]} />
              <Bar dataKey="Remaining" stackId="a" fill="#E2E8F0" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tabbed Tables */}
      <div className="space-y-4">
        <div className="inline-flex items-center p-1 rounded-lg bg-slate-200/70">
          <button
            type="button"
            onClick={() => setTab('events')}
            className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'events' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Events ({events.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('registrations')}
            className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'registrations' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Registrations ({registrations.length})
          </button>
        </div>

        {tab === 'events' ? (
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Schedule</th>
                  <th className="py-3 px-4">Format</th>
                  <th className="py-3 px-4 text-right">Fee</th>
                  <th className="py-3 px-4 text-right">Booked / Cap</th>
                  <th className="py-3 px-4 text-right">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">{ev.id}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{ev.title}</div>
                      <div className="text-xs text-slate-500">{ev.category} · {ev.venue}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {formatShortDay(ev.date)} · <span className="font-mono">{formatTimeRange(ev.startTime, ev.endTime)}</span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {formatTeamRange(ev.minTeamSize, ev.maxTeamSize)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {formatFee(ev.fee)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-900 tabular-nums whitespace-nowrap">
                      {ev.seatsBooked} / {ev.capacity}
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-medium whitespace-nowrap">
                      <span className={ev.isFull ? 'text-red-700' : 'text-emerald-700'}>
                        {ev.isFull ? 'Full' : `${ev.seatsLeft} open`}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onEditEvent(ev)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Ticket ID</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Members</th>
                  <th className="py-3 px-4 text-right">Seats</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Checked In</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {registrations.map((reg) => (
                  <tr key={reg.ticketId} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                      {reg.ticketId}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{reg.eventTitle}</div>
                      <div className="text-xs text-slate-500 font-mono">{reg.eventId} · {formatShortDay(reg.eventDate)}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate">
                      {reg.members.map((m) => `${m.name} (${m.id})`).join(', ')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-900 tabular-nums">
                      {reg.memberIds.length}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          reg.status === 'cancelled'
                            ? 'text-slate-500'
                            : reg.checkedInAt
                              ? 'text-emerald-700'
                              : 'text-blue-700'
                        }
                      >
                        {reg.status === 'cancelled' ? 'Cancelled' : reg.checkedInAt ? 'Checked in' : 'Confirmed'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTime(reg.checkedInAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
