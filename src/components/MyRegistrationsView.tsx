import { useState } from 'react';
import { formatDay, formatFee, formatTimeRange } from '../lib/format.ts';
import type { RegistrationView } from '../types.ts';

interface MyRegistrationsViewProps {
  registrations: RegistrationView[];
  onCancel: (ticketId: string) => Promise<void>;
  onBrowseCatalogue: () => void;
  onOpenEvent: (eventId: string) => void;
}

export function MyRegistrationsView({
  registrations,
  onCancel,
  onBrowseCatalogue,
  onOpenEvent,
}: MyRegistrationsViewProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const activeCount = registrations.filter((r) => r.status === 'confirmed').length;
  const checkedInCount = registrations.filter((r) => r.status === 'confirmed' && r.checkedInAt).length;

  async function handleConfirmCancel(ticketId: string) {
    setBusyId(ticketId);
    setMessage(null);
    try {
      await onCancel(ticketId);
      setMessage({ type: 'ok', text: `Cancelled ${ticketId}. Seats have been freed immediately.` });
      setConfirmingId(null);
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Could not cancel ticket.' });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">My Tickets</h1>
          <p className="text-sm text-slate-500 mt-0.5">Active registrations and attendance status</p>
        </div>
        <div className="flex items-center gap-6 text-sm text-slate-600 tabular-nums">
          <div>
            <span className="font-mono font-semibold text-slate-900">{activeCount}</span> active
          </div>
          <div>
            <span className="font-mono font-semibold text-emerald-700">{checkedInCount}</span> checked in
          </div>
        </div>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-lg border text-sm ${
            message.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
          role="status"
        >
          {message.text}
        </div>
      )}

      {registrations.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900">No registrations yet</h2>
          <p className="text-sm text-slate-600 mt-1 mb-5">
            Browse the event catalogue to reserve your solo or team spots.
          </p>
          <button
            type="button"
            onClick={onBrowseCatalogue}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
          >
            Browse Events
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
          {registrations.map((reg) => {
            const isCancelled = reg.status === 'cancelled';
            const isCheckedIn = reg.checkedInAt !== null;
            return (
              <div
                key={reg.ticketId}
                className={`p-5 lg:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  isCancelled ? 'bg-slate-50/60' : ''
                }`}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-900">{reg.ticketId}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{reg.eventId}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-medium ${
                        isCancelled
                          ? 'text-slate-500'
                          : isCheckedIn
                            ? 'text-emerald-700'
                            : 'text-blue-700'
                      }`}
                    >
                      {isCancelled ? 'Cancelled' : isCheckedIn ? 'Checked in' : 'Confirmed'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatFee(reg.fee)}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenEvent(reg.eventId)}
                    className="font-display text-lg font-semibold text-slate-900 hover:text-blue-700 transition-colors text-left"
                  >
                    {reg.eventTitle}
                  </button>

                  <div className="text-sm text-slate-600 tabular-nums">
                    {formatDay(reg.eventDate)} · <span className="font-mono">{formatTimeRange(reg.startTime, reg.endTime)}</span> · {reg.venue}
                  </div>

                  <div className="text-xs text-slate-500 pt-1">
                    {reg.memberIds.length === 1 ? 'Solo entry' : `Team (${reg.memberIds.length} seats)`}:{' '}
                    <span className="text-slate-700">
                      {reg.members.map((m) => `${m.name} (${m.id})`).join(', ')}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!isCancelled && !isCheckedIn && (
                    confirmingId === reg.ticketId ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === reg.ticketId}
                          onClick={() => handleConfirmCancel(reg.ticketId)}
                          className="px-3.5 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                        >
                          {busyId === reg.ticketId ? 'Cancelling…' : 'Confirm Cancel'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingId(null)}
                          className="px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                        >
                          Keep
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmingId(reg.ticketId)}
                        className="px-3.5 py-2 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        Cancel Ticket
                      </button>
                    )
                  )}
                  {isCheckedIn && (
                    <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">
                      Attendance marked
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
