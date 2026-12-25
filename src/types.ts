export type UserRole = 'participant' | 'organiser';

export type EventCategory = 'Technical' | 'Cultural' | 'Workshop' | 'Sports' | 'Gaming';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  year: string;
}

export interface EventItem {
  id: string;
  title: string;
  category: EventCategory;
  date: string; // YYYY-MM-DD (2027-02-12 .. 2027-02-14)
  startTime: string; // HH:mm (24h)
  endTime: string; // HH:mm (24h)
  venue: string;
  capacity: number; // total seats (participants)
  minTeamSize: number;
  maxTeamSize: number;
  fee: number; // INR
  description: string;
  socialPost?: string;
}

export interface EventWithStats extends EventItem {
  seatsBooked: number;
  seatsLeft: number;
  activeRegistrations: number;
  checkedInSeats: number;
  isFull: boolean;
}

export type RegistrationStatus = 'confirmed' | 'cancelled';

export interface Registration {
  ticketId: string;
  eventId: string;
  registeredBy: string; // participant user id
  memberIds: string[]; // includes leader + teammates
  status: RegistrationStatus;
  createdAt: string;
  checkedInAt: string | null;
  checkedInBy: string | null;
}

export interface RegistrationView extends Registration {
  eventTitle: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  venue: string;
  category: EventCategory;
  fee: number;
  members: Array<{ id: string; name: string; email: string; department: string }>;
}

export interface AuthSession {
  token: string;
  user: User;
}

export interface OrganiserOverview {
  totals: {
    totalEvents: number;
    totalCapacity: number;
    totalBookedSeats: number;
    totalActiveRegistrations: number;
    totalCheckedInTickets: number;
    totalCheckedInSeats: number;
    totalRevenue: number;
  };
  events: EventWithStats[];
  registrations: RegistrationView[];
}

export interface CheckInResult {
  ok: boolean;
  message: string;
  code: 'checked_in' | 'already_checked_in' | 'not_found' | 'cancelled';
  registration?: RegistrationView;
  attendance: {
    checkedInTickets: number;
    activeTickets: number;
    checkedInSeats: number;
    totalBookedSeats: number;
  };
}

export interface AiWriterResult {
  description: string;
  socialPost: string;
}

export interface ClashFreeSuggestion {
  eventId: string;
  title: string;
  category: EventCategory;
  date: string;
  startTime: string;
  endTime: string;
  venue: string;
  seatsLeft: number;
  reason: string;
}

export interface FestBotResponse {
  answer: string;
  suggestions: ClashFreeSuggestion[];
}
