import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  Check,
  Clock,
  Compass,
  Loader2,
  MapPin,
  Printer,
  RotateCcw,
  Route,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import type {
  BudgetBreakdown,
  BudgetTier,
  ChecklistItem,
  CurrencyCode,
  ItineraryDay,
  TravelDocument,
  Trip,
  TripPlannerDraft,
  VehicleMode,
} from '../types';
import { formatCurrency, getTodayIso } from '../lib/dateUtils';
import { createTrip } from '../lib/db';
import { apiUrl } from '../lib/api';
import {
  getChecklistCategoryTextColor,
  getDayPalette,
  getStopStyle,
} from '../lib/itineraryTheme';
import { StopCategoryIcon } from './StopCategoryIcon';

interface TripPlannerViewProps {
  uid: string;
  initialDraft?: Partial<TripPlannerDraft>;
  documents: TravelDocument[];
  onSaved: (tripId: string) => void;
}

interface GeneratedPlan {
  title: string;
  summary: string;
  totalDistance: string;
  estimatedDuration: string;
  estimatedBudget: number;
  budgetBreakdown: BudgetBreakdown;
  itineraryDays: ItineraryDay[];
  checklist: ChecklistItem[];
  safetyTips: string[];
}

const VEHICLES: VehicleMode[] = ['EV', 'Hybrid', 'Petrol/Diesel', 'Motorcycle', 'Transit/Flight'];
const BUDGET_TIERS: BudgetTier[] = ['Budget', 'Moderate', 'Comfort', 'Luxury'];
const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD'];

const INITIAL_STATUS = 'Analyzing route, distances & vehicle timing...';

const QUICK_IDEAS: Array<{
  label: string;
  subtitle: string;
  gradient: string;
  draft: Partial<TripPlannerDraft>;
}> = [
  {
    label: 'Mysuru → Coorg',
    subtitle: '2 days · Coffee estates & hills',
    gradient: 'from-emerald-600 to-teal-700',
    draft: {
      origin: 'Mysuru',
      destination: 'Coorg',
      days: 2,
      travelers: 2,
      vehicleMode: 'Petrol/Diesel',
      budgetTier: 'Moderate',
      currency: 'INR',
      interests: 'Waterfalls, coffee plantations, Abbey Falls, local Coorgi food',
    },
  },
  {
    label: 'Bengaluru → Goa',
    subtitle: '4 days · Coastal highway escape',
    gradient: 'from-sky-600 to-blue-700',
    draft: {
      origin: 'Bengaluru',
      destination: 'Goa',
      days: 4,
      travelers: 4,
      vehicleMode: 'EV',
      budgetTier: 'Comfort',
      currency: 'INR',
      interests: 'Fast EV chargers, scenic viewpoints, beaches, coastal seafood',
    },
  },
  {
    label: 'Ooty → Gokarna',
    subtitle: '3 days · Mist mountains to sea',
    gradient: 'from-amber-500 to-orange-600',
    draft: {
      origin: 'Ooty',
      destination: 'Gokarna',
      days: 3,
      travelers: 2,
      vehicleMode: 'Motorcycle',
      budgetTier: 'Budget',
      currency: 'INR',
      interests: 'Mountain passes, sunset beaches, viewpoints, clean stays',
    },
  },
];

