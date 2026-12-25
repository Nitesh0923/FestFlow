import { useState } from 'react';
import { AlertCircle, CheckCircle2, ScanLine } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { formatDateTime, formatShortDay, formatTimeRange } from '../lib/format.ts';
import type { CheckInResult, OrganiserOverview } from '../types.ts';

interface CheckInDeskViewProps {
  overview: OrganiserOverview | null;
  onRefresh: () => Promise<void>;
}

export function CheckInDeskView({ overview, onRefresh }: CheckInDeskViewProps) {
  const [ticketId, setTicketId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<CheckInResult | null>(null);

  async function handleCheckIn(rawId?: string) {
    const id = (rawId ?? ticketId).trim().toUpperCase();
    if (!id) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<CheckInResult>('/api/checkin', {
        method: 'POST',
        body: JSON.stringify({ ticketId: id }),
      });
      setLastResult(res);
      setTicketId('');
      await onRefresh();
    } catch (err) {
      // Backend returns 409/404 with full CheckInResult message when blocked
      const msg = err instanceof Error ? err.message : 'Check-in failed.';
      setLastResult({
        ok: false,
        code: msg.toLowerCase().includes('already') ? 'already_checked_in' : msg.toLowerCase().includes('cancel') ? 'cancelled' : 'not_found',
        message: msg,
        attendance: {
          checkedInTickets: overview?.totals.totalCheckedInTickets ?? 0,
          activeTickets: overview?.totals.totalActiveRegistrations ?? 0,
          checkedInSeats: overview?.totals.totalCheckedInSeats ?? 0,
          totalBookedSeats: overview?.totals.totalBookedSeats ?? 0,
        },
      });
      await onRefresh();
    } finally {
      setSubmitting(false);
    }
  }

  const confirmedTickets = overview?.registrations.filter((r) => r.status === 'confirmed') ?? [];
  const checkedInCount = overview?.totals.totalCheckedInTickets ?? 0;
  const activeCount = overview?.totals.totalActiveRegistrations ?? 0;
  const checkedInSeats = overview?.totals.totalCheckedInSeats ?? 0;
  const totalSeats = overview?.totals.totalBookedSeats ?? 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">Check-in Desk</h1>
          <p className="text-sm text-slate-500 mt-0.5">Verify tickets and mark attendance once</p>
        </div>
        <div className="flex items-center gap-6 text-sm text-slate-600 tabular-nums">
          <div>
            <span className="font-mono font-semibold text-emerald-700">{checkedInCount}</span>
            <span className="text-slate-400 font-mono"> / {activeCount}</span> tickets
          </div>
          <div>
            <span className="font-mono font-semibold text-slate-900">{checkedInSeats}</span>
            <span className="text-slate-400 font-mono"> / {totalSeats}</span> seats
          </div>
        </div>
      </div>

      {/* Scanner / Entry card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 max-w-2xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleCheckIn();
          }}
          className="space-y-4"
        >
          <label htmlFor="ticket-input" className="block font-display text-base font-semibold text-slate-900">
            Enter Ticket ID to mark attendance
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="ticket-input"
              type="text"
              value={ticketId}
              onChange={(e) => setTicketId(e.target.value.toUpperCase())}
              placeholder="e.g. TKT-1001"
              className="flex-1 h-12 px-4 text-base font-mono uppercase bg-white border border-slate-200 rounded-lg focus:border-blue-600"
            />
            <button
              type="submit"
              disabled={submitting || !ticketId.trim()}
              className="inline-flex items-center justify-center gap-2 h-12 px-6 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <ScanLine className="w-4 h-4" />
              {submitting ? 'Verifying…' : 'Check In Ticket'}
            </button>
          </div>
          <p className="text-xs text-slate-500">
            Each ticket can be checked in strictly once. Re-scanning an already used Ticket ID will be blocked.
          </p>
        </form>

        {lastResult && (
          <div
            role="alert"
            className={`mt-5 p-4 rounded-lg border flex items-start gap-3 text-sm ${
              lastResult.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            {lastResult.ok ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <div className="font-semibold">
                {lastResult.ok
                  ? 'Attendance recorded'
                  : lastResult.code === 'already_checked_in'
                    ? 'Duplicate check-in blocked'
                    : 'Check-in denied'}
              </div>
              <p>{lastResult.message}</p>
              {lastResult.registration && (
                <div className="text-xs pt-1 opacity-90">
                  {lastResult.registration.eventTitle} ({lastResult.registration.eventId}) ·{' '}
                  {lastResult.registration.members.map((m) => m.name).join(', ')}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Live ticket queue */}
      <div className="space-y-3">
        <h2 className="font-display text-base font-semibold text-slate-900">Active Tickets</h2>
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Ticket ID</th>
                <th className="py-3 px-4">Event</th>
                <th className="py-3 px-4">Participants</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Checked In</th>
                <th className="py-3 px-4 text-right">Quick Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {confirmedTickets.map((reg) => {
                const isChecked = reg.checkedInAt !== null;
                return (
                  <tr key={reg.ticketId} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {reg.ticketId}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{reg.eventTitle}</div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {formatShortDay(reg.eventDate)} · <span className="font-mono">{formatTimeRange(reg.startTime, reg.endTime)}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate">
                      {reg.members.map((m) => m.name).join(', ')}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      <span className={isChecked ? 'text-emerald-700' : 'text-slate-600'}>
                        {isChecked ? 'Checked in' : 'Waiting'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTime(reg.checkedInAt)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleCheckIn(reg.ticketId)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                          isChecked
                            ? 'text-slate-600 border border-slate-200 hover:bg-slate-100'
                            : 'text-white bg-blue-700 hover:bg-blue-800'
                        }`}
                      >
                        {isChecked ? 'Test Re-scan' : 'Check In'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
