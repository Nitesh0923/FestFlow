import { GoogleGenAI } from '@google/genai';
import type { AiWriterResult, ClashFreeSuggestion, EventWithStats, RegistrationView, User } from '../src/types.ts';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export async function generateEventCopy(params: {
  title: string;
  category: string;
  bullets: string;
  date?: string;
  venue?: string;
}): Promise<AiWriterResult> {
  const ai = getClient();
  const prompt = [
    `Event title: ${params.title || 'Campus Fest Event'}`,
    `Category: ${params.category || 'Technical'}`,
    params.date ? `Date: ${params.date}` : '',
    params.venue ? `Venue: ${params.venue}` : '',
    `Organiser bullet points:\n${params.bullets}`,
    '',
    'Write a crisp, student-friendly event description (2–3 concise sentences, under 70 words) and a punchy social-media post (under 240 characters, no hashtags spam, at most 2 relevant tags). Return strictly JSON.',
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction:
      'You write clear, accurate, energetic campus festival event copy grounded strictly in the facts provided by the organiser. Never invent prizes, sponsors, or unmentioned details.',
    store: false,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          description: { type: 'string', description: 'Concise 2-3 sentence event description.' },
          socialPost: { type: 'string', description: 'Short promotional social-media post under 240 characters.' },
        },
        required: ['description', 'socialPost'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('The AI writer returned an empty response. Please try again.');
  }
  const parsed = JSON.parse(text) as AiWriterResult;
  return {
    description: parsed.description?.trim() ?? '',
    socialPost: parsed.socialPost?.trim() ?? '',
  };
}

export async function askFestBot(params: {
  question: string;
  user: User;
  events: EventWithStats[];
  userRegistrations: RegistrationView[];
  clashFreeSuggestions: ClashFreeSuggestion[];
}): Promise<{ answer: string; suggestions: ClashFreeSuggestion[] }> {
  const ai = getClient();

  const liveEventsContext = params.events.map((e) => ({
    id: e.id,
    title: e.title,
    category: e.category,
    date: e.date,
    time: `${e.startTime}-${e.endTime}`,
    venue: e.venue,
    capacity: e.capacity,
    seatsBooked: e.seatsBooked,
    seatsLeft: e.seatsLeft,
    teamSize: e.minTeamSize === e.maxTeamSize ? String(e.minTeamSize) : `${e.minTeamSize}-${e.maxTeamSize}`,
    feeINR: e.fee,
  }));

  const myActiveTickets = params.userRegistrations
    .filter((r) => r.status === 'confirmed')
    .map((r) => ({
      ticketId: r.ticketId,
      eventId: r.eventId,
      title: r.eventTitle,
      date: r.eventDate,
      time: `${r.startTime}-${r.endTime}`,
    }));

  const contextPayload = JSON.stringify(
    {
      participant: { id: params.user.id, name: params.user.name },
      liveEvents: liveEventsContext,
      participantActiveRegistrations: myActiveTickets,
      verifiedClashFreeCandidates: params.clashFreeSuggestions,
    },
    null,
    2,
  );

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `Live FestFlow database snapshot:\n${contextPayload}\n\nParticipant question: ${params.question}`,
    system_instruction:
      'You are FestBot, the campus fest schedule assistant. Answer strictly from the live FestFlow database snapshot provided in the prompt. Always quote exact live seat counts (seatsLeft / capacity), dates, and times. Never fabricate events or seat numbers. Keep replies concise, scannable, and friendly in plain prose (no markdown tables). If the participant asks for recommendations or clashes, reference the verifiedClashFreeCandidates list.',
    store: false,
    generation_config: { thinking_level: 'low' },
  });

  const answer = interaction.output_text?.trim();
  if (!answer) {
    throw new Error('FestBot returned an empty response. Please try again.');
  }

  return {
    answer,
    suggestions: params.clashFreeSuggestions,
  };
}