export function TripPlannerView({ uid, initialDraft, documents, onSaved }: TripPlannerViewProps) {
  const [draft, setDraft] = useState<TripPlannerDraft>({
    origin: initialDraft?.origin || '',
    destination: initialDraft?.destination || '',
    startDate: initialDraft?.startDate || getTodayIso(),
    days: initialDraft?.days || 3,
    travelers: initialDraft?.travelers || 2,
    vehicleMode: initialDraft?.vehicleMode || 'EV',
    budgetTier: initialDraft?.budgetTier || 'Moderate',
    currency: initialDraft?.currency || 'INR',
    interests: initialDraft?.interests || '',
    notes: initialDraft?.notes || '',
  });

  const [generating, setGenerating] = useState(false);
  const [streamMessage, setStreamMessage] = useState(INITIAL_STATUS);
  const [streamProgress, setStreamProgress] = useState(12);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<GeneratedPlan | null>(null);
  const [activeDayFilter, setActiveDayFilter] = useState<'all' | number>('all');

  useEffect(() => {
    if (!initialDraft) return;
    setDraft((prev) => ({
      ...prev,
      origin: initialDraft.origin ?? prev.origin,
      destination: initialDraft.destination ?? prev.destination,
      days: initialDraft.days ?? prev.days,
      travelers: initialDraft.travelers ?? prev.travelers,
      vehicleMode: initialDraft.vehicleMode ?? prev.vehicleMode,
      budgetTier: initialDraft.budgetTier ?? prev.budgetTier,
      currency: initialDraft.currency ?? prev.currency,
      interests: initialDraft.interests ?? prev.interests,
      notes: initialDraft.notes ?? prev.notes,
    }));
  }, [initialDraft]);

  useEffect(() => {
    if (!generating) {
      setElapsedSec(0);
      return;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 100) / 10);
    }, 200);
    return () => window.clearInterval(timer);
  }, [generating]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.origin.trim() || !draft.destination.trim()) {
      setError('Please enter both an origin and destination.');
      return;
    }

    setError(null);
    setGenerating(true);
    setStreamMessage(INITIAL_STATUS);
    setStreamProgress(12);
    setActiveDayFilter('all');
    try {
      const response = await fetch(apiUrl('/api/trips/plan'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...draft,
          stream: true,
          existingDocuments: documents.map((d) => ({
            title: d.title,
            category: d.category,
            expiryDate: d.expiryDate,
          })),
        }),
      });

      let data: Record<string, unknown> | null = null;
      const contentType = response.headers.get('content-type') || '';

      if (contentType.includes('text/event-stream') && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            const line = frame.trim();
            if (!line.startsWith('data:')) continue;
            const rawJson = line.slice(5).trim();
            if (!rawJson) continue;
            const evt = JSON.parse(rawJson) as {
              type?: string;
              message?: string;
              progress?: number;
              plan?: Record<string, unknown>;
              error?: string;
            };
            if (evt.type === 'stage') {
              if (evt.message) setStreamMessage(evt.message);
              if (typeof evt.progress === 'number') setStreamProgress(evt.progress);
            } else if (evt.type === 'error') {
              throw new Error(evt.error || 'Could not generate itinerary.');
            } else if (evt.type === 'done' && evt.plan) {
              setStreamProgress(100);
              data = evt.plan;
            }
          }
        }
      } else {
        const json = await response.json();
        if (!response.ok) {
          throw new Error(json.error || 'Could not generate itinerary.');
        }
        data = json;
      }

      if (!data) {
        throw new Error('Could not generate itinerary. Please try again.');
      }

      const rawChecklist = Array.isArray(data.checklist) ? data.checklist : [];
      const checklist: ChecklistItem[] = rawChecklist
        .slice(0, 40)
        .map((c: { label?: string; category?: string }, i: number) => ({
          id: `chk_${Date.now()}_${i}`,
          label: String(c.label || 'Item'),
          category: String(c.category || 'Packing'),
          done: false,
        }));

      const rawDays = Array.isArray(data.itineraryDays) ? data.itineraryDays : [];
      const itineraryDays: ItineraryDay[] = rawDays
        .slice(0, 14)
        .map((d: ItineraryDay, idx: number) => ({
          day: Number(d.day) || idx + 1,
          theme: String(d.theme || `Day ${idx + 1}`),
          stops: Array.isArray(d.stops)
            ? d.stops.slice(0, 10).map((s) => ({
                ...s,
                estimatedCost: Number(s.estimatedCost) || 0,
                completed: false,
              }))
            : [],
        }));

      const breakdown = (data.budgetBreakdown ?? {}) as Partial<BudgetBreakdown>;
      setPlan({
        title: String(data.title || `${draft.origin} to ${draft.destination}`),
        summary: String(data.summary || ''),
        totalDistance: String(data.totalDistance || '—'),
        estimatedDuration: String(data.estimatedDuration || '—'),
        estimatedBudget: Number(data.estimatedBudget) || 0,
        budgetBreakdown: {
          fuelOrTransit: Number(breakdown.fuelOrTransit) || 0,
          stays: Number(breakdown.stays) || 0,
          food: Number(breakdown.food) || 0,
          activitiesAndTolls: Number(breakdown.activitiesAndTolls) || 0,
        },
        itineraryDays,
        checklist,
        safetyTips: Array.isArray(data.safetyTips)
          ? data.safetyTips.slice(0, 12).map((t: unknown) => String(t))
          : [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate trip plan.');
    } finally {
      setGenerating(false);
    }
  };

  const toggleDraftChecklist = (id: string) => {
    setPlan((prev) =>
      prev
        ? {
            ...prev,
            checklist: prev.checklist.map((c) => (c.id === id ? { ...c, done: !c.done } : c)),
          }
        : prev
    );
  };

  const handleSaveTrip = async () => {
    if (!plan) return;
    setSaving(true);
    setError(null);
    try {
      const payload: Omit<Trip, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
        title: plan.title,
        origin: draft.origin.trim(),
        destination: draft.destination.trim(),
        startDate: draft.startDate,
        days: Number(draft.days),
        travelers: Number(draft.travelers),
        vehicleMode: draft.vehicleMode,
        budgetTier: draft.budgetTier,
        currency: draft.currency,
        status: 'upcoming',
        summary: plan.summary,
        totalDistance: plan.totalDistance,
        estimatedDuration: plan.estimatedDuration,
        estimatedBudget: plan.estimatedBudget,
        budgetBreakdown: plan.budgetBreakdown,
        itineraryDays: plan.itineraryDays,
        checklist: plan.checklist,
        safetyTips: plan.safetyTips,
      };
      const id = await createTrip(uid, payload);
      onSaved(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save trip.');
    } finally {
      setSaving(false);
    }
  };

  const breakdownTotal = plan
    ? Math.max(
        plan.budgetBreakdown.fuelOrTransit +
          plan.budgetBreakdown.stays +
          plan.budgetBreakdown.food +
          plan.budgetBreakdown.activitiesAndTolls,
        1
      )
    : 1;

  const visibleDays = plan
    ? activeDayFilter === 'all'
      ? plan.itineraryDays
      : plan.itineraryDays.filter((d) => d.day === activeDayFilter)
    : [];

  const checklistDoneCount = plan ? plan.checklist.filter((c) => c.done).length : 0;
  const checklistPct =
    plan && plan.checklist.length > 0
      ? Math.round((checklistDoneCount / plan.checklist.length) * 100)
      : 0;

  const budgetSegments = plan
    ? [
        {
          label: 'Stays',
          value: plan.budgetBreakdown.stays,
          color: 'bg-indigo-600',
          swatch: 'bg-indigo-600',
          text: 'text-indigo-800',
        },
        {
          label: 'Fuel / Transit',
          value: plan.budgetBreakdown.fuelOrTransit,
          color: 'bg-emerald-600',
          swatch: 'bg-emerald-600',
          text: 'text-emerald-800',
        },
        {
          label: 'Food',
          value: plan.budgetBreakdown.food,
          color: 'bg-amber-500',
          swatch: 'bg-amber-500',
          text: 'text-amber-800',
        },
        {
          label: 'Tolls & Stops',
          value: plan.budgetBreakdown.activitiesAndTolls,
          color: 'bg-rose-500',
          swatch: 'bg-rose-500',
          text: 'text-rose-800',
        },
      ]
    : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Form Column */}
      <form
        onSubmit={handleGenerate}
        className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-xs no-print"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-teal-600 text-white flex items-center justify-center shrink-0">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">Trip details</h2>
            <p className="text-xs text-slate-500">
              Tailored to your vehicle and saved documents.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="origin" className="block text-xs font-medium text-slate-700 mb-1.5">
              Origin
            </label>
            <input
              id="origin"
              type="text"
              required
              maxLength={120}
              value={draft.origin}
              onChange={(e) => setDraft({ ...draft, origin: e.target.value })}
              placeholder="e.g. Bengaluru"
              className="w-full px-3 py-2 text-sm bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
            />
          </div>

          <div>
            <label htmlFor="destination" className="block text-xs font-medium text-slate-700 mb-1.5">
              Destination
            </label>
            <input
              id="destination"
              type="text"
              required
              maxLength={120}
              value={draft.destination}
              onChange={(e) => setDraft({ ...draft, destination: e.target.value })}
              placeholder="e.g. Coorg"
              className="w-full px-3 py-2 text-sm bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="startDate" className="block text-xs font-medium text-slate-700 mb-1.5">
                Start date
              </label>
              <input
                id="startDate"
                type="date"
                value={draft.startDate}
                onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label htmlFor="days" className="block text-xs font-medium text-slate-700 mb-1.5">
                Days (1–14)
              </label>
              <input
                id="days"
                type="number"
                min={1}
                max={14}
                value={draft.days}
                onChange={(e) =>
                  setDraft({ ...draft, days: Math.min(Math.max(Number(e.target.value) || 1, 1), 14) })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="travelers" className="block text-xs font-medium text-slate-700 mb-1.5">
                Travelers
              </label>
              <input
                id="travelers"
                type="number"
                min={1}
                max={20}
                value={draft.travelers}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    travelers: Math.min(Math.max(Number(e.target.value) || 1, 1), 20),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label htmlFor="currency" className="block text-xs font-medium text-slate-700 mb-1.5">
                Currency
              </label>
              <select
                id="currency"
                value={draft.currency}
                onChange={(e) => setDraft({ ...draft, currency: e.target.value as CurrencyCode })}
                className="w-full px-3 py-2 text-sm bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="vehicleMode" className="block text-xs font-medium text-slate-700 mb-1.5">
                Vehicle / mode
              </label>
              <select
                id="vehicleMode"
                value={draft.vehicleMode}
                onChange={(e) => setDraft({ ...draft, vehicleMode: e.target.value as VehicleMode })}
                className="w-full px-3 py-2 text-sm bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {VEHICLES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="budgetTier" className="block text-xs font-medium text-slate-700 mb-1.5">
                Budget tier
              </label>
              <select
                id="budgetTier"
                value={draft.budgetTier}
                onChange={(e) => setDraft({ ...draft, budgetTier: e.target.value as BudgetTier })}
                className="w-full px-3 py-2 text-sm bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {BUDGET_TIERS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="interests" className="block text-xs font-medium text-slate-700 mb-1.5">
              Interests & stops
            </label>
            <textarea
              id="interests"
              rows={2}
              maxLength={400}
              value={draft.interests}
              onChange={(e) => setDraft({ ...draft, interests: e.target.value })}
              placeholder="Scenic overlooks, local food, fast chargers, museums"
              className="w-full px-3 py-2 text-sm bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
            />
          </div>

          <div>
            <label htmlFor="notes" className="block text-xs font-medium text-slate-700 mb-1.5">
              Constraints or notes
            </label>
            <textarea
              id="notes"
              rows={2}
              maxLength={400}
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              placeholder="Avoid night driving, pet-friendly stays, toll passes"
              className="w-full px-3 py-2 text-sm bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
            />
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={generating}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-blue-700 via-sky-600 to-teal-600 rounded-xl hover:from-blue-800 hover:via-sky-700 hover:to-teal-700 disabled:opacity-65 transition-all whitespace-nowrap shadow-xs"
        >
          {generating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Generating itinerary...</span>
            </>
          ) : (
            <>
              <Compass className="w-4 h-4" />
              <span>Generate Itinerary</span>
            </>
          )}
        </button>
      </form>

      {/* Output Column */}
      <div className="lg:col-span-8 space-y-6">
        {!plan && !generating && (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 space-y-8 shadow-xs">
            <div className="text-center space-y-3 max-w-lg mx-auto">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-sky-500 via-blue-600 to-teal-600 text-white flex items-center justify-center shadow-sm">
                <MapPin className="w-7 h-7" strokeWidth={1.75} />
              </div>
              <h3 className="font-display text-xl font-semibold text-slate-900 text-balance">
                Your colorful road-trip plan will appear here
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Enter your route on the left for a day-by-day visual timeline with charging or fuel stops, live budget split, packing checklist, and safety tips.
              </p>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-medium text-slate-500 text-center">
                Or start with a popular route idea
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {QUICK_IDEAS.map((idea) => (
                  <button
                    key={idea.label}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, ...idea.draft }))}
                    className={`rounded-xl p-4 text-left text-white bg-gradient-to-br ${idea.gradient} hover:opacity-95 transition-transform duration-150 hover:-translate-y-0.5 shadow-xs`}
                  >
                    <p className="font-display text-sm font-semibold">{idea.label}</p>
                    <p className="text-xs text-white/85 mt-1">{idea.subtitle}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {generating && (
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="h-1.5 w-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-500 via-emerald-500 to-amber-500 transition-all duration-500 ease-out rounded-full"
                style={{ width: `${streamProgress}%` }}
              />
            </div>
            <div className="p-8 space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                    <Loader2 className="w-5 h-5 animate-spin" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-base font-semibold text-slate-900">
                      Building your trip plan
                    </p>
                    <p className="text-xs text-slate-600 truncate">{streamMessage}</p>
                  </div>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                  {elapsedSec.toFixed(1)}s
                </span>
              </div>
              <div className="grid grid-cols-3 gap-4 animate-pulse">
                <div className="h-20 bg-sky-50 border border-sky-100 rounded-xl" />
                <div className="h-20 bg-emerald-50 border border-emerald-100 rounded-xl" />
                <div className="h-20 bg-amber-50 border border-amber-100 rounded-xl" />
              </div>
              <div className="space-y-3 animate-pulse">
                <div className="h-24 bg-slate-100 rounded-xl" />
                <div className="h-24 bg-slate-100 rounded-xl" />
              </div>
            </div>
          </div>
        )}

        {plan && !generating && (
          <div className="space-y-6 animate-card-enter">
            {/* Vibrant Hero Header Card */}
            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-xs">
              <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-teal-800 p-6 sm:p-7 text-white space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <p className="text-xs text-sky-200 flex items-center gap-2 flex-wrap">
                      <span>{draft.origin} → {draft.destination}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{draft.days} days</span>
                      <span aria-hidden="true">·</span>
                      <span>{draft.travelers} travelers</span>
                      <span aria-hidden="true">·</span>
                      <span>{draft.vehicleMode}</span>
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold leading-tight text-balance">
                      {plan.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 no-print">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-white/10 border border-white/25 rounded-lg hover:bg-white/20 transition-colors whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlan(null)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-white/10 border border-white/25 rounded-lg hover:bg-white/20 transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Clear</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveTrip}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 bg-amber-400 rounded-lg hover:bg-amber-300 disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      {saving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <BookmarkCheck className="w-3.5 h-3.5" />
                      )}
                      <span>{saving ? 'Saving...' : 'Save Trip'}</span>
                    </button>
                  </div>
                </div>

                <p className="text-sm text-sky-50/95 leading-relaxed max-w-2xl">
                  {plan.summary}
                </p>
              </div>

              {/* Colorful Summary Metric Tiles */}
              <div className="p-6 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="rounded-xl bg-sky-50 border border-sky-200/80 p-4 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
                      <Route className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-sky-800">Total distance</p>
                      <p className="font-mono tabular-nums text-lg font-semibold text-slate-900 mt-0.5">
                        {plan.totalDistance}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 p-4 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-emerald-800">Drive time</p>
                      <p className="font-mono tabular-nums text-lg font-semibold text-slate-900 mt-0.5">
                        {plan.estimatedDuration}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-amber-50 border border-amber-200/80 p-4 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                      <Wallet className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-amber-900">Estimated budget</p>
                      <p className="font-mono tabular-nums text-lg font-semibold text-slate-900 mt-0.5">
                        {formatCurrency(plan.estimatedBudget, draft.currency)}
                      </p>
                      {draft.travelers > 1 && (
                        <p className="text-xs font-mono tabular-nums text-amber-800/90 mt-0.5">
                          {formatCurrency(Math.round(plan.estimatedBudget / draft.travelers), draft.currency)} / person
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Animated Budget Breakdown Bar */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-700">Budget breakdown</p>
                    <p className="text-xs font-mono tabular-nums text-slate-500">
                      Tier: {draft.budgetTier}
                    </p>
                  </div>
                  <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex gap-0.5">
                    {budgetSegments.map((seg) => (
                      <div
                        key={seg.label}
                        className={`${seg.color} h-full animate-bar-grow first:rounded-l-full last:rounded-r-full`}
                        style={{ width: `${Math.max((seg.value / breakdownTotal) * 100, seg.value > 0 ? 3 : 0)}%` }}
                        title={`${seg.label}: ${formatCurrency(seg.value, draft.currency)}`}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {budgetSegments.map((seg) => {
                      const pct = Math.round((seg.value / breakdownTotal) * 100);
                      return (
                        <div key={seg.label} className="space-y-0.5">
                          <div className="flex items-center gap-1.5 text-xs text-slate-600">
                            <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${seg.swatch}`} />
                            <span>{seg.label}</span>
                          </div>
                          <p className={`text-xs font-mono tabular-nums font-semibold ${seg.text} pl-4`}>
                            {formatCurrency(seg.value, draft.currency)} ({pct}%)
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Day Filter Bar */}
            {plan.itineraryDays.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-print">
                <button
                  type="button"
                  onClick={() => setActiveDayFilter('all')}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    activeDayFilter === 'all'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  All Days ({plan.itineraryDays.length})
                </button>
                {plan.itineraryDays.map((day) => {
                  const palette = getDayPalette(day.day);
                  const active = activeDayFilter === day.day;
                  return (
                    <button
                      key={day.day}
                      type="button"
                      onClick={() => setActiveDayFilter(day.day)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? `bg-gradient-to-r ${palette.headerGradient} text-white shadow-xs`
                          : `bg-white text-slate-700 border border-slate-200 hover:bg-slate-50`
                      }`}
                    >
                      Day {day.day}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Day-by-Day Colorful Timeline Cards */}
            <div className="space-y-5">
              {visibleDays.map((day) => {
                const palette = getDayPalette(day.day);
                const daySubtotal = day.stops.reduce((sum, s) => sum + (Number(s.estimatedCost) || 0), 0);
                return (
                  <div
                    key={day.day}
                    className={`rounded-2xl overflow-hidden border ${palette.border} bg-white shadow-xs`}
                  >
                    <div
                      className={`bg-gradient-to-r ${palette.headerGradient} px-6 py-4 text-white flex flex-wrap items-center justify-between gap-3`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-white/85 font-mono tabular-nums">
                          Day {day.day} · {day.stops.length} stops
                        </p>
                        <h3 className="font-display text-lg font-semibold leading-snug">
                          {day.theme}
                        </h3>
                      </div>
                      <p className="text-xs font-mono tabular-nums font-medium text-white bg-white/15 border border-white/25 rounded-lg px-3 py-1.5 shrink-0">
                        Est. {formatCurrency(daySubtotal, draft.currency)}
                      </p>
                    </div>

                    <div className="p-6">
                      <div className="relative space-y-5">
                        {day.stops.length > 1 && (
                          <div
                            aria-hidden="true"
                            className={`absolute left-[15px] top-4 bottom-4 w-0.5 ${palette.line}`}
                          />
                        )}
                        {day.stops.map((stop, idx) => {
                          const stopStyle = getStopStyle(stop.category);
                          return (
                            <div key={idx} className="relative flex items-start gap-4">
                              <div
                                className={`relative z-10 w-8 h-8 rounded-lg ${stopStyle.iconBg} flex items-center justify-center shrink-0 shadow-xs`}
                              >
                                <StopCategoryIcon categoryKey={stopStyle.key} />
                              </div>

                              <div className="flex-1 min-w-0 pb-1">
                                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-3">
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-900">
                                      {stop.name}
                                    </p>
                                    <p className="text-xs flex items-center gap-2 flex-wrap mt-0.5">
                                      <span className="font-mono tabular-nums text-slate-500">
                                        {stop.time}
                                      </span>
                                      <span aria-hidden="true" className="text-slate-300">·</span>
                                      <span className={`font-medium ${stopStyle.labelText}`}>
                                        {stop.category}
                                      </span>
                                    </p>
                                  </div>
                                  <span
                                    className={`text-xs font-mono tabular-nums font-semibold shrink-0 ${
                                      stop.estimatedCost > 0 ? stopStyle.costText : 'text-emerald-700'
                                    }`}
                                  >
                                    {stop.estimatedCost > 0
                                      ? formatCurrency(stop.estimatedCost, draft.currency)
                                      : 'Free'}
                                  </span>
                                </div>
                                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-1.5">
                                  {stop.description}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Checklist & Safety Tips */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-sky-200/80 rounded-2xl overflow-hidden shadow-xs">
                <div className="bg-gradient-to-r from-sky-50 to-teal-50 px-6 py-4 border-b border-sky-100 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      Documents & packing checklist
                    </h3>
                    <span className="text-xs font-mono tabular-nums font-medium text-sky-800">
                      {checklistDoneCount}/{plan.checklist.length} ready
                    </span>
                  </div>
                  <div className="h-2 w-full bg-white rounded-full overflow-hidden border border-sky-100">
                    <div
                      className="h-full bg-gradient-to-r from-sky-600 to-emerald-500 transition-all duration-200"
                      style={{ width: `${checklistPct}%` }}
                    />
                  </div>
                </div>
                <div className="p-6 divide-y divide-slate-100">
                  {plan.checklist.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleDraftChecklist(item.id)}
                      className="w-full py-2.5 first:pt-0 last:pb-0 flex items-start gap-3 text-left"
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          item.done
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        {item.done && <Check className="w-3 h-3" strokeWidth={2.5} />}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-sm ${
                            item.done ? 'line-through text-slate-400' : 'text-slate-800'
                          }`}
                        >
                          {item.label}
                        </p>
                        <p className={`text-xs font-medium ${getChecklistCategoryTextColor(item.category)}`}>
                          {item.category}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-amber-200/80 rounded-2xl overflow-hidden shadow-xs">
                <div className="bg-gradient-to-r from-amber-50 to-orange-50 px-6 py-4 border-b border-amber-100 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Route & safety notes
                  </h3>
                </div>
                <ul className="p-6 space-y-3">
                  {plan.safetyTips.map((tip, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 p-3 rounded-xl bg-amber-50/50 border border-amber-100/80 text-sm text-slate-700 leading-relaxed"
                    >
                      <span className="w-6 h-6 rounded-md bg-amber-500 text-white text-xs font-mono tabular-nums font-semibold flex items-center justify-center shrink-0 mt-0.5">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
