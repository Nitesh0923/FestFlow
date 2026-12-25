import { useState } from 'react';
import { ArrowRight, Send } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { formatShortDay, formatTimeRange } from '../lib/format.ts';
import type { ClashFreeSuggestion, FestBotResponse, User } from '../types.ts';

interface FestBotViewProps {
  currentUser: User;
  onOpenEvent: (eventId: string) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestions?: ClashFreeSuggestion[];
  error?: boolean;
}

const STARTER_PROMPTS = [
  'Which technical events on 13 Feb still have seats?',
  'Suggest 2–3 events that do not clash with my registrations.',
  'Is Cloud 101 Workshop (EV11) still open?',
  'Which events are free to enter?',
];

export function FestBotView({ currentUser, onOpenEvent }: FestBotViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hi ${currentUser.name.split(' ')[0]} — ask me about live seat counts, event schedules, team sizes, or events that fit cleanly around your current tickets.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  async function sendQuestion(question: string) {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await apiFetch<FestBotResponse>('/api/ai/festbot', {
        method: 'POST',
        body: JSON.stringify({ question: trimmed }),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          suggestions: res.suggestions,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : 'FestBot could not answer right now.',
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">FestBot</h1>
        <p className="text-sm text-slate-500 mt-0.5 max-w-xl">
          Ask about live seat counts, schedules, or clash-free events based on your tickets.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Conversation column */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[520px]">
          <div className="flex-1 p-6 space-y-5 overflow-y-auto max-h-[520px]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div className="text-xs text-slate-400 mb-1">
                  {msg.role === 'user' ? currentUser.name.split(' ')[0] : 'FestBot'}
                </div>
                <div
                  className={`max-w-[85%] px-4 py-3 rounded-xl text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-slate-900 text-white'
                      : msg.error
                        ? 'bg-red-50 border border-red-200 text-red-800'
                        : 'bg-slate-50 border border-slate-200 text-slate-800'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="mt-3 w-full max-w-[90%] space-y-2">
                    <div className="text-xs font-medium text-slate-500">
                      Clash-free events you can register for now
                    </div>
                    <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 bg-white overflow-hidden">
                      {msg.suggestions.map((s) => (
                        <button
                          key={s.eventId}
                          type="button"
                          onClick={() => onOpenEvent(s.eventId)}
                          className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-slate-50 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 truncate">
                              <span className="font-mono text-xs text-slate-500 mr-2">{s.eventId}</span>
                              {s.title}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                              {formatShortDay(s.date)} · <span className="font-mono">{formatTimeRange(s.startTime, s.endTime)}</span> · {s.venue} · {s.seatsLeft} seats left
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 shrink-0 whitespace-nowrap">
                            Open <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex flex-col items-start">
                <div className="text-xs text-slate-400 mb-1">FestBot</div>
                <div className="px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-500">
                  Checking live seat counts and your schedule…
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(input);
            }}
            className="p-4 border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about available seats, times, or clash-free picks…"
              className="flex-1 h-10 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-2 h-10 px-4 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              Ask
            </button>
          </form>
        </div>

        {/* Suggested prompts sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="font-display text-sm font-semibold text-slate-900 mb-3">Quick questions</h2>
            <div className="flex flex-col gap-2">
              {STARTER_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={loading}
                  onClick={() => void sendQuestion(q)}
                  className="text-left text-sm px-3.5 py-2.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-slate-500 px-1 leading-relaxed">
            FestBot queries live server data on every message, so cancellations and new registrations appear immediately.
          </p>
        </div>
      </div>
    </div>
  );
}
