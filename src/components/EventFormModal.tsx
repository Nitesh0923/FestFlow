import { useState } from 'react';
import { X } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { AiWriterResult, EventCategory, EventWithStats } from '../types.ts';

interface EventFormModalProps {
  initialEvent: EventWithStats | null;
  onClose: () => void;
  onSaved: (event: EventWithStats) => void;
}

const CATEGORIES: EventCategory[] = ['Technical', 'Cultural', 'Workshop', 'Sports', 'Gaming'];

export function EventFormModal({ initialEvent, onClose, onSaved }: EventFormModalProps) {
  const isEditing = Boolean(initialEvent);
  const [title, setTitle] = useState(initialEvent?.title ?? '');
  const [category, setCategory] = useState<EventCategory>(initialEvent?.category ?? 'Technical');
  const [date, setDate] = useState(initialEvent?.date ?? '2027-02-13');
  const [startTime, setStartTime] = useState(initialEvent?.startTime ?? '15:00');
  const [endTime, setEndTime] = useState(initialEvent?.endTime ?? '17:00');
  const [venue, setVenue] = useState(initialEvent?.venue ?? '');
  const [capacity, setCapacity] = useState(String(initialEvent?.capacity ?? 30));
  const [minTeamSize, setMinTeamSize] = useState(String(initialEvent?.minTeamSize ?? 1));
  const [maxTeamSize, setMaxTeamSize] = useState(String(initialEvent?.maxTeamSize ?? 1));
  const [fee, setFee] = useState(String(initialEvent?.fee ?? 0));
  const [description, setDescription] = useState(initialEvent?.description ?? '');
  const [socialPost, setSocialPost] = useState(initialEvent?.socialPost ?? '');

  const [bullets, setBullets] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleGenerateCopy() {
    setAiError(null);
    if (bullets.trim().length < 10) {
      setAiError('Enter 3–4 short bullet points describing what happens, who can join, and key highlights.');
      return;
    }
    setGenerating(true);
    try {
      const result = await apiFetch<AiWriterResult>('/api/ai/event-writer', {
        method: 'POST',
        body: JSON.stringify({ title, category, date, venue, bullets }),
      });
      setDescription(result.description);
      setSocialPost(result.socialPost);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not generate event copy.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        title,
        category,
        date,
        startTime,
        endTime,
        venue,
        capacity: Number(capacity),
        minTeamSize: Number(minTeamSize),
        maxTeamSize: Number(maxTeamSize),
        fee: Number(fee),
        description,
        socialPost: socialPost.trim() || undefined,
      };
      const res = await apiFetch<{ event: EventWithStats }>(
        isEditing ? `/api/events/${initialEvent!.id}` : '/api/events',
        {
          method: isEditing ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        },
      );
      onSaved(res.event);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save event.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/45 flex items-center justify-center p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-modal-title"
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl overflow-hidden my-8"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="event-modal-title" className="font-display text-lg font-bold text-slate-900">
              {isEditing ? `Edit Event (${initialEvent!.id})` : 'Create New Event'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes appear in the participant catalogue right away.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 text-slate-400 hover:text-slate-900 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {formError && (
            <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800" role="alert">
              {formError}
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Event title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. AI Builders Jam"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as EventCategory)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:border-blue-600"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start time</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">End time</label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Venue</label>
              <input
                type="text"
                required
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g. Innovation Lab 2"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:border-blue-600"
              />
            </div>
            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Seats</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  className="w-full h-10 px-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Min</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={minTeamSize}
                  onChange={(e) => setMinTeamSize(e.target.value)}
                  className="w-full h-10 px-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Max</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={maxTeamSize}
                  onChange={(e) => setMaxTeamSize(e.target.value)}
                  className="w-full h-10 px-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Fee (₹)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                  className="w-full h-10 px-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* AI Event Content Writer */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">AI Event Writer</h3>
                <p className="text-xs text-slate-500">
                  Enter 3–4 bullet points to draft an editable description and social-media post.
                </p>
              </div>
              <button
                type="button"
                disabled={generating}
                onClick={() => void handleGenerateCopy()}
                className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {generating ? 'Drafting…' : 'Generate Copy'}
              </button>
            </div>
            <textarea
              rows={3}
              value={bullets}
              onChange={(e) => setBullets(e.target.value)}
              placeholder={'- Build a working mini-app in 2 hours\n- Open to all departments, beginners welcome\n- Bring your own laptop and charger'}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:border-blue-600"
            />
            {aiError && <p className="text-xs text-red-700">{aiError}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Event description (editable)
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write or generate a crisp description for participants…"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Social-media post (optional, editable)
            </label>
            <textarea
              rows={2}
              value={socialPost}
              onChange={(e) => setSocialPost(e.target.value)}
              placeholder="Short promo line for campus channels…"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:border-blue-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {saving ? 'Saving…' : isEditing ? 'Save Changes' : 'Publish Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
