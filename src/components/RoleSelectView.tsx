import { useMemo, useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { HERO_IMAGE } from '../lib/images.ts';
import type { User, UserRole } from '../types.ts';

interface RoleSelectViewProps {
  users: User[];
  loading: boolean;
  onLogin: (identifier: string) => Promise<void>;
  onRegister: (input: {
    name: string;
    email: string;
    department: string;
    year: string;
  }) => Promise<void>;
  error: string | null;
  onClearError: () => void;
}

const DEPARTMENTS = ['CSE', 'IT', 'ECE', 'AI & DS', 'Design', 'Mechanical', 'Civil', 'BBA'];
const YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];

export function RoleSelectView({
  users,
  loading,
  onLogin,
  onRegister,
  error,
  onClearError,
}: RoleSelectViewProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [rosterTab, setRosterTab] = useState<UserRole>('participant');
  const [identifier, setIdentifier] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Create account form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('CSE');
  const [year, setYear] = useState('2nd Year');

  const participantCount = users.filter((u) => u.role === 'participant').length;
  const organiserCount = users.filter((u) => u.role === 'organiser').length;

  const rosterList = useMemo(
    () => users.filter((u) => u.role === rosterTab),
    [users, rosterTab],
  );

  // Real-time duplicate check against live roster
  const duplicateEmailMatch = useMemo(() => {
    const clean = email.trim().toLowerCase();
    if (!clean) return null;
    return users.find((u) => u.email.toLowerCase() === clean) ?? null;
  }, [users, email]);

  const duplicatePersonMatch = useMemo(() => {
    const cleanName = name.trim().replace(/\s+/g, ' ').toLowerCase();
    if (cleanName.length < 3) return null;
    return (
      users.find(
        (u) =>
          u.name.trim().replace(/\s+/g, ' ').toLowerCase() === cleanName &&
          u.department.trim().toLowerCase() === department.trim().toLowerCase(),
      ) ?? null
    );
  }, [users, name, department]);

  const displayError = localError ?? error;

  function switchMode(next: 'signin' | 'signup') {
    setMode(next);
    setLocalError(null);
    onClearError();
  }

  async function handleQuickPick(userId: string) {
    setLocalError(null);
    onClearError();
    setBusyId(userId);
    try {
      await onLogin(userId);
    } finally {
      setBusyId(null);
    }
  }

  async function handleIdentifierLogin(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    onClearError();
    if (!identifier.trim()) {
      setLocalError('Enter your email address or user ID.');
      return;
    }
    setSubmitting(true);
    try {
      await onLogin(identifier.trim());
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    onClearError();

    if (name.trim().length < 2) {
      setLocalError('Enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setLocalError('Enter a valid email address.');
      return;
    }
    if (duplicateEmailMatch) {
      setLocalError(`An account with this email already exists (${duplicateEmailMatch.id}). Switch to Sign in.`);
      return;
    }
    if (duplicatePersonMatch) {
      setLocalError(`${duplicatePersonMatch.name} in ${duplicatePersonMatch.department} already has an account (${duplicatePersonMatch.id}).`);
      return;
    }

    setSubmitting(true);
    try {
      await onRegister({
        name: name.trim(),
        email: email.trim(),
        department,
        year,
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col lg:flex-row bg-white">
      {/* Left hero panel — strictly fixed height on desktop so toggling never shifts it */}
      <div className="relative h-64 lg:h-full lg:w-[54%] shrink-0 overflow-hidden bg-slate-900">
        <img
          src={HERO_IMAGE}
          alt="Campus courtyard during FestFlow college festival"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-slate-950/20" />
        <div className="relative h-full flex flex-col justify-between p-6 lg:p-12 text-white">
          <div className="flex items-center justify-between">
            <span className="font-display text-xl font-bold tracking-tight">FestFlow</span>
            <span className="font-mono text-xs text-white/80 tabular-nums">12–14 Feb 2027</span>
          </div>

          <div className="max-w-md hidden sm:block">
            <h1 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight leading-[1.12] text-white">
              One place for campus fest events and check-in.
            </h1>
            <p className="text-sm text-white/80 mt-3 leading-relaxed">
              Live seat counts, automatic clash checks, team registration, and single-scan entry.
            </p>
          </div>
        </div>
      </div>

      {/* Right auth panel — fixed layout rhythm, zero vertical jump on tab toggle */}
      <div className="flex-1 flex flex-col justify-center bg-white px-6 py-8 sm:px-12 lg:px-14 lg:overflow-y-auto">
        <div className="w-full max-w-sm mx-auto flex flex-col">
          {/* Header */}
          <div className="mb-6">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
              {mode === 'signin' ? 'Sign in to FestFlow' : 'Create participant account'}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {mode === 'signin'
                ? 'Use your campus email, ID, or pick a profile below.'
                : 'Each email and student profile can only be registered once.'}
            </p>
          </div>

          {/* Primary mode switch */}
          <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 mb-5" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              onClick={() => switchMode('signin')}
              className={`py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'signin'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => switchMode('signup')}
              className={`py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create account
            </button>
          </div>

          {/* Reserved slot so errors never look jarring */}
          {displayError && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200/80 text-xs text-red-700 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{displayError}</span>
            </div>
          )}

          {/* Fixed-height body container so both modes share the exact same footprint */}
          <div className="min-h-[390px]">
            {mode === 'signin' ? (
              <div className="space-y-5">
                <form onSubmit={handleIdentifierLogin} className="space-y-3">
                  <div>
                    <label htmlFor="login-identifier" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Email or user ID
                    </label>
                    <input
                      id="login-identifier"
                      type="text"
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        if (localError) setLocalError(null);
                      }}
                      placeholder="riya.sharma@campusfest.edu or P001"
                      autoComplete="username"
                      className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-blue-600 transition-colors"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || busyId !== null}
                    className="w-full h-10 inline-flex items-center justify-center gap-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
                  >
                    <span>{submitting ? 'Signing in…' : 'Continue'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>

                {/* Divider */}
                <div className="flex items-center gap-3 text-xs text-slate-400">
                  <div className="h-px flex-1 bg-slate-200" />
                  <span>Or choose a demo profile</span>
                  <div className="h-px flex-1 bg-slate-200" />
                </div>

                {/* Role switcher + locked-height roster */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-4 border-b border-slate-200 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => setRosterTab('participant')}
                      className={`pb-2 border-b-2 transition-colors whitespace-nowrap ${
                        rosterTab === 'participant'
                          ? 'border-slate-900 text-slate-900'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Participants ({participantCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setRosterTab('organiser')}
                      className={`pb-2 border-b-2 transition-colors whitespace-nowrap ${
                        rosterTab === 'organiser'
                          ? 'border-slate-900 text-slate-900'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Organisers ({organiserCount})
                    </button>
                  </div>

                  {/* Fixed height box eliminates ALL hero resize/jump when toggling roles */}
                  <div className="h-[212px] overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100 bg-white">
                    {loading && users.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-slate-500">
                        Loading roster…
                      </div>
                    ) : (
                      rosterList.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          disabled={busyId !== null || submitting}
                          onClick={() => void handleQuickPick(u.id)}
                          className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 transition-colors disabled:opacity-60"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 truncate">{u.name}</div>
                            <div className="text-xs text-slate-500 truncate">
                              <span className="font-mono">{u.id}</span> · {u.department}
                            </div>
                          </div>
                          <span className="text-xs font-medium text-blue-700 shrink-0 whitespace-nowrap">
                            {busyId === u.id ? 'Opening…' : 'Sign in'}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Full name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Priya Menon"
                    className={`w-full h-10 px-3 text-sm bg-white border rounded-lg text-slate-900 placeholder:text-slate-400 transition-colors ${
                      duplicatePersonMatch ? 'border-red-400 focus:border-red-600' : 'border-slate-200 focus:border-blue-600'
                    }`}
                  />
                  {duplicatePersonMatch && (
                    <p className="text-xs text-red-600 mt-1">
                      Already registered in {duplicatePersonMatch.department} ({duplicatePersonMatch.id}).
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Campus email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="priya.menon@campusfest.edu"
                    className={`w-full h-10 px-3 text-sm bg-white border rounded-lg text-slate-900 placeholder:text-slate-400 transition-colors ${
                      duplicateEmailMatch ? 'border-red-400 focus:border-red-600' : 'border-slate-200 focus:border-blue-600'
                    }`}
                  />
                  {duplicateEmailMatch ? (
                    <p className="text-xs text-red-600 mt-1">
                      Email already exists ({duplicateEmailMatch.name} · {duplicateEmailMatch.id}).
                    </p>
                  ) : email.includes('@') && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? (
                    <p className="text-xs text-emerald-700 mt-1 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Email is available
                    </p>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-dept" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Department
                    </label>
                    <select
                      id="reg-dept"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:border-blue-600"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="reg-year" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Year
                    </label>
                    <select
                      id="reg-year"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:border-blue-600"
                    >
                      {YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || Boolean(duplicateEmailMatch) || Boolean(duplicatePersonMatch)}
                  className="w-full h-10 mt-1 inline-flex items-center justify-center gap-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Creating account…' : 'Create Participant Account'}
                </button>

                <p className="text-xs text-slate-500 leading-relaxed pt-1">
                  Duplicate emails and duplicate name + department entries are blocked automatically so every participant has one unique ID.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
