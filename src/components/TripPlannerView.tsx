import { useEffect, useState } from 'react';
import {
  Compass,
  Check,
  Loader2,
  BookmarkCheck,
  Printer,
  RotateCcw,
  AlertCircle,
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

export function TripPlannerView({ uid, initialDraft, documents, onSaved }: TripPlannerViewProps) {
  const [draft, setDraft] = useState<TripPlannerDraft>({
    origin: initialDraft?.origin || '',
    destination: initialDraft?.destination || '',
    startDate: initialDraft?.startDate || getTodayIso(),
    days: initialDraft?.days || 3,
    travelers: initialDraft?.travelers || 2,
    vehicleMode: initialDraft?.vehicleMode || 'EV',
    budgetTier: initialDraft?.budgetTier || 'Moderate',
    currency: initialDraft?.currency || 'USD',
    interests: initialDraft?.interests || '',
    notes: initialDraft?.notes || '',
  });

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<GeneratedPlan | null>(null);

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

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.origin.trim() || !draft.destination.trim()) {
      setError('Please enter both an origin and destination.');
      return;
    }

    setError(null);
    setGenerating(true);
    try {
      const response = await fetch(apiUrl('/api/trips/plan'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...draft,
          existingDocuments: documents.map((d) => ({
            title: d.title,
            category: d.category,
            expiryDate: d.expiryDate,
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not generate itinerary.');
      }

      const checklist: ChecklistItem[] = Array.isArray(data.checklist)
        ? data.checklist.slice(0, 40).map((c: { label?: string; category?: string }, i: number) => ({
            id: `chk_${Date.now()}_${i}`,
            label: String(c.label || 'Item'),
            category: String(c.category || 'Packing'),
            done: false,
          }))
        : [];

      const itineraryDays: ItineraryDay[] = Array.isArray(data.itineraryDays)
        ? data.itineraryDays.slice(0, 14).map((d: ItineraryDay, idx: number) => ({
            day: Number(d.day) || idx + 1,
            theme: String(d.theme || `Day ${idx + 1}`),
            stops: Array.isArray(d.stops)
              ? d.stops.slice(0, 10).map((s) => ({
                  ...s,
                  estimatedCost: Number(s.estimatedCost) || 0,
                  completed: false,
                }))
              : [],
          }))
        : [];

      setPlan({
        title: String(data.title || `${draft.origin} to ${draft.destination}`),
        summary: String(data.summary || ''),
        totalDistance: String(data.totalDistance || '—'),
        estimatedDuration: String(data.estimatedDuration || '—'),
        estimatedBudget: Number(data.estimatedBudget) || 0,
        budgetBreakdown: {
          fuelOrTransit: Number(data.budgetBreakdown?.fuelOrTransit) || 0,
          stays: Number(data.budgetBreakdown?.stays) || 0,
          food: Number(data.budgetBreakdown?.food) || 0,
          activitiesAndTolls: Number(data.budgetBreakdown?.activitiesAndTolls) || 0,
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Form Column */}
      <form
        onSubmit={handleGenerate}
        className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5 no-print"
      >
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">Trip details</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            AI uses your route, vehicle type, and saved documents to tailor every day.
          </p>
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
              placeholder="e.g. San Francisco"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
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
              placeholder="e.g. Santa Barbara"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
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
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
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
                onChange={(e) => setDraft({ ...draft, days: Math.min(Math.max(Number(e.target.value) || 1, 1), 14) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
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
                  setDraft({ ...draft, travelers: Math.min(Math.max(Number(e.target.value) || 1, 1), 20) })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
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
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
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
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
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
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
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
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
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
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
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
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap"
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
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
            <Compass className="w-8 h-8 text-slate-400 mx-auto" strokeWidth={1.5} />
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Your generated itinerary will appear here
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Enter your origin, destination, and vehicle mode on the left to build a day-by-day plan with cost estimates, charging or fuel stops, and a compliance checklist.
            </p>
          </div>
        )}

        {generating && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-5 animate-pulse">
            <div className="h-6 bg-slate-200 rounded w-1/2" />
            <div className="h-4 bg-slate-100 rounded w-5/6" />
            <div className="grid grid-cols-3 gap-4 pt-2">
              <div className="h-16 bg-slate-100 rounded-lg" />
              <div className="h-16 bg-slate-100 rounded-lg" />
              <div className="h-16 bg-slate-100 rounded-lg" />
            </div>
            <div className="space-y-3 pt-2">
              <div className="h-20 bg-slate-100 rounded-lg" />
              <div className="h-20 bg-slate-100 rounded-lg" />
            </div>
          </div>
        )}

        {plan && !generating && (
          <div className="space-y-6">
            {/* Summary Header */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <h2 className="font-display text-2xl font-semibold text-slate-900">
                    {plan.title}
                  </h2>
                  <p className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                    <span>{draft.origin} to {draft.destination}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{draft.days} days</span>
                    <span aria-hidden="true">·</span>
                    <span>{draft.travelers} travelers</span>
                    <span aria-hidden="true">·</span>
                    <span>{draft.vehicleMode}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0 no-print">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlan(null)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveTrip}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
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

              <p className="text-sm text-slate-600 leading-relaxed">{plan.summary}</p>

              <div className="grid grid-cols-3 gap-4 border-t border-slate-100 pt-5">
                <div>
                  <p className="text-xs text-slate-500">Distance</p>
                  <p className="font-mono tabular-nums text-base font-semibold text-slate-900 mt-0.5">
                    {plan.totalDistance}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Drive time</p>
                  <p className="font-mono tabular-nums text-base font-semibold text-slate-900 mt-0.5">
                    {plan.estimatedDuration}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Estimated budget</p>
                  <p className="font-mono tabular-nums text-base font-semibold text-slate-900 mt-0.5">
                    {formatCurrency(plan.estimatedBudget, draft.currency)}
                  </p>
                </div>
              </div>

              {/* Budget Split Bar */}
              <div className="space-y-2 border-t border-slate-100 pt-4">
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden flex">
                  <div
                    className="bg-blue-700 h-full"
                    style={{ width: `${(plan.budgetBreakdown.stays / breakdownTotal) * 100}%` }}
                  />
                  <div
                    className="bg-emerald-600 h-full"
                    style={{ width: `${(plan.budgetBreakdown.fuelOrTransit / breakdownTotal) * 100}%` }}
                  />
                  <div
                    className="bg-amber-500 h-full"
                    style={{ width: `${(plan.budgetBreakdown.food / breakdownTotal) * 100}%` }}
                  />
                  <div
                    className="bg-slate-400 h-full"
                    style={{ width: `${(plan.budgetBreakdown.activitiesAndTolls / breakdownTotal) * 100}%` }}
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500">Stays · </span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatCurrency(plan.budgetBreakdown.stays, draft.currency)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Fuel/Transit · </span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatCurrency(plan.budgetBreakdown.fuelOrTransit, draft.currency)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Food · </span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatCurrency(plan.budgetBreakdown.food, draft.currency)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Tolls/Stops · </span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatCurrency(plan.budgetBreakdown.activitiesAndTolls, draft.currency)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Day-by-Day Itinerary */}
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {plan.itineraryDays.map((day) => (
                <div key={day.day} className="p-6 space-y-4">
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      Day {day.day}: {day.theme}
                    </h3>
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      {day.stops.length} stops
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {day.stops.map((stop, idx) => (
                      <div
                        key={idx}
                        className="py-3 first:pt-0 last:pb-0 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4"
                      >
                        <div className="sm:col-span-2 text-xs font-mono tabular-nums text-slate-500">
                          {stop.time}
                        </div>
                        <div className="sm:col-span-8 space-y-0.5">
                          <p className="text-sm font-medium text-slate-900">
                            {stop.name}
                            <span className="text-xs font-normal text-slate-500 ml-2">
                              {stop.category}
                            </span>
                          </p>
                          <p className="text-xs text-slate-600 leading-relaxed">{stop.description}</p>
                        </div>
                        <div className="sm:col-span-2 sm:text-right text-xs font-mono tabular-nums text-slate-700">
                          {stop.estimatedCost > 0
                            ? formatCurrency(stop.estimatedCost, draft.currency)
                            : 'Free'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Checklist & Safety Tips */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Documents & packing checklist
                </h3>
                <div className="divide-y divide-slate-100">
                  {plan.checklist.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleDraftChecklist(item.id)}
                      className="w-full py-2.5 flex items-start gap-3 text-left"
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          item.done
                            ? 'bg-blue-700 border-blue-700 text-white'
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
                        <p className="text-xs text-slate-500">{item.category}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Route & safety notes
                </h3>
                <ul className="space-y-3 text-sm text-slate-700">
                  {plan.safetyTips.map((tip, idx) => (
                    <li key={idx} className="leading-relaxed pb-3 border-b border-slate-100 last:border-b-0 last:pb-0">
                      {tip}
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
