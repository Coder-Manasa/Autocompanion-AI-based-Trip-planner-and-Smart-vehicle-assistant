import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  MessageSquare,
  Plus,
  Route,
  Search,
  Trash2,
} from 'lucide-react';
import type { Trip } from '../types';
import { formatCurrency, formatShortDate } from '../lib/dateUtils';
import { markTripCompleted, removeTrip, updateTripProgress } from '../lib/db';

interface TripsLibraryViewProps {
  trips: Trip[];
  selectedTripId: string | null;
  onSelectTrip: (id: string | null) => void;
  onPlanNew: () => void;
  onAskAboutTrip: (prompt: string) => void;
  onError: (msg: string) => void;
}

export function TripsLibraryView({
  trips,
  selectedTripId,
  onSelectTrip,
  onPlanNew,
  onAskAboutTrip,
  onError,
}: TripsLibraryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'upcoming' | 'completed'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trips.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.origin.toLowerCase().includes(q) ||
        t.destination.toLowerCase().includes(q) ||
        t.vehicleMode.toLowerCase().includes(q)
      );
    });
  }, [trips, search, statusFilter]);

  const activeTrip = trips.find((t) => t.id === selectedTripId) || filtered[0] || null;

  const handleToggleChecklist = async (trip: Trip, itemId: string) => {
    if (trip.status === 'completed') return;
    setBusyId(trip.id);
    try {
      const nextChecklist = trip.checklist.map((item) =>
        item.id === itemId ? { ...item, done: !item.done } : item
      );
      await updateTripProgress(trip.id, nextChecklist, trip.itineraryDays);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update checklist.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleStop = async (trip: Trip, dayNumber: number, stopIdx: number) => {
    if (trip.status === 'completed') return;
    setBusyId(trip.id);
    try {
      const nextDays = trip.itineraryDays.map((day) => {
        if (day.day !== dayNumber) return day;
        return {
          ...day,
          stops: day.stops.map((s, idx) =>
            idx === stopIdx ? { ...s, completed: !s.completed } : s
          ),
        };
      });
      await updateTripProgress(trip.id, trip.checklist, nextDays);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update stop status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleComplete = async (trip: Trip) => {
    setBusyId(trip.id);
    try {
      await markTripCompleted(trip.id);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not mark trip completed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (trip: Trip) => {
    setBusyId(trip.id);
    try {
      await removeTrip(trip.id);
      if (selectedTripId === trip.id) {
        onSelectTrip(null);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not delete trip.');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportMarkdown = (trip: Trip) => {
    const lines = [
      `# ${trip.title}`,
      `${trip.origin} to ${trip.destination} | ${trip.days} days | ${trip.travelers} travelers | ${trip.vehicleMode}`,
      `Distance: ${trip.totalDistance} | Drive time: ${trip.estimatedDuration} | Budget: ${formatCurrency(trip.estimatedBudget, trip.currency)}`,
      '',
      trip.summary,
      '',
      '## Itinerary',
      ...trip.itineraryDays.flatMap((d) => [
        `### Day ${d.day}: ${d.theme}`,
        ...d.stops.map(
          (s) => `- **${s.time} — ${s.name}** (${s.category}): ${s.description}`
        ),
        '',
      ]),
      '## Checklist',
      ...trip.checklist.map((c) => `- [${c.done ? 'x' : ' '}] ${c.label} (${c.category})`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${trip.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (trips.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
        <Route className="w-8 h-8 mx-auto text-slate-400" strokeWidth={1.5} />
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">No saved trips yet</h2>
          <p className="text-sm text-slate-500 mt-1">
            Generate your first itinerary in the AI Trip Planner to store it here.
          </p>
        </div>
        <button
          type="button"
          onClick={onPlanNew}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Plan New Trip</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
          {(['all', 'upcoming', 'completed'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                statusFilter === status
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search routes or vehicles..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Trip List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <p className="p-6 text-sm text-slate-500 text-center">No matching trips found.</p>
          ) : (
            filtered.map((trip) => {
              const selected = activeTrip?.id === trip.id;
              const doneCount = trip.checklist.filter((c) => c.done).length;
              return (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => onSelectTrip(trip.id)}
                  className={`w-full p-4 text-left transition-colors ${
                    selected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 leading-snug">{trip.title}</p>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        trip.status === 'completed' ? 'text-emerald-700' : 'text-blue-700'
                      }`}
                    >
                      {trip.status === 'completed' ? 'Done' : 'Upcoming'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {trip.origin} to {trip.destination} · {trip.vehicleMode}
                  </p>
                  <div className="flex items-center justify-between gap-2 mt-2 text-xs font-mono tabular-nums text-slate-600">
                    <span>
                      {trip.days}d · {formatCurrency(trip.estimatedBudget, trip.currency)}
                    </span>
                    <span>
                      {doneCount}/{trip.checklist.length} ready
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Active Trip Detail */}
        {activeTrip && (
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-display text-2xl font-semibold text-slate-900">
                    {activeTrip.title}
                  </h2>
                  <p className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                    <span>{activeTrip.origin} to {activeTrip.destination}</span>
                    <span aria-hidden="true">·</span>
                    <span>Starts {formatShortDate(activeTrip.startDate)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{activeTrip.totalDistance}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeTrip.vehicleMode}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onAskAboutTrip(
                        `Review my saved trip "${activeTrip.title}" (${activeTrip.origin} to ${activeTrip.destination}, ${activeTrip.days} days, ${activeTrip.vehicleMode}). Are any of my saved documents expiring before or during this trip, and what should I double-check?`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Check Readiness</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportMarkdown(activeTrip)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export</span>
                  </button>
                  {activeTrip.status === 'upcoming' && (
                    <button
                      type="button"
                      disabled={busyId === activeTrip.id}
                      onClick={() => handleComplete(activeTrip)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 whitespace-nowrap disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Complete</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === activeTrip.id}
                    onClick={() => handleDelete(activeTrip)}
                    aria-label="Delete trip"
                    className="p-2 text-slate-500 hover:text-red-700 border border-slate-200 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-60"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">{activeTrip.summary}</p>
              {activeTrip.status === 'completed' && (
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  This trip is marked completed and locked as read-only.
                </p>
              )}
            </div>

            {/* Itinerary Days */}
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {activeTrip.itineraryDays.map((day) => (
                <div key={day.day} className="p-6 space-y-3">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Day {day.day}: {day.theme}
                  </h3>
                  <div className="divide-y divide-slate-100">
                    {day.stops.map((stop, idx) => (
                      <div key={idx} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                        <button
                          type="button"
                          disabled={activeTrip.status === 'completed' || busyId === activeTrip.id}
                          onClick={() => handleToggleStop(activeTrip, day.day, idx)}
                          aria-label={`Toggle stop ${stop.name}`}
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            stop.completed
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white border-slate-300'
                          } disabled:opacity-60`}
                        >
                          {stop.completed && <Check className="w-3 h-3" strokeWidth={2.5} />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline justify-between gap-2">
                            <p
                              className={`text-sm font-medium ${
                                stop.completed ? 'line-through text-slate-400' : 'text-slate-900'
                              }`}
                            >
                              {stop.name}
                              <span className="text-xs font-normal text-slate-500 ml-2">
                                {stop.time} · {stop.category}
                              </span>
                            </p>
                            <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
                              {stop.estimatedCost > 0
                                ? formatCurrency(stop.estimatedCost, activeTrip.currency)
                                : 'Free'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                            {stop.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Checklist */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Trip checklist
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {activeTrip.checklist.filter((c) => c.done).length}/{activeTrip.checklist.length}{' '}
                  checked
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {activeTrip.checklist.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={activeTrip.status === 'completed' || busyId === activeTrip.id}
                    onClick={() => handleToggleChecklist(activeTrip, item.id)}
                    className="w-full py-2.5 flex items-start gap-3 text-left disabled:opacity-70"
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
                    <div>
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
          </div>
        )}
      </div>
    </div>
  );
}
