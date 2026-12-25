import { useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import { FEST_CATEGORIES, FEST_DAYS, formatFee, formatShortDay, formatTeamRange, formatTimeRange } from '../lib/format.ts';
import { getCategoryImage } from '../lib/images.ts';
import type { EventWithStats } from '../types.ts';

interface CatalogueViewProps {
  events: EventWithStats[];
  loading: boolean;
  registeredEventIds: Set<string>;
  onOpenEvent: (eventId: string) => void;
}

export function CatalogueView({ events, loading, registeredEventIds, onOpenEvent }: CatalogueViewProps) {
  const [search, setSearch] = useState('');
  const [day, setDay] = useState('all');
  const [category, setCategory] = useState<string>('All');
  const [availableOnly, setAvailableOnly] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (day !== 'all' && ev.date !== day) return false;
      if (category !== 'All' && ev.category !== category) return false;
      if (availableOnly && ev.seatsLeft <= 0) return false;
      if (q) {
        const hay = `${ev.id} ${ev.title} ${ev.venue} ${ev.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, search, day, category, availableOnly]);

  const totalOpenSeats = events.reduce((s, e) => s + e.seatsLeft, 0);

  return (
    <div className="space-y-7">
      {/* Simple header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Events
          </h1>
          <p className="text-sm text-slate-500 mt-0.5 tabular-nums">
            {events.length} events · {totalOpenSeats} seats open · 12–14 Feb 2027
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none whitespace-nowrap">
          <input
            type="checkbox"
            checked={availableOnly}
            onChange={(e) => setAvailableOnly(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
          />
          <span>Available only</span>
        </label>
      </div>

      {/* Minimal filter toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events or venues…"
            className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-slate-900 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100">
            {FEST_DAYS.map((d) => (
              <button
                key={d.value}
                type="button"
                onClick={() => setDay(d.value)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  day === d.value
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-8 px-2.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:border-slate-900"
          >
            {FEST_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? 'All categories' : cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Clean modern card grid */}
      {loading && events.length === 0 ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-[290px] rounded-xl border border-slate-200/80 bg-white animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-slate-200/80 rounded-xl bg-white p-12 text-center">
          <h2 className="font-display text-base font-semibold text-slate-900">No matching events</h2>
          <p className="text-sm text-slate-500 mt-1 mb-4">Clear your filters to see the full 3-day schedule.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setDay('all');
              setCategory('All');
              setAvailableOnly(false);
            }}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((ev) => {
            const pct = ev.capacity > 0 ? Math.min(100, Math.round((ev.seatsBooked / ev.capacity) * 100)) : 0;
            const isRegistered = registeredEventIds.has(ev.id);
            const isAlmostFull = !ev.isFull && ev.seatsLeft <= 5;

            return (
              <article
                key={ev.id}
                onClick={() => onOpenEvent(ev.id)}
                className="group flex flex-col bg-white border border-slate-200/80 rounded-xl overflow-hidden hover:border-slate-300 transition-colors cursor-pointer"
              >
                <div className="relative aspect-[16/9] overflow-hidden bg-slate-100">
                  <img
                    src={getCategoryImage(ev.category)}
                    alt={`${ev.category} venue for ${ev.title}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>

                <div className="flex-1 flex flex-col p-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1 tabular-nums">
                    <span>
                      <span className="font-mono text-slate-700">{ev.id}</span> · {ev.category}
                    </span>
                    <span
                      className={`font-medium ${
                        isRegistered
                          ? 'text-blue-700'
                          : ev.isFull
                            ? 'text-red-600'
                            : isAlmostFull
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                      }`}
                    >
                      {isRegistered ? 'Registered' : ev.isFull ? 'Full' : `${ev.seatsLeft} left`}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-display text-base font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                      {ev.title}
                    </h2>
                    <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-blue-700 shrink-0 mt-0.5 transition-colors" />
                  </div>

                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {formatShortDay(ev.date)} · <span className="font-mono">{formatTimeRange(ev.startTime, ev.endTime)}</span> · {ev.venue}
                  </p>

                  <div className="mt-auto pt-4">
                    <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden mb-2.5">
                      <div
                        className={`h-full rounded-full ${
                          ev.isFull ? 'bg-red-500' : isAlmostFull ? 'bg-amber-500' : 'bg-slate-900'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                      <span>{formatTeamRange(ev.minTeamSize, ev.maxTeamSize)} · {formatFee(ev.fee)}</span>
                      <span className="font-mono">{ev.seatsBooked}/{ev.capacity}</span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
